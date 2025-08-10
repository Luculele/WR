import { NextRequest, NextResponse } from 'next/server';
import { updateUserPassword } from '@/services/userService';
import { verifyJwtToken } from '@/utils/auth';

// Secret key for JWT - should be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key';

// Simple logger for this file
const logger = {
  error: (message: string) => {
    console.error(`[ERROR] ${new Date().toISOString()} - ${message}`);
  },
  info: (message: string) => {
    console.log(`[INFO] ${new Date().toISOString()} - ${message}`);
  }
};

// Using the existing JWT structure throughout the app
interface TokenPayload {
  id: number;  // The JWT uses 'id' throughout the app
  email: string;
  name: string;
  subscription: string;
  iat?: number;
  exp?: number;
}

export async function PUT(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { success: false, message: 'Authentication required' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    logger.info(`Received token for password change`);
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId || undefined);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired token' },
        { status: 401 }
      );
    }
    logger.info(`Verified JWT token for user ID: ${decoded.id}`);
    
    // Parse request body
    const data = await request.json();
    const { currentPassword, newPassword } = data;
    
    // Use id from the verified token
    const userId = decoded.id;

    // Validate required fields
    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, message: 'Current password and new password are required' },
        { status: 400 }
      );
    }

    // Validate password strength
    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, message: 'New password must be at least 8 characters long' },
        { status: 400 }
      );
    }
    
    if (!userId) {
      logger.error(`User ID not found in JWT payload`);
      return NextResponse.json(
        { success: false, message: 'Invalid user identification in token' },
        { status: 400 }
      );
    }

    // Update user password
    const result = await updateUserPassword(Number(userId), currentPassword, newPassword);

    if (!result.success) {
      logger.error(`Password update failed: ${result.error}`);
      return NextResponse.json(
        { success: false, message: result.error || 'Failed to update password' },
        { status: 400 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Password updated successfully'
    });
  } catch (error: any) {
    logger.error(`Error in password update API: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
} 