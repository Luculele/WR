import { NextRequest, NextResponse } from 'next/server';
import { searchStations, updateStationFirmware } from '@/services/firmwareService';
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

    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || '';

    const stations = await searchStations(query);
    return NextResponse.json(stations);
  } catch (error: any) {
    logger.error(`Error searching stations: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

    const { stationIds, firmwareId } = await request.json();

    if (!Array.isArray(stationIds) || !firmwareId) {
      return NextResponse.json(
        { error: 'Station IDs array and firmware ID are required' },
        { status: 400 }
      );
    }

    const result = await updateStationFirmware(stationIds, firmwareId);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to update station firmware' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error(`Error updating station firmware: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 