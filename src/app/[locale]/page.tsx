'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'

export default function Home() {
  const router = useRouter()
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const t = useTranslations('home')
  
  // List of sponsor images
  const sponsors = [
    { name: "Sponsor 1", image: "/sponsors/sponsor-1.webp", website: "https://www.carxpert.ch/it/partners-garagen/garage-ruspini-sa.html" },
    { name: "Sponsor 2", image: "/sponsors/sponsor-2.webp", website: "https://www.bsand.ch/it/" },
    { name: "Sponsor 3", image: "/sponsors/sponsor-3.webp", website: "https://www.delgrandeautomation.ch" }
  ]

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('weatherev_token')
    const userData = localStorage.getItem('weatherev_user')
    
    if (token && userData) {
      setIsLoggedIn(true)
    }
  }, [])
  
  const handleGetStarted = () => {
    if (isLoggedIn) {
      router.push('/dashboard')
    } else {
      router.push('/login')
    }
  }

  return (
    <main className="min-h-screen flex flex-col">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-blue-600 to-sky-400 text-white py-20">
        <div className="container mx-auto px-4 z-10 relative">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold mb-4">
                {t('hero.title')}
              </h1>
              <p className="text-xl mb-6">
                {t('hero.subtitle')}
              </p>
              <div className="flex flex-wrap gap-4">
                <button 
                  onClick={handleGetStarted}
                  className="btn btn-primary bg-white text-blue-700 hover:bg-blue-50 px-8 py-3 rounded-lg font-semibold transition-all"
                >
                  {isLoggedIn ? t('hero.buttons.dashboard') : t('hero.buttons.login')}
                </button>
                <Link href="/register" className="btn btn-secondary border-2 border-white hover:bg-white/10 px-8 py-3 rounded-lg font-semibold transition-all">
                  {t('hero.buttons.register')}
                </Link>
              </div>
            </div>
            <div className="flex justify-center">
              <div className="relative">
                <Image
                  src="/logo.svg"
                  alt="Weather Revolution Logo"
                  width={400}
                  height={400}
                  className="rounded-lg"
                  priority
                />
              </div>
            </div>
          </div>
        </div>
        {/* Background decorative elements */}
        <div className="absolute top-0 right-0 w-full h-full opacity-10">
          <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
            <path fill="#FFFFFF" d="M45.7,-76.8C58.9,-69.2,69.3,-55.4,76.2,-40.8C83.1,-26.2,86.6,-10.7,84.8,4.1C83,18.9,76,33,66.5,44.4C57,55.8,45,64.5,32,69.8C19,75.1,4.9,77.1,-9.4,76.7C-23.7,76.3,-38.3,73.6,-51.5,66.8C-64.8,60,-76.7,49.2,-81.3,36.1C-85.9,23,-83.2,7.7,-79.8,-6.8C-76.4,-21.3,-72.3,-35,-64.3,-46.7C-56.4,-58.4,-44.6,-68.1,-31.5,-75.7C-18.3,-83.3,-3.8,-88.7,10.4,-87.1C24.6,-85.5,48.2,-77,61.5,-65.2C74.8,-53.4,77.8,-38.3,81.7,-23.1C85.6,-7.9,90.3,7.4,89.5,22.8C88.7,38.2,82.5,53.6,72.6,66.6C62.7,79.5,49.1,90,34.3,93.7C19.5,97.4,3.6,94.3,-11.9,91.2C-27.4,88.1,-42.5,85,-56.2,77.5C-69.9,70,-82.2,58.1,-89.3,43.5C-96.3,28.8,-98.2,11.5,-96.4,-5.2C-94.7,-21.9,-89.3,-38,-79.3,-49.9C-69.3,-61.8,-54.7,-69.5,-40,-75.6C-25.2,-81.7,-10.3,-86.1,3.3,-84.8C16.8,-83.5,33.7,-76.4,45.7,-67.5Z" transform="translate(100 100)" />
          </svg>
        </div>
      </section>

      {/* For Athletes Section */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-4">{t('forAthletes.title')}</h2>
          <p className="text-center text-gray-600 mb-12 max-w-3xl mx-auto">{t('forAthletes.subtitle')}</p>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-all">
              <div className="text-blue-600 text-4xl mb-4">
                <i className="fas fa-wind"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">{t('forAthletes.features.realtime.title')}</h3>
              <p className="text-gray-600">
                {t('forAthletes.features.realtime.description')}
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-all">
              <div className="text-blue-600 text-4xl mb-4">
                <i className="fas fa-map-marked-alt"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">{t('forAthletes.features.stationMap.title')}</h3>
              <p className="text-gray-600">
                {t('forAthletes.features.stationMap.description')}
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-all">
              <div className="text-blue-600 text-4xl mb-4">
                <i className="fas fa-bell"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">{t('forAthletes.features.alerts.title')}</h3>
              <p className="text-gray-600">
                {t('forAthletes.features.alerts.description')}
              </p>
            </div>
          </div>
        </div>
      </section>
      
      {/* For Clubs Section */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-4">{t('forClubs.title')}</h2>
          <p className="text-center text-gray-600 mb-12 max-w-3xl mx-auto">{t('forClubs.subtitle')}</p>
          
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div className="order-2 md:order-1">
              <Image
                src="/weather-station-dashboard.webp"
                alt="Weather Station dashboard"
                width={700}
                height={500}
                className="rounded-lg shadow-lg"
              />
            </div>
            <div className="order-1 md:order-2">
              <div className="space-y-4">
                <div className="flex items-start">
                  <div className="bg-blue-100 p-2 rounded-full text-blue-600 mr-4">
                    <i className="fas fa-check"></i>
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{t('forClubs.features.installation.title')}</h3>
                    <p className="text-gray-600">{t('forClubs.features.installation.description')}</p>
                  </div>
                </div>
                
                <div className="flex items-start">
                  <div className="bg-blue-100 p-2 rounded-full text-blue-600 mr-4">
                    <i className="fas fa-check"></i>
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{t('forClubs.features.benefits.title')}</h3>
                    <p className="text-gray-600">{t('forClubs.features.benefits.description')}</p>
                  </div>
                </div>
                
                <div className="flex items-start">
                  <div className="bg-blue-100 p-2 rounded-full text-blue-600 mr-4">
                    <i className="fas fa-check"></i>
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{t('forClubs.features.safety.title')}</h3>
                    <p className="text-gray-600">{t('forClubs.features.safety.description')}</p>
                  </div>
                </div>
                
                <div className="mt-8 flex flex-wrap justify-center md:justify-start gap-4">
                  <button 
                    onClick={() => router.push('/register')}
                    className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-semibold transition-all z-10 relative"
                  >
                    {t('forClubs.buttons.register')}
                  </button>
                  <button 
                    onClick={() => router.push('/contact')}
                    className="btn btn-secondary border-2 border-blue-600 text-blue-600 hover:bg-blue-50 px-8 py-3 rounded-lg font-semibold transition-all z-10 relative"
                  >
                    {t('forClubs.buttons.contact')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">{t('testimonials.title')}</h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            {t.raw('testimonials.items').map((testimonial: any, index: number) => (
              <div key={index} className="bg-white p-6 rounded-lg shadow-md">
                <div className="flex items-center mb-4">
                  <Image
                    src={`/testimonial-${index + 1}.webp`}
                    alt={testimonial.name}
                    width={60}
                    height={60}
                    className="rounded-full"
                  />
                  <div className="ml-4">
                    <p className="font-semibold">{testimonial.name}</p>
                    <p className="text-gray-500 text-sm">{testimonial.location || testimonial.role}</p>
                  </div>
                </div>
                <p className="text-gray-600 italic">
                  {testimonial.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sponsors Section */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-8">{t('sponsors.title')}</h2>
          
          <div className="max-w-10xl mx-auto">
            <div className="flex flex-wrap justify-center items-center gap-8 md:gap-12">
              {sponsors.map((sponsor, index) => (
                <div key={index} className="w-80 h-80 relative">
                  <a 
                    href={sponsor.website} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block w-full h-full hover:opacity-80 transition-opacity"
                  >
                    <Image
                      src={sponsor.image}
                      alt={sponsor.name}
                      fill
                      style={{ objectFit: 'contain' }}
                      className="p-2"
                    />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-blue-800 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">{t('cta.title')}</h2>
          <p className="text-xl mb-8 max-w-3xl mx-auto">
            {t('cta.subtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button 
              onClick={handleGetStarted}
              className="btn btn-primary bg-white text-blue-800 hover:bg-blue-50 px-8 py-3 rounded-lg font-semibold transition-all"
            >
              {isLoggedIn ? t('hero.buttons.dashboard') : t('hero.buttons.login')}
            </button>
            <Link href="/register" className="btn btn-outline-white border-2 border-white hover:bg-white/10 px-8 py-3 rounded-lg font-semibold transition-all">
              {t('hero.buttons.register')}
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">{t('faq.title')}</h2>
          
          <div className="max-w-3xl mx-auto space-y-6">
            {t.raw('faq.items').map((faq: any, index: number) => (
              <div key={index} className="bg-gray-50 p-6 rounded-lg">
                <h3 className="font-semibold text-lg mb-2">{faq.question}</h3>
                <p className="text-gray-600">{faq.answer}</p>
              </div>
            ))}
            
            <div className="text-center mt-8">
              <Link href="/faq" className="text-blue-600 hover:text-blue-700 font-semibold">
                {t('faq.viewAll')} <i className="fas fa-arrow-right ml-2"></i>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
} 