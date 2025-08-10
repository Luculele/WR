'use client'

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function TermsPage() {
  const t = useTranslations('terms');
  
  // Get the current date for the effective date display
  const currentDate = new Date().toLocaleDateString();

  return (
    <main className="min-h-screen flex flex-col">
      {/* Page Header */}
      <section className="bg-gradient-to-b from-blue-600 to-sky-400 text-white py-12">
        <div className="container mx-auto px-4 z-10 relative text-center">
          <h1 className="text-4xl md:text-5xl font-bold">{t('header.title')}</h1>
          <p className="text-xl mt-2">{t('header.effectiveDate')}: {currentDate}</p>
        </div>
      </section>

      {/* Content Section */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="prose lg:prose-xl max-w-none">
            <p className="mb-4">
              {t('intro')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.acceptance.title')}</h2>
            <p className="mb-4">
              {t.rich('sections.acceptance.content', {
                privacy: (chunks) => <Link href="/privacy">{chunks}</Link>
              })}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.description.title')}</h2>
            <p className="mb-4">
              {t('sections.description.content')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.description.items').map((item: string, index: number) => (
                <li key={index}>{item}</li>
              ))}
            </ul>

            <h2 className="mt-8 mb-4">{t('sections.accounts.title')}</h2>
            <p className="mb-4">
              {t('sections.accounts.content')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.accounts.items').map((item: string, index: number) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
            <p className="mb-4">
              {t('sections.accounts.responsibility')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.usage.title')}</h2>
            <p className="mb-4">
              {t('sections.usage.content')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.usage.items').map((item: string, index: number) => (
                <li key={index}>{item}</li>
              ))}
            </ul>

            <h2 className="mt-8 mb-4">{t('sections.weatherStation.title')}</h2>
            <p className="mb-4">
              {t('sections.weatherStation.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.intellectualProperty.title')}</h2>
            <p className="mb-4">
              {t('sections.intellectualProperty.paragraph1')}
            </p>
            <p className="mb-4">
              {t('sections.intellectualProperty.paragraph2')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.intellectualProperty.items').map((item: string, index: number) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
            <p className="mb-4">
              {t('sections.intellectualProperty.contact')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.disclaimer.title')}</h2>
            <p className="mb-4">
              {t('sections.disclaimer.paragraph1')}
            </p>
            <p className="mb-4">
              <strong>{t('sections.disclaimer.disclaimer')}</strong>
            </p>
            <p className="mb-4">
              {t('sections.disclaimer.risk')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.liability.title')}</h2>
            <p className="mb-4">
              <strong>{t('sections.liability.disclaimer')}</strong>
            </p>
            <p className="mb-4">{t('sections.liability.exemption')}</p>

            <h2 className="mt-8 mb-4">{t('sections.indemnification.title')}</h2>
            <p className="mb-4">
              {t('sections.indemnification.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.jurisdiction.title')}</h2>
            <p className="mb-4">
              {t('sections.jurisdiction.paragraph1')}
            </p>
            <p className="mb-4">
              {t('sections.jurisdiction.paragraph2')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.termination.title')}</h2>
            <p className="mb-4">
              {t('sections.termination.paragraph1')}
            </p>
            <p className="mb-4">
              {t('sections.termination.paragraph2')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.miscellaneous.title')}</h2>
            <p className="mb-4"><strong>{t.raw('sections.miscellaneous.agreement').split(':')[0]}:</strong> {t.raw('sections.miscellaneous.agreement').split(':')[1]}</p>
            <p className="mb-4"><strong>{t.raw('sections.miscellaneous.waiver').split(':')[0]}:</strong> {t.raw('sections.miscellaneous.waiver').split(':')[1]}</p>
            <p className="mb-4"><strong>{t.raw('sections.miscellaneous.contact').split(':')[0]}:</strong> {t.raw('sections.miscellaneous.contact').split(':')[1]}</p>
          </div>
        </div>
      </section>
    </main>
  );
} 