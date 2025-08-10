import { useState } from 'react'
import Link from 'next/link'
import { FiAlertTriangle } from 'react-icons/fi'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'

interface ConfirmRegionModalProps {
  regionName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmRegionModal({ regionName, onConfirm, onCancel }: ConfirmRegionModalProps) {
  const { t, raw } = useDashboardTranslations('regions')
  const [termsAccepted, setTermsAccepted] = useState(false)
  
  // Get the consequences array from translations
  const consequences = raw('confirmModal.consequences') || []

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white  rounded-lg w-full max-w-md relative">
        {/* Header */}
        <div className="p-4 border-b ">
          <h3 className="text-lg font-semibold text-gray-900 ">
            {t('confirmModal.title')}
          </h3>
        </div>

        {/* Warning Box */}
        <div className="p-4 bg-yellow-50/50  border-b border-yellow-100 ">
          <div className="flex gap-2">
            <FiAlertTriangle className="h-5 w-5 text-yellow-600  flex-shrink-0 mt-0.5" />
            <p className="text-sm text-yellow-800 ">
              {t('confirmModal.warning')}
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          <p className="text-sm text-gray-600  mb-4" 
             dangerouslySetInnerHTML={{ 
               __html: t('confirmModal.description', { regionName }) 
             }} 
          />
          
          <ul className="text-sm text-gray-600  space-y-2 mb-6">
            {consequences.map((item: string, index: number) => (
              <li key={index}>• {item}</li>
            ))}
          </ul>

          {/* Terms Checkbox */}
          <label className="flex items-start gap-2 mb-6">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-600 ">
              {t('confirmModal.termsAgreement')}{' '}
              <Link 
                href="/terms" 
                className="text-blue-600 hover:text-blue-500  "
                target="_blank"
              >
                Terms and Conditions
              </Link>
            </span>
          </label>

          {/* Buttons */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => termsAccepted && onConfirm()}
              className={`w-full px-4 py-2 text-sm font-medium rounded-md text-gray-900 ${
                termsAccepted 
                  ? 'bg-red-500 hover:bg-red-600 cursor-pointer' 
                  : 'bg-gray-200  cursor-not-allowed'
              }`}
            >
              <span className="font-semibold">{t('confirmModal.confirmButton')}</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="w-full px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200    rounded-md"
            >
              {t('confirmModal.cancelButton')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
} 