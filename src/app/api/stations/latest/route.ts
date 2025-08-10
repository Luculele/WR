import { NextRequest, NextResponse } from 'next/server';
import { getLatestStationData, hasStationAccess } from '@/services/weatherStationService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Set runtime to nodejs to ensure database operations run on the server
export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const stationId = searchParams.get('stationId');
    
    if (!stationId) {
      return NextResponse.json({ error: 'Station ID is required' }, { status: 400 });
    }
    
    // Get the authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = req.headers.get('x-device-id');
    logger.info(`Received token for latest station data request`);
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for latest station data request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    try {
      // Verify token with device ID
      const decoded = await verifyJwtToken(token, deviceId);
      
      if (!decoded) {
        logger.warn('Invalid token or device ID for latest station data request');
        return NextResponse.json(
          { error: 'Invalid or expired authentication' },
          { status: 401 }
        );
      }
      logger.info(`Verified JWT token for user ID: ${decoded.id}`);
      
      // Check if user has access to this station
      const hasAccess = await hasStationAccess(
        decoded.id,
        stationId,
        decoded.subscription
      );
      
      if (!hasAccess) {
        logger.warn(`User ${decoded.id} attempted to access unauthorized station ${stationId}`);
        return NextResponse.json(
          { error: 'You do not have access to this station' },
          { status: 403 }
        );
      }
      
      // Get latest data for the station
      const latestData = await getLatestStationData(stationId);
      if (!latestData) {
        logger.warn(`No data found for station ${stationId}`);
        return NextResponse.json(
          { error: 'No data available for this station' },
          { status: 404 }
        );
      }
      
      return NextResponse.json(latestData);
    } catch (err: any) {
      logger.error(`Token verification error: ${err.message}`);
      return NextResponse.json(
        { error: 'Invalid or expired authentication' },
        { status: 401 }
      );
    }
  } catch (error: any) {
    logger.error(`Error in latest station data API route: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json({ error: 'Failed to fetch latest data' }, { status: 500 });
  }
} 