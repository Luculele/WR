'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { FiHome, FiBarChart2, FiMap, FiSettings, FiLogOut, FiMenu, FiX, FiBell, FiShield } from 'react-icons/fi'
import { DashboardI18nProvider, useDashboardTranslations } from '@/providers/DashboardI18nProvider'
import SubscriptionOverlay from '@/components/SubscriptionOverlay'
import ProtectedRoute from '@/components/ProtectedRoute'
import DashboardLanguageSwitcher from '@/components/layout/DashboardLanguageSwitcher'
import { useSubscriptionStore } from '@/store/subscriptionStore'

// Wrap the main layout component to use the Dashboard translations
function DashboardLayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { t } = useDashboardTranslations('dashboard-layout')
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isClient, setIsClient] = useState(false)
  const [showSubscriptionOverlay, setShowSubscriptionOverlay] = useState(false)
  const { user, setUser, getIsPaidUser } = useSubscriptionStore()
  
  // Initialize isPaidUser state instead of calling getIsPaidUser directly
  const [isPaidUser, setIsPaidUser] = useState(false)
  
  useEffect(() => {
    setIsClient(true)
    
    // Now safe to check isPaidUser
    setIsPaidUser(getIsPaidUser())
    
    // Get user data
    const userData = localStorage.getItem('weatherev_user')
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData)
        setUser(parsedUser)
        
        // Show subscription overlay for unpaid users
        if (parsedUser.subscription === 'none') {
          setShowSubscriptionOverlay(true)
        }
      } catch (error) {
        console.error('Failed to parse user data', error)
      }
    }
  }, [setUser, getIsPaidUser])
  
  // Handle logout
  const handleLogout = async () => {
    console.log('Logging out user...')
    
    try {
      // Get the token from localStorage
      const token = localStorage.getItem('weatherev_token')
      
      if (token) {
        // Call the logout API endpoint
        const response = await fetch('/api/logout', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (!response.ok) {
          console.error('Failed to clear session data on server')
        }
      }
      
      // Set a flag in sessionStorage to indicate we're in the process of logging out
      sessionStorage.setItem('logging_out', 'true')
      
      // Start the navigation
      router.push('/login')
      
      // Clear user data after a delay to ensure navigation completes
      setTimeout(() => {
        console.log('Clearing local storage...')
        localStorage.removeItem('weatherev_token')
        localStorage.removeItem('weatherev_user')
        setUser(null)
        sessionStorage.removeItem('logging_out')
        console.log('Logout complete')
      }, 100) // Longer delay to ensure navigation completes
    } catch (error) {
      console.error('Error during logout:', error)
      // Still proceed with client-side logout even if server call fails
      router.push('/login')
    }
  }
  
  // Handle subscription
  const handleSubscribe = (planId: string) => {
    // In a real app, this would redirect to a payment flow
    // For our demo, we'll just update the user's subscription status
    if (user) {
      const updatedUser = { ...user, subscription: planId as 'pro' | 'business' | 'enterprise' }
      localStorage.setItem('weatherev_user', JSON.stringify(updatedUser))
      setUser(updatedUser)
      setIsPaidUser(true)
      setShowSubscriptionOverlay(false)
    }
  }

  // Handle view demo
  const handleViewDemo = () => {
    setShowSubscriptionOverlay(false)
  }
  
  const navigation = [
    { name: t('navigation.dashboard'), href: '/dashboard', icon: FiHome },
    { name: t('navigation.analytics'), href: '/dashboard/analytics', icon: FiBarChart2 },
    { name: t('navigation.map'), href: '/dashboard/map', icon: FiMap },
    { name: t('navigation.alerts'), href: '/dashboard/alerts', icon: FiBell },
    { name: t('navigation.regions'), href: '/dashboard/regions', icon: FiMap },
    { name: t('navigation.settings'), href: '/dashboard/settings', icon: FiSettings },
  ]
  
  // Add administration link only for admin users
  const isAdmin = user?.is_admin === true
  
  // Create an extended navigation array that includes admin page for admin users
  const extendedNavigation = isAdmin 
    ? [...navigation, { name: t('navigation.administration'), href: '/dashboard/administration', icon: FiShield }]
    : navigation

  // If not mounted yet, show nothing to avoid hydration mismatch
  if (!isClient) return null

  // Helper function to get subscription plan name
  const getSubscriptionPlanName = (subscription: string) => {
    if (subscription === 'none') return t('subscription.free')
    if (subscription === 'pro') return t('subscription.pro')
    if (subscription === 'business') return t('subscription.business')
    if (subscription === 'enterprise') return t('subscription.enterprise')
    return t('subscription.free')
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-100 ">
        {/* Mobile Navigation Header */}
        <header className="lg:hidden bg-white  shadow-sm p-4 flex justify-between items-center">
          <Link href="/" className="flex items-center">
            <Image 
              src="/logo.webp" 
              alt="Weather Revolution" 
              width={45} 
              height={50} 
            />
          </Link>
          
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-md text-gray-500 hover:bg-gray-100 "
          >
            {isMobileMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>
        </header>

        {/* Desktop Navigation */}
        <nav className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-white  shadow-lg">
          <div className="p-4 flex flex-col h-full">
            <Link href="/" className="flex items-center mb-8">
              <Image 
                src="/logo.webp" 
                alt="Weather Revolution" 
                width={150} 
                height={60} 
              />
            </Link>
            
            <div className="space-y-2">
              {extendedNavigation.map((link) => {
                const Icon = link.icon
                const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`w-full flex items-center px-4 py-2 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-primary-50 text-primary-600  '
                        : 'text-gray-600 hover:bg-gray-50  '
                    }`}
                  >
                    <Icon className="mr-3" />
                    {link.name}
                  </Link>
                )
              })}
            </div>
            
            <button
              onClick={handleLogout}
              className="mt-8 flex items-center px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors  "
            >
              <FiLogOut className="mr-3" />
              {t('logout')}
            </button>
            
            {/* User Profile at Bottom of Sidebar */}
            <div className="mt-auto pt-6 border-t border-gray-200 ">
              <div className="px-2 py-3 flex items-center">
                <Link href="/dashboard/settings" className="flex-grow flex items-center hover:bg-gray-50 rounded-lg transition-colors cursor-pointer py-1 px-1">
                  <div className="w-10 h-10 rounded-full overflow-hidden mr-3 flex-shrink-0">
                    <Image 
                      src={user?.profileImage || "/perfil.webp"} 
                      alt="User Profile" 
                      width={40} 
                      height={40}
                      className="object-cover w-full h-full"
                    />
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-medium truncate">{user?.name || 'User'}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {user && user.subscription !== 'none' ? 
                        getSubscriptionPlanName(user.subscription) : 
                        t('subscription.free')}
                    </p>
                  </div>
                </Link>
                <div className="ml-2">
                  <DashboardLanguageSwitcher dropUp={true} />
                </div>
              </div>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <main className="lg:pl-64">
          {children}
        </main>

        {/* Mobile Navigation Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-white ">
            <div className="p-4 flex flex-col h-full">
              <div className="flex justify-between items-center mb-8">
                <Link href="/dashboard" className="flex items-center">
                  <Image 
                    src="/logo.webp" 
                    alt="Weather Revolution" 
                    width={45} 
                    height={50} 
                  />
                </Link>
                
                <button 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 rounded-md text-gray-500 hover:bg-gray-100 "
                >
                  <FiX size={24} />
                </button>
              </div>
              
              {/* User Profile in Mobile Menu */}
              <div className="mb-6">
                <div className="bg-gray-50 rounded-lg p-3 flex items-center">
                  <Link href="/dashboard/settings" className="flex-grow flex items-center hover:bg-gray-100 rounded-lg transition-colors cursor-pointer py-1 px-2">
                    <div className="w-12 h-12 rounded-full overflow-hidden mr-3 flex-shrink-0">
                      <Image 
                        src={user?.profileImage || "/perfil.webp"} 
                        alt="User Profile" 
                        width={48} 
                        height={48}
                        className="object-cover w-full h-full"
                      />
                    </div>
                    <div>
                      <p className="font-medium">{user?.name || 'User'}</p>
                      <p className="text-sm text-gray-500 ">
                        {user && user.subscription !== 'none' ? 
                          getSubscriptionPlanName(user.subscription) : 
                          t('subscription.free')}
                      </p>
                    </div>
                  </Link>
                  <div className="ml-2">
                    <DashboardLanguageSwitcher dropUp={true} />
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                {extendedNavigation.map((link) => {
                  const Icon = link.icon
                  const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`)
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-primary-50 text-primary-600  '
                          : 'text-gray-600 hover:bg-gray-50  '
                      }`}
                    >
                      <Icon className="mr-3" />
                      {link.name}
                    </Link>
                  )
                })}
              </div>
              
              <button
                onClick={() => {
                  handleLogout()
                  setIsMobileMenuOpen(false)
                }}
                className="mt-8 flex items-center px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors  "
              >
                <FiLogOut className="mr-3" />
                {t('logout')}
              </button>
            </div>
            
            {/* Backdrop */}
            <div 
              className="absolute inset-0 -z-10  bg-opacity-50"
              onClick={() => setIsMobileMenuOpen(false)}
            ></div>
          </div>
        )}
        
        {/* Subscription Overlay */}
        {showSubscriptionOverlay && (
          <SubscriptionOverlay
            onClose={handleViewDemo}
          />
        )}
      </div>
    </ProtectedRoute>
  )
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Wrap everything with our provider
  return (
    <DashboardI18nProvider>
      <DashboardLayoutContent>
        {children}
      </DashboardLayoutContent>
    </DashboardI18nProvider>
  )
} 