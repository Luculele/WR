import mysql from 'mysql2/promise';
import { logger } from './logger';

declare global {
  var mysqlPool: ReturnType<typeof mysql.createPool> | undefined;
}

// Database connection configuration
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'weatheruser',
  password: process.env.DB_PASSWORD || 'weatherpass',
  database: process.env.DB_NAME || 'weatherevolution',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Reuse the pool across reloads in dev
const pool = global.mysqlPool || mysql.createPool(dbConfig);

if (process.env.NODE_ENV !== 'production') {
  global.mysqlPool = pool;
}

/**
 * Execute a database query with parameters
 * @param query SQL query string with placeholders
 * @param params Parameters to replace placeholders
 * @returns Query result
 */
export async function executeQuery<T>(query: string, params: any[] = []): Promise<T> {
  try {
    const [results] = await pool.execute(query, params);
    return results as T;
  } catch (error: any) {
    logger.error(`Database error: ${error.message}`);
    throw new Error(`Database error: ${error.message}`);
  }
}

// Database types
export interface DBUser {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  phone: string | null;
  created_at: Date;
  updated_at: Date;
  is_verified: boolean;
  verification_token?: string;
  session_token?: string;
  device_id?: string;
  device_info?: string;
  last_login?: Date;
  is_admin: boolean;
  // Add any other fields that are needed
}

export interface DBProfileImage {
  id: number;
  user_id: number;
  image_data: Buffer;
  image_type: string;
  created_at: Date;
}

export interface DBUserSettings {
  id: number;
  user_id: number;
  theme: string;
  notifications_enabled: boolean;
  notification_preferences?: string; // JSON stored as string
  ui_preferences?: string; // JSON stored as string
  created_at: Date;
  updated_at: Date;
}

export interface DBSubscriptionPlan {
  id: string;
  name: string;
  price: number;
  description: string | null;
  features: string; // JSON stored as string
}

export interface DBUserSubscription {
  id: number;
  user_id: number;
  plan_id: string;
  status: 'active' | 'canceled' | 'expired';
  start_date: Date;
  end_date: Date;
  auto_renew: boolean;
  created_at: Date;
  updated_at: Date;
}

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

export interface DBAlert {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  station_id: string;
  sensor_type: string;
  condition_type: 'value' | 'range' | 'time';
  threshold_value: number | null;
  comparison_operator: 'greater' | 'less' | 'equal' | 'between' | null;
  min_value: number | null;
  max_value: number | null;
  target_time: Date | null;
  active: boolean;
  created_at: Date;
  updated_at: Date;
} 