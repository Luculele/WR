import { NextRequest, NextResponse } from 'next/server';
import { registerUser } from '@/services/userService';
import { sendVerificationEmail } from '@/services/emailService';
import { createEmailVerificationToken } from '@/services/tokenService';
import { logger } from '@/utils/logger';

export async function POST(request: NextRequest) {
  try {
    // Log the registration attempt
    logger.info('Registration API called');
    
    // Parse request body
    const data = await request.json();
    const { name, email, password } = data;
    logger.info(`Registration attempt for email: ${email}`);

    // Validate required fields
    if (!name || !email || !password) {
      logger.error('Registration validation failed: Missing required fields');
      return NextResponse.json(
        { success: false, message: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    // Validate password strength
    if (password.length < 8) {
      logger.error('Registration validation failed: Password too short');
      return NextResponse.json(
        { success: false, message: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    // Register user - will create with 'none' subscription by default
    logger.info('Calling registerUser service');
    const result = await registerUser({
      name,
      email,
      password
    });

    if (!result.success) {
      logger.error(`Registration failed: ${result.error}`);
      return NextResponse.json(
        { success: false, message: result.error || 'Failed to register user' },
        { status: 400 }
      );
    }

    // Create verification token
    const userId = result.userId;
    if (!userId) {
      logger.error('User ID not returned from registration');
      return NextResponse.json(
        { success: false, message: 'Registration error: User ID not found' },
        { status: 500 }
      );
    }
    
    const tokenResult = await createEmailVerificationToken(userId);
    
    if (!tokenResult.success) {
      logger.error(`Failed to create verification token: ${tokenResult.error}`);
      // Continue with registration but note the error
    } else {
      // Send verification email
      try {
        logger.info(`Sending verification email to ${email}`);
        await sendVerificationEmail(email, tokenResult.token, name);
      } catch (emailError: any) {
        logger.error(`Error sending verification email: ${emailError.message}`);
        // Don't fail registration if email fails to send
      }
    }

    logger.info(`User registered successfully with ID: ${result.userId}`);
    return NextResponse.json({ 
      success: true, 
      message: 'User registered successfully. Please check your email to verify your account.',
      requiresVerification: true
    });
  } catch (error: any) {
    logger.error(`Error in registration API: ${error.message}`);
    if (error.stack) {
      logger.error(`Stack trace: ${error.stack}`);
    }
    
    // Return detailed error message for debugging
    return NextResponse.json(
      { 
        success: false, 
        message: 'Server error', 
        details: error.message,
        stack: process.env.NODE_ENV !== 'production' ? error.stack : undefined
      },
      { status: 500 }
    );
  }
} 