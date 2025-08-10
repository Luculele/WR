'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export default function About() {
  const t = useTranslations('about')
  
  const teamMembers = [
    {
      name: t('team.members.0.name'),
      role: t('team.members.0.role'),
      bio: t('team.members.0.bio'),
      image: "/team/matteo.webp"
    },
    {
      name: t('team.members.1.name'),
      role: t('team.members.1.role'),
      bio: t('team.members.1.bio'),
      image: "/team/federico.webp"
    },
    {
      name: t('team.members.2.name'),
      role: t('team.members.2.role'),
      bio: t('team.members.2.bio'),
      image: "/team/miro.webp"
    },
    {
      name: t('team.members.3.name'),
      role: t('team.members.3.role'),
      bio: t('team.members.3.bio'),
      image: "/team/cristian.webp"
    }
  ]

  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-blue-700 text-white py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">{t('hero.title')}</h1>
            <p className="text-xl">
              {t('hero.subtitle')}
            </p>
          </div>
        </div>
      </section>

      {/* Our Story Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center">{t('story.title')}</h2>
            
            <div className="grid md:grid-cols-2 gap-12 items-center mb-12">
              <div>
                <p className="text-lg mb-4">
                  {t('story.paragraph1')}
                </p>
                <p className="text-lg mb-4">
                  {t('story.paragraph2')}
                </p>
                <p className="text-lg">
                  {t('story.paragraph3')}
                </p>
              </div>
              <div className="order-first md:order-last">
                <Image
                  src="/about/lugano.webp"
                  alt="Weather Revolution beginnings"
                  width={500}
                  height={350}
                  className="rounded-lg shadow-xl"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div>
                <Image
                  src="/about/mission.webp"
                  alt="Weather Revolution mission"
                  width={500}
                  height={350}
                  className="rounded-lg shadow-xl"
                />
              </div>
              <div>
                <h3 className="text-2xl font-bold mb-4">{t('mission.title')}</h3>
                <p className="text-lg mb-4">
                  {t('mission.paragraph1')}
                </p>
                <p className="text-lg mb-4">
                  {t('mission.paragraph2')}
                </p>
                <p className="text-lg">
                  {t('mission.paragraph3')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Team Section */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-4 text-center">{t('team.title')}</h2>
            <p className="text-xl text-gray-600 mb-12 text-center">
              {t('team.subtitle')}
            </p>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {teamMembers.map((member, index) => (
                <div key={index} className="bg-white rounded-lg shadow-md overflow-hidden transition-transform hover:scale-105">
                  <div className="h-110 relative">
                    <Image
                      src={member.image}
                      alt={member.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="p-6">
                    <h3 className="text-xl font-bold">{member.name}</h3>
                    <p className="text-blue-600 mb-3">{member.role}</p>
                    <p className="text-gray-600">{member.bio}</p>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-16 text-center">
              <h3 className="text-2xl font-bold mb-4">{t('team.joinUs.title')}</h3>
              <p className="text-lg text-gray-600 mb-6">
                {t('team.joinUs.description')}
              </p>
              <Link 
                href="/contact" 
                className="inline-block px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
              >
                {t('team.joinUs.button')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center">{t('values.title')}</h2>
            
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center p-6">
                <div className="text-blue-600 text-4xl mb-4">
                  <i className="fas fa-bolt"></i>
                </div>
                <h3 className="text-xl font-bold mb-3">{t('values.items.0.title')}</h3>
                <p className="text-gray-600">
                  {t('values.items.0.description')}
                </p>
              </div>
              
              <div className="text-center p-6">
                <div className="text-blue-600 text-4xl mb-4">
                  <i className="fas fa-users"></i>
                </div>
                <h3 className="text-xl font-bold mb-3">{t('values.items.1.title')}</h3>
                <p className="text-gray-600">
                  {t('values.items.1.description')}
                </p>
              </div>
              
              <div className="text-center p-6">
                <div className="text-blue-600 text-4xl mb-4">
                  <i className="fas fa-leaf"></i>
                </div>
                <h3 className="text-xl font-bold mb-3">{t('values.items.2.title')}</h3>
                <p className="text-gray-600">
                  {t('values.items.2.description')}
                </p>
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
            {t('cta.description')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link 
              href="/register" 
              className="btn btn-primary bg-white text-blue-700 hover:bg-blue-50 px-8 py-3 rounded-lg font-semibold transition-all"
            >
              {t('cta.buttons.register')}
            </Link>
            <Link 
              href="/contact" 
              className="btn btn-outline-white border-2 border-white hover:bg-white/10 px-8 py-3 rounded-lg font-semibold transition-all"
            >
              {t('cta.buttons.contact')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
} 