import { executeQuery, DBUser, DBProfileImage, DBUserSettings } from '../utils/db';
import bcrypt from 'bcryptjs';
import { logger } from '@/utils/logger';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';

export interface UserWithSubscription {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  subscription: 'none' | 'pro' | 'business' | 'enterprise';
  profileImage?: string;
  last_login: Date | null;
  session_token?: string;
  is_admin: boolean;
}

export async function authenticateUser(email: string, password: string, deviceInfo?: any): Promise<UserWithSubscription | null> {
  try {
    // Get user by email
    const users = await executeQuery<DBUser[]>(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      return null;
    }

    const user = users[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return null;
    }
    
    // Check if email is verified
    if (!user.is_verified) {
      logger.warn(`Login attempt by unverified user: ${user.id}`);
      throw new Error('EMAIL_NOT_VERIFIED');
    }

    // Check if user already has an active session on a different device
    if (user.session_token) {
      // If this is a login from the same device, allow it
      if (deviceInfo && deviceInfo.deviceId && user.device_id === deviceInfo.deviceId) {
        logger.info(`User ${user.id} logging in from same device as before, allowing login`);
        // Continue with login
      } else {
        // Different device or no device info provided, reject login
        logger.warn(`User ${user.id} already logged in on another device`);
        throw new Error('USER_ALREADY_LOGGED_IN');
      }
    }

    // Get subscription information
    const subscriptions = await executeQuery<any[]>(
      `SELECT sp.id, sp.name, us.status 
       FROM user_subscriptions us 
       JOIN subscription_plans sp ON us.plan_id = sp.id 
       WHERE us.user_id = ? AND us.status = 'active' 
       AND CURRENT_DATE BETWEEN us.start_date AND us.end_date
       ORDER BY us.end_date DESC LIMIT 1`,
      [user.id]
    );

    // Get profile image if exists
    const profileImages = await executeQuery<DBProfileImage[]>(
      'SELECT * FROM profile_images WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [user.id]
    );

    let profileImageBase64 = undefined;
    if (profileImages.length > 0) {
      const imageData = profileImages[0].image_data;
      const imageType = profileImages[0].image_type;
      profileImageBase64 = `data:${imageType};base64,${Buffer.from(imageData).toString('base64')}`;
    }

    // Determine subscription level
    let subscriptionLevel: 'none' | 'pro' | 'business' | 'enterprise' = 'none';
    if (subscriptions.length > 0) {
      const planId = subscriptions[0].id;
      if (planId === 'pro') subscriptionLevel = 'pro';
      else if (planId === 'business') subscriptionLevel = 'business';
      else if (planId === 'enterprise') subscriptionLevel = 'enterprise';
    }

    // Return user with subscription info
    // The session token will be set by the auth API route after generating the JWT
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone || null,
      subscription: subscriptionLevel,
      profileImage: profileImageBase64,
      last_login: user.last_login || null,
      is_admin: Boolean(user.is_admin)
    };
  } catch (error) {
    console.error('Authentication error:', error);
    throw error; // Re-throw to handle specific error cases
  }
}

export async function getUserById(userId: number): Promise<UserWithSubscription | null> {
  try {
    const users = await executeQuery<DBUser[]>(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return null;
    }

    const user = users[0];

    // Get subscription information
    const subscriptions = await executeQuery<any[]>(
      `SELECT sp.id, sp.name
       FROM user_subscriptions us 
       JOIN subscription_plans sp ON us.plan_id = sp.id 
       WHERE us.user_id = ? AND us.status = 'active' 
       AND CURRENT_DATE BETWEEN us.start_date AND us.end_date
       ORDER BY us.end_date DESC LIMIT 1`,
      [user.id]
    );

    // Get profile image if exists
    const profileImages = await executeQuery<DBProfileImage[]>(
      'SELECT * FROM profile_images WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [user.id]
    );

    let profileImageBase64 = undefined;
    if (profileImages.length > 0) {
      const imageData = profileImages[0].image_data;
      const imageType = profileImages[0].image_type;
      profileImageBase64 = `data:${imageType};base64,${Buffer.from(imageData).toString('base64')}`;
    }

    // Determine subscription level
    let subscriptionLevel: 'none' | 'pro' | 'business' | 'enterprise' = 'none';
    if (subscriptions.length > 0) {
      const planId = subscriptions[0].id;
      if (planId === 'pro') subscriptionLevel = 'pro';
      else if (planId === 'business') subscriptionLevel = 'business';
      else if (planId === 'enterprise') subscriptionLevel = 'enterprise';
    }

    // Return user with subscription info
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone || null,
      subscription: subscriptionLevel,
      profileImage: profileImageBase64,
      last_login: user.last_login || null,
      is_admin: Boolean(user.is_admin)
    };
  } catch (error) {
    console.error('Get user error:', error);
    return null;
  }
}

