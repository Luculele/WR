import { NextRequest, NextResponse } from 'next/server';
import { cancelSubscription, getCurrentSubscription } from '@/services/subscriptionService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Secret key for JWT - should be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key';

export async function POST(request: NextRequest) {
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
    logger.info(`Received token for subscription cancellation`);
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for subscription cancellation request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId);
    
    if (!decoded) {
      logger.warn('Invalid token or device ID for subscription cancellation request');
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }
    
    // Get the current active subscription
    const currentSubscription = await getCurrentSubscription(decoded.id);
    
    if (!currentSubscription) {
      return NextResponse.json(
        { error: 'No active subscription found' },
        { status: 404 }
      );
    }
    
    // Cancel the subscription
    const success = await cancelSubscription(currentSubscription.id);
    
    if (!success) {
      return NextResponse.json(
        { error: 'Failed to cancel subscription' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      success: true,
      message: 'Subscription canceled successfully' 
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 