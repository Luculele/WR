import { NextRequest, NextResponse } from 'next/server';
import { getAllRegions, getUserRegions, addRegionToUser, canUserAddMoreRegions } from '@/services/regionService';
import { verifyJwtToken } from '@/utils/auth';
import { executeQuery } from '@/utils/db';
import { logger } from '@/utils/logger';

// Set runtime to nodejs to ensure database operations run on the server
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    logger.info(`Received token for regions request`);
    
    if (!deviceId) {
      logger.warn('Missing device ID for regions request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId);
    
    if (!decoded) {
      logger.warn('Invalid token or device ID for regions request');
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      );
    }
    logger.info(`Verified JWT token for user ID: ${decoded.id}`);

    // Get all regions
    const regions = await getAllRegions();
    
    // Get regions that user has already added
    const userRegionsIds = await getUserRegions(decoded.id);
    
    // Mark regions that are already added by the user
    const regionsWithAddedStatus = regions.map(region => ({
      ...region,
      isAdded: userRegionsIds.includes(region.id)
    }));

    // Get max regions from subscription plan
    const maxRegionsQuery = `
      SELECT sp.max_regions
      FROM subscription_plans sp
      INNER JOIN user_subscriptions us ON sp.id = us.plan_id
      WHERE us.user_id = ? AND us.status = 'active'
      AND CURRENT_DATE BETWEEN us.start_date AND us.end_date
      ORDER BY us.end_date DESC LIMIT 1
    `;
    
    const maxRegionsResult = await executeQuery<{max_regions: number}[]>(maxRegionsQuery, [decoded.id]);
    const maxRegions = maxRegionsResult.length > 0 ? maxRegionsResult[0].max_regions : 0;
    
    return NextResponse.json({
      regions: regionsWithAddedStatus,
      maxRegions
    });
  } catch (error: any) {
    logger.error(`Error fetching regions: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Extract token and device ID
    const token = authHeader.split(' ')[1];
    const deviceId = request.headers.get('x-device-id');
    logger.info(`Received token for region addition request`);
    
    if (!deviceId) {
      logger.warn('Missing device ID for region addition request');
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 401 }
      );
    }
    
    // Verify token with device ID
    const decoded = await verifyJwtToken(token, deviceId);
    
    if (!decoded) {
      logger.warn('Invalid token or device ID for region addition request');
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      );
    }
    logger.info(`Verified JWT token for user ID: ${decoded.id}`);

    // Parse request body
    const { regionId } = await request.json();
    
    if (!regionId) {
      logger.warn(`Missing regionId in request body`);
      return NextResponse.json(
        { error: 'Region ID is required' },
        { status: 400 }
      );
    }

    // Check if user can add more regions
    const canAddMore = await canUserAddMoreRegions(decoded.id, decoded.subscription);
    if (!canAddMore) {
      logger.warn(`User ${decoded.id} attempted to add region ${regionId} but has reached their limit`);
      return NextResponse.json(
        { error: 'You have reached the maximum number of regions allowed by your subscription' },
        { status: 403 }
      );
    }

    // Add region to user
    await addRegionToUser(decoded.id, regionId);
    logger.info(`Added region ${regionId} to user ${decoded.id}`);
    
    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error(`Error adding region: ${error.message}`);
    logger.error(`Stack trace: ${error.stack}`);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 