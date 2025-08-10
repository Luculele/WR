'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export default function Technology() {
  const t = useTranslations('technology')
  
  const sensorSections = [
    {
      id: "barometric",
      title: t('sensors.types.barometric.title'),
      image: "/technology/barometric-sensor.webp",
      features: t.raw('sensors.types.barometric.features'),
      description: t('sensors.types.barometric.description')
    },
    {
      id: "bresser",
      title: t('sensors.types.bresser.title'),
      image: "/technology/bresser-station.webp",
      features: t.raw('sensors.types.bresser.features'),
      description: t('sensors.types.bresser.description')
    },
    {
      id: "water-temp",
      title: t('sensors.types.water-temp.title'),
      image: "/technology/water-temp-sensor.webp",
      features: t.raw('sensors.types.water-temp.features'),
      description: t('sensors.types.water-temp.description')
    },
    {
      id: "battery",
      title: t('sensors.types.battery.title'),
      image: "/technology/battery-monitoring.webp",
      features: t.raw('sensors.types.battery.features'),
      description: t('sensors.types.battery.description')
    },
    {
      id: "camera",
      title: t('sensors.types.camera.title'),
      image: "/technology/camera-system.webp",
      features: t.raw('sensors.types.camera.features'),
      description: t('sensors.types.camera.description')
    }
  ]

  return (
    <main className="min-h-screen">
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

      {/* Overview Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className="text-3xl font-bold mb-6">{t('overview.title')}</h2>
                <p className="text-lg mb-4">
                  {t('overview.paragraph1')}
                </p>
                <p className="text-lg mb-4">
                  {t('overview.paragraph2')}
                </p>
                <p className="text-lg">
                  {t('overview.paragraph3')}
                </p>
              </div>
              <div>
                <Image
                  src="/technology/weather-station-overview.webp"
                  alt="Weather Revolution Station"
                  width={350}
                  height={350}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sensors & Features Section */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-4 text-center">{t('sensors.title')}</h2>
            <p className="text-xl text-gray-600 mb-12 text-center">
              {t('sensors.subtitle')}
            </p>
            
            <div className="space-y-16">
              {sensorSections.map((section, index) => (
                <div key={section.id} className={`grid md:grid-cols-2 gap-8 items-center ${index % 2 === 1 ? 'md:grid-flow-dense' : ''}`}>
                  <div className={index % 2 === 1 ? 'md:col-start-2' : ''}>
                    <h3 className="text-2xl font-bold mb-4">{section.title}</h3>
                    <ul className="mb-4 space-y-2">
                      {section.features.map((feature: string, idx: number) => (
                        <li key={idx} className="flex items-start">
                          <div className="text-blue-600 mr-2 mt-1">
                            <i className="fas fa-check-circle"></i>
                          </div>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-gray-600">
                      {section.description}
                    </p>
                  </div>
                  <div className={index % 2 === 1 ? 'md:col-start-1' : ''}>
                    <Image
                      src={section.image}
                      alt={section.title}
                      width={450}
                      height={300}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Data Flow Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center">{t('dataFlow.title')}</h2>
            
            <div className="grid md:grid-cols-3 gap-8 text-center">
              <div className="bg-white p-6 rounded-lg shadow-md">
                <div className="text-blue-600 text-4xl mb-4">
                  <i className="fas fa-cloud-upload-alt"></i>
                </div>
                <h3 className="text-xl font-bold mb-3">{t('dataFlow.steps.collection.title')}</h3>
                <p className="text-gray-600">
                  {t('dataFlow.steps.collection.description')}
                </p>
              </div>
              
              <div className="bg-white p-6 rounded-lg shadow-md">
                <div className="text-blue-600 text-4xl mb-4">
                  <i className="fas fa-server"></i>
                </div>
                <h3 className="text-xl font-bold mb-3">{t('dataFlow.steps.processing.title')}</h3>
                <p className="text-gray-600">
                  {t('dataFlow.steps.processing.description')}
                </p>
              </div>
              
              <div className="bg-white p-6 rounded-lg shadow-md">
                <div className="text-blue-600 text-4xl mb-4">
                  <i className="fas fa-mobile-alt"></i>
                </div>
                <h3 className="text-xl font-bold mb-3">{t('dataFlow.steps.access.title')}</h3>
                <p className="text-gray-600">
                  {t('dataFlow.steps.access.description')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Installation Section */}
      <section className="py-16 bg-blue-50">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center">{t('installation.title')}</h2>
            
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <p className="text-lg mb-4">
                  {t('installation.intro')}
                </p>
                
                <ul className="space-y-4 mb-6">
                  <li className="flex items-start">
                    <div className="bg-blue-100 p-2 rounded-full text-blue-600 mr-4">
                      <span className="font-bold">1</span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{t('installation.steps.step1.title')}</h3>
                      <p className="text-gray-600">{t('installation.steps.step1.description')}</p>
                    </div>
                  </li>
                  
                  <li className="flex items-start">
                    <div className="bg-blue-100 p-2 rounded-full text-blue-600 mr-4">
                      <span className="font-bold">2</span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{t('installation.steps.step2.title')}</h3>
                      <p className="text-gray-600">{t('installation.steps.step2.description')}</p>
                    </div>
                  </li>
                  
                  <li className="flex items-start">
                    <div className="bg-blue-100 p-2 rounded-full text-blue-600 mr-4">
                      <span className="font-bold">3</span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{t('installation.steps.step3.title')}</h3>
                      <p className="text-gray-600">{t('installation.steps.step3.description')}</p>
                    </div>
                  </li>
                </ul>
                
                <Link 
                  href="/contact" 
                  className="inline-block px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {t('installation.requestButton')}
                </Link>
              </div>
              <div>
                <Image
                  src="/technology/installation-process.webp"
                  alt="Installation Process"
                  width={500}
                  height={350}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-blue-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">{t('cta.title')}</h2>
          <p className="text-xl mb-8 max-w-3xl mx-auto">
            {t('cta.subtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link 
              href="/register" 
              className="btn btn-primary bg-white text-blue-700 hover:bg-blue-50 px-8 py-3 rounded-lg font-semibold transition-all"
            >
              {t('cta.registerButton')}
            </Link>
            <Link 
              href="/contact" 
              className="btn btn-outline-white border-2 border-white hover:bg-white/10 px-8 py-3 rounded-lg font-semibold transition-all"
            >
              {t('cta.contactButton')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
} 