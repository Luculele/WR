import { NextRequest, NextResponse } from 'next/server';
import { verifyJwtToken } from '@/utils/auth';
import { getFirmwareContent } from '@/services/firmwareService';
import { logger } from '@/utils/logger';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // Verify admin access
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    
    const decoded = await verifyJwtToken(token, deviceId || undefined);
    if (!decoded || !decoded.is_admin) {
      return NextResponse.json({ error: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    // Await the params object
    const { id } = await context.params;

    const firmwareId = parseInt(id);
    if (isNaN(firmwareId)) {
      return NextResponse.json({ error: 'Invalid firmware ID' }, { status: 400 });
    }

    const content = await getFirmwareContent(firmwareId);
    if (!content) {
      return NextResponse.json({ error: 'Firmware not found' }, { status: 404 });
    }

    // Return the content with appropriate headers for text display
    return new NextResponse(content, {
      headers: {
        'Content-Type': 'text/plain',
        'Content-Disposition': 'inline'
      }
    });
  } catch (error: any) {
    logger.error(`Error getting firmware content: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 