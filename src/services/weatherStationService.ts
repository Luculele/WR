import { executeQuery } from '../utils/db';

// Type definitions for weather station and data
export interface WeatherStation {
  id: string;
  name: string;
  location: string;
  coordinates: [number, number] | null;
  status: 'online' | 'offline' | 'maintenance';
  lastUpdated: string | null; // Timestamp of the last data update
  currentData: StationSensorData | null;
}

export interface StationSensorData {
  atmosphericPressure: number | null;
  airTemperature: number | null;
  altitude: number | null;
  ambientTemperature: number | null;
  humidity: number | null;
  maxWindSpeed: number | null;
  avgWindSpeed: number | null;
  windDirection: number | null;
  rainfall: number | null;
  waterTemperature: number | null;
  batteryVoltage: number | null;
  cameraActive: boolean | null;
}

export interface TimeSeriesDataPoint {
  timestamp: string;
  value: number | null;
}

export interface ChartData {
  labels: string[];
  datasets: {
    [key: string]: (number | null)[];
  };
}

// Database record interfaces
export interface DBWeatherStation {
  id: string;
  name: string;
  location: string;
  coordinates: string; // POINT stored as string
  status: 'online' | 'offline' | 'maintenance';
}

export interface DBStationData {
  id: number;
  station_id: string;
  timestamp: Date;
  atmospheric_pressure: number | null;
  air_temperature: number | null;
  altitude: number | null;
  ambient_temperature: number | null;
  humidity: number | null;
  max_wind_speed: number | null;
  avg_wind_speed: number | null;
  wind_direction: number | null;
  rainfall: number | null;
  water_temperature: number | null;
  battery_voltage: number | null;
  camera_active: boolean | null;
}

export interface DBPredictedStationData {
  id: number;
  station_id: string;
  timestamp: Date;
  creation_timestamp: Date;
  atmospheric_pressure: number | null;
  atmospheric_pressure_top: number | null;
  atmospheric_pressure_bottom: number | null;
  air_temperature: number | null;
  air_temperature_top: number | null;
  air_temperature_bottom: number | null;
  ambient_temperature: number | null;
  ambient_temperature_top: number | null;
  ambient_temperature_bottom: number | null;
  humidity: number | null;
  humidity_top: number | null;
  humidity_bottom: number | null;
  max_wind_speed: number | null;
  max_wind_speed_top: number | null;
  max_wind_speed_bottom: number | null;
  avg_wind_speed: number | null;
  avg_wind_speed_top: number | null;
  avg_wind_speed_bottom: number | null;
  wind_direction: number | null;
  wind_direction_top: number | null;
  wind_direction_bottom: number | null;
  rainfall: number | null;
  rainfall_top: number | null;
  rainfall_bottom: number | null;
  water_temperature: number | null;
  water_temperature_top: number | null;
  water_temperature_bottom: number | null;
  battery_voltage: number | null;
  battery_voltage_top: number | null;
  battery_voltage_bottom: number | null;
}

export interface DBAggregatedStationData {
  id: number;
  station_id: string;
  timestamp: Date;
  atmospheric_pressure: number | null;
  air_temperature: number | null;
  ambient_temperature: number | null;
  humidity: number | null;
  max_wind_speed: number | null;
  avg_wind_speed: number | null;
  wind_direction: number | null;
  rainfall: number | null;
  water_temperature: number | null;
  battery_voltage: number | null;
  sample_count: number | null;
}

// Time constants
const TWO_HOURS = 2 * 60 * 60 * 1000; // 2 hours in milliseconds
const ONE_DAY = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
const SEVEN_DAYS = 7 * ONE_DAY; // 7 days in milliseconds
const THIRTY_DAYS = 30 * ONE_DAY; // 30 days in milliseconds

// Helper function to parse POINT string to coordinates array
function parseCoordinates(pointString: string | null): [number, number] | null {
  if (!pointString) return null;
  
  try {
    // Extract numbers from POINT(x y) format
    const matches = pointString.match(/POINT\(([0-9.-]+)\s+([0-9.-]+)\)/);
    if (!matches) return null;
    
    return [parseFloat(matches[1]), parseFloat(matches[2])];
  } catch (error) {
    console.error('Error parsing coordinates:', error);
    return null;
  }
}

// Helper to check if a station is offline based on timestamp
export function isStationOffline(lastUpdatedStr: string | null): boolean {
  if (!lastUpdatedStr) return true;
  
  const lastUpdated = new Date(lastUpdatedStr);
  const now = new Date();
  
  return now.getTime() - lastUpdated.getTime() > TWO_HOURS;
}

