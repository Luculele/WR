'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSubscriptionStore } from '@/store/subscriptionStore'

interface ProtectedRouteProps {
  children: React.ReactNode
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const router = useRouter()
  const [isVerifying, setIsVerifying] = useState(true)
  const { setUser } = useSubscriptionStore()

  useEffect(() => {
    // Only run in browser environment
    if (typeof window === 'undefined') return;
    
    const verifyAuthentication = async () => {
      try {
        // Check if token exists
        const token = localStorage.getItem('weatherev_token')
        if (!token) {
          console.log('No token found, redirecting to login')
          handleLogout()
          return
        }

        // Get device ID from user data
        const userData = localStorage.getItem('weatherev_user')
        if (!userData) {
          console.log('No user data found, redirecting to login')
          handleLogout()
          return
        }

        let user
        try {
          user = JSON.parse(userData)
        } catch (error) {
          console.error('Failed to parse user data', error)
          handleLogout()
          return
        }

        if (!user.deviceId) {
          console.log('No device ID found, redirecting to login')
          handleLogout()
          return
        }

        // Verify token with API
        const response = await fetch('/api/auth/verify-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'x-device-id': user.deviceId
          }
        })

        if (!response.ok) {
          console.log('Token verification failed')
          handleLogout()
          return
        }

        // Set user in store
        setUser(user)
        setIsVerifying(false)
      } catch (error) {
        console.error('Authentication verification error:', error)
        handleLogout()
      }
    }

    verifyAuthentication()
  }, [router, setUser])

  const handleLogout = () => {
    if (typeof window === 'undefined') return;
    
    localStorage.removeItem('weatherev_token')
    localStorage.removeItem('weatherev_user')
    setUser(null)
    router.push('/login')
  }

  // Don't show loading spinner during server-side rendering
  if (typeof window === 'undefined') {
    return <>{children}</>
  }

  if (isVerifying) {
    // Show loading state while verifying authentication
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return <>{children}</>
} 