'use client'

import { useState, useEffect, Suspense } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import * as FingerprintJS from '@fingerprintjs/fingerprintjs'

// Define user types for different subscription states
interface User {
  email: string;
  name: string;
  subscription: 'none' | 'pro' | 'business' | 'enterprise';
  token: string;
  deviceId?: string;
  profileImage?: string;
  phone?: string;
}

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('login')
  const setUser = useSubscriptionStore(state => state.setUser)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [isAlreadyLoggedIn, setIsAlreadyLoggedIn] = useState(false)
  const [forceLogoutLoading, setForceLogoutLoading] = useState(false)
  const [deviceId, setDeviceId] = useState<string>('')

  useEffect(() => {
    // Initialize FingerprintJS and get device ID
    const initFingerprint = async () => {
      try {
        const fp = await FingerprintJS.load();
        const result = await fp.get();
        setDeviceId(result.visitorId);
      } catch (err) {
        console.error('Error initializing fingerprint:', err);
      }
    };

    initFingerprint();

    // Check if user just registered
    if (searchParams.get('registered') === 'true') {
      setSuccess(t('registrationSuccess'))
    }
    
    // Check for error in URL
    const errorParam = searchParams.get('error');
    if (errorParam) {
      // Use predefined message if available, otherwise use the error parameter value
      const errorKey = errorParam as string;
      const errorMessages = t.raw('errorMessages') as Record<string, string>;
      const errorMessage = errorMessages[errorKey] || errorParam;
      // Truncate message to 100 characters if needed
      setError(errorMessage.length > 200 ? errorMessage.substring(0, 197) + '...' : errorMessage);
    }
  }, [searchParams, t]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    setIsAlreadyLoggedIn(false)
    
    if (!deviceId) {
      setError(t('deviceError'))
      setLoading(false)
      return
    }
    
    try {
      // Get device info
      const deviceInfo = {
        deviceId,
        browser: navigator.userAgent,
        platform: navigator.platform,
        language: navigator.language
      }

      // Call the real authentication API
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          deviceInfo
        }),
      })
      
      const data = await response.json()
      
      if (!response.ok) {
        // Special handling for unverified email
        if (data.code === 'EMAIL_NOT_VERIFIED' && data.email) {
          // Redirect to verification pending page with email
          router.push(`/verification-pending?email=${encodeURIComponent(data.email)}`)
          return
        }
        
        // Special handling for already logged in user
        if (data.code === 'USER_ALREADY_LOGGED_IN') {
          setError(t('alreadyLoggedIn'))
          setIsAlreadyLoggedIn(true)
          return
        }
        
        setError(data.error || t('loginError'))
        return
      }
      
      // Store token in localStorage
      localStorage.setItem('weatherev_token', data.token)
      
      // Store user data in localStorage
      localStorage.setItem('weatherev_user', JSON.stringify({
        email: data.user.email,
        name: data.user.name,
        subscription: data.user.subscription,
        token: data.token,
        profileImage: data.user.profileImage,
        phone: data.user.phone,
        is_admin: data.user.is_admin,
        deviceId // Store deviceId with user data
      }))
      
      // Set user in the store
      setUser({
        email: data.user.email,
        name: data.user.name,
        subscription: data.user.subscription,
        token: data.token,
        profileImage: data.user.profileImage,
        phone: data.user.phone,
        is_admin: data.user.is_admin,
        deviceId // Include deviceId in store
      })
      
      // Redirect to dashboard
      router.push('/dashboard')
    } catch (err) {
      setError(t('loginError'))
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleForceLogout = async () => {
    setForceLogoutLoading(true)
    try {
      if (!deviceId) {
        setError(t('deviceError'))
        return
      }

      // Now call the logout API for this email with device info
      const logoutResponse = await fetch('/api/logout/force', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          deviceId
        }),
      })
      
      const logoutData = await logoutResponse.json()
      
      if (!logoutResponse.ok) {
        setError(logoutData.error || t('forceLogoutError'))
        return
      }
      
      // If logout was successful, try to login again
      setSuccess(t('sessionTerminated'))
      setIsAlreadyLoggedIn(false)
      
      // Slight delay to ensure database update completes
      setTimeout(() => {
        handleSubmit(new Event('submit') as unknown as React.FormEvent)
      }, 1000)
    } catch (err) {
      setError(t('forceLogoutError'))
      console.error(err)
    } finally {
      setForceLogoutLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 bg-gray-50 ">
      <div className="mb-8">
        <Image 
          src="/logo.webp" 
          alt="Weather Revolution Logo" 
          width={200} 
          height={80} 
          priority
        />
      </div>
      
      <div className="card max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6 text-center">{t('title')}</h1>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4  ">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4  ">
            {success}
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block mb-1 font-medium">
              {t('email')}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="input w-full"
              value={formData.email}
              onChange={handleChange}
              placeholder={t('emailPlaceholder')}
            />
          </div>
          
          <div>
            <label htmlFor="password" className="block mb-1 font-medium">
              {t('password')}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="input w-full"
              value={formData.password}
              onChange={handleChange}
              placeholder={t('passwordPlaceholder')}
            />
          </div>
          
          <div className="text-right">
            <Link href="/forgot-password" className="text-sm text-primary-600 hover:underline">
              {t('forgotPassword')}
            </Link>
          </div>
          
          {isAlreadyLoggedIn ? (
            <button
              type="submit"
              onClick={handleForceLogout}
              className="btn btn-primary w-full"
              disabled={forceLogoutLoading}
            >
              {forceLogoutLoading ? t('processing') : t('forceLogout')}
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={loading}
            >
              {loading ? t('signingIn') : t('signIn')}
            </button>
          )}
        </form>
        
        <div className="mt-6 text-center">
          <p>
            {t('noAccount')}{' '}
            <Link href="/register" className="text-primary-600 hover:underline">
              {t('signUp')}
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}

export default function LoginPage() {
  const t = useTranslations('login')
  
  return (
    <Suspense fallback={<div>{t('loading')}</div>}>
      <LoginContent />
    </Suspense>
  )
} 