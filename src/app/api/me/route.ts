import { NextRequest, NextResponse } from 'next/server';
import { getUserById } from '@/services/userService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Secret key for JWT - should be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key';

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
    
    try {
      // Verify token with device ID
      const decoded = await verifyJwtToken(token, deviceId || undefined);
      
      if (!decoded) {
        return NextResponse.json(
          { error: 'Unauthorized - Invalid token or device' },
          { status: 401 }
        );
      }
      
      // Get user details from database
      const user = await getUserById(decoded.id);
      
      if (!user) {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        );
      }
      
      // Return user info without sensitive data
      return NextResponse.json({
        id: user.id,
        email: user.email,
        name: user.name,
        subscription: user.subscription,
        profileImage: user.profileImage,
        phone: user.phone
      });
    } catch (err) {
      logger.error(`Token verification error: ${err}`);
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }
  } catch (error) {
    logger.error(`Error fetching user info: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 