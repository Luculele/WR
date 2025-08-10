import { NextRequest, NextResponse } from 'next/server';
import { getTimeSeriesData, hasStationAccess } from '@/services/weatherStationService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Set runtime to nodejs to ensure database operations run on the server
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const stationId = searchParams.get('stationId');
    const sensorType = searchParams.get('sensorType');
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');
    
    // Validate required parameters
    if (!stationId || !sensorType || !startDateStr || !endDateStr) {
      logger.warn(`Missing required parameters: stationId=${stationId}, sensorType=${sensorType}, startDate=${startDateStr}, endDate=${endDateStr}`);
      return NextResponse.json({ 
        error: 'Missing required parameters: stationId, sensorType, startDate, endDate' 
      }, { status: 400 });
    }
    
    // Parse dates
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    
    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      logger.warn(`Invalid date format: startDate=${startDateStr}, endDate=${endDateStr}`);
      return NextResponse.json({ 
        error: 'Invalid date format. Use ISO format (YYYY-MM-DDTHH:MM:SSZ)' 
      }, { status: 400 });
    }
    
    // Get the authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Premium feature requires authentication' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = req.headers.get('x-device-id');
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for time series data request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    logger.info(`Received token for time series data request`);
    
    try {
      // Verify token with device ID
      const decoded = await verifyJwtToken(token, deviceId);
      
      if (!decoded) {
        logger.warn('Invalid token or device ID for time series data request');
        return NextResponse.json(
          { error: 'Invalid or expired authentication' },
          { status: 401 }
        );
      }
      logger.info(`Verified JWT token for user ID: ${decoded.id}`);
      
      // Free users cannot access time series data (except for demo station)
      if (decoded.subscription === 'none' && stationId !== 'ws-000') {
        logger.warn(`Free user ${decoded.id} attempted to access time series data for station ${stationId}`);
        return NextResponse.json(
          { error: 'Premium feature requires subscription' },
          { status: 403 }
        );
      }
      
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
      
      // Get time series data
      const timeSeriesData = await getTimeSeriesData(
        stationId,
        sensorType,
        startDate,
        endDate
      );
      
      return NextResponse.json(timeSeriesData);
    } catch (err: any) {
      logger.error(`Token verification error: ${err.message}`);
      return NextResponse.json(
        { error: 'Invalid or expired authentication' },
        { status: 401 }
      );
    }
  } catch (error: any) {
    logger.error(`Error in time-series API route: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json({ error: 'Failed to fetch time series data' }, { status: 500 });
  }
} 