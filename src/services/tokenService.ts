import { logger } from '@/utils/logger';
import crypto from 'crypto';
import { executeQuery } from '@/utils/db';

/**
 * Generate a secure random token
 * @returns Randomly generated token string
 */
export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Create a password reset token for a user
 * @param userId User ID to create token for
 * @param expiryHours Hours until token expires (default: 1)
 * @returns Object containing token and success status
 */
export async function createPasswordResetToken(userId: number, expiryHours = 1): Promise<{ token: string; success: boolean; error?: string }> {
  try {
    const token = generateToken();
    
    // Calculate expiry date (current time + expiry hours)
    const expiryDate = new Date();
    expiryDate.setHours(expiryDate.getHours() + expiryHours);
    
    // Format date for MySQL
    const expiryDateFormatted = expiryDate.toISOString().slice(0, 19).replace('T', ' ');
    
    // Insert token into database
    await executeQuery(
      'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
      [userId, token, expiryDateFormatted]
    );
    
    logger.info(`Created password reset token for user ${userId}, expires at ${expiryDateFormatted}`);
    return { token, success: true };
  } catch (error: any) {
    logger.error(`Error creating password reset token: ${error.message}`);
    return { token: '', success: false, error: error.message };
  }
}

/**
 * Create an email verification token for a user
 * @param userId User ID to create token for
 * @param expiryHours Hours until token expires (default: 24)
 * @returns Object containing token and success status
 */
export async function createEmailVerificationToken(userId: number, expiryHours = 24): Promise<{ token: string; success: boolean; error?: string }> {
  try {
    const token = generateToken();
    
    // Calculate expiry date (current time + expiry hours)
    const expiryDate = new Date();
    expiryDate.setHours(expiryDate.getHours() + expiryHours);
    
    // Format date for MySQL
    const expiryDateFormatted = expiryDate.toISOString().slice(0, 19).replace('T', ' ');
    
    // Insert token into database
    await executeQuery(
      'INSERT INTO email_verification_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
      [userId, token, expiryDateFormatted]
    );
    
    logger.info(`Created email verification token for user ${userId}, expires at ${expiryDateFormatted}`);
    return { token, success: true };
  } catch (error: any) {
    logger.error(`Error creating email verification token: ${error.message}`);
    return { token: '', success: false, error: error.message };
  }
}

/**
 * Validate a password reset token
 * @param token Token to validate
 * @returns Object with token validity and user ID if valid
 */
export async function validatePasswordResetToken(token: string): Promise<{ valid: boolean; userId: number | null; error?: string }> {
  try {
    // Get token from database
    const results = await executeQuery<any[]>(
      'SELECT user_id, expires_at, used FROM password_reset_tokens WHERE token = ? LIMIT 1',
      [token]
    );
    
    if (!results || results.length === 0) {
      logger.warn(`Invalid password reset token: ${token}`);
      return { valid: false, userId: null, error: 'Invalid token' };
    }
    
    const tokenData = results[0];
    
    // Check if token is used
    if (tokenData.used) {
      logger.warn(`Password reset token already used: ${token}`);
      return { valid: false, userId: null, error: 'Token already used' };
    }
    
    // Check if token is expired
    const expiryDate = new Date(tokenData.expires_at);
    const now = new Date();
    
    if (now > expiryDate) {
      logger.warn(`Password reset token expired: ${token}`);
      return { valid: false, userId: null, error: 'Token expired' };
    }
    
    logger.info(`Valid password reset token for user ${tokenData.user_id}`);
    return { valid: true, userId: tokenData.user_id };
  } catch (error: any) {
    logger.error(`Error validating password reset token: ${error.message}`);
    return { valid: false, userId: null, error: error.message };
  }
}

/**
 * Validate an email verification token
 * @param token Token to validate
 * @returns Object with token validity and user ID if valid
 */
export async function validateEmailVerificationToken(token: string): Promise<{ valid: boolean; userId: number | null; error?: string }> {
  try {
    // Get token from database
    const results = await executeQuery<any[]>(
      'SELECT user_id, expires_at, used FROM email_verification_tokens WHERE token = ? LIMIT 1',
      [token]
    );
    
    if (!results || results.length === 0) {
      logger.warn(`Invalid email verification token: ${token}`);
      return { valid: false, userId: null, error: 'Invalid token' };
    }
    
    const tokenData = results[0];
    
    // Check if token is used
    if (tokenData.used) {
      logger.warn(`Email verification token already used: ${token}`);
      return { valid: false, userId: null, error: 'Token already used' };
    }
    
    // Check if token is expired
    const expiryDate = new Date(tokenData.expires_at);
    const now = new Date();
    
    if (now > expiryDate) {
      logger.warn(`Email verification token expired: ${token}`);
      return { valid: false, userId: null, error: 'Token expired' };
    }
    
    logger.info(`Valid email verification token for user ${tokenData.user_id}`);
    return { valid: true, userId: tokenData.user_id };
  } catch (error: any) {
    logger.error(`Error validating email verification token: ${error.message}`);
    return { valid: false, userId: null, error: error.message };
  }
}

/**
 * Mark a password reset token as used
 * @param token Token to mark as used
 * @returns Success status
 */
export async function markPasswordResetTokenAsUsed(token: string): Promise<{ success: boolean; error?: string }> {
  try {
    await executeQuery(
      'UPDATE password_reset_tokens SET used = 1 WHERE token = ?',
      [token]
    );
    
    logger.info(`Marked password reset token as used: ${token}`);
    return { success: true };
  } catch (error: any) {
    logger.error(`Error marking password reset token as used: ${error.message}`);
    return { success: false, error: error.message };
  }
}

/**
 * Mark an email verification token as used
 * @param token Token to mark as used
 * @returns Success status
 */
export async function markEmailVerificationTokenAsUsed(token: string): Promise<{ success: boolean; error?: string }> {
  try {
    await executeQuery(
      'UPDATE email_verification_tokens SET used = 1 WHERE token = ?',
      [token]
    );
    
    logger.info(`Marked email verification token as used: ${token}`);
    return { success: true };
  } catch (error: any) {
    logger.error(`Error marking email verification token as used: ${error.message}`);
    return { success: false, error: error.message };
  }
} 