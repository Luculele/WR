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

    // Get station status, properties and firmware information
    const stationResults = await executeQuery<any[]>(
      `SELECT ws.id, ws.status, ws.current_station_properties, ws.firmware_id, sfb.version as firmware_version, sfb.name as firmware_name
       FROM weather_stations ws
       LEFT JOIN station_firmware_binaries sfb ON ws.firmware_id = sfb.id
       WHERE ws.id = ?`,
      [stationId]
    );

    if (!stationResults || stationResults.length === 0) {
      return NextResponse.json({ error: 'Station not found' }, { status: 404 });
    }

    const station = stationResults[0];

    // Get current commands
    const commandResults = await executeQuery<any[]>(
      'SELECT commands FROM station_firmware_commands WHERE station_id = ?',
      [stationId]
    );

    const commands = commandResults && commandResults.length > 0 
      ? commandResults[0].commands 
      : null;

    // Compare current properties with commands to detect pending changes
    const hasPendingChanges = commands && station.current_station_properties
      ? JSON.stringify(station.current_station_properties) !== JSON.stringify(commands)
      : false;

    return NextResponse.json({
      station_id: stationId,
      status: station.status,
      firmware_id: station.firmware_id,
      firmware_version: station.firmware_version,
      firmware_name: station.firmware_name,
      current_properties: station.current_station_properties,
      commands: commands,
      has_pending_changes: hasPendingChanges
    });
  } catch (error: any) {
    logger.error(`Error getting station status: ${error.message}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 