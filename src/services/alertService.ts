import { executeQuery, DBAlert } from '../utils/db';

export interface Alert {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  stationId: string;
  stationName: string;
  sensorType: string;
  conditionType: 'value' | 'range' | 'time';
  thresholdValue: number | null;
  comparisonOperator: 'greater' | 'less' | 'equal' | 'between' | null;
  minValue: number | null;
  maxValue: number | null;
  targetTime: Date | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export async function getUserAlerts(userId: number): Promise<Alert[]> {
  try {
    const alerts = await executeQuery<any[]>(
      `SELECT a.*, ws.name as station_name 
       FROM alerts a
       JOIN weather_stations ws ON a.station_id = ws.id
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC`,
      [userId]
    );
    
    return alerts.map(alert => ({
      id: alert.id,
      userId: alert.user_id,
      name: alert.name,
      description: alert.description,
      stationId: alert.station_id,
      stationName: alert.station_name,
      sensorType: alert.sensor_type,
      conditionType: alert.condition_type,
      thresholdValue: alert.threshold_value,
      comparisonOperator: alert.comparison_operator,
      minValue: alert.min_value,
      maxValue: alert.max_value,
      targetTime: alert.target_time,
      active: alert.active === 1,
      createdAt: alert.created_at,
      updatedAt: alert.updated_at
    }));
  } catch (error) {
    console.error('Error fetching user alerts:', error);
    return [];
  }
}

export async function getAlertById(alertId: number): Promise<Alert | null> {
  try {
    const alerts = await executeQuery<any[]>(
      `SELECT a.*, ws.name as station_name 
       FROM alerts a
       JOIN weather_stations ws ON a.station_id = ws.id
       WHERE a.id = ?`,
      [alertId]
    );
    
    if (alerts.length === 0) {
      return null;
    }
    
    const alert = alerts[0];
    return {
      id: alert.id,
      userId: alert.user_id,
      name: alert.name,
      description: alert.description,
      stationId: alert.station_id,
      stationName: alert.station_name,
      sensorType: alert.sensor_type,
      conditionType: alert.condition_type,
      thresholdValue: alert.threshold_value,
      comparisonOperator: alert.comparison_operator,
      minValue: alert.min_value,
      maxValue: alert.max_value,
      targetTime: alert.target_time,
      active: alert.active === 1,
      createdAt: alert.created_at,
      updatedAt: alert.updated_at
    };
  } catch (error) {
    console.error('Error fetching alert by ID:', error);
    return null;
  }
}

export async function getAlertEmails(alertId: number): Promise<string[]> {
  try {
    const emails = await executeQuery<{email: string}[]>(
      'SELECT email FROM alert_emails WHERE alert_id = ?',
      [alertId]
    );
    
    return emails.map(e => e.email);
  } catch (error) {
    console.error('Error fetching alert emails:', error);
    return [];
  }
}

export async function createAlert(alertData: Omit<DBAlert, 'id' | 'created_at' | 'updated_at'>): Promise<number | null> {
  try {
    const result: any = await executeQuery(
      `INSERT INTO alerts (
        user_id, name, description, station_id, sensor_type, 
        condition_type, threshold_value, comparison_operator, 
        min_value, max_value, target_time, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        alertData.user_id,
        alertData.name,
        alertData.description,
        alertData.station_id,
        alertData.sensor_type,
        alertData.condition_type,
        alertData.threshold_value,
        alertData.comparison_operator,
        alertData.min_value,
        alertData.max_value,
        alertData.target_time,
        alertData.active
      ]
    );
    
    return result.insertId;
  } catch (error) {
    console.error('Error creating alert:', error);
    return null;
  }
}

export async function updateAlert(alertId: number, alertData: Partial<DBAlert>): Promise<boolean> {
  try {
    // Create dynamic query based on fields to update
    const updateFields: string[] = [];
    const queryParams: any[] = [];
    
    Object.entries(alertData).forEach(([key, value]) => {
      // Skip id field
      if (key === 'id') return;
      
      updateFields.push(`${key} = ?`);
      queryParams.push(value);
    });
    
    if (updateFields.length === 0) {
      return false;
    }
    
    // Add alertId to params
    queryParams.push(alertId);
    
    await executeQuery(
      `UPDATE alerts SET ${updateFields.join(', ')} WHERE id = ?`,
      queryParams
    );
    
    return true;
  } catch (error) {
    console.error('Error updating alert:', error);
    return false;
  }
}

export async function deleteAlert(alertId: number): Promise<boolean> {
  try {
    await executeQuery('DELETE FROM alert_emails WHERE alert_id = ?', [alertId]);
    await executeQuery('DELETE FROM alert_notifications WHERE alert_id = ?', [alertId]);
    await executeQuery('DELETE FROM alerts WHERE id = ?', [alertId]);
    
    return true;
  } catch (error) {
    console.error('Error deleting alert:', error);
    return false;
  }
} 