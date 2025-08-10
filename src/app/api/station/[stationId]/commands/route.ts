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

    // Get station commands
    const results = await executeQuery<any[]>(
      'SELECT commands FROM station_firmware_commands WHERE station_id = ?',
      [stationId]
    );

    if (!results || results.length === 0) {
      return NextResponse.json({ commands: null });
    }

    return NextResponse.json({ commands: results[0].commands });
  } catch (error: any) {
    logger.error(`Error getting station commands: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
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

    const { commands } = await request.json();

    if (!commands) {
      return NextResponse.json(
        { error: 'Commands object is required' },
        { status: 400 }
      );
    }

    // Validate JSON structure
    try {
      JSON.stringify(commands);
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid JSON structure' },
        { status: 400 }
      );
    }

    // Update or insert station commands
    await executeQuery(
      `INSERT INTO station_firmware_commands 
       (station_id, commands, last_updated) 
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE 
       commands = ?,
       last_updated = CURRENT_TIMESTAMP`,
      [stationId, JSON.stringify(commands), JSON.stringify(commands)]
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error(`Error updating station commands: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 