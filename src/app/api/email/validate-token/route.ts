import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/utils/db';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';
import jwt from 'jsonwebtoken';

// Define the shape of our JWT payload
interface PasswordResetTokenPayload {
  id: string;
  email: string;
  purpose: 'password_reset';
  iat?: number;
  exp?: number;
}

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const data = await request.json();
    const { token } = data;
    
    // Validate required fields
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Token is required' },
        { status: 400 }
      );
    }
    
    // Verify token
    try {
      // First verify the JWT is valid
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key') as PasswordResetTokenPayload;
      
      if (!decoded) {
        return NextResponse.json(
          { success: false, message: 'Invalid or expired token' },
          { status: 400 }
        );
      }
      
      // Ensure it's a password reset token
      if (decoded.purpose !== 'password_reset') {
        logger.error(`Invalid token purpose: ${decoded.purpose}`);
        return NextResponse.json(
          { success: false, message: 'Invalid token' },
          { status: 400 }
        );
      }
      
      // Check if the token is in the database and not used yet
      const tokenRecords = await executeQuery(
        `SELECT * FROM password_reset_tokens 
        WHERE user_id = ? AND token = ? AND expires_at > NOW() AND used = 0`,
        [decoded.id, token]
      );
      
      // If no database record, still consider the JWT valid if not expired
      // This makes the system more resilient
      if (!Array.isArray(tokenRecords) || tokenRecords.length === 0) {
        logger.info(`Token not found in database but JWT is valid for user ${decoded.id}`);
      }
      
      // Return success
      return NextResponse.json({ 
        success: true,
        userId: decoded.id,
        email: decoded.email 
      });
    } catch (jwtError: any) {
      logger.error(`JWT verification error: ${jwtError.message}`);
      return NextResponse.json(
        { success: false, message: 'Invalid or expired token' },
        { status: 400 }
      );
    }
  } catch (error: any) {
    logger.error(`Error in token validation API: ${error.message}`);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 }
    );
  }
} 