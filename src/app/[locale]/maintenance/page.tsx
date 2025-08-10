'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { FiArrowLeft, FiMail, FiTool, FiClock } from 'react-icons/fi'
import { Link } from '@/i18n/navigation'

export default function MaintenancePage() {
  const router = useRouter()
  const t = useTranslations('maintenance')
  
  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="bg-blue-600 p-6 text-white text-center">
          <FiTool className="w-16 h-16 mx-auto mb-4" />
          <h1 className="text-3xl font-bold">{t('title')}</h1>
        </div>
        
        <div className="p-8 text-center">
          <div className="flex items-center justify-center mb-6 text-blue-600">
            <FiClock className="w-8 h-8 mr-2" />
            <span className="text-xl font-medium">{t('soon')}</span>
          </div>
          
          <p className="text-gray-600 mb-8">
            {t('message')}
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-8">
            <h2 className="text-lg font-medium text-blue-800 mb-2">{t('whyTitle')}</h2>
            <p className="text-blue-700">
              {t('whyMessage')}
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => router.back()}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
            >
              <FiArrowLeft />
              {t('goBack')}
            </button>
            
            <Link
              href="/contact"
              className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              <FiMail />
              {t('contactUs')}
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
} 