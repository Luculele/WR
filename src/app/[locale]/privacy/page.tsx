'use client'

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function PrivacyPage() {
  const t = useTranslations('privacy');

  return (
    <main className="min-h-screen flex flex-col">
      {/* Page Header */}
      <section className="bg-gradient-to-b from-blue-600 to-sky-400 text-white py-12">
        <div className="container mx-auto px-4 z-10 relative text-center">
          <h1 className="text-4xl md:text-5xl font-bold">{t('header.title')}</h1>
          <p className="text-xl mt-2">{t('header.lastUpdated')}: {new Date().toLocaleDateString()}</p>
        </div>
      </section>

      {/* Content Section */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="prose lg:prose-xl max-w-none">
            <p className="mb-4">
              {t('intro.paragraph1')}
            </p>
            <p className="mb-4">
              {t('intro.paragraph2')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.collection.title')}</h2>
            <p className="mb-4">
              {t('sections.collection.intro')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.collection.items').map((item: any, index: number) => (
                <li key={index}>
                  <strong>{item.title}:</strong> {item.content}
                </li>
              ))}
            </ul>

            <h2 className="mt-8 mb-4">{t('sections.usage.title')}</h2>
            <p className="mb-4">
              {t('sections.usage.intro')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.usage.items').map((item: string, index: number) => (
                <li key={index}>{item}</li>
              ))}
            </ul>

            <h2 className="mt-8 mb-4">{t('sections.legalBasis.title')}</h2>
            <p className="mb-4">{t('sections.legalBasis.intro')}</p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.legalBasis.items').map((item: any, index: number) => (
                <li key={index}>
                  <strong>{item.title}:</strong> {item.content}
                </li>
              ))}
            </ul>

            <h2 className="mt-8 mb-4">{t('sections.disclosure.title')}</h2>
            <p className="mb-4">
              {t('sections.disclosure.intro')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.disclosure.items').map((item: any, index: number) => (
                <li key={index}>
                  <strong>{item.title}:</strong> {item.content}
                </li>
              ))}
            </ul>
            <p className="mb-4"><strong>{t('sections.disclosure.noSale')}</strong></p>

            <h2 className="mt-8 mb-4">{t('sections.transfers.title')}</h2>
            <p className="mb-4">{t('sections.transfers.content')}</p>

            <h2 className="mt-8 mb-4">{t('sections.rights.title')}</h2>
            <p className="mb-4">
              {t('sections.rights.intro')}
            </p>
            <ul className="mb-4 list-disc pl-6 space-y-2">
              {t.raw('sections.rights.items').map((item: any, index: number) => (
                <li key={index}>
                  <strong>{item.title}:</strong> {item.content}
                </li>
              ))}
            </ul>
            <p className="mb-4">
              {t('sections.rights.exercise')}
            </p>
            <p className="mb-4">
              {t('sections.rights.complaint')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.retention.title')}</h2>
            <p className="mb-4">
              {t('sections.retention.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.security.title')}</h2>
            <p className="mb-4">
              {t('sections.security.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.cookies.title')}</h2>
            <p className="mb-4">
              {t('sections.cookies.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.children.title')}</h2>
            <p className="mb-4">
              {t('sections.children.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.changes.title')}</h2>
            <p className="mb-4">
              {t('sections.changes.content')}
            </p>

            <h2 className="mt-8 mb-4">{t('sections.contact.title')}</h2>
            <p className="mb-4">
              {t('sections.contact.content')}
            </p>
            <p className="mb-4">
              {t.raw('sections.contact.address.company')}<br/>
              {t.raw('sections.contact.address.location')}<br/>
              {t.raw('sections.contact.address.email')}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
} 