'use client'

import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export default function Pricing() {
  const t = useTranslations('pricing')
  
  // Get plans from translations
  const plans = t.raw('plans')

  return (
    <main className="min-h-screen pt-20">
      {/* Hero Section */}
      <section className="bg-gradient-to-r from-blue-700 to-sky-500 text-white py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">{t('hero.title')}</h1>
            <p className="text-xl">
              {t('hero.subtitle')}
            </p>
          </div>
        </div>
      </section>

      {/* Pricing Table */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {plans.map((plan: any) => (
                <div key={plan.id} className={`bg-white rounded-lg shadow-lg overflow-hidden flex flex-col h-full ${plan.id === 'pro' ? 'ring-2 ring-blue-500 transform scale-105' : ''}`}>
                  <div className={`p-6 ${plan.id === 'pro' ? 'bg-blue-50' : ''}`}>
                    <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>
                    <div className="flex items-baseline mb-4">
                      <span className="text-3xl font-bold">${plan.price}</span>
                      <span className="text-gray-500 ml-1">/month</span>
                    </div>
                    <p className="text-gray-600 mb-6">{plan.description}</p>
                  </div>
                  <div className="px-6 pb-6 flex-grow flex flex-col">
                    <ul className="mb-6 space-y-3 flex-grow">
                      {plan.features.map((feature: string, index: number) => (
                        <li key={index} className="flex items-start">
                          <div className="text-green-500 mr-2">
                            <i className="fas fa-check"></i>
                          </div>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto pt-4">
                      <Link 
                        href={plan.id === 'enterprise' ? '/contact' : '/register'}
                        className={`block w-full py-3 px-4 rounded-lg text-center font-semibold transition-colors ${
                          plan.id === 'pro' 
                            ? 'bg-blue-600 text-white hover:bg-blue-700' 
                            : 'border border-blue-600 text-blue-600 hover:bg-blue-50'
                        }`}
                      >
                        {plan.callToAction}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQs Teaser */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-6">{t('faqTeaser.title')}</h2>
            <p className="text-lg mb-8">
              {t('faqTeaser.subtitle')}
            </p>
            <Link 
              href="/faq" 
              className="inline-block px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
            >
              {t('faqTeaser.button')}
            </Link>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4">{t('contact.title')}</h2>
            <p className="text-lg mb-8">
              {t('contact.subtitle')}
            </p>
            <Link 
              href="/contact" 
              className="inline-block px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
            >
              {t('contact.button')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
} 