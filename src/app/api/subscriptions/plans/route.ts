import { NextRequest, NextResponse } from 'next/server';
import { getAllSubscriptionPlans } from '@/services/subscriptionService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Define the expected shape of plan data from the service/DB
interface PlanFromDb {
  id: string; // Internal ID (e.g., 'pro')
  name: string;
  price: number | string; // Allow number or string from DB
  stripe_price_id: string | null; // Expecting stripe_price_id from DB
  features: string[] | string | null; // Allow JSON string or parsed array
  // Add other fields returned by getAllSubscriptionPlans if needed
}

// Define the shape returned to the frontend
interface PlanForFrontend {
  id: string; // This will be the Stripe Price ID
  internalId: string; // Keep the internal ID if needed elsewhere
  name: string;
  price: string;
  currency: string;
  features: string[];
  cta: string;
  popular?: boolean;
}

export async function GET(request: NextRequest) {
  try {
    // Try to get auth headers - this is optional for the plans endpoint
    const authHeader = request.headers.get('authorization');
    const deviceId = request.headers.get('x-device-id');
    
    // If auth headers are present, try to verify the token
    if (authHeader && authHeader.startsWith('Bearer ') && deviceId) {
      const token = authHeader.split(' ')[1];
      logger.info('Received token for subscription plans request');
      
      try {
        const decoded = await verifyJwtToken(token, deviceId);
        if (decoded) {
          logger.info(`User ${decoded.id} is viewing subscription plans`);
        }
      } catch (error) {
        // Do nothing, plans endpoint works without authentication too
        logger.warn('Token verification failed for plans request, continuing anonymously');
      }
    }
    
    // Assume getAllSubscriptionPlans fetches necessary fields including stripe_price_id
    // Cast via unknown to satisfy linter when types don't overlap sufficiently
    const plansFromDb = await getAllSubscriptionPlans() as unknown as PlanFromDb[];
    
    const formattedPlans: PlanForFrontend[] = plansFromDb.map(plan => {
      // Ensure features is an array
      let featuresArray: string[] = [];
      if (typeof plan.features === 'string') {
        try {
          featuresArray = JSON.parse(plan.features);
        } catch (e) { 
          logger.warn(`Failed to parse features JSON for plan ${plan.id}: ${plan.features}`);
          featuresArray = []; 
        }
      } else if (Array.isArray(plan.features)) {
        featuresArray = plan.features;
      }

      // CRITICAL: Use stripe_price_id as the main 'id' for the frontend
      // Skip plans that don't have a Stripe Price ID configured
      if (!plan.stripe_price_id) {
        logger.error(`Plan ${plan.id} (${plan.name}) is missing stripe_price_id in the database. Skipping.`);
        return null; // Return null to filter out later
      }

      return {
        id: plan.stripe_price_id, // Use Stripe Price ID here!
        internalId: plan.id, // Keep internal ID separately
        name: plan.name,
        price: String(plan.price), // Ensure price is a string
        currency: 'CHF', // Hardcoded currency, adjust if dynamic
        features: featuresArray,
        // Use internal plan ID for specific logic like CTA or popular status
        cta: plan.id === 'enterprise' ? 'Contact Us' : 'Subscribe Now',
        popular: plan.id === 'business' 
      };
    }).filter(plan => plan !== null) as PlanForFrontend[]; // Filter out any null entries
    
    return NextResponse.json(formattedPlans);
  } catch (error: any) {
    logger.error(`Error fetching/formatting subscription plans: ${error.message}`);
    // Don't use console.error if logger is available
    return NextResponse.json(
      { error: 'Internal server error fetching plans' },
      { status: 500 }
    );
  }
} 