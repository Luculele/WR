import { NextRequest, NextResponse } from 'next/server';
import { uploadFirmware } from '@/services/firmwareService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const token = request.headers.get('authorization')?.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');

    if (!token || !deviceId) {
      return NextResponse.json({ error: 'Missing authentication credentials' }, { status: 401 });
    }

    const payload = await verifyJwtToken(token, deviceId);
    if (!payload || !payload.is_admin) {
      return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const version = formData.get('version') as string;
    const name = formData.get('name') as string;
    const isCompiled = formData.get('isCompiled') === 'true';

    if (!file || !version || !name) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Check file extension
    if (isCompiled && !file.name.toLowerCase().endsWith('.bin')) {
      return NextResponse.json({ error: 'Compiled binary must be a .bin file' }, { status: 400 });
    }

    if (!isCompiled && !file.name.toLowerCase().endsWith('.ino')) {
      return NextResponse.json({ error: 'Source code must be a .ino file' }, { status: 400 });
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload firmware
    const result = await uploadFirmware(version, name, buffer, isCompiled);

    return NextResponse.json({ 
      success: true, 
      firmware: result,
      message: isCompiled 
        ? 'Firmware binary uploaded successfully' 
        : 'Firmware source code uploaded and compiled successfully'
    });
  } catch (error: any) {
    logger.error(`Error uploading firmware: ${error.message}`);
    
    // Handle specific error cases
    if (error.message.includes('Failed to compile firmware')) {
      return NextResponse.json(
        { error: 'Failed to compile firmware. Please check the source code and try again.' },
        { status: 422 }
      );
    }
    
    return NextResponse.json(
      { error: error.message || 'Failed to upload firmware' },
      { status: error.message?.includes('already exists') ? 409 : 500 }
    );
  }
} 