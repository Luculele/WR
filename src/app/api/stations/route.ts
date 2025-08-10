import { NextRequest, NextResponse } from 'next/server';
import { getAllWeatherStations, getLimitedWeatherStations } from '@/services/weatherStationService';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Set runtime to nodejs to ensure database operations run on the server
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No token, return limited data
      const stations = await getLimitedWeatherStations(1);
      return NextResponse.json(stations);
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    
    // Require device ID
    if (!deviceId) {
      logger.warn('Missing device ID for stations request');
      // Return limited data for backwards compatibility during transition
      const stations = await getLimitedWeatherStations(1);
      return NextResponse.json(stations);
    }
    
    try {
      // Verify token with device ID
      const decoded = await verifyJwtToken(token, deviceId);
      
      if (!decoded) {
        // Invalid token, return limited data
        logger.warn('Invalid token or device ID for stations request');
        const stations = await getLimitedWeatherStations(1);
        return NextResponse.json(stations);
      }

      // Get stations based on user's subscription and regions
      const stations = await getAllWeatherStations(decoded.id, decoded.subscription);
      
      // Debug: Check for duplicate stations
      const stationMap = new Map<string, boolean>();
      const duplicates: string[] = [];
      
      stations.forEach(station => {
        if (stationMap.has(station.id)) {
          duplicates.push(station.id);
        } else {
          stationMap.set(station.id, true);
        }
      });
      
      if (duplicates.length > 0) {
        logger.warn(`Found ${duplicates.length} duplicate station IDs: ${duplicates.join(', ')}`);
      }
      
      return NextResponse.json(stations);
      
    } catch (err: any) {
      logger.error(`Token verification error: ${err.message}`);
      // Invalid token, return limited data
      const stations = await getLimitedWeatherStations(1);
      return NextResponse.json(stations);
    }
  } catch (error: any) {
    logger.error(`Error fetching stations: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 