import { NextRequest, NextResponse } from 'next/server';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

export async function POST(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn('Unauthorized request - Missing or invalid token format');
      return NextResponse.json(
        { error: 'Unauthorized - Missing token' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    
    if (!deviceId) {
      logger.warn('Missing device ID for token verification');
      return NextResponse.json(
        { error: 'Unauthorized - Missing device ID' },
        { status: 401 }
      );
    }
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId);
    
    if (!decoded) {
      logger.warn('Invalid token or token does not match current session');
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }
    
    return NextResponse.json({ 
      success: true,
      message: 'Token is valid' 
    });
  } catch (error) {
    logger.error(`Error verifying token: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 