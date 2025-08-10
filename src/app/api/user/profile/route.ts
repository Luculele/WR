import { NextRequest, NextResponse } from 'next/server';
import { updateUserProfile } from '@/services/userService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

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
    logger.info(`Received token for profile update`);
    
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
    const { name, email, phone } = data;

    // Validate required fields
    if (!name || !email) {
      return NextResponse.json(
        { success: false, message: 'Name and email are required' },
        { status: 400 }
      );
    }

    // Update user profile with user ID from token
    const userId = decoded.id;
    if (!userId) {
      logger.error(`User ID not found in JWT payload`);
      return NextResponse.json(
        { success: false, message: 'Invalid user identification in token' },
        { status: 400 }
      );
    }

    const result = await updateUserProfile(Number(userId), {
      name,
      email,
      phone
    });

    if (!result.success) {
      logger.error(`Profile update failed: ${result.error}`);
      return NextResponse.json(
        { success: false, message: result.error || 'Failed to update profile' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, message: 'Profile updated successfully' });
  } catch (error: any) {
    logger.error(`Error in profile update API: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
} 