// New function to get stations accessible to a user
export async function getUserAccessibleStations(userId: number): Promise<string[]> {
  try {
    const query = `
      SELECT DISTINCT ws.id
      FROM weather_stations ws
      INNER JOIN region_stations rs ON ws.id = rs.station_id
      INNER JOIN user_regions ur ON rs.region_id = ur.region_id
      WHERE ur.user_id = ?
    `;
    
    const results = await executeQuery<{ id: string }[]>(query, [userId]);
    return results.map(result => result.id);
  } catch (error) {
    console.error('Error getting user accessible stations:', error);
    return [];
  }
}

// Helper function to check if user has access to a station
export async function hasStationAccess(id: number | undefined, stationId: string, subscription: string | undefined): Promise<boolean> {
  try {
    // // console.log('hasStationAccess called with:', { id, stationId, subscription });
    
    // Validate inputs to avoid SQL errors
    if (id === undefined || id === null) {
      // console.log('hasStationAccess: id is undefined or null, denying access');
      return false;
    }
    
    if (!stationId) {
      // console.log('hasStationAccess: stationId is empty, denying access');
      return false;
    }
    
    if (subscription === undefined || subscription === null) {
      // console.log('hasStationAccess: subscription is undefined or null, treating as "none"');
      subscription = 'none';
    }

    // Case 1: Demo station access (ws-000)
    if (stationId === 'ws-000') {
      // console.log('hasStationAccess: requested demo station (ws-000)');
      // Free users always have access to demo station
      if (subscription === 'none') {
        // console.log('hasStationAccess: free user, granting access to demo station');
        return true;
      }
      
      // Check if user has any regions
      try {
        const regionCountQuery = `
          SELECT COUNT(*) as count
          FROM user_regions
          WHERE user_id = ?
        `;
        
        // console.log('hasStationAccess: executing region count query for id:', id);
        const regionCount = await executeQuery<{count: number}[]>(regionCountQuery, [id]);
        // console.log('hasStationAccess: region count result:', regionCount);
        
        const hasRegions = regionCount.length > 0 && regionCount[0].count > 0;
        
        // Paid users without regions have access to demo station
        if (!hasRegions) {
          // console.log('hasStationAccess: paid user with no regions, granting access to demo station');
          return true;
        }
        
        // Paid users with regions lose access to demo station
        // console.log('hasStationAccess: paid user with regions, denying access to demo station');
        return false;
      } catch (error) {
        console.error('Error checking region count:', error);
        // On error, default to allowing access to demo station
        return true;
      }
    }
    
    // Case 2: Free users only have access to demo station
    if (subscription === 'none') {
      // console.log('hasStationAccess: free user accessing non-demo station, denying access');
      return false;
    }
    
    // Check if user has any regions
    try {
      const regionCountQuery = `
        SELECT COUNT(*) as count
        FROM user_regions
        WHERE user_id = ?
      `;
      
      // console.log('hasStationAccess: executing region count query for id:', id);
      const regionCount = await executeQuery<{count: number}[]>(regionCountQuery, [id]);
      // console.log('hasStationAccess: region count result:', regionCount);
      
      const hasRegions = regionCount.length > 0 && regionCount[0].count > 0;
      
      // Case 3: Paid users without regions only have access to demo station
      if (!hasRegions) {
        // console.log('hasStationAccess: paid user with no regions accessing non-demo station, denying access');
        return false;
      }
      
      // Case 4: Paid users with regions - check if they have access through their regions
      const query = `
        SELECT 1
        FROM weather_stations ws
        INNER JOIN region_stations rs ON ws.id = rs.station_id
        INNER JOIN user_regions ur ON rs.region_id = ur.region_id
        WHERE ur.user_id = ? AND ws.id = ?
        LIMIT 1
      `;
      
      // console.log('hasStationAccess: checking station region access for id:', id, 'stationId:', stationId);
      const results = await executeQuery<any[]>(query, [id, stationId]);
      // console.log('hasStationAccess: station access result:', results.length > 0 ? 'access granted' : 'access denied');
      
      return results.length > 0;
    } catch (error) {
      console.error('Error checking station access:', error);
      return false;
    }
  } catch (error) {
    console.error('Error checking station access:', error);
    return false;
  }
}

