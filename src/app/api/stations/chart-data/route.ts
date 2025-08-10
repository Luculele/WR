import { NextRequest, NextResponse } from 'next/server';
import { getDashboardChartData, hasStationAccess } from '@/services/weatherStationService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Set runtime to nodejs to ensure database operations run on the server
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const stationId = searchParams.get('stationId');
    
    if (!stationId) {
      return NextResponse.json({ error: 'Station ID is required' }, { status: 400 });
    }
    
    // Get the authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No token, return error - chart data is for paid users only
      return NextResponse.json(
        { error: 'Premium feature requires authentication' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = req.headers.get('x-device-id');
    
    if (!deviceId) {
      logger.warn('Missing device ID for chart data request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    try {
      // Verify token with device ID
      const decoded = await verifyJwtToken(token, deviceId);
      
      if (!decoded) {
        // Invalid token or device ID
        logger.warn('Invalid token or device ID for chart data request');
        return NextResponse.json(
          { error: 'Invalid or expired authentication' },
          { status: 401 }
        );
      }
      
      // Free users cannot access chart data (except for demo station)
      if (decoded.subscription === 'none' && stationId !== 'ws-000') {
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
        return NextResponse.json(
          { error: 'You do not have access to this station' },
          { status: 403 }
        );
      }
      
      // User has access, return chart data
      const chartData = await getDashboardChartData(stationId);
      return NextResponse.json(chartData);
    } catch (err) {
      // Invalid token
      logger.error(`Error verifying token for chart data: ${err}`);
      return NextResponse.json(
        { error: 'Invalid or expired authentication' },
        { status: 401 }
      );
    }
  } catch (error) {
    console.error('Error in chart-data API route:', error);
    return NextResponse.json({ error: 'Failed to fetch chart data' }, { status: 500 });
  }
} 