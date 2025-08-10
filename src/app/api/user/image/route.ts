import { NextRequest, NextResponse } from 'next/server';
import { updateUserProfileImage } from '@/services/userService';
import { verifyJwtToken } from '@/utils/auth';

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

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId || undefined);
    
    if (!decoded) {
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }

    // Parse request body
    const { imageData, imageType } = await request.json();
    
    if (!imageData) {
      return NextResponse.json(
        { error: 'Image data is required' },
        { status: 400 }
      );
    }

    // Update profile image
    const result = await updateUserProfileImage(decoded.id, imageData, imageType);
    
    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to update profile image' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      success: true,
      message: 'Profile image updated successfully',
      profileImage: imageData
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 