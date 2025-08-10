import { NextRequest, NextResponse } from 'next/server';
import { getPredictionData, hasStationAccess } from '@/services/weatherStationService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Set runtime to nodejs to ensure database operations run on the server
export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const stationId = searchParams.get('stationId');
    const sensorType = searchParams.get('sensorType');
    
    // Validate required parameters
    if (!stationId || !sensorType) {
      return NextResponse.json({ 
        error: 'Missing required parameters: stationId, sensorType' 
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
    logger.info(`Received token for predictions request`);
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for predictions request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    try {
      // Verify token with device ID
      const decoded = await verifyJwtToken(token, deviceId);
      
      if (!decoded) {
        logger.warn('Invalid token or device ID for predictions request');
        return NextResponse.json(
          { error: 'Invalid or expired authentication' },
          { status: 401 }
        );
      }
      
      // Free users cannot access prediction data (except for demo station)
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
      
      // Get prediction data
      const predictionData = await getPredictionData(stationId, sensorType);
      return NextResponse.json(predictionData);
    } catch (err) {
      return NextResponse.json(
        { error: 'Invalid or expired authentication' },
        { status: 401 }
      );
    }
  } catch (error) {
    console.error('Error in predictions API route:', error);
    return NextResponse.json({ error: 'Failed to fetch prediction data' }, { status: 500 });
  }
} 