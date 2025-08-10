import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSubscription, getUserSubscriptions } from '@/services/subscriptionService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

export async function GET(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Unauthorized - Missing token' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    logger.info(`Received token for subscription info`);
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for subscription info request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId);
    if (!decoded) {
      logger.warn('Invalid token or device ID for subscription info request');
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }
    logger.info(`Verified JWT token for user ID: ${decoded.id}`);
    
    // Check if we want current subscription or all
    const url = new URL(request.url);
    const all = url.searchParams.get('all') === 'true';
    
    if (all) {
      // Get all subscriptions for the user
      const subscriptions = await getUserSubscriptions(decoded.id);
      return NextResponse.json(subscriptions);
    } else {
      // Get only current active subscription
      const subscription = await getCurrentSubscription(decoded.id);
      return NextResponse.json(subscription || null);
    }
  } catch (error: any) {
    logger.error(`Error fetching subscription info: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 