import { NextRequest, NextResponse } from 'next/server';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';
import { executeQuery } from '@/utils/db';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ stationId: string }> }
) {
  try {
    const { stationId } = await context.params;
    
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

    // Get the last 100 logs for the station
    const results = await executeQuery<any[]>(
      `SELECT timestamp, log_type, log_data 
       FROM station_logs 
       WHERE station_id = ? 
       ORDER BY timestamp DESC 
       LIMIT 100`,
      [stationId]
    );

    return NextResponse.json(results);
  } catch (error: any) {
    logger.error(`Error getting station logs: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Add DELETE handler
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ stationId: string }> }
) {
  try {
    const { stationId } = await context.params;
    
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

    // Delete logs for the station
    await executeQuery(
      `DELETE FROM station_logs WHERE station_id = ?`,
      [stationId]
    );

    logger.info(`Cleared logs for station ${stationId}`);
    return new Response(null, { status: 204 }); // No Content success status

  } catch (error: any) {
    logger.error(`Error clearing station logs: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 