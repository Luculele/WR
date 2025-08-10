import jwt from 'jsonwebtoken'
import { executeQuery } from '@/utils/db'
import { logger } from '@/utils/logger'

// Secret key for JWT - should be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'weather_revolution_jwt_secret_key'

export interface JwtPayload {
  id: number
  email: string
  subscription: 'none' | 'pro' | 'business' | 'enterprise'
  name?: string
  deviceId?: string
  purpose?: string
  iat?: number
  exp?: number
  is_admin?: boolean
}

export interface DeviceInfo {
  deviceId: string
  browser?: string
  os?: string
  platform?: string
  lastSeen?: string
}

export async function verifyJwtToken(token: string, deviceId?: string): Promise<JwtPayload | null> {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload
    
    // For backward compatibility - map id to userId if it doesn't exist
    if (decoded && !decoded.id && (decoded as any).userId) {
      decoded.id = (decoded as any).userId;
    }

    // Device ID is required - no bypassing this check
    if (!deviceId) {
      logger.warn('No deviceId provided for token verification')
      return null
    }

    // Check if this token is still the active session token
    const users = await executeQuery<any[]>(
      'SELECT session_token, device_id FROM users WHERE id = ?',
      [decoded.id]
    );

    if (!users || users.length === 0) {
      logger.warn(`No user found with ID ${decoded.id}`)
      return null;
    }

    const user = users[0];

    // Verify the session token matches
    if (user.session_token !== token) {
      logger.warn(`Invalid session token for user ${decoded.id}. Token doesn't match current session.`)
      return null;
    }

    // Verify the device matches
    if (user.device_id !== deviceId) {
      logger.warn(`Device ID mismatch for user ${decoded.id}. Expected ${user.device_id}, got ${deviceId}`)
      return null;
    }
    
    return decoded
  } catch (error) {
    logger.error(`JWT verification failed: ${error}`)
    return null
  }
}

export function generateJwtToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' })
}

export function getUserIdFromToken(token: string): number | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload
    return decoded.id
  } catch (error) {
    logger.error(`Failed to get user ID from token: ${error}`);
    return null
  }
}

export async function updateDeviceInfo(userId: number, deviceInfo: DeviceInfo): Promise<boolean> {
  try {
    await executeQuery(
      'UPDATE users SET device_id = ?, device_info = ? WHERE id = ?',
      [
        deviceInfo.deviceId,
        JSON.stringify({
          browser: deviceInfo.browser,
          os: deviceInfo.os,
          platform: deviceInfo.platform,
          lastSeen: new Date().toISOString()
        }),
        userId
      ]
    );
    return true;
  } catch (error) {
    logger.error(`Failed to update device info: ${error}`);
    return false;
  }
} 