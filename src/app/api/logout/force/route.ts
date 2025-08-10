import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/utils/db';
import { logger } from '@/utils/logger';

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const data = await request.json();
    const { email, deviceId } = data;
    
    if (!email || !deviceId) {
      return NextResponse.json(
        { error: 'Email and device information are required' },
        { status: 400 }
      );
    }
    
    // Find user by email
    const users = await executeQuery<any[]>(
      'SELECT id, device_id FROM users WHERE email = ?',
      [email]
    );
    
    if (!Array.isArray(users) || users.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    const user = users[0];
    
    // Clear session token and device info for this user
    await executeQuery(
      'UPDATE users SET session_token = NULL, device_id = NULL, device_info = NULL WHERE id = ?',
      [user.id]
    );
    
    logger.info(`Force logged out user: ${email} (ID: ${user.id})`);
    
    return NextResponse.json({
      success: true,
      message: 'User force logged out successfully'
    });
  } catch (error) {
    logger.error(`Error during force logout: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 