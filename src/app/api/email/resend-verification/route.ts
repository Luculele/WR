import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/utils/db';
import { createEmailVerificationToken } from '@/services/tokenService';
import { sendVerificationEmail } from '@/services/emailService';
import { logger } from '@/utils/logger';

/**
 * Resend verification email API endpoint
 * POST /api/email/resend-verification
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const data = await request.json();
    const { email } = data;
    
    if (!email) {
      logger.error('Resend verification failed: Missing email');
      return NextResponse.json(
        { success: false, message: 'Email is required' },
        { status: 400 }
      );
    }
    
    // Find user by email
    const users = await executeQuery<any[]>(
      'SELECT id, name, is_verified FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    
    if (!users || users.length === 0) {
      logger.error(`Resend verification failed: User not found for email ${email}`);
      return NextResponse.json(
        { success: false, message: 'No user found with this email address' },
        { status: 404 }
      );
    }
    
    const user = users[0];
    
    // Check if user is already verified
    if (user.is_verified) {
      logger.info(`Resend verification skipped: User ${user.id} already verified`);
      return NextResponse.json(
        { success: false, message: 'Email is already verified' },
        { status: 400 }
      );
    }
    
    // Create new verification token
    const tokenResult = await createEmailVerificationToken(user.id);
    
    if (!tokenResult.success) {
      logger.error(`Failed to create verification token: ${tokenResult.error}`);
      return NextResponse.json(
        { success: false, message: 'Failed to create verification token' },
        { status: 500 }
      );
    }
    
    // Send verification email
    const emailResult = await sendVerificationEmail(
      email,
      tokenResult.token,
      user.name
    );
    
    if (!emailResult.success) {
      logger.error(`Failed to send verification email: ${emailResult.error}`);
      return NextResponse.json(
        { success: false, message: 'Failed to send verification email' },
        { status: 500 }
      );
    }
    
    logger.info(`Verification email resent to ${email}`);
    
    return NextResponse.json({ 
      success: true, 
      message: 'Verification email sent' 
    });
  } catch (error: any) {
    logger.error(`Error in resend verification API: ${error.message}`);
    
    return NextResponse.json(
      { 
        success: false, 
        message: 'Server error', 
        details: error.message 
      },
      { status: 500 }
    );
  }
} 