import { executeQuery, DBSubscriptionPlan, DBUserSubscription } from '../utils/db';

// Align this interface with PlanFromDb used in the API route
export interface SubscriptionPlanWithStripe extends DBSubscriptionPlan {
  // Inherits id, name, price, stripe_price_id, description, features, max_regions from DBSubscriptionPlan (assuming it has these)
  // Ensure DBSubscriptionPlan type includes stripe_price_id: string | null
}

export interface UserSubscription {
  id: number;
  userId: number;
  planId: string; // Internal plan ID (e.g., 'pro')
  planName: string;
  status: 'active' | 'canceled' | 'expired';
  startDate: Date;
  endDate: Date;
  autoRenew: boolean;
  createdAt: Date;
  price: number;
  stripePriceId: string | null; // Add Stripe Price ID
  // Add other fields if needed, like stripe_subscription_id
  stripeSubscriptionId?: string | null;
}

// Function to fetch all plans including their Stripe Price ID
export async function getAllSubscriptionPlans(): Promise<SubscriptionPlanWithStripe[]> {
  try {
    // Select necessary fields including stripe_price_id
    const plans = await executeQuery<DBSubscriptionPlan[]>(
      'SELECT id, name, price, stripe_price_id, description, features, max_regions FROM subscription_plans'
    );
    
    // Return the raw data; formatting (like parsing features) will happen in the API route
    // Ensure DBSubscriptionPlan includes all selected fields with correct types
    return plans;
    
  } catch (error) {
    console.error('Error fetching subscription plans:', error);
    return [];
  }
}

export async function getUserSubscriptions(userId: number): Promise<UserSubscription[]> {
  try {
    const subscriptions = await executeQuery<any[]>(
      `SELECT 
         us.*, 
         sp.name as plan_name, 
         sp.price,
         sp.stripe_price_id -- Fetch Stripe Price ID from plans table
       FROM user_subscriptions us
       JOIN subscription_plans sp ON us.plan_id = sp.id
       WHERE us.user_id = ?
       ORDER BY us.end_date DESC`,
      [userId]
    );
    
    return subscriptions.map(sub => ({
      id: sub.id,
      userId: sub.user_id,
      planId: sub.plan_id,
      planName: sub.plan_name,
      status: sub.status,
      startDate: sub.start_date,
      endDate: sub.end_date,
      autoRenew: sub.auto_renew === 1,
      createdAt: sub.created_at,
      price: sub.price,
      stripePriceId: sub.stripe_price_id,
      stripeSubscriptionId: sub.stripe_subscription_id
    }));
  } catch (error) {
    console.error('Error fetching user subscriptions:', error);
    return [];
  }
}

export async function getCurrentSubscription(userId: number): Promise<UserSubscription | null> {
  try {
    const subscriptions = await executeQuery<any[]>(
      `SELECT 
         us.*, 
         sp.name as plan_name, 
         sp.price,
         sp.stripe_price_id -- Fetch Stripe Price ID
       FROM user_subscriptions us
       JOIN subscription_plans sp ON us.plan_id = sp.id
       WHERE us.user_id = ? AND us.status = 'active'
       ORDER BY us.end_date DESC LIMIT 1`,
      [userId]
    );
    
    if (subscriptions.length === 0) {
      return null;
    }
    
    const sub = subscriptions[0];
    return {
      id: sub.id,
      userId: sub.user_id,
      planId: sub.plan_id,
      planName: sub.plan_name,
      status: sub.status,
      startDate: sub.start_date,
      endDate: sub.end_date,
      autoRenew: sub.auto_renew === 1,
      createdAt: sub.created_at,
      price: sub.price,
      stripePriceId: sub.stripe_price_id,
      stripeSubscriptionId: sub.stripe_subscription_id
    };
  } catch (error) {
    console.error('Error fetching current subscription:', error);
    return null;
  }
}

export async function createSubscription(subscriptionData: {
  userId: number;
  planId: string;
  startDate: Date;
  endDate: Date;
  autoRenew?: boolean;
}): Promise<number | null> {
  try {
    // Check if user already has an active subscription
    const existingSubscriptions = await executeQuery<DBUserSubscription[]>(
      "SELECT * FROM user_subscriptions WHERE user_id = ? AND status = 'active'",
      [subscriptionData.userId]
    );
    
    if (existingSubscriptions.length > 0) {
      // Update existing subscription instead of creating a new one
      const existingId = existingSubscriptions[0].id;
      await executeQuery(
        `UPDATE user_subscriptions SET
          plan_id = ?,
          start_date = ?,
          end_date = ?,
          auto_renew = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [
          subscriptionData.planId,
          subscriptionData.startDate,
          subscriptionData.endDate,
          subscriptionData.autoRenew !== undefined ? subscriptionData.autoRenew : true,
          existingId
        ]
      );
      
      return existingId;
    }
    
    // No existing subscription, create a new one
    const result: any = await executeQuery(
      `INSERT INTO user_subscriptions (
        user_id, plan_id, status, start_date, end_date, auto_renew
      ) VALUES (?, ?, 'active', ?, ?, ?)`,
      [
        subscriptionData.userId,
        subscriptionData.planId,
        subscriptionData.startDate,
        subscriptionData.endDate,
        subscriptionData.autoRenew !== undefined ? subscriptionData.autoRenew : true
      ]
    );
    
    return result.insertId;
  } catch (error) {
    console.error('Error creating/updating subscription:', error);
    return null;
  }
}

export async function cancelSubscription(subscriptionId: number): Promise<boolean> {
  try {
    await executeQuery(
      "UPDATE user_subscriptions SET status = 'canceled', auto_renew = false WHERE id = ?",
      [subscriptionId]
    );
    
    return true;
  } catch (error) {
    console.error('Error canceling subscription:', error);
    return false;
  }
} 