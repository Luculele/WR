import { NextRequest, NextResponse } from 'next/server'
import { verifyJwtToken } from '@/utils/auth'
import { readMaintenancePathsFromKV, writeMaintenancePathsToKV } from '@/utils/cloudflareKV'

// No longer need file system functions or types here

export async function POST(request: NextRequest) {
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

    const body = await request.json()
    const { path: targetPath, active } = body

    if (!targetPath) {
      return NextResponse.json({ error: 'Path is required' }, { status: 400 })
    }

    if (active === undefined) {
      return NextResponse.json({ error: 'Active status is required' }, { status: 400 })
    }

    // Read current list directly from KV Store
    let currentPages = await readMaintenancePathsFromKV()

    // Modify the pages list
    if (active) {
      // Add path if not already included (using Set for efficiency)
      const pageSet = new Set(currentPages)
      pageSet.add(targetPath)
      currentPages = Array.from(pageSet)
    } else {
      // Remove path from maintenance list
      currentPages = currentPages.filter(p => p !== targetPath)
    }

    // Write the updated list back to KV Store
    const kvWriteSuccess = await writeMaintenancePathsToKV(currentPages)
    
    if (!kvWriteSuccess) {
      return NextResponse.json({ 
        error: 'Failed to update maintenance configuration in KV store'
      }, { status: 500 })
    }

    // Create success response
    const response = NextResponse.json({ 
      success: true,
      message: `Page ${targetPath} ${active ? 'set to' : 'removed from'} maintenance mode`
    })

    return response
  } catch (error) {
    console.error('[API Toggle KV] Error toggling maintenance mode:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 