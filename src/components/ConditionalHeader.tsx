'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import ClientHeader from './ClientHeader'

export default function ConditionalHeader() {
  const pathname = usePathname()
  
  // Handle localized routes - check if any part of the path after locale contains /dashboard
  const isDashboardPage = pathname?.includes('/dashboard')
  
  useEffect(() => {
    // Handle padding with JavaScript for the main content
    const mainContent = document.querySelector('.conditional-padding')
    if (mainContent) {
      if (isDashboardPage) {
        mainContent.classList.remove('pt-16')
      } else {
        mainContent.classList.add('pt-16')
      }
    }
  }, [pathname, isDashboardPage])
  
  // Don't show the header on dashboard routes
  if (isDashboardPage) {
    return null
  }
  
  return <ClientHeader />
} 