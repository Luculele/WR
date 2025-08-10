import { NextRequest, NextResponse } from 'next/server';
import { validateEmailVerificationToken, markEmailVerificationTokenAsUsed } from '@/services/tokenService';
import { executeQuery } from '@/utils/db';
import { logger } from '@/utils/logger';

/**
 * Verify email API endpoint
 * POST /api/email/verify
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const data = await request.json();
    const { token } = data;
    
    if (!token) {
      logger.error('Email verification failed: Missing token');
      return NextResponse.json(
        { success: false, message: 'Verification token is required' },
        { status: 400 }
      );
    }
    
    // Validate token
    const validation = await validateEmailVerificationToken(token);
    
    if (!validation.valid || !validation.userId) {
      logger.error(`Email verification failed: ${validation.error}`);
      return NextResponse.json(
        { success: false, message: validation.error || 'Invalid verification token' },
        { status: 400 }
      );
    }
    
    // Update user's verification status
    await executeQuery(
      'UPDATE users SET is_verified = 1 WHERE id = ?',
      [validation.userId]
    );
    
    // Mark token as used
    await markEmailVerificationTokenAsUsed(token);
    
    logger.info(`Email verified successfully for user ID: ${validation.userId}`);
    
    return NextResponse.json({ 
      success: true, 
      message: 'Email verified successfully' 
    });
  } catch (error: any) {
    logger.error(`Error in email verification API: ${error.message}`);
    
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