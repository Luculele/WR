import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/utils/db';
import { logger } from '@/utils/logger';
import { getUserIdFromToken } from '@/utils/auth';

export async function POST(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Unauthorized - Missing token' },
        { status: 401 }
      );
    }

    // Extract token
    const token = authHeader.split(' ')[1];
    
    // Get user ID from token
    const userId = getUserIdFromToken(token);
    
    if (!userId) {
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      );
    }
    
    // Clear both session token and device ID in database
    await executeQuery(
      'UPDATE users SET session_token = NULL, device_id = NULL, device_info = NULL WHERE id = ?',
      [userId]
    );
    
    logger.info(`User logged out: ${userId}`);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error(`Logout error: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 