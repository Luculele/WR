import { NextRequest, NextResponse } from 'next/server'
import { verifyJwtToken } from '@/utils/auth'
import { readMaintenancePathsFromKV } from '@/utils/cloudflareKV'

// No longer need file system functions or types here

export async function GET(request: NextRequest) {
  try {
    // Verify admin access
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const deviceId = request.headers.get('x-device-id')
    
    if (!deviceId) {
      return NextResponse.json({ error: 'Missing device ID' }, { status: 401 })
    }
    
    const decoded = await verifyJwtToken(token, deviceId)
    
    if (!decoded || !decoded.is_admin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Read current list directly from KV Store
    const maintenancePages = await readMaintenancePathsFromKV()

    // Define a list of common website pages
    const websitePages = [
      { path: '/', name: 'Home Page' },
      { path: '/about', name: 'About Us' },
      { path: '/pricing', name: 'Pricing' },
      { path: '/dashboard', name: 'Dashboard' },
      { path: '/dashboard/stations', name: 'Stations Dashboard' },
      { path: '/dashboard/charts', name: 'Charts Dashboard' },
      { path: '/dashboard/settings', name: 'User Settings' },
      { path: '/faq', name: 'FAQ' },
      { path: '/forgot-password', name: 'Forgot Password'},
      { path: '/login', name: 'Login'},
      { path: '/register', name: 'Register'},
      { path: '/reset-password', name: 'Reset Password'},
      { path: '/verify-email', name: 'Verify Email'},
      { path: '/technology', name: 'Technology'},
      { path: '/terms', name: 'Terms'},
      { path: '/dashboard/map', name: 'Map Dashboard'},
      { path: '/dashboard/analytics', name: 'Analytics Dashboard'},
      { path: '/dashboard/regions', name: 'Regions Dashboard'},
      { path: '/dashboard/alerts', name: 'Alerts Dashboard'}      
      // Add more pages as needed
    ]

    // Map the pages with their maintenance status from KV
    const pagesWithStatus = websitePages.map(page => ({
      ...page,
      inMaintenance: maintenancePages.includes(page.path)
    }))

    return NextResponse.json({ 
      pages: pagesWithStatus,
    })
  } catch (error) {
    console.error('[API Pages KV] Error fetching maintenance pages:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 