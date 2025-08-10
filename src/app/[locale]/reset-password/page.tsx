'use client'

import { useState, useEffect, Suspense } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { FiArrowLeft, FiLock } from 'react-icons/fi'
 
function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('reset-password')
  
  const [token, setToken] = useState<string>('')
  const [formData, setFormData] = useState({
    newPassword: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [tokenValid, setTokenValid] = useState<boolean | null>(null)

  useEffect(() => {
    const tokenParam = searchParams.get('token')
    if (tokenParam) {
      setToken(tokenParam)
      // Verify token validity
      validateToken(tokenParam)
    } else {
      setTokenValid(false)
      setError(t('errors.invalidToken'))
    }
  }, [searchParams, t])

  const validateToken = async (token: string) => {
    try {
      const response = await fetch('/api/email/validate-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      })
      
      if (response.ok) {
        setTokenValid(true)
      } else {
        setTokenValid(false)
        setError(t('errors.expiredToken'))
      }
    } catch (err) {
      console.error('Error validating token:', err)
      setTokenValid(false)
      setError(t('errors.validationError'))
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validation
    if (formData.newPassword !== formData.confirmPassword) {
      setError(t('errors.passwordsDoNotMatch'))
      return
    }
    
    if (formData.newPassword.length < 8) {
      setError(t('errors.passwordTooShort'))
      return
    }
    
    setError('')
    setLoading(true)
    
    try {
        const response = await fetch('/api/user/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          newPassword: formData.newPassword,
        }),
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setSuccess(t('success'))
        setFormData({
          newPassword: '',
          confirmPassword: '',
        })
        
        // Redirect to login page after 3 seconds
        setTimeout(() => {
          router.push('/?reset=success')
        }, 3000)
      } else {
        setError(data.message || t('errors.resetFailed'))
      }
    } catch (err) {
      console.error('Error resetting password:', err)
      setError(t('errors.genericError'))
    } finally {
      setLoading(false)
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
        <div className="flex items-center mb-4">
          <Link href="/" className="text-gray-500 hover:text-gray-800   mr-2">
            <FiArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
        </div>
        
        {tokenValid === false && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4  ">
            {error}
            <div className="mt-4 text-center">
              <Link href="/forgot-password" className="text-primary-600 hover:underline">
                {t('requestNewLink')}
              </Link>
            </div>
          </div>
        )}
        
        {tokenValid === null && (
          <div className="text-center py-4">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            <p className="mt-2">{t('validating')}</p>
          </div>
        )}
        
        {tokenValid === true && (
          <>
            <p className="text-gray-600  mb-6">
              {t('instruction')}
            </p>
            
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
            
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block mb-1 font-medium" htmlFor="newPassword">
                  <FiLock className="inline mr-2" /> {t('newPassword')}
                </label>
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  className="input w-full"
                  value={formData.newPassword}
                  onChange={handleChange}
                  required
                  disabled={loading || !!success}
                  minLength={8}
                />
              </div>
              
              <div className="mb-4">
                <label className="block mb-1 font-medium" htmlFor="confirmPassword">
                  <FiLock className="inline mr-2" /> {t('confirmPassword')}
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  className="input w-full"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={loading || !!success}
                  minLength={8}
                />
              </div>
              
              <button 
                type="submit" 
                className="btn btn-primary w-full mt-4"
                disabled={loading || !!success}
              >
                {loading ? t('resettingPassword') : t('resetPassword')}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  )
} 

export default function ResetPassword() {
  const t = useTranslations('reset-password')
  
  return (
    <Suspense fallback={<div>{t('loading')}</div>}>
      <ResetPasswordContent />
    </Suspense>
  )
}