// Modified getAllWeatherStations to respect region access
export async function getAllWeatherStations(id?: number, subscription?: string): Promise<WeatherStation[]> {
  // console.log('getAllWeatherStations called with:', { id, subscription });
  
  try {
    // If no id provided, return all stations (admin view)
    if (!id || !subscription) {
      // console.log('getAllWeatherStations: No id or subscription provided, returning all stations');
      const allStationsQuery = `
        SELECT 
          ws.*,
          sd.timestamp as last_updated,
          sd.atmospheric_pressure,
          sd.air_temperature,
          sd.altitude,
          sd.ambient_temperature,
          sd.humidity,
          sd.max_wind_speed,
          sd.avg_wind_speed,
          sd.wind_direction,
          sd.rainfall,
          sd.water_temperature,
          sd.battery_voltage,
          sd.camera_active
        FROM weather_stations ws
        LEFT JOIN station_data sd ON ws.id = sd.station_id
        LEFT JOIN (
          SELECT station_id, MAX(timestamp) as max_timestamp
        FROM station_data
        GROUP BY station_id
        ) latest ON sd.station_id = latest.station_id AND sd.timestamp = latest.max_timestamp
      `;
      
      const allStations = await executeQuery<any[]>(allStationsQuery);
      // console.log(`getAllWeatherStations: Found ${allStations.length} stations for admin view`);
      
      // Check for duplicates and log them
      const stationIds = allStations.map(s => s.id);
      const duplicateIds = stationIds.filter((id, index) => stationIds.indexOf(id) !== index);
      if (duplicateIds.length > 0) {
        console.warn(`getAllWeatherStations: Found ${duplicateIds.length} duplicate station IDs in admin view: ${Array.from(new Set(duplicateIds)).join(', ')}`);
      }
      
      return formatStations(allStations);
    }
    
    // Check if user has any regions
    try {
      const regionCountQuery = `
        SELECT COUNT(*) as count
        FROM user_regions
        WHERE user_id = ?
      `;
      
      // console.log('getAllWeatherStations: executing region count query for id:', id);
      const regionCount = await executeQuery<{count: number}[]>(regionCountQuery, [id]);
      // console.log('getAllWeatherStations: region count result:', regionCount);
      
      const hasRegions = regionCount.length > 0 && regionCount[0].count > 0;
      
      // Free users or paid users without regions - return only demo station
      if (subscription === 'none' || !hasRegions) {
        // console.log('getAllWeatherStations: user has no regions or is free, returning demo station');
        const demoStationQuery = `
          SELECT 
            ws.*,
            sd.timestamp as last_updated,
            sd.atmospheric_pressure,
            sd.air_temperature,
            sd.altitude,
            sd.ambient_temperature,
            sd.humidity,
            sd.max_wind_speed,
            sd.avg_wind_speed,
            sd.wind_direction,
            sd.rainfall,
            sd.water_temperature,
            sd.battery_voltage,
            sd.camera_active
          FROM weather_stations ws
          LEFT JOIN (
            SELECT * FROM station_data sd
            WHERE sd.station_id = 'ws-000'
            ORDER BY sd.timestamp DESC
            LIMIT 1
          ) sd ON ws.id = sd.station_id
          WHERE ws.id = 'ws-000'
        `;
        
        const demoStation = await executeQuery<any[]>(demoStationQuery);
        // console.log(`getAllWeatherStations: Retrieved ${demoStation.length} demo station rows`);
        
        const formattedDemoStations = formatStations(demoStation);
        
        // Check for duplicates in demo stations
        const demoIds = formattedDemoStations.map(s => s.id);
        // console.log('getAllWeatherStations: Demo station IDs:', demoIds);
        
        return formattedDemoStations;
      }
      
      // Paid users with regions - return all stations in their regions
      // console.log('getAllWeatherStations: user has regions, returning stations in regions');
      
      // First, let's get the user's regions for debugging
      const userRegionsQuery = `
        SELECT r.id, r.name
        FROM regions r
        INNER JOIN user_regions ur ON r.id = ur.region_id
        WHERE ur.user_id = ?
      `;
      
      const userRegions = await executeQuery<{id: number, name: string}[]>(userRegionsQuery, [id]);
      // console.log(`getAllWeatherStations: User has ${userRegions.length} regions:`, userRegions);
      
      // Now get stations
      const stationQuery = `
        SELECT 
          ws.*,
          sd.timestamp as last_updated,
          sd.atmospheric_pressure,
          sd.air_temperature,
          sd.altitude,
          sd.ambient_temperature,
          sd.humidity,
          sd.max_wind_speed,
          sd.avg_wind_speed,
          sd.wind_direction,
          sd.rainfall,
          sd.water_temperature,
          sd.battery_voltage,
          sd.camera_active,
          rs.region_id
        FROM weather_stations ws
        INNER JOIN region_stations rs ON ws.id = rs.station_id
        INNER JOIN user_regions ur ON rs.region_id = ur.region_id
        LEFT JOIN (
          SELECT sd.* 
          FROM station_data sd
          INNER JOIN (
            SELECT station_id, MAX(timestamp) as latest_time
            FROM station_data
            GROUP BY station_id
          ) latest ON sd.station_id = latest.station_id AND sd.timestamp = latest.latest_time
        ) sd ON ws.id = sd.station_id
        WHERE ur.user_id = ?
        GROUP BY ws.id -- Ensure each station appears only once
      `;
      
      const stations = await executeQuery<any[]>(stationQuery, [id]);
      // console.log(`getAllWeatherStations: Retrieved ${stations.length} stations for user regions`);
      
      // Debug info - Check if any stations are in multiple regions
      const stationToRegionsMap = new Map<string, number[]>();
      stations.forEach(station => {
        if (!stationToRegionsMap.has(station.id)) {
          stationToRegionsMap.set(station.id, []);
        }
        stationToRegionsMap.get(station.id)?.push(station.region_id);
      });
      
      Array.from(stationToRegionsMap.entries()).forEach(([stationId, regionIds]) => {
        if (regionIds.length > 1) {
          // console.log(`Station ${stationId} is in multiple regions:`, regionIds);
        }
      });
      
      // Check if the demo station is already included
      const hasDemoStation = stations.some(s => s.id === 'ws-000');
      // console.log(`getAllWeatherStations: Demo station already in results? ${hasDemoStation}`);
      
      // For paid users with regions, we DO NOT want to add the demo station
      // We'll skip this section entirely since we only want the demo station
      // for free users or users without regions, which is handled in earlier code
      
      const formattedStations = formatStations(stations);
      
      // Check for duplicates in the final result
      const stationIds = formattedStations.map(s => s.id);
      const uniqueIds = Array.from(new Set(stationIds));
      // console.log(`getAllWeatherStations: Returning ${formattedStations.length} stations with ${uniqueIds.length} unique IDs`);
      
      if (uniqueIds.length < formattedStations.length) {
        console.warn('getAllWeatherStations: Duplicate stations detected in final result!');
        const counts = new Map<string, number>();
        stationIds.forEach(id => {
          counts.set(id, (counts.get(id) || 0) + 1);
        });
        
        Array.from(counts.entries()).forEach(([id, count]) => {
          if (count > 1) {
            console.warn(`getAllWeatherStations: Station ID ${id} appears ${count} times`);
          }
        });
      }
      
      return formattedStations;
    } catch (error) {
      console.error('Error fetching regions in getAllWeatherStations:', error);
      // On error, return demo station
      const demoStationQuery = `
        SELECT 
          ws.*,
          sd.timestamp as last_updated,
          sd.atmospheric_pressure,
          sd.air_temperature,
          sd.altitude,
          sd.ambient_temperature,
          sd.humidity,
          sd.max_wind_speed,
          sd.avg_wind_speed,
          sd.wind_direction,
          sd.rainfall,
          sd.water_temperature,
          sd.battery_voltage,
          sd.camera_active
        FROM weather_stations ws
        LEFT JOIN (
          SELECT * FROM station_data sd
          WHERE sd.station_id = 'ws-000'
          ORDER BY sd.timestamp DESC
          LIMIT 1
        ) sd ON ws.id = sd.station_id
        WHERE ws.id = 'ws-000'
      `;
      
      const demoStation = await executeQuery<any[]>(demoStationQuery);
      // console.log(`getAllWeatherStations: Error fallback - Retrieved ${demoStation.length} demo station rows`);
      return formatStations(demoStation);
    }
  } catch (error) {
    console.error('Error fetching weather stations:', error);
    return [];
  }
}

