'use client'

import { useState, useEffect, useRef } from 'react'
import { useSubscriptionStore } from '@/store/subscriptionStore'

interface StationVideoPlayerProps {
  stationName: string
  isActive: boolean
  className?: string
}

export default function StationVideoPlayer({ stationName, isActive, className = '' }: StationVideoPlayerProps) {
  const [videoUrls, setVideoUrls] = useState<string[]>([])
  const [currentVideoIndex, setCurrentVideoIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timestamp, setTimestamp] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const user = useSubscriptionStore(state => state.user)
  
  // Extract timestamp from video URL
  const extractTimestamp = (url: string): string => {
    // Expected format: /api/stations/video-stream/STATIONNAME?file=something_YYYYMMDDHHMMSS.mp4
    const match = url.match(/_(\d{14})\.mp4/);
    if (match && match[1]) {
      const tsStr = match[1];
      const year = parseInt(tsStr.substring(0, 4));
      const month = parseInt(tsStr.substring(4, 6)) - 1;
      const day = parseInt(tsStr.substring(6, 8));
      const hour = parseInt(tsStr.substring(8, 10));
      const minute = parseInt(tsStr.substring(10, 12));
      const second = parseInt(tsStr.substring(12, 14));
      const date = new Date(year, month, day, hour, minute, second);
      return date.toLocaleString();
    }
    return 'Unknown time';
  };
  
  // Function to safely play video with retry logic
  const safePlayVideo = async () => {
    if (!videoRef.current) return;
    
    try {
      setIsPlaying(true);
      await videoRef.current.play();
    } catch (error: any) {
      console.error('Error playing video:', error);
      
      // Handle specific error types
      if (error.name === 'AbortError') {
        console.log('Play request was aborted, will retry in 1 second');
        setTimeout(() => {
          if (videoRef.current) {
            safePlayVideo();
          }
        }, 1000);
      } else {
        setIsPlaying(false);
        // For other errors, we'll rely on our other event handlers to recover
      }
    }
  };
  
  // Fetch the playlist of videos for this station
  useEffect(() => {
    if (!isActive || !stationName || !user?.token || !user?.deviceId) {
      // If not active or missing crucial data, stop any polling and clear videos
      setVideoUrls([])
      setCurrentVideoIndex(0)
      return
    }

    let isMounted = true // Flag to prevent state updates on unmounted component

    async function fetchAndSetPlaylist() {
      if (!isMounted) return;
      
      setLoading(true) // Show loading when fetching/re-fetching
      
      try {
        const headers: HeadersInit = {
          'Authorization': `Bearer ${user!.token}`,
          'x-device-id': user!.deviceId!
        }
        
        const response = await fetch(`/api/stations/video-stream/${stationName}?action=playlist`, {
          headers,
          // Add cache control to prevent stale responses
          cache: 'no-store'
        })
        
        if (!response.ok) {
          throw new Error(`Failed to fetch video playlist: ${response.status} ${response.statusText}`)
        }
        
        const data = await response.json()
        
        if (!isMounted) return

        if (data.videos && data.videos.length > 0) {
          // Check if the new playlist is different from the current one
          if (videoUrls.length === 0 || (data.videos[0] !== videoUrls[0])) {
            setVideoUrls(data.videos)
            setCurrentVideoIndex(0) // Start from the beginning of the new session
            // Set timestamp for the first video
            setTimestamp(extractTimestamp(data.videos[0]))
          } else {
            // Playlist is the same, no need to update, just ensure urls are set
            if (videoUrls.length === 0) {
              setVideoUrls(data.videos)
              setTimestamp(extractTimestamp(data.videos[0]))
            }
          }
        } else {
          setVideoUrls([]) // No videos, clear the list
          setTimestamp(null)
          setError('No videos available for this station')
        }
      } catch (err) {
        console.error('Error fetching video playlist:', err)
        if (isMounted) setError('Failed to load videos')
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    
    fetchAndSetPlaylist() // Initial fetch

    const intervalId = setInterval(fetchAndSetPlaylist, 2 * 60 * 1000) // Poll every 2 minutes

    return () => {
      isMounted = false
      clearInterval(intervalId)
    }
  }, [stationName, isActive, user?.token, user?.deviceId, videoUrls])
  
  // Handle video ending - move to next video in playlist
  const handleVideoEnd = () => {
    if (videoUrls.length > 1) {
      // Calculate next index, reset to 0 if we reached the end of the sequence
      const newIndex = (currentVideoIndex + 1) % videoUrls.length
      setCurrentVideoIndex(newIndex)
      setTimestamp(extractTimestamp(videoUrls[newIndex]))
    } else if (videoUrls.length === 1 && videoRef.current) {
      // For a single video, manually restart it
      videoRef.current.currentTime = 0
      safePlayVideo();
    }
  }
  
  // When current video index changes, load the new video
  useEffect(() => {
    if (!videoRef.current || videoUrls.length === 0) return;
    
    // Add event listeners for error handling
    const handleError = (e: ErrorEvent) => {
      console.error('Video error event:', e);
      // If we get a network error, try reloading after a delay
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.load();
          safePlayVideo();
        }
      }, 2000);
    };
    
    const handleStalled = () => {
      console.log('Video stalled, attempting to reload');
      if (videoRef.current) {
        videoRef.current.load();
        safePlayVideo();
      }
    };
    
    const video = videoRef.current;
    
    // Clean up any existing handlers
    video.removeEventListener('error', handleError as EventListener);
    video.removeEventListener('stalled', handleStalled);
    
    // Set up new handlers
    video.addEventListener('error', handleError as EventListener);
    video.addEventListener('stalled', handleStalled);
    
    // Initial load and play
    video.load();
    safePlayVideo();
    
    return () => {
      // Clean up when component unmounts or video index changes
      if (video) {
        video.removeEventListener('error', handleError as EventListener);
        video.removeEventListener('stalled', handleStalled);
      }
    };
  }, [currentVideoIndex, videoUrls]);
  
  // Handle visibility change to restart video playback when tab becomes visible again
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && videoRef.current) {
        if (!isPlaying) {
          safePlayVideo();
        }
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isPlaying])
  
  // Add a focus event listener to try playback when window gets focus
  useEffect(() => {
    const handleFocus = () => {
      if (videoRef.current && !isPlaying) {
        safePlayVideo();
      }
    };
    
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [isPlaying]);
  
  if (!isActive) {
    return null
  }
  
  if (loading) {
    return (
      <div className={`flex items-center justify-center w-full h-full bg-gray-100 ${className}`}>
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em]" role="status">
          <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">Loading video...</span>
        </div>
      </div>
    )
  }
  
  if (error || videoUrls.length === 0) {
    return (
      <div className={`flex items-center justify-center w-full h-full bg-gray-100 ${className}`}>
        <div className="text-center p-4">
          <p className="text-gray-500">{error || 'No video available'}</p>
        </div>
      </div>
    )
  }
  
  return (
    <div className={`relative w-full h-full ${className}`}>
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        onEnded={handleVideoEnd}
        onPlaying={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      >
        <source 
          src={`${videoUrls[currentVideoIndex]}`}
          type="video/mp4"
        />
        Your browser does not support the video tag.
      </video>
      
      <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-xs">
        {timestamp || 'Unknown time'} • {`Video ${currentVideoIndex + 1}/${videoUrls.length}`}
      </div>
    </div>
  )
} 