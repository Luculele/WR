import { NextRequest, NextResponse } from 'next/server';
import { authenticateUser } from '@/services/userService';
import jwt from 'jsonwebtoken';
import { logger } from '@/utils/logger';
import { executeQuery } from '@/utils/db';
import { updateDeviceInfo } from '@/utils/auth';

// Secret key for JWT - should be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key';

export async function POST(request: NextRequest) {
  try {
    const { email, password, deviceInfo } = await request.json();

    if (!email || !password || !deviceInfo?.deviceId) {
      return NextResponse.json(
        { error: 'Email, password and device information are required' },
        { status: 400 }
      );
    }

    try {
      const user = await authenticateUser(email, password, deviceInfo);

      if (!user) {
        return NextResponse.json(
          { error: 'Invalid email or password' },
          { status: 401 }
        );
      }

      // Generate JWT token with device ID
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          name: user.name,
          subscription: user.subscription,
          deviceId: deviceInfo.deviceId,
          is_admin: user.is_admin
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      // Update device info and session token in database
      await executeQuery(
        'UPDATE users SET session_token = ?, last_login = CURRENT_TIMESTAMP WHERE id = ?',
        [token, user.id]
      );

      // Update device information
      await updateDeviceInfo(user.id, deviceInfo);

      return NextResponse.json({
        user: {
          email: user.email,
          name: user.name,
          subscription: user.subscription,
          profileImage: user.profileImage,
          phone: user.phone,
          is_admin: user.is_admin
        },
        token
      });
    } catch (authError: any) {
      if (authError.message === 'EMAIL_NOT_VERIFIED') {
        logger.warn(`Login attempt with unverified email: ${email}`);
        return NextResponse.json(
          { 
            error: 'Your email address has not been verified',
            code: 'EMAIL_NOT_VERIFIED',
            email
          },
          { status: 403 }
        );
      }
      
      if (authError.message === 'USER_ALREADY_LOGGED_IN') {
        logger.warn(`Login attempt while user is already logged in: ${email}`);
        return NextResponse.json(
          { 
            error: 'This account is already logged in on another device',
            code: 'USER_ALREADY_LOGGED_IN'
          },
          { status: 403 }
        );
      }
      
      // Re-throw other errors
      throw authError;
    }
  } catch (error) {
    logger.error(`Authentication error: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 