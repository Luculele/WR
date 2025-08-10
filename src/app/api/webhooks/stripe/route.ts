import { NextRequest, NextResponse } from 'next/server';
import { Stripe } from 'stripe';
import { buffer } from 'node:stream/consumers'; // Required for raw body parsing
import { logger } from '@/utils/logger';
import { executeQuery } from '@/utils/db';

// --- Configuration ---
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

if (!webhookSecret) {
    logger.error('FATAL: STRIPE_WEBHOOK_SECRET environment variable is not set.');
    // Consider throwing an error or exiting in a real deployment scenario
    // if the webhook secret is essential for startup.
}

// --- Helper Functions ---

/**
 * Maps a Stripe Price ID to your internal plan ID (e.g., 'pro', 'business').
 * @param stripePriceId - The Price ID from Stripe (e.g., 'price_xxxxxxxxxxxx')
 * @returns Your internal plan ID string, or null if not found.
 */
async function mapStripePriceIdToInternalPlanId(stripePriceId: string): Promise<string | null> {
    logger.info(`Mapping Stripe Price ID: ${stripePriceId}`);
    try {
        // Query the subscription_plans table using the stripe_price_id
        const plans = await executeQuery<{ id: string }[]>(
            'SELECT id FROM subscription_plans WHERE stripe_price_id = ? LIMIT 1',
            [stripePriceId]
        );

        if (plans && plans.length > 0 && plans[0].id) {
            const internalPlanId = plans[0].id;
            logger.info(`Mapped ${stripePriceId} to internal plan ID: ${internalPlanId}`);
            return internalPlanId;
        } else {
            // Log an error if no matching plan is found in your DB
            logger.error(`Could not find internal plan ID for Stripe Price ID ${stripePriceId} in subscription_plans table.`);
            return null;
        }
    } catch (dbError) {
        logger.error(`Database error mapping price ID ${stripePriceId}: ${dbError}`);
        return null; // Return null on database error
    }
}

/**
 * Formats a Unix timestamp (seconds) to MySQL 'YYYY-MM-DD' DATE format.
 * @param timestamp - Unix timestamp in seconds.
 * @returns Date string in 'YYYY-MM-DD' format.
 */
function formatDateFromTimestamp(timestamp: number): string {
    const date = new Date(timestamp * 1000); // Convert seconds to milliseconds
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0'); // Add 1 because months are 0-indexed
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Maps Stripe subscription statuses to your internal database enum values.
 * Adjust the mapping based on your `user_subscriptions.status` enum.
 * @param stripeStatus - The status string from Stripe.
 * @returns Your internal status string ('active', 'canceled', 'expired', etc.).
 */
function mapStripeStatusToDbStatus(stripeStatus: Stripe.Subscription.Status): 'active' | 'canceled' | 'expired' /* Add others if needed */ {
    switch (stripeStatus) {
        case 'active':
        case 'trialing':
        // Decide how to handle payment issues - map to active for simplicity, or add specific statuses
        case 'past_due':
        case 'unpaid':
        case 'incomplete':
            return 'active';
        case 'canceled':
            return 'canceled';
        case 'incomplete_expired':
            return 'expired'; // Or 'canceled' depending on desired logic
        default:
            logger.warn(`Unhandled Stripe subscription status: ${stripeStatus}. Defaulting to 'canceled'.`);
            return 'canceled'; // Default safety case
    }
}

// --- Webhook Handler ---

export async function POST(req: NextRequest) {
    if (!webhookSecret) {
        logger.error('Webhook processing failed: Webhook secret is not configured.');
        return new NextResponse('Webhook Error: Server configuration missing.', { status: 500 });
    }

    const sig = req.headers.get('stripe-signature');
    // Ensure body is not null before passing to buffer
    if (!req.body) {
        logger.error('Webhook processing failed: Request body is missing.');
        return new NextResponse('Webhook Error: Missing request body.', { status: 400 });
    }
    const reqBuffer = await buffer(req.body as any); // Cast to any if type incompatibility persists

    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(reqBuffer, sig!, webhookSecret);
        logger.info(`Webhook received: ${event.id}, Type: ${event.type}`);
    } catch (err: any) {
        logger.error(`Webhook signature verification failed: ${err.message}`);
        return new NextResponse(`Webhook Error: ${err.message}`, { status: 400 });
    }

    // --- Handle Specific Events ---
    try {
        switch (event.type) {
            // === Checkout Completed ===
            case 'checkout.session.completed': {
                const session = event.data.object as Stripe.Checkout.Session;
                logger.info(`Processing checkout.session.completed for session: ${session.id}`);

                if (session.mode !== 'subscription' || !session.subscription || !session.customer || !session.invoice) {
                    logger.warn(`Checkout session ${session.id} is not a subscription or missing subscription/customer/invoice ID. Skipping.`);
                    break;
                }

                const stripeSubscriptionId = session.subscription as string;
                const stripeCustomerId = session.customer as string;
                const stripeInvoiceId = session.invoice as string; // Get invoice ID
                const userIdString = session.metadata?.userId;

                if (!userIdString) {
                    logger.error(`CRITICAL: userId missing in metadata for checkout session ${session.id}.`);
                    break;
                }
                const userId = parseInt(userIdString, 10);
                if (isNaN(userId)) {
                     logger.error(`CRITICAL: Invalid userId ('${userIdString}') in metadata for checkout session ${session.id}.`);
                     break;
                }

                logger.info(`Linking User ID: ${userId}, Stripe Customer: ${stripeCustomerId}, Stripe Subscription: ${stripeSubscriptionId}, Invoice: ${stripeInvoiceId}`);

                // Get Plan ID & AutoRenew from Subscription
                let internalPlanId: string | null = null;
                let autoRenew = 1;
                try {
                    const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
                    if (!subscription.items?.data || subscription.items.data.length === 0 || !subscription.items.data[0].price?.id) {
                        logger.error(`Subscription ${stripeSubscriptionId} (from checkout) has incomplete item/price data.`);
                        break;
                    }
                    const priceId = subscription.items.data[0].price.id;
                    internalPlanId = await mapStripePriceIdToInternalPlanId(priceId);
                    autoRenew = subscription.cancel_at_period_end ? 0 : 1;
                     if (!internalPlanId) {
                        logger.error(`Failed to map price ${priceId} for subscription ${stripeSubscriptionId} (from checkout).`);
                        break;
                    }
                } catch (subError) {
                     logger.error(`Error fetching subscription ${stripeSubscriptionId} during checkout completed: ${subError}`);
                     break;
                }
                
                // --- Get Dates and Status from Invoice Line Item Period ---
                let startDate: string | null = null;
                let endDate: string | null = null;
                let status: 'active' | 'canceled' | 'expired' = 'active'; // Assume active on completion

                try {
                     const invoice = await stripe.invoices.retrieve(stripeInvoiceId) as any; // Use 'any' for type flexibility
                     
                     // Extract dates from the first line item's period
                     if (invoice.lines?.data && invoice.lines.data.length > 0 && invoice.lines.data[0].period) {
                         const lineItemPeriod = invoice.lines.data[0].period;
                         startDate = lineItemPeriod.start ? formatDateFromTimestamp(lineItemPeriod.start) : null;
                         endDate = lineItemPeriod.end ? formatDateFromTimestamp(lineItemPeriod.end) : null;
                     } else {
                          logger.error(`Invoice ${stripeInvoiceId} (from checkout) missing line item period data. Cannot determine dates.`);
                          break; // Cannot proceed without dates
                     }
                     
                     // Check if dates were successfully extracted
                     if (!startDate || !endDate) {
                         logger.error(`Invoice ${stripeInvoiceId} (from checkout) failed to extract valid start/end dates from line item period. Aborting update.`);
                         break;
                     }
                 } catch (invError) {
                     logger.error(`Error fetching invoice ${stripeInvoiceId} or its line items during checkout completed: ${invError}`);
                     break; // If invoice/line item fetch fails, cannot get dates.
                 }
                 // --- End Get Dates/Status from Invoice Line Item ---

                // --- Database Updates ---
                 try {
                     await executeQuery('UPDATE users SET stripe_customer_id = ? WHERE id = ?', [stripeCustomerId, userId]);
                     logger.info(`Updated users table for user ${userId} with Stripe customer ID ${stripeCustomerId}`);
                 } catch (dbError) {
                     logger.error(`DB Error updating user ${userId} with Stripe customer ID ${stripeCustomerId}: ${dbError}`);
                 }
                 try {
                     await executeQuery(
                         `INSERT INTO user_subscriptions
                          (user_id, plan_id, status, start_date, end_date, auto_renew, stripe_subscription_id, stripe_customer_id)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                          ON DUPLICATE KEY UPDATE
                          plan_id = VALUES(plan_id), status = VALUES(status), start_date = VALUES(start_date),
                          end_date = VALUES(end_date), auto_renew = VALUES(auto_renew),
                          stripe_customer_id = VALUES(stripe_customer_id), updated_at = CURRENT_TIMESTAMP()`,
                         [userId, internalPlanId, status, startDate, endDate, autoRenew, stripeSubscriptionId, stripeCustomerId]
                     );
                     logger.info(`Upserted subscription ${stripeSubscriptionId} (from checkout) for user ${userId}.`);
                    
                     await executeQuery(
                       `UPDATE user_subscriptions SET status = 'canceled', auto_renew = 0, updated_at = CURRENT_TIMESTAMP()
                        WHERE user_id = ? AND status = 'active' AND (stripe_subscription_id IS NULL OR stripe_subscription_id != ?)`,
                       [userId, stripeSubscriptionId]
                    );
                    logger.info(`Canceled potentially old active subscriptions (including non-stripe) for user ${userId}.`);
                 } catch (dbError) {
                    logger.error(`DB Error upserting subscription ${stripeSubscriptionId} (from checkout) or cleaning up old ones for user ${userId}: ${dbError}`);
                 }
                break;
            }

            // === Subscription Created ===
            case 'customer.subscription.created': {
                const subscription = event.data.object as any;
                logger.info(`Processing customer.subscription.created for subscription: ${subscription.id}`);

                const stripeCustomerId = subscription.customer as string;
                const stripeSubscriptionId = subscription.id;

                if (!stripeCustomerId || !stripeSubscriptionId) {
                    logger.error(`Subscription created event ${event.id} missing customer or subscription ID.`);
                    break;
                }

                // Find internal User ID
                let userId: number | null = null;
                try {
                    const users = await executeQuery<{ id: number }[]>(
                        'SELECT id FROM users WHERE stripe_customer_id = ? LIMIT 1',
                        [stripeCustomerId]
                    );
                    if (users && users.length > 0 && users[0].id) {
                        userId = users[0].id;
                        logger.info(`Found user ID ${userId} for customer ${stripeCustomerId}`);
                    } else {
                        logger.error(`Cannot find user with stripe_customer_id ${stripeCustomerId} for subscription ${stripeSubscriptionId}.`);
                        break;
                    }
                } catch (dbError) {
                    logger.error(`DB error searching for user by stripe_customer_id ${stripeCustomerId}: ${dbError}`);
                    break;
                }

                if (!subscription.items?.data || subscription.items.data.length === 0 || !subscription.items.data[0].price?.id) {
                     logger.error(`Subscription ${stripeSubscriptionId} (created event) has incomplete item/price data.`);
                     break;
                }
                const priceId = subscription.items.data[0].price.id;
                const internalPlanId = await mapStripePriceIdToInternalPlanId(priceId);

                if (!internalPlanId) {
                     logger.error(`Failed to map price ${priceId} for subscription ${stripeSubscriptionId} (created event).`);
                     break;
                }

                const status = mapStripeStatusToDbStatus(subscription.status);
                const startDate = subscription.current_period_start ? formatDateFromTimestamp(subscription.current_period_start) : null;
                const endDate = subscription.current_period_end ? formatDateFromTimestamp(subscription.current_period_end) : null;
                const autoRenew = subscription.cancel_at_period_end ? 0 : 1;

                if (!startDate || !endDate) {
                    logger.warn(`Subscription ${stripeSubscriptionId} (created event) missing period start/end dates. Skipping DB update.`);
                    break; 
                }

                // Database Update
                 try {
                     await executeQuery(
                         `INSERT INTO user_subscriptions
                          (user_id, plan_id, status, start_date, end_date, auto_renew, stripe_subscription_id, stripe_customer_id)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                          ON DUPLICATE KEY UPDATE
                          plan_id = VALUES(plan_id), status = VALUES(status), start_date = VALUES(start_date),
                          end_date = VALUES(end_date), auto_renew = VALUES(auto_renew),
                          stripe_customer_id = VALUES(stripe_customer_id), updated_at = CURRENT_TIMESTAMP()`,
                         [userId, internalPlanId, status, startDate, endDate, autoRenew, stripeSubscriptionId, stripeCustomerId]
                     );
                     logger.info(`Upserted subscription ${stripeSubscriptionId} via created event for user ${userId}.`);
                 } catch (dbError) {
                    logger.error(`DB Error upserting subscription ${stripeSubscriptionId} (created event) for user ${userId}: ${dbError}`);
                 }
                break;
            }

            // === Subscription Updated ===
            case 'customer.subscription.updated': {
                const subscription = event.data.object as any;
                logger.info(`Processing customer.subscription.updated for subscription: ${subscription.id}`);

                if (!subscription.items?.data || subscription.items.data.length === 0 || !subscription.items.data[0].price?.id) {
                     logger.error(`Subscription ${subscription.id} updated event has incomplete item/price data.`);
                     break;
                }
                const priceId = subscription.items.data[0].price.id;
                const internalPlanId = await mapStripePriceIdToInternalPlanId(priceId);

                 if (!internalPlanId) {
                     logger.error(`Failed to map price ${priceId} for updated subscription ${subscription.id}.`);
                     break;
                 }

                const status = mapStripeStatusToDbStatus(subscription.status);
                const startDate = subscription.current_period_start ? formatDateFromTimestamp(subscription.current_period_start) : null;
                const endDate = subscription.current_period_end ? formatDateFromTimestamp(subscription.current_period_end) : null;
                const autoRenew = subscription.cancel_at_period_end ? 0 : 1;
                const stripeSubscriptionId = subscription.id;

                 // Database Update
                 try {
                     const result = await executeQuery(
                         `UPDATE user_subscriptions
                          SET plan_id = ?, status = ?, start_date = ?, end_date = ?, auto_renew = ?, updated_at = CURRENT_TIMESTAMP()
                          WHERE stripe_subscription_id = ?`,
                         [internalPlanId, status, startDate, endDate, autoRenew, stripeSubscriptionId]
                     );
                     if ((result as any).affectedRows === 0) {
                          logger.warn(`No subscription found in DB with stripe_subscription_id ${stripeSubscriptionId} to update.`);
                     } else {
                         logger.info(`Updated subscription ${stripeSubscriptionId} in user_subscriptions table.`);
                     }
                 } catch (dbError) {
                     logger.error(`DB Error updating subscription ${stripeSubscriptionId}: ${dbError}`);
                 }
                break;
            }

            // === Subscription Deleted ===
            case 'customer.subscription.deleted': {
                const subscription = event.data.object as Stripe.Subscription;
                 logger.info(`Processing customer.subscription.deleted for subscription: ${subscription.id}`);

                const status = 'canceled';
                const autoRenew = 0;
                const stripeSubscriptionId = subscription.id;

                 // Database Update
                 try {
                     const result = await executeQuery(
                         `UPDATE user_subscriptions SET status = ?, auto_renew = ? WHERE stripe_subscription_id = ?`,
                         [status, autoRenew, stripeSubscriptionId]
                     );
                      if ((result as any).affectedRows === 0) {
                          logger.warn(`No subscription found in DB with stripe_subscription_id ${stripeSubscriptionId} to mark as deleted/canceled.`);
                     } else {
                         logger.info(`Marked subscription ${stripeSubscriptionId} as canceled in user_subscriptions table.`);
                     }
                 } catch (dbError) {
                     logger.error(`DB Error marking subscription ${stripeSubscriptionId} as canceled: ${dbError}`);
                 }
                break;
            }

             // === Invoice Paid ===
             case 'invoice.payment_succeeded': {
                 const invoice = event.data.object as any; 
                 logger.info(`Processing invoice.payment_succeeded for invoice: ${invoice.id}`);

                 if (invoice.billing_reason === 'subscription_cycle' || 
                     invoice.billing_reason === 'subscription_update' || 
                     invoice.billing_reason === 'subscription_create') 
                 {
                     // --- Correctly access nested subscription ID --- 
                     const stripeSubscriptionId = invoice.parent?.subscription_details?.subscription as string;
                     
                     // Get period end from the first line item if possible
                     let endDateTs: number | null = null;
                     if (invoice.lines?.data && invoice.lines.data.length > 0) {
                         endDateTs = invoice.lines.data[0].period?.end ?? null;
                     }
                     if (!endDateTs) {
                        endDateTs = invoice.period_end ?? null; // Fallback
                     }
                     const endDate = endDateTs ? formatDateFromTimestamp(endDateTs) : null;

                     // --- Check if Subscription ID was found --- 
                     if (!stripeSubscriptionId) {
                         // Log if ID still not found after checking nested path
                         logger.warn(`Invoice ${invoice.id} paid, but no subscription ID found in expected nested location (parent.subscription_details.subscription).`);
                         break;
                     }
                     // --- End Subscription ID Check ---

                      if (!endDate) {
                         logger.warn(`Invoice ${invoice.id} paid, but could not determine period_end.`);
                         break;
                      }

                     // Database Update
                     try {
                         const result = await executeQuery(
                             `UPDATE user_subscriptions SET end_date = ?, status = 'active', updated_at = CURRENT_TIMESTAMP() WHERE stripe_subscription_id = ?`,
                             [endDate, stripeSubscriptionId]
                         );
                          if ((result as any).affectedRows > 0) {
                             logger.info(`Updated end_date/status for subscription ${stripeSubscriptionId} based on invoice ${invoice.id}.`);
                          } else {
                              logger.warn(`Invoice ${invoice.id} payment succeeded, but no matching subscription ${stripeSubscriptionId} found in DB to update.`);
                          }
                     } catch (dbError) {
                         logger.error(`DB Error updating end_date for subscription ${stripeSubscriptionId} from invoice ${invoice.id}: ${dbError}`);
                     }
                 }
                 break;
             }

             // === Invoice Payment Failed ===
             case 'invoice.payment_failed': {
                 const invoice = event.data.object as any;
                  logger.warn(`Processing invoice.payment_failed for invoice: ${invoice.id}`);
                 const stripeSubscriptionId = invoice.subscription as string;

                 if (stripeSubscriptionId) {
                    logger.warn(`Payment failed for subscription ${stripeSubscriptionId}. Invoice: ${invoice.id}. Check Stripe dashboard.`);
                 }
                 break;
             }

            default:
                logger.warn(`Unhandled event type: ${event.type}`);
        }
    } catch (handlerError: any) {
         logger.error(`Error handling event ${event.id} (Type: ${event.type}): ${handlerError.message}`);
         return new NextResponse('Internal Server Error handling webhook event.', { status: 500 });
    }

    // Return a 200 response
    return NextResponse.json({ received: true });
}

// Disable Next.js body parsing
export const config = {
    api: {
        bodyParser: false,
    },
};