// Helper function to format station data
function formatStations(stations: any[]): WeatherStation[] {
  return stations.map(station => ({
    id: station.id,
    name: station.name,
    location: station.location,
    coordinates: parseCoordinates(station.coordinates),
    status: station.status,
    lastUpdated: station.last_updated,
    currentData: {
      atmosphericPressure: station.atmospheric_pressure,
      airTemperature: station.air_temperature,
      altitude: station.altitude,
      ambientTemperature: station.ambient_temperature,
      humidity: station.humidity,
      maxWindSpeed: station.max_wind_speed,
      avgWindSpeed: station.avg_wind_speed,
      windDirection: station.wind_direction,
      rainfall: station.rainfall,
      waterTemperature: station.water_temperature,
      batteryVoltage: station.battery_voltage,
      cameraActive: station.camera_active === 1
    }
  }));
}

/**
 * Get a specific number of stations (for free users)
 */
export async function getLimitedWeatherStations(limit: number = 1): Promise<WeatherStation[]> {
  try {
    // Get limited stations
    const stations = await executeQuery<DBWeatherStation[]>(
      'SELECT * FROM weather_stations LIMIT ?', 
      [limit]
    );
    
    if (stations.length === 0) {
      return [];
    }
    
    // Extract station IDs
    const stationIds = stations.map(s => s.id);
    
    // Get latest data for these stations in a single query
    const placeholders = stationIds.map(() => '?').join(',');
    const latestDataQuery = `
      SELECT sd.*
      FROM station_data sd
      INNER JOIN (
        SELECT station_id, MAX(timestamp) as latest_timestamp
        FROM station_data
        WHERE station_id IN (${placeholders})
        GROUP BY station_id
      ) latest ON sd.station_id = latest.station_id AND sd.timestamp = latest.latest_timestamp
    `;
    
    const latestData = await executeQuery<DBStationData[]>(latestDataQuery, stationIds);
    
    // Map stations to WeatherStation format
    return stations.map(station => {
      const currentData = latestData.find(data => data.station_id === station.id);
      const coordinates = parseCoordinates(station.coordinates);
      
      return {
        id: station.id,
        name: station.name,
        location: station.location,
        coordinates,
        status: station.status,
        lastUpdated: currentData?.timestamp ? currentData.timestamp.toString() : null,
        currentData: currentData ? formatSensorData(currentData) : null
      };
    });
  } catch (error) {
    console.error('Error fetching limited weather stations:', error);
    return [];
  }
}