interface ProfileUpdateData {
  name: string;
  email: string;
  phone?: string;
}

interface ProfileUpdateResult {
  success: boolean;
  error?: string;
  profileImage?: string;
}

export async function updateUserProfile(userId: number, data: ProfileUpdateData): Promise<ProfileUpdateResult> {
  try {
    const { name, email, phone } = data;
    
    // Check if email is already used by another user
    const existingUserWithEmail = await executeQuery(
      'SELECT id FROM users WHERE email = ? AND id != ?',
      [email, userId]
    );
    
    if (Array.isArray(existingUserWithEmail) && existingUserWithEmail.length > 0) {
      return {
        success: false,
        error: 'Email is already in use by another account'
      };
    }
    
    // Update user profile in database
    await executeQuery(
      'UPDATE users SET name = ?, email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name, email, phone || null, userId]
    );
    
    return { success: true };
  } catch (error: any) {
    logger.error(`Error updating user profile: ${error.message}`);
    return {
      success: false,
      error: 'Database error while updating profile'
    };
  }
}

export async function updateUserPassword(userId: number, currentPassword: string, newPassword: string): Promise<ProfileUpdateResult> {
  try {
    // Check if current password is correct
    const user = await executeQuery(
      'SELECT password_hash FROM users WHERE id = ?',
      [userId]
    );
    
    if (!Array.isArray(user) || user.length === 0) {
      return {
        success: false,
        error: 'User not found'
      };
    }
    
    const hashedCurrentPassword = user[0].password_hash;
    
    // Compare passwords using bcrypt
    const isPasswordCorrect = await bcrypt.compare(currentPassword, hashedCurrentPassword);
    
    if (!isPasswordCorrect) {
      return {
        success: false,
        error: 'Current password is incorrect'
      };
    }
    
    // Hash the new password before storing
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    
    // Update password in database
    await executeQuery(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedNewPassword, userId]
    );
    
    return { success: true };
  } catch (error: any) {
    logger.error(`Error updating user password: ${error.message}`);
    return {
      success: false,
      error: 'Database error while updating password'
    };
  }
}

export async function setNewUserPassword(userId: number, newPassword: string): Promise<ProfileUpdateResult> {
  try {
    // Check if current password is correct
    const user = await executeQuery(
      'SELECT password_hash FROM users WHERE id = ?',
      [userId]
    );
    
    if (!Array.isArray(user) || user.length === 0) {
      return {
        success: false,
        error: 'User not found'
      };
    }
    
    // Hash the new password before storing
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    
    // Update password in database
    await executeQuery(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedNewPassword, userId]
    );
    
    return { success: true };
  } catch (error: any) {
    logger.error(`Error updating user password: ${error.message}`);
    return {
      success: false,
      error: 'Database error while updating password'
    };
  }
}

