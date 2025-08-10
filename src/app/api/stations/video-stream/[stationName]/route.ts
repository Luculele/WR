import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { verifyJwtToken } from '@/utils/auth';
import { logger } from '@/utils/logger';

// Base directory where videos are stored
const VIDEO_BASE_DIR = '/home/reolinkftp';

const MAX_SESSION_DURATION_MINUTES = 5; // Configurable: how long a single recording session can be

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ stationName: string; }> }
) {
  const fullUrl = request.url;
  logger.info(`[API VideoStream GET] Incoming request: ${fullUrl}`);

  try {
    const { stationName } = await context.params;
    logger.info(`[API VideoStream GET] Station name: ${stationName}`);
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const specificFile = searchParams.get('file');
    logger.info(`[API VideoStream GET] Action: ${action}, File: ${specificFile}`);

    // Logic for handling specific file requests (e.g., from <video src>)
    if (specificFile) {
      logger.info(`[API VideoStream GET] Handling specific file request for: ${specificFile}`);
      const authHeader = request.headers.get('authorization');
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
      const deviceId = request.headers.get('x-device-id');
      logger.info(`[API VideoStream GET - File] AuthHeader present: ${!!authHeader}, Token present: ${!!token}, DeviceID present: ${!!deviceId}`);

      // If auth headers are present, validate them strictly
      if (token && deviceId) {
        logger.info('[API VideoStream GET - File] Auth headers present, validating...');
        const decoded = await verifyJwtToken(token, deviceId);
        if (!decoded) {
          logger.warn('[API VideoStream GET - File] Invalid token for video file request with headers');
          return new NextResponse('Unauthorized', { status: 401 });
        }
        logger.info(`[API VideoStream GET - File] Token decoded successfully for user ID: ${decoded.id}`);
        if (decoded.subscription === 'none') {
          logger.warn(`[API VideoStream GET - File] User ${decoded.id} (free) attempted to access video file with headers`);
          return new NextResponse('Subscription required', { status: 403 });
        }
        logger.info('[API VideoStream GET - File] User is subscribed. Proceeding to stream.');
      } else if (token || deviceId) {
        logger.warn('[API VideoStream GET - File] Partial auth headers provided.');
        return new NextResponse('Bad Request: Partial authentication headers', { status: 400 });
      }
      logger.info(`[API VideoStream GET - File] Proceeding to streamVideo for ${specificFile}.`);
      return streamVideo(stationName, specificFile, request);
    }

    logger.info('[API VideoStream GET] Not a specific file request. Handling as protected API action.');
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
    const deviceId = request.headers.get('x-device-id');
    logger.info(`[API VideoStream GET - Action] AuthHeader present: ${!!authHeader}, Token present: ${!!token}, DeviceID present: ${!!deviceId}`);

    if (!token || !deviceId) {
      logger.warn('[API VideoStream GET - Action] Missing token or device ID for non-file API request');
      return new NextResponse('Unauthorized', { status: 401 });
    }

    logger.info('[API VideoStream GET - Action] Validating token for API action...');
    const decoded = await verifyJwtToken(token, deviceId);
    if (!decoded) {
      logger.warn('[API VideoStream GET - Action] Invalid token for non-file API request');
      return new NextResponse('Unauthorized', { status: 401 });
    }
    logger.info(`[API VideoStream GET - Action] Token decoded successfully for user ID: ${decoded.id}`);

    if (decoded.subscription === 'none') {
      logger.warn(`[API VideoStream GET - Action] User ${decoded.id} (free) attempted protected API action`);
      return new NextResponse('Subscription required', { status: 403 });
    }
    logger.info('[API VideoStream GET - Action] User is subscribed.');

    if (action === 'playlist') {
      logger.info('[API VideoStream GET - Action] Action is playlist. Calling getVideoPlaylist.');
      return getVideoPlaylist(stationName);
    }
    
    logger.info(`[API VideoStream GET - Action] No specific action (?file or ?action=playlist). Defaulting to stream latest video for station ${stationName}.`);
    return streamLatestVideo(stationName, request);

  } catch (error) {
    logger.error(`[API VideoStream GET] Error: ${error}`);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

function getVideoPlaylist(stationName: string) {
  logger.info(`[API VideoStream getVideoPlaylist] Getting playlist for station: ${stationName}`);
  const stationDir = path.join(VIDEO_BASE_DIR, stationName);
  
  if (!fs.existsSync(stationDir)) {
    logger.warn(`[API VideoStream getVideoPlaylist] Station directory not found: ${stationDir}`);
    return NextResponse.json({ error: 'Station not found' }, { status: 404 });
  }
  
  try {
    const allFilesWithTimestamps = fs.readdirSync(stationDir)
      .filter(file => file.endsWith('.mp4'))
      .map(file => {
        const match = file.match(/_(\d{14})\.mp4$/);
        if (!match || !match[1]) return null;
        const tsStr = match[1];
        const year = parseInt(tsStr.substring(0, 4));
        const month = parseInt(tsStr.substring(4, 6)) - 1;
        const day = parseInt(tsStr.substring(6, 8));
        const hour = parseInt(tsStr.substring(8, 10));
        const minute = parseInt(tsStr.substring(10, 12));
        const second = parseInt(tsStr.substring(12, 14));
        const timestamp = new Date(year, month, day, hour, minute, second).getTime();
        return { file, timestamp };
      })
      .filter(item => item !== null) as { file: string, timestamp: number }[];

    if (allFilesWithTimestamps.length === 0) {
      logger.info(`[API VideoStream getVideoPlaylist] No MP4 files found in ${stationDir}`);
      return NextResponse.json({ videos: [] });
    }

    allFilesWithTimestamps.sort((a, b) => b.timestamp - a.timestamp);
    const newestFileTimestamp = allFilesWithTimestamps[0].timestamp;
    const sessionStartTimeThreshold = newestFileTimestamp - (MAX_SESSION_DURATION_MINUTES * 60 * 1000);

    const lastSessionFiles = allFilesWithTimestamps
      .filter(item => item.timestamp >= sessionStartTimeThreshold)
      .sort((a, b) => a.timestamp - b.timestamp);

    const videoUrls = lastSessionFiles.map(item =>
      `/api/stations/video-stream/${stationName}?file=${encodeURIComponent(item.file)}`
    );
    logger.info(`[API VideoStream getVideoPlaylist] Found ${videoUrls.length} videos for station ${stationName}.`);
    return NextResponse.json({ videos: videoUrls });
  } catch (error) {
    logger.error(`[API VideoStream getVideoPlaylist] Error reading directory for ${stationName}: ${error}`);
    return NextResponse.json({ error: 'Failed to read video directory' }, { status: 500 });
  }
}

function streamLatestVideo(stationName: string, request: NextRequest) {
  logger.info(`[API VideoStream streamLatestVideo] Attempting to stream latest video for ${stationName}`);
  const stationDir = path.join(VIDEO_BASE_DIR, stationName);
  
  if (!fs.existsSync(stationDir)) {
    logger.warn(`[API VideoStream streamLatestVideo] Station directory not found: ${stationDir}`);
    return new NextResponse('Station video directory not found', { status: 404 });
  }
  
  try {
    const files = fs.readdirSync(stationDir)
      .filter(file => file.endsWith('.mp4'))
      .sort((a, b) => {
        const timestampA = a.split('_')[2]?.split('.')[0] || '';
        const timestampB = b.split('_')[2]?.split('.')[0] || '';
        return timestampB.localeCompare(timestampA);
      });

    if (files.length === 0) {
      logger.warn(`[API VideoStream streamLatestVideo] No MP4 files found in ${stationDir}`);
      return new NextResponse('No video files found for this station', { status: 404 });
    }
    logger.info(`[API VideoStream streamLatestVideo] Streaming file: ${files[0]}`);
    return streamVideoFile(path.join(stationDir, files[0]), request);
  } catch (error) {
    logger.error(`[API VideoStream streamLatestVideo] Error for ${stationName}: ${error}`);
    return new NextResponse('Failed to stream video', { status: 500 });
  }
}

function streamVideo(stationName: string, fileName: string, request: NextRequest) {
  logger.info(`[API VideoStream streamVideo] Attempting to stream: station ${stationName}, file ${fileName}`);
  const filePath = path.join(VIDEO_BASE_DIR, stationName, fileName);
  
  if (!fs.existsSync(filePath)) {
    logger.warn(`[API VideoStream streamVideo] File not found: ${filePath}`);
    return new NextResponse('Video file not found', { status: 404 });
  }
  
  return streamVideoFile(filePath, request);
}

function streamVideoFile(videoFile: string, request: NextRequest) {
  logger.info(`[API VideoStream streamVideoFile] Streaming file: ${videoFile}`);
  try {
    const stat = fs.statSync(videoFile);
    const fileSize = stat.size;
    const range = request.headers.get('range');
    
    if (range) {
      logger.info(`[API VideoStream streamVideoFile] Range request: ${range}`);
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;
      
      try {
        const fileStream = fs.createReadStream(videoFile, { start, end });
        
        // Handle potential stream errors
        const errorHandler = (error: Error) => {
          logger.error(`[API VideoStream streamVideoFile] Stream error: ${error.message}`);
          // The stream will close itself on error
        };
        
        fileStream.on('error', errorHandler);
        
        return new NextResponse(fileStream as any, {
          status: 206,
          headers: {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunkSize.toString(),
            'Content-Type': 'video/mp4',
          },
        });
      } catch (streamError) {
        logger.error(`[API VideoStream streamVideoFile] Error creating stream for range request: ${streamError}`);
        return new NextResponse('Error streaming video file', { status: 500 });
      }
    } else {
      logger.info(`[API VideoStream streamVideoFile] No range request, streaming full file.`);
      
      try {
        const fileStream = fs.createReadStream(videoFile);
        
        // Handle potential stream errors
        const errorHandler = (error: Error) => {
          logger.error(`[API VideoStream streamVideoFile] Stream error: ${error.message}`);
          // The stream will close itself on error
        };
        
        fileStream.on('error', errorHandler);
        
        return new NextResponse(fileStream as any, {
          status: 200,
          headers: {
            'Content-Length': fileSize.toString(),
            'Content-Type': 'video/mp4',
          },
        });
      } catch (streamError) {
        logger.error(`[API VideoStream streamVideoFile] Error creating stream for full file: ${streamError}`);
        return new NextResponse('Error streaming video file', { status: 500 });
      }
    }
  } catch (error) {
    logger.error(`[API VideoStream streamVideoFile] Error streaming file ${videoFile}: ${error}`);
    return new NextResponse('Internal Server Error while streaming file', { status: 500 });
  }
} 