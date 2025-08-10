'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { FiArrowLeft } from 'react-icons/fi'

export default function ForgotPassword() {
  const router = useRouter()
  const t = useTranslations('forgot-password')
  
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    
    try {
      // Call the password reset API
      const response = await fetch('/api/email/password-reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setSuccess(t('successMessage', { email }))
        setEmail('')
      } else {
        setError(data.message || t('errors.generic'))
      }
    } catch (err) {
      setError(t('errors.generic'))
      console.error(err)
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
        
        <p className="text-gray-600  mb-6">
          {t('description')}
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
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('emailPlaceholder')}
            />
          </div>
          
          <button
            type="submit"
            className="btn btn-primary w-full mt-4"
            disabled={loading}
          >
            {loading ? t('sending') : t('sendResetLink')}
          </button>
        </form>
        
        <div className="mt-6 text-center">
          <p>
            {t('rememberPassword')}{' '}
            <Link href="/login" className="text-primary-600 hover:underline">
              {t('backToLogin')}
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
} 