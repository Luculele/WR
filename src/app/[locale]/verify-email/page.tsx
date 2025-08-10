'use client'

import { useState, useEffect, Suspense } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'

function VerifyEmailContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')
  const t = useTranslations('verify-email')
  
  const [verificationStatus, setVerificationStatus] = useState<'verifying' | 'success' | 'error'>('verifying')
  const [errorMessage, setErrorMessage] = useState('')
  const [email, setEmail] = useState('')
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [resendError, setResendError] = useState('')

  useEffect(() => {
    if (!token) {
      setVerificationStatus('error')
      setErrorMessage(t('states.error.errors.tokenMissing'))
      return
    }

    const verifyEmail = async () => {
      try {
        const response = await fetch('/api/email/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token }),
        })

        const data = await response.json()

        if (response.ok && data.success) {
          setVerificationStatus('success')
        } else {
          setVerificationStatus('error')
          setErrorMessage(data.message || t('states.error.errors.verificationFailed'))
        }
      } catch (error) {
        console.error('Error verifying email:', error)
        setVerificationStatus('error')
        setErrorMessage(t('states.error.errors.genericError'))
      }
    }

    verifyEmail()
  }, [token, t])

  const handleResendVerification = async () => {
    if (!email) {
      setResendError(t('resend.form.errors.emailRequired'))
      return
    }
    
    setResendStatus('sending')
    setResendError('')
    
    try {
      const response = await fetch('/api/email/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        setResendStatus('sent')
      } else {
        setResendStatus('error')
        setResendError(data.message || t('resend.form.errors.sendFailed'))
      }
    } catch (error) {
      console.error('Error resending verification:', error)
      setResendStatus('error')
      setResendError(t('resend.form.errors.genericError'))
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
        {verificationStatus === 'verifying' && (
          <>
            <h1 className="text-2xl font-bold mb-6 text-center">{t('states.verifying.title')}</h1>
            <div className="flex justify-center mb-4">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
            </div>
            <p className="text-center">{t('states.verifying.message')}</p>
          </>
        )}
        
        {verificationStatus === 'success' && (
          <>
            <h1 className="text-2xl font-bold mb-6 text-center">{t('states.success.title')}</h1>
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4  ">
              <p>{t('states.success.message')}</p>
            </div>
            <p className="mb-4">{t('states.success.description')}</p>
            <div className="flex justify-center">
              <Link href="/login" className="btn btn-primary">
                {t('states.success.signInButton')}
              </Link>
            </div>
          </>
        )}
        
        {verificationStatus === 'error' && (
          <>
            <h1 className="text-2xl font-bold mb-6 text-center">{t('states.error.title')}</h1>
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4  ">
              <p>{errorMessage || t('states.error.defaultMessage')}</p>
            </div>
            
            <div className="mt-6">
              <h2 className="text-lg font-semibold mb-3">{t('resend.title')}</h2>
              <p className="mb-4">{t('resend.description')}</p>
              
              {resendStatus === 'sent' ? (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4  ">
                  <p>{t('resend.form.success')}</p>
                </div>
              ) : (
                <form className="space-y-4">
                  <div>
                    <label htmlFor="email" className="block mb-1 font-medium">{t('resend.form.emailLabel')}</label>
                    <input
                      id="email"
                      type="email"
                      className="input w-full"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('resend.form.emailPlaceholder')}
                      required
                    />
                  </div>
                  
                  {resendError && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded  ">
                      <p>{resendError}</p>
                    </div>
                  )}
                  
                  <button
                    type="button"
                    className="btn btn-primary w-full"
                    onClick={handleResendVerification}
                    disabled={resendStatus === 'sending'}
                  >
                    {resendStatus === 'sending' ? t('resend.form.submitButton.sending') : t('resend.form.submitButton.idle')}
                  </button>
                </form>
              )}
            </div>
            
            <div className="mt-6 text-center">
              <Link href="/" className="text-primary-600 hover:underline">
                {t('return')}
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  )
} 

export default function VerifyEmail() {
  const t = useTranslations('verify-email')
  
  return (
    <Suspense fallback={<div>{t('loading')}</div>}>
      <VerifyEmailContent />
    </Suspense>
  )
}
