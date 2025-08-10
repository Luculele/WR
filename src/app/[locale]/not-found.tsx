'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function LocaleNotFound() {
  const t = useTranslations('notFound');

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
      <h1 className="text-6xl font-bold text-gray-800 mb-4">{t('title')}</h1>
      <h2 className="text-2xl font-semibold text-gray-700 mb-6">{t('subtitle')}</h2>
      <p className="text-gray-600 max-w-md mb-8">
        {t('description')}
      </p>
      <Link 
        href="/"
        className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
      >
        {t('returnHome')}
      </Link>
    </div>
  );
} 