import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

// Define the type for our maintenance config
interface MaintenanceConfig {
  pages: string[];
  lastUpdated: string;
}

// Helper function to read the maintenance configuration
function readMaintenanceConfig(): MaintenanceConfig {
  try {
    const configPath = path.join(process.cwd(), 'src', 'config', 'maintenance.json')
    const configData = fs.readFileSync(configPath, 'utf8')
    return JSON.parse(configData) as MaintenanceConfig
  } catch (error) {
    console.error('Error reading maintenance config:', error)
    // Return empty default if file can't be read
    return { pages: [], lastUpdated: new Date().toISOString() }
  }
}

export async function GET(request: NextRequest) {
  try {
    // This is a public endpoint - no auth required
    const config = readMaintenanceConfig()
    
    // Set cache headers to prevent caching
    return NextResponse.json(config, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'Expires': '0'
      }
    })
  } catch (error) {
    console.error('[Maintenance Config API] Error reading configuration:', error)
    return NextResponse.json(
      { 
        error: 'Error reading configuration',
        pages: [] 
      }, 
      { status: 500 }
    )
  }
} 