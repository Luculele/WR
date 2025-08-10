import { NextRequest, NextResponse } from 'next/server';
import { getFirmwareList } from '@/services/firmwareService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

export async function GET(request: NextRequest) {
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

    const firmwareList = await getFirmwareList();
    return NextResponse.json(firmwareList);
  } catch (error: any) {
    logger.error(`Error fetching firmware list: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 