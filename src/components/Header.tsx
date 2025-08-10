import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import LanguageSwitcher from './layout/LanguageSwitcher'

export default function Header() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const pathname = usePathname()
  const t = useTranslations('common')

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('weatherev_token')
    const userData = localStorage.getItem('weatherev_user')
    
    if (token && userData) {
      setIsLoggedIn(true)
    }
  }, [])

  const isActive = (path: string) => {
    return pathname === path ? 'text-blue-600 font-semibold' : 'text-gray-700 hover:text-blue-600'
  }

  return (
    <header className="bg-white shadow-md fixed top-0 left-0 right-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center">
            <Image 
              src="/logo.svg" 
              alt="Weather Revolution" 
              width={40} 
              height={40}
              className="mr-2"
            />
            <span className="text-xl font-bold text-blue-700">Weather Revolution</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex space-x-8 items-center">
            <Link href="/" className={`transition-colors ${isActive('/')}`}>
              {t('header.home')}
            </Link>
            <Link href="/about" className={`transition-colors ${isActive('/about')}`}>
              {t('header.about')}
            </Link>
            <Link href="/technology" className={`transition-colors ${isActive('/technology')}`}>
              {t('header.technology')}
            </Link>
            <Link href="/pricing" className={`transition-colors ${isActive('/pricing')}`}>
              {t('header.pricing')}
            </Link>
            <Link href="/contact" className={`transition-colors ${isActive('/contact')}`}>
              {t('header.contact')}
            </Link>
            
            <LanguageSwitcher />
            
            {isLoggedIn ? (
              <Link 
                href="/dashboard" 
                className="bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
              >
                {t('header.dashboard')}
              </Link>
            ) : (
              <div className="flex space-x-4">
                <Link 
                  href="/login" 
                  className="bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {t('header.login')}
                </Link>
                <Link 
                  href="/register" 
                  className="border border-blue-600 text-blue-600 py-2 px-4 rounded-lg hover:bg-blue-50 transition-colors"
                >
                  {t('header.register')}
                </Link>
              </div>
            )}
          </nav>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center">
            <LanguageSwitcher />
            <button 
              className="ml-4 text-gray-700"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? (
                <i className="fas fa-times text-2xl"></i>
              ) : (
                <i className="fas fa-bars text-2xl"></i>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <nav className="md:hidden py-4 border-t">
            <ul className="space-y-3">
              <li>
                <Link 
                  href="/" 
                  className={`block py-2 ${isActive('/')}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.home')}
                </Link>
              </li>
              <li>
                <Link 
                  href="/about" 
                  className={`block py-2 ${isActive('/about')}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.about')}
                </Link>
              </li>
              <li>
                <Link 
                  href="/technology" 
                  className={`block py-2 ${isActive('/technology')}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.technology')}
                </Link>
              </li>
              <li>
                <Link 
                  href="/pricing" 
                  className={`block py-2 ${isActive('/pricing')}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.pricing')}
                </Link>
              </li>
              <li>
                <Link 
                  href="/contact" 
                  className={`block py-2 ${isActive('/contact')}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.contact')}
                </Link>
              </li>
              
              {isLoggedIn ? (
                <li>
                  <Link 
                    href="/dashboard" 
                    className="block py-2 mt-2 bg-blue-600 text-white px-4 rounded-lg hover:bg-blue-700 transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {t('header.dashboard')}
                  </Link>
                </li>
              ) : (
                <>
                  <li>
                    <Link 
                      href="/login" 
                      className="block py-2 mt-2 bg-blue-600 text-white px-4 rounded-lg hover:bg-blue-700 transition-colors"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {t('header.login')}
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/register" 
                      className="block py-2 mt-2 border border-blue-600 text-blue-600 px-4 rounded-lg hover:bg-blue-50 transition-colors"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {t('header.register')}
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
        )}
      </div>
    </header>
  )
} 