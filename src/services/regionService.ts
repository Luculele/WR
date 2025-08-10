import { executeQuery } from '../utils/db';

export interface Region {
  id: string;
  name: string;
  description: string | null;
  stations: Array<{
    id: string;
    name: string;
    location: string;
  }>;
  isAdded?: boolean; // Whether the region is added to current user's account
}

/**
 * Get all available regions with their stations
 */
export async function getAllRegions(): Promise<Region[]> {
  try {
    const regionsQuery = `
      SELECT r.id, r.name, r.description
      FROM regions r
      ORDER BY r.name ASC
    `;
    
    const regions = await executeQuery<any[]>(regionsQuery);
    
    // Get stations for each region
    const result: Region[] = [];
    
    for (const region of regions) {
      const stationsQuery = `
        SELECT ws.id, ws.name, ws.location
        FROM weather_stations ws
        INNER JOIN region_stations rs ON ws.id = rs.station_id
        WHERE rs.region_id = ?
        ORDER BY ws.name ASC
      `;
      
      const stations = await executeQuery<any[]>(stationsQuery, [region.id]);
      
      result.push({
        id: region.id,
        name: region.name,
        description: region.description,
        stations: stations.map(s => ({
          id: s.id,
          name: s.name,
          location: s.location
        }))
      });
    }
    
    return result;
  } catch (error) {
    console.error('Error fetching regions:', error);
    return [];
  }
}

/**
 * Get regions that a user has added to their account
 */
export async function getUserRegions(userId: number): Promise<string[]> {
  try {
    const query = `
      SELECT region_id
      FROM user_regions
      WHERE user_id = ?
    `;
    
    const results = await executeQuery<{region_id: string}[]>(query, [userId]);
    return results.map(result => result.region_id);
  } catch (error) {
    console.error('Error fetching user regions:', error);
    return [];
  }
}

/**
 * Add a region to a user's account
 */
export async function addRegionToUser(userId: number, regionId: string): Promise<boolean> {
  try {
    const insertQuery = `
      INSERT INTO user_regions (user_id, region_id)
      VALUES (?, ?)
    `;
    
    await executeQuery(insertQuery, [userId, regionId]);
    return true;
  } catch (error) {
    console.error('Error adding region to user:', error);
    return false;
  }
}

/**
 * Get the maximum number of regions allowed for a subscription plan
 */
export async function getMaxRegionsForPlan(planId: string): Promise<number> {
  try {
    const query = `
      SELECT max_regions
      FROM subscription_plans
      WHERE id = ?
    `;
    
    const results = await executeQuery<{max_regions: number}[]>(query, [planId]);
    
    if (results.length === 0) {
      return 0;
    }
    
    return results[0].max_regions;
  } catch (error) {
    console.error('Error getting max regions for plan:', error);
    return 0;
  }
}

/**
 * Check if a user can add more regions based on their subscription
 */
export async function canUserAddMoreRegions(userId: number, subscription: string): Promise<boolean> {
  try {
    // For free users, always return false
    if (subscription === 'none') {
      return false;
    }
    
    // Enterprise users have unlimited regions
    if (subscription === 'enterprise') {
      return true;
    }
    
    // Get the max regions for the subscription plan
    const maxRegions = await getMaxRegionsForPlan(subscription);
    
    // Count how many regions the user currently has
    const currentRegionsQuery = `
      SELECT COUNT(*) as count
      FROM user_regions
      WHERE user_id = ?
    `;
    
    const countResult = await executeQuery<{count: number}[]>(currentRegionsQuery, [userId]);
    const currentCount = countResult[0].count;
    
    return currentCount < maxRegions;
  } catch (error) {
    console.error('Error checking if user can add more regions:', error);
    return false;
  }
}