'use client'

import DashboardRedirect from '@/components/Dashboard/DashboardRedirect'

export default function LocalizedDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // This layout will handle redirection for any dashboard route
  return <DashboardRedirect />
} 