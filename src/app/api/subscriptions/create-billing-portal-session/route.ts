import { NextResponse, NextRequest } from 'next/server'
import { Stripe } from 'stripe'
import { verifyJwtToken, JwtPayload } from '@/utils/auth'
import { logger } from '@/utils/logger'
import { executeQuery } from '@/utils/db' // Assuming db utility exists

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Placeholder: Function to get Stripe Customer ID from your database
async function getStripeCustomerIdFromDb(userId: number): Promise<string | null> {
  try {
    // Replace with your actual database query
    const users = await executeQuery<{ stripe_customer_id: string }[]>(
      'SELECT stripe_customer_id FROM users WHERE id = ?',
      [userId]
    );

    if (users && users.length > 0 && users[0].stripe_customer_id) {
      return users[0].stripe_customer_id;
    }
    logger.warn(`Stripe customer ID not found in DB for user ID: ${userId}`);
    return null;
  } catch (error) {
    logger.error(`Error fetching Stripe customer ID for user ${userId}: ${error}`);
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    // --- Authentication --- 
    const authorization = req.headers.get('Authorization');
    const deviceId = req.headers.get('x-device-id');

    if (!authorization || !authorization.startsWith('Bearer ')) {
      logger.warn('Billing Portal: Missing or invalid Authorization header');
      return new NextResponse('Unauthorized: Missing token', { status: 401 });
    }
    const token = authorization.split(' ')[1];

    if (!deviceId) {
      logger.warn('Billing Portal: Missing x-device-id header');
      return new NextResponse('Unauthorized: Missing device ID', { status: 401 });
    }

    const payload: JwtPayload | null = await verifyJwtToken(token, deviceId);

    if (!payload) {
      logger.warn('Billing Portal: Invalid token or device ID after verification');
      return new NextResponse('Unauthorized: Invalid token or device', { status: 401 });
    }
    // --- End Authentication ---

    const userId = payload.id;

    // --- Get Stripe Customer ID ---
    const customerId = await getStripeCustomerIdFromDb(userId);

    if (!customerId) {
      logger.error(`Billing Portal: Stripe customer ID not found for user ${userId}. Cannot create portal session.`);
      // You might redirect the user to subscribe first or show an error message
      return new NextResponse('Stripe customer ID not found. Please subscribe first.', { status: 400 });
    }
    // --- End Get Stripe Customer ID ---

    // --- Create Billing Portal Session ---
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const returnUrl = `${baseUrl}/dashboard/settings?tab=subscription`; // Where to send user back to

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    // --- End Create Billing Portal Session ---

    if (portalSession.url) {
      logger.info(`Successfully created Billing Portal session for user ${userId}, customer ${customerId}. Redirecting...`);
      return NextResponse.json({ url: portalSession.url });
    } else {
      logger.error('Could not create Stripe Billing Portal session: No URL returned');
      return new NextResponse('Could not create Stripe Billing Portal session', { status: 500 });
    }

  } catch (error: any) {
    logger.error(`[STRIPE BILLING PORTAL SESSION ERROR]: ${error.message}`);
    return new NextResponse(`Internal Server Error: ${error.message}`, { status: 500 });
  }
} 