/**
 * Helper function to format raw sensor data into the expected format
 */
function formatSensorData(data: DBStationData): StationSensorData {
  return {
    atmosphericPressure: data.atmospheric_pressure,
    airTemperature: data.air_temperature,
    altitude: data.altitude,
    ambientTemperature: data.ambient_temperature,
    humidity: data.humidity,
    maxWindSpeed: data.max_wind_speed,
    avgWindSpeed: data.avg_wind_speed,
    windDirection: data.wind_direction,
    rainfall: data.rainfall,
    waterTemperature: data.water_temperature,
    batteryVoltage: data.battery_voltage,
    cameraActive: data.camera_active
  };
}

/**
 * Get chart data for the last 24 hours (from hourly data for dashboard)
 */
export async function getDashboardChartData(stationId: string): Promise<ChartData> {
  try {
    // Get hourly data for the last 24 hours
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const query = `
      SELECT * FROM hourly_station_data
      WHERE station_id = ? AND timestamp > ?
      ORDER BY timestamp ASC
    `;
    
    const hourlyData = await executeQuery<DBAggregatedStationData[]>(query, [stationId, yesterday]);
    
    // Prepare chart data
    const labels: string[] = [];
    const datasets: { [key: string]: (number | null)[] } = {
      temperature: [],
      humidity: [],
      waterTemperature: [],
      ambientTemperature: [],
      windSpeed: [],
      batteryVoltage: []
    };
    
    // Fill chart data
    hourlyData.forEach(entry => {
      const date = new Date(entry.timestamp);
      labels.push(date.toISOString());
      
      datasets.temperature.push(entry.air_temperature);
      datasets.humidity.push(entry.humidity);
      datasets.waterTemperature.push(entry.water_temperature);
      datasets.ambientTemperature.push(entry.ambient_temperature);
      datasets.windSpeed.push(entry.avg_wind_speed);
      datasets.batteryVoltage.push(entry.battery_voltage);
    });
    
    return { labels, datasets };
  } catch (error) {
    console.error('Error fetching dashboard chart data:', error);
    return { labels: [], datasets: {} };
  }
}

/**
 * Get time series data with the appropriate level of aggregation based on time range
 * Automatically selects the right data source based on time window
 */