export async function updateUserProfileImage(userId: number, imageData: string, imageType?: string): Promise<ProfileUpdateResult> {
  try {
    logger.info(`Updating profile image for user ${userId}`);
    
    // Parse the base64 data URL
    const matches = imageData.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      logger.error('Invalid image data format');
      return {
        success: false,
        error: 'Invalid image data format'
      };
    }
    
    // Get the actual mime type and base64 data
    const actualImageType = matches[1];
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');
    
    // First check if user exists
    const users = await executeQuery(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );
    
    if (!Array.isArray(users) || users.length === 0) {
      logger.error(`User ${userId} not found`);
      return {
        success: false,
        error: 'User not found'
      };
    }
    
    try {
      // Check if user already has a profile image
      const existingImages = await executeQuery(
        'SELECT id FROM profile_images WHERE user_id = ?',
        [userId]
      );
      
      if (Array.isArray(existingImages) && existingImages.length > 0) {
        // Update existing image
        await executeQuery(
          `UPDATE profile_images 
           SET image_data = ?, 
               image_type = ?, 
               created_at = CURRENT_TIMESTAMP 
           WHERE user_id = ?`,
          [buffer, actualImageType || imageType || 'image/jpeg', userId]
        );
        logger.info(`Updated existing profile image for user ${userId}`);
      } else {
        // Insert new image if none exists
        await executeQuery(
          `INSERT INTO profile_images (
            user_id,
            image_data,
            image_type,
            created_at
          ) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
          [userId, buffer, actualImageType || imageType || 'image/jpeg']
        );
        logger.info(`Created new profile image for user ${userId}`);
      }
      
      return { 
        success: true,
        profileImage: imageData // Return the data URL for frontend use
      };
    } catch (dbError: any) {
      logger.error(`Database error during profile image update: ${dbError.message}`);
      logger.error(`SQL Error code: ${dbError.code}, SQL State: ${dbError.sqlState}`);
      
      return {
        success: false,
        error: `Database error: ${dbError.message}`
      };
    }
  } catch (error: any) {
    logger.error(`Error updating user profile image: ${error.message}`);
    if (error.stack) {
      logger.error(`Stack trace: ${error.stack}`);
    }
    return {
      success: false,
      error: 'Error processing image data'
    };
  }
}

interface RegisterData {
  name: string;
  email: string;
  password: string;
}

interface RegisterResult {
  success: boolean;
  error?: string;
  userId?: number;
}

/**
 * Gets a random avatar from the public/avatars folder
 * @returns URL path of the randomly selected avatar
 */
async function getRandomAvatar(): Promise<string> {
  try {
    const avatarDir = path.join(process.cwd(), 'public', 'avatars');
    const files = fs.readdirSync(avatarDir);
    
    // Filter only image files
    const imageFiles = files.filter(file => 
      file.endsWith('.png') || file.endsWith('.jpg') || file.endsWith('.jpeg') || file.endsWith('.gif')
    );
    
    if (imageFiles.length === 0) {
      logger.warn('No avatar images found in directory. Using default.');
      return '/logo.webp';
    }
    
    // Select a random image
    const randomIndex = Math.floor(Math.random() * imageFiles.length);
    const randomAvatar = imageFiles[randomIndex];
    
    logger.info(`Selected random avatar: ${randomAvatar}`);
    return `/avatars/${randomAvatar}`;
  } catch (error: any) {
    logger.error(`Error getting random avatar: ${error.message}`);
    // Return default image on error
    return '/logo.webp';
  }
}

export async function registerUser(data: RegisterData): Promise<RegisterResult> {
  try {
    const { name, email, password } = data;
    
    logger.info(`Attempting to register user with email: ${email}`);
    
    // Check if email is already used
    const existingUserWithEmail = await executeQuery(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );
    
    if (Array.isArray(existingUserWithEmail) && existingUserWithEmail.length > 0) {
      logger.info(`Registration failed: Email ${email} is already in use`);
      return {
        success: false,
        error: 'Email is already in use'
      };
    }
    
    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Get a random avatar
    const avatarUrl = await getRandomAvatar();
    
    // Log the SQL we're about to execute (without sensitive data)
    logger.info(`Inserting new user with email: ${email}`);
    
    try {
      // Insert new user - match the actual database schema
      const result: any = await executeQuery(
        `INSERT INTO users (
          name, 
          email, 
          password_hash, 
          phone,
          created_at, 
          updated_at,
          is_verified
        ) VALUES (?, ?, ?, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)`,
        [name, email, hashedPassword]
      );
      
      if (!result.insertId) {
        logger.error('Failed to create user: No insert ID returned');
        return {
          success: false,
          error: 'Failed to create user'
        };
      }
      
      // Store the avatar in the profile_images table
      try {
        const avatarPath = path.join(process.cwd(), 'public', avatarUrl);
        const imageData = fs.readFileSync(avatarPath);
        const imageType = avatarUrl.endsWith('.png') ? 'image/png' : 
                          avatarUrl.endsWith('.jpg') || avatarUrl.endsWith('.jpeg') ? 'image/jpeg' : 
                          'image/gif';
        
        await executeQuery(
          `INSERT INTO profile_images (
            user_id,
            image_data,
            image_type,
            created_at
          ) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
          [result.insertId, imageData, imageType]
        );
        
        logger.info(`Profile image stored for user ${result.insertId}`);
      } catch (imageError: any) {
        logger.error(`Error storing profile image: ${imageError.message}`);
        // We won't fail the registration just because the image storage failed
      }
      
      logger.info(`User registered successfully with ID: ${result.insertId}`);
      return { 
        success: true,
        userId: result.insertId
      };
    } catch (dbError: any) {
      // Log detailed database error
      logger.error(`Database error during user registration: ${dbError.message}`);
      logger.error(`SQL Error code: ${dbError.code}, SQL State: ${dbError.sqlState}`);
      
      return {
        success: false,
        error: `Database error: ${dbError.message}`
      };
    }
  } catch (error: any) {
    logger.error(`Error registering user: ${error.message}`);
    if (error.stack) {
      logger.error(`Stack trace: ${error.stack}`);
    }
    return {
      success: false,
      error: 'Database error while registering user'
    };
  }
} 