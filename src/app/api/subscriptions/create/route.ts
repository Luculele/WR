import { NextRequest, NextResponse } from 'next/server';
import { createSubscription } from '@/services/subscriptionService';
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
    logger.info(`Received token for subscription creation`);
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for subscription creation request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId);
    
    if (!decoded) {
      logger.warn('Invalid token or device ID for subscription creation request');
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }

    // Parse request body
    const { planId } = await request.json();
    
    if (!planId) {
      return NextResponse.json(
        { error: 'Plan ID is required' },
        { status: 400 }
      );
    }

    // Set subscription period (1 month by default)
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);
    
    // Create subscription
    const subscriptionId = await createSubscription({
      userId: decoded.id,
      planId: planId,
      startDate,
      endDate,
      autoRenew: true
    });
    
    if (!subscriptionId) {
      return NextResponse.json(
        { error: 'Failed to create subscription' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      success: true,
      subscriptionId,
      message: 'Subscription created successfully' 
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 