export async function getTimeSeriesData(
  stationId: string,
  sensorType: string,
  startDate: Date,
  endDate: Date
): Promise<TimeSeriesDataPoint[]> {
  try {
    const timeRange = endDate.getTime() - startDate.getTime();
    let query = '';
    let params = [stationId, startDate, endDate];
    let tableName = '';
    
    // Select appropriate table based on time range
    if (timeRange <= ONE_DAY) {
      // For 24h or less, use raw data
      tableName = 'station_data';
    } else if (timeRange <= THIRTY_DAYS) {
      // For up to 30 days, use hourly data
      tableName = 'hourly_station_data';
    } else {
      // For more than 30 days, use daily data
      tableName = 'daily_station_data';
    }
    
    // Convert sensorType to database column name
    const columnName = sensorTypeToColumnName(sensorType);
    
    query = `
      SELECT timestamp, ${columnName}
      FROM ${tableName}
      WHERE station_id = ? AND timestamp BETWEEN ? AND ?
      ORDER BY timestamp ASC
    `;
    
    const data = await executeQuery<any[]>(query, params);
    
    // Convert to TimeSeriesDataPoint format
    return data.map(point => ({
      timestamp: point.timestamp.toString(),
      value: point[columnName]
    }));
  } catch (error) {
    console.error('Error fetching time series data:', error);
    return [];
  }
}

/**
 * Get prediction data for a station and sensor
 */
export async function getPredictionData(
  stationId: string,
  sensorType: string
): Promise<{
  timestamps: string[],
  values: number[],
  upperBounds: number[],
  lowerBounds: number[]
}> {
  try {
    // Convert sensorType to database column names
    const valueColumn = sensorTypeToColumnName(sensorType);
    const topColumn = `${valueColumn}_top`;
    const bottomColumn = `${valueColumn}_bottom`;
    
    // Get the latest prediction data
    const query = `
      SELECT timestamp, ${valueColumn}, ${topColumn}, ${bottomColumn}
      FROM predicted_station_data
      WHERE station_id = ?
      ORDER BY timestamp ASC
    `;
    
    const data = await executeQuery<any[]>(query, [stationId]);
    
    // Format prediction data
    const timestamps: string[] = [];
    const values: number[] = [];
    const upperBounds: number[] = [];
    const lowerBounds: number[] = [];
    
    data.forEach(point => {
      timestamps.push(new Date(point.timestamp).toISOString());
      values.push(point[valueColumn] || 0);
      upperBounds.push(point[topColumn] || 0);
      lowerBounds.push(point[bottomColumn] || 0);
    });
    
    return { timestamps, values, upperBounds, lowerBounds };
  } catch (error) {
    console.error('Error fetching prediction data:', error);
    return { timestamps: [], values: [], upperBounds: [], lowerBounds: [] };
  }
}

/**
 * Helper to convert frontend sensor type to database column name
 */
function sensorTypeToColumnName(sensorType: string): string {
  const mapping: { [key: string]: string } = {
    atmosphericPressure: 'atmospheric_pressure',
    airTemperature: 'air_temperature',
    altitude: 'altitude',
    ambientTemperature: 'ambient_temperature',
    humidity: 'humidity',
    maxWindSpeed: 'max_wind_speed',
    avgWindSpeed: 'avg_wind_speed',
    windDirection: 'wind_direction',
    rainfall: 'rainfall',
    waterTemperature: 'water_temperature',
    batteryVoltage: 'battery_voltage',
    cameraActive: 'camera_active'
  };
  
  return mapping[sensorType] || sensorType;
}

/**
 * Helper to convert database column name to frontend sensor type
 */
function columnNameToSensorType(columnName: string): string {
  const mapping: { [key: string]: string } = {
    atmospheric_pressure: 'atmosphericPressure',
    air_temperature: 'airTemperature',
    altitude: 'altitude',
    ambient_temperature: 'ambientTemperature',
    humidity: 'humidity',
    max_wind_speed: 'maxWindSpeed',
    avg_wind_speed: 'avgWindSpeed',
    wind_direction: 'windDirection',
    rainfall: 'rainfall',
    water_temperature: 'waterTemperature',
    battery_voltage: 'batteryVoltage',
    camera_active: 'cameraActive'
  };
  
  return mapping[columnName] || columnName;
}

/**
 * Get the most recent raw data for a specific station
 */
export async function getLatestStationData(stationId: string): Promise<StationSensorData | null> {
  try {
    const query = `
      SELECT * FROM station_data
      WHERE station_id = ?
      ORDER BY timestamp DESC
      LIMIT 1
    `;
    
    const data = await executeQuery<DBStationData[]>(query, [stationId]);
    
    if (data.length === 0) {
      return null;
    }
    
    return formatSensorData(data[0]);
  } catch (error) {
    console.error('Error fetching latest station data:', error);
    return null;
  }
} 