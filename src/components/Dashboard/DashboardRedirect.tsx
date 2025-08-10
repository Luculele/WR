'use client'

import { useEffect, useState, Suspense } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useLocale } from 'next-intl'

// Separate component that uses searchParams
function DashboardRedirectInner() {
  const pathname = usePathname()
  const router = useRouter()
  const locale = useLocale()
  const searchParams = useSearchParams()
  const [isRedirecting, setIsRedirecting] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      // If we're on a localized dashboard route, redirect to the non-localized version
      if (pathname.startsWith(`/${locale}/dashboard`)) {
        // Remove the locale prefix
        const newPath = pathname.replace(`/${locale}/dashboard`, '/dashboard')
        
        // Get query string
        const queryString = searchParams?.toString() || ''
        const destinationPath = queryString ? `${newPath}?${queryString}` : newPath
        
        // Redirect to the non-localized path
        console.log(`Redirecting from ${pathname} to ${destinationPath}`)
        router.replace(destinationPath)
      } else {
        // If we're not on a localized dashboard route, something went wrong
        setIsRedirecting(false)
        setError('Invalid route for redirection')
      }
    } catch (err) {
      console.error('Redirection error:', err)
      setIsRedirecting(false)
      setError('Failed to redirect to dashboard')
    }
  }, [pathname, router, locale, searchParams])

  // Show error if redirection failed
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-red-500 font-medium mb-4">{error}</div>
        <button 
          onClick={() => window.location.href = '/dashboard'}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Go to Dashboard
        </button>
      </div>
    )
  }

  // Show a loading indicator during redirection
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
    </div>
  )
}

/**
 * A component that redirects from localized dashboard routes (/en/dashboard/*) 
 * to non-localized dashboard routes (/dashboard/*)
 */
export default function DashboardRedirect() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    }>
      <DashboardRedirectInner />
    </Suspense>
  )
} 