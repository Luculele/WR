'use client'

import { useState, Suspense } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'

function VerificationPendingContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams.get('email') || ''
  const t = useTranslations('verification-pending')
  
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [resendError, setResendError] = useState('')

  const handleResendVerification = async () => {
    if (!email) {
      setResendError(t('resendEmail.error.missing'))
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
        setResendError(data.message || t('resendEmail.error.failed'))
      }
    } catch (error) {
      console.error('Error resending verification:', error)
      setResendStatus('error')
      setResendError(t('resendEmail.error.generic'))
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
        
        <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded mb-6  ">
          <p className="font-semibold">{t('registrationSuccess.heading')}</p>
          <p className="mt-2">{t('registrationSuccess.message')}</p>
        </div>
        
        <div className="mb-6">
          <p>{t('emailSent.intro')}</p>
          <p className="font-medium mt-2 text-center">{email}</p>
          <p className="mt-2">{t('emailSent.instruction')}</p>
        </div>
        
        <div className="border-t pt-6 mt-6">
          <h2 className="text-lg font-semibold mb-3">{t('noEmail.heading')}</h2>
          
          {resendStatus === 'sent' ? (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4  ">
              <p>{t('resendEmail.success')}</p>
            </div>
          ) : (
            <>
              <p className="mb-4">{t('noEmail.instructions')}</p>
              <ul className="list-disc pl-5 space-y-2 mb-4">
                <li>{t('noEmail.checkSpam')}</li>
                <li>{t('noEmail.checkAddress')}</li>
                <li>{t('noEmail.allowTime')}</li>
              </ul>
              
              {resendError && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4  ">
                  <p>{resendError}</p>
                </div>
              )}
              
              <button
                type="button"
                className="btn btn-primary w-full"
                onClick={handleResendVerification}
                disabled={resendStatus === 'sending'}
              >
                {resendStatus === 'sending' ? t('resendEmail.button.sending') : t('resendEmail.button.idle')}
              </button>
            </>
          )}
        </div>
        
        <div className="mt-6 text-center">
          <Link href="/" className="text-primary-600 hover:underline">
            {t('return')}
          </Link>
        </div>
      </div>
    </main>
  )
} 

export default function VerificationPending() {
  const t = useTranslations('verification-pending')
  
  return (
    <Suspense fallback={<div>{t('loading')}</div>}>
      <VerificationPendingContent />
    </Suspense>
  )
}