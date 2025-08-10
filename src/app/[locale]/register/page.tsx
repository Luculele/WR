'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { useRouter } from 'next/navigation'

export default function Register() {
  const router = useRouter()
  const t = useTranslations('register')
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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
    
    // Basic validation
    if (formData.password !== formData.confirmPassword) {
      setError(t('errors.passwordsDoNotMatch'))
      return
    }
    
    if (formData.password.length < 8) {
      setError(t('errors.passwordTooShort'))
      return
    }
    
    setLoading(true)
    
    try {
      // Call the registration API
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
        }),
      })
      
      const data = await response.json()
      
      if (!response.ok) {
        // Display the detailed error message from the API if available
        let errorMessage = data.message || t('errors.registrationFailed')
        
        // If there are additional details, add them for debugging
        if (data.details) {
          console.error('Registration error details:', data.details)
          errorMessage += ` (${data.details})`
        }
        
        setError(errorMessage)
        return
      }
      
      // Redirect to verification pending page
      router.push('/verification-pending?email=' + encodeURIComponent(formData.email))
    } catch (err) {
      console.error('Registration error:', err)
      setError(t('errors.genericError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 bg-gray-50 ">
      <div className="mb-8">
        <Link href="/">
          <Image 
            src="/logo.webp" 
            alt="Weather Revolution Logo" 
            width={180} 
            height={72} 
            priority
          />
        </Link>
      </div>
      
      <div className="card max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6 text-center">{t('title')}</h1>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4  ">
            {error}
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block mb-1 font-medium">
              {t('fullName')}
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              className="input w-full"
              value={formData.name}
              onChange={handleChange}
              placeholder={t('fullNamePlaceholder')}
            />
          </div>
          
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
          
          <div>
            <label htmlFor="confirmPassword" className="block mb-1 font-medium">
              {t('confirmPassword')}
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              required
              className="input w-full"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder={t('confirmPasswordPlaceholder')}
            />
          </div>
          
          <button
            type="submit"
            className="btn btn-primary w-full"
            disabled={loading}
          >
            {loading ? t('creatingAccount') : t('createAccount')}
          </button>
        </form>
        
        <div className="mt-6 text-center">
          <p>
            {t('alreadyHaveAccount')}{' '}
            <Link href="/login" className="text-primary-600 hover:underline">
              {t('signIn')}
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
} 