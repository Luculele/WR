import { NextResponse, NextRequest } from 'next/server'
import { Stripe } from 'stripe'
// Remove Clerk import
// import { getAuth } from '@clerk/nextjs/server' 
import { verifyJwtToken, JwtPayload } from '@/utils/auth' // Import your auth utility
import { logger } from '@/utils/logger' // Assuming logger utility exists
import { executeQuery } from '@/utils/db' // Assuming executeQuery utility exists

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Add name parameter
async function getOrCreateStripeCustomerId(userId: number, email: string | undefined | null, name: string | undefined | null): Promise<string> {
  logger.info(`Getting/Creating Stripe customer for user ID: ${userId}, email: ${email}, name: ${name}`);
  
  // --- Check DB First ---
  try {
    const users = await executeQuery<{ stripe_customer_id: string | null }[]>(
      'SELECT stripe_customer_id FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (users && users.length > 0 && users[0].stripe_customer_id) {
      logger.info(`Found existing Stripe customer ID ${users[0].stripe_customer_id} in DB for user ${userId}`);
      return users[0].stripe_customer_id;
    }
  } catch (dbError) {
    logger.error(`DB Error searching for existing Stripe customer ID for user ${userId}: ${dbError}`);
    // Don't stop here, proceed to check Stripe API / create new
  }
  // --- End DB Check ---

  // Check Stripe API by email (if email provided)
  if (email) {
      try {
          const customers = await stripe.customers.list({ email: email, limit: 1 });
          if (customers.data.length > 0) {
              const existingCustomerId = customers.data[0].id;
              logger.info(`Found existing Stripe customer ${existingCustomerId} via email ${email} for user ${userId}`);
              // --- Update DB with found customer ID ---
              try {
                 await executeQuery('UPDATE users SET stripe_customer_id = ? WHERE id = ?', [existingCustomerId, userId]);
                 logger.info(`Updated DB user ${userId} with found Stripe customer ID ${existingCustomerId}`);
              } catch (dbUpdateError) {
                 logger.error(`DB Error updating user ${userId} with found Stripe customer ID ${existingCustomerId}: ${dbUpdateError}`);
              }
              // --- End DB Update ---
              return existingCustomerId;
          }
      } catch (stripeError) {
          logger.error(`Stripe API Error searching for customer by email ${email}: ${stripeError}`);
      }
  }

  // Create New Stripe Customer
  try {
    const newCustomer = await stripe.customers.create({
      email: email ?? undefined,
      // Pass name if available, ensuring it's string or undefined
      name: name ?? undefined, 
      metadata: { userId: userId.toString() }, 
    });
    logger.info(`Created new Stripe customer ${newCustomer.id} for user ID ${userId}`);
    // --- Update DB with new customer ID ---
    try {
       await executeQuery('UPDATE users SET stripe_customer_id = ? WHERE id = ?', [newCustomer.id, userId]);
       logger.info(`Updated DB user ${userId} with new Stripe customer ID ${newCustomer.id}`);
    } catch (dbUpdateError) {
       logger.error(`DB Error updating user ${userId} with new Stripe customer ID ${newCustomer.id}: ${dbUpdateError}`);
       // Critical: If this fails, the link is lost. Consider retry or alerting.
    }
    // --- End DB Update ---
    return newCustomer.id;
  } catch (creationError) {
    logger.error(`Stripe API Error creating customer for user ID ${userId}: ${creationError}`);
    throw new Error('Could not create Stripe customer.');
  }
}

export async function POST(req: NextRequest) {
  try {
    // Get token and device ID from headers
    const authorization = req.headers.get('Authorization');
    const deviceId = req.headers.get('x-device-id');

    if (!authorization || !authorization.startsWith('Bearer ')) {
      logger.warn('Missing or invalid Authorization header');
      return new NextResponse('Unauthorized: Missing token', { status: 401 });
    }
    const token = authorization.split(' ')[1];

    if (!deviceId) {
      logger.warn('Missing x-device-id header');
      return new NextResponse('Unauthorized: Missing device ID', { status: 401 });
    }

    // Verify JWT token using your utility
    const payload: JwtPayload | null = await verifyJwtToken(token, deviceId);

    if (!payload) {
      logger.warn('Invalid token or device ID after verification');
      return new NextResponse('Unauthorized: Invalid token or device', { status: 401 });
    }

    // Get user details from payload
    const userId = payload.id;
    const userEmail = payload.email;
    const userName = payload.name; // Get name from JWT payload

    const body = await req.json();
    const { priceId } = body;

    if (!priceId) {
      logger.warn('Missing Price ID in request body');
      return new NextResponse('Missing Price ID', { status: 400 });
    }

    // Pass name to getOrCreateStripeCustomerId
    const customerId = await getOrCreateStripeCustomerId(userId, userEmail, userName);

    // Define the base URL for redirects
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Create a Stripe Checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      customer: customerId,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${baseUrl}/dashboard/settings?tab=subscription&success=true`,
      cancel_url: `${baseUrl}/dashboard/settings?tab=subscription&canceled=true`,
      // Add metadata to link session back to your user if needed
      metadata: {
        userId: userId.toString(),
      },
      // Automatically associate the subscription with the customer's default payment method
      payment_method_collection: 'if_required',
    });

    if (session.url) {
      logger.info(`Successfully created checkout session for user ${userId}, redirecting...`);
      return NextResponse.json({ url: session.url });
    } else {
      logger.error('Could not create Stripe Checkout session: No URL returned');
      return new NextResponse('Could not create Stripe Checkout session', { status: 500 });
    }

  } catch (error: any) {
    // Log only the message string, assuming logger handles only one argument
    logger.error(`[STRIPE CHECKOUT SESSION ERROR]: ${error.message}`); 
    // You might want to add console.error(error) here if the logger doesn't capture the stack trace
    return new NextResponse(`Internal Server Error: ${error.message}`, { status: 500 });
  }
} 