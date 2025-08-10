import { NextRequest, NextResponse } from 'next/server'
import { verifyJwtToken } from '@/utils/auth'
import { deleteFirmware } from '@/services/firmwareService'
import { logger } from '@/utils/logger'

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // Verify authentication
    const token = request.headers.get('authorization')?.split(' ')[1]
    const deviceId = request.headers.get('x-device-id')

    if (!token || !deviceId) {
      return NextResponse.json({ error: 'Missing authentication credentials' }, { status: 401 })
    }

    const payload = await verifyJwtToken(token, deviceId)
    if (!payload || !payload.is_admin) {
      return NextResponse.json({ error: 'Unauthorized access - Admin privileges required' }, { status: 403 })
    }

    // Await the params object
    const { id } = await context.params

    // Ensure id is a valid number
    const firmwareId = parseInt(id)
    if (isNaN(firmwareId)) {
      return NextResponse.json({ error: 'Invalid firmware ID' }, { status: 400 })
    }

    // Delete the firmware
    const success = await deleteFirmware(firmwareId)
    
    if (!success) {
      return NextResponse.json({ error: 'Failed to delete firmware' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Firmware deleted successfully'
    })
  } catch (error: any) {
    logger.error(`Error deleting firmware: ${error.message}`)
    return NextResponse.json(
      { error: 'Failed to delete firmware' },
      { status: 500 }
    )
  }
} 