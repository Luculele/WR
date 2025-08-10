'use client'

import { usePathname } from 'next/navigation'
import ConditionalHeader from '../ConditionalHeader'
import ClientFooter from './ClientFooter'
import React from 'react'

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // Do not show footer on dashboard pages
  const showFooter = !pathname.includes('/dashboard')

  // We can add similar logic for the header if needed later
  const showHeader = true // Assuming header is always shown for now

  return (
    <div className="flex flex-col min-h-screen">
      {showHeader && <ConditionalHeader />}
      <main className="flex-grow pt-16 conditional-padding">
        {children}
      </main>
      {showFooter && <ClientFooter />}
    </div>
  )
} 