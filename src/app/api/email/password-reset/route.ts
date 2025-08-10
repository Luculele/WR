import { NextRequest, NextResponse } from 'next/server';
import { sendPasswordResetEmail } from '@/services/emailService';
import { executeQuery } from '@/utils/db';
import jwt from 'jsonwebtoken';
import { logger } from '@/utils/logger';

// Secret key for JWT - should be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key';

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const data = await request.json();
    const { email } = data;
    
    // Validate required fields
    if (!email) {
      return NextResponse.json(
        { success: false, message: 'Email is required' },
        { status: 400 }
      );
    }
    
    // Find user by email
    const users = await executeQuery(
      'SELECT id, name, email FROM users WHERE email = ?',
      [email]
    );
    
    // If user not found, still return success to prevent email enumeration
    if (!Array.isArray(users) || users.length === 0) {
      logger.info(`Password reset requested for non-existent email: ${email}`);
      return NextResponse.json({ 
        success: true, 
        message: 'If an account with that email exists, we have sent a password reset link'
      });
    }
    
    const user = users[0];
    
    // Generate reset token (expires in 1 hour)
    const resetToken = jwt.sign(
      { 
        id: user.id,
        email: user.email,
        purpose: 'password_reset'
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    // Store the token in the password_reset_tokens table (if needed)
    // This is optional but adds an extra layer of security
    try {
      await executeQuery(
        `INSERT INTO password_reset_tokens (
          user_id, 
          token, 
          expires_at
        ) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))`,
        [user.id, resetToken]
      );
    } catch (dbError: any) {
      logger.error(`Error storing password reset token: ${dbError.message}`);
      // Continue anyway as we can still use the JWT
    }
    
    // Send the password reset email
    const result = await sendPasswordResetEmail(
      user.email, 
      resetToken,
      user.name
    );
    
    if (!result.success) {
      logger.error(`Failed to send password reset email to ${user.email}: ${result.error}`);
      return NextResponse.json(
        { success: false, message: 'Failed to send password reset email' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'If an account with that email exists, we have sent a password reset link'
    });
  } catch (error: any) {
    logger.error(`Error in password reset API: ${error.message}`);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
} 