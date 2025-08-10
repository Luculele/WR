import { NextRequest, NextResponse } from 'next/server'
import { verifyJwtToken } from '@/utils/auth'
import { getFirmwareContent, updateFirmwareContent } from '@/services/firmwareService'
import { logger } from '@/utils/logger'

export async function GET(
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
      return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 })
    }

    // Await the params object
    const { id } = await context.params

    // Ensure id is a valid number
    const firmwareId = parseInt(id)
    if (isNaN(firmwareId)) {
      return NextResponse.json({ error: 'Invalid firmware ID' }, { status: 400 })
    }

    const content = await getFirmwareContent(firmwareId)
    if (!content) {
      return NextResponse.json({ error: 'Firmware not found' }, { status: 404 })
    }

    return new NextResponse(content)
  } catch (error: any) {
    logger.error(`Error getting firmware content: ${error.message}`)
    return NextResponse.json(
      { error: 'Failed to get firmware content' },
      { status: 500 }
    )
  }
}

export async function PUT(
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
      return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 })
    }

    const { content } = await request.json()
    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    }

    // Await the params object
    const { id } = await context.params

    // Ensure id is a valid number
    const firmwareId = parseInt(id)
    if (isNaN(firmwareId)) {
      return NextResponse.json({ error: 'Invalid firmware ID' }, { status: 400 })
    }

    // Update firmware content and recompile
    const result = await updateFirmwareContent(firmwareId, content)

    return NextResponse.json({ 
      success: true, 
      message: 'Firmware content updated and recompiled successfully',
      firmware: result
    })
  } catch (error: any) {
    logger.error(`Error updating firmware content: ${error.message}`)
    
    // Handle specific error cases
    if (error.message.includes('Failed to compile firmware')) {
      return NextResponse.json(
        { error: 'Failed to compile firmware. Please check the source code and try again.' },
        { status: 422 }
      )
    }
    
    return NextResponse.json(
      { error: error.message || 'Failed to update firmware content' },
      { status: 500 }
    )
  }
} 