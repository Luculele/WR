'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import Image from 'next/image';

// Define language options
const LOCALES = ['en', 'it', 'fr', 'de'];

// Define flag paths
const FLAGS = {
  en: '/flags/gb.svg',
  it: '/flags/it.svg',
  fr: '/flags/fr.svg',
  de: '/flags/de.svg'
};

interface LanguageSwitcherProps {
  dropUp?: boolean;
}

export default function LanguageSwitcher({ dropUp = false }: LanguageSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const locale = useLocale();
  const currentPathname = usePathname();
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  // Get language details by code
  const getLanguageDetails = (code: string) => {
    switch(code) {
      case 'en':
        return { name: 'English', flag: FLAGS.en };
      case 'it':
        return { name: 'Italiano', flag: FLAGS.it };
      case 'fr':
        return { name: 'Français', flag: FLAGS.fr };
      case 'de':
        return { name: 'Deutsch', flag: FLAGS.de };
      default:
        return { name: 'English', flag: FLAGS.en };
    }
  };
  
  const currentLanguage = getLanguageDetails(locale);
  
  // Handle locale change
  const handleLocaleChange = (newLocale: string) => {
    // Get the path without the locale prefix
    let pathWithoutLocale = currentPathname;
    if (currentPathname.startsWith(`/${locale}`)) {
      pathWithoutLocale = currentPathname.substring(locale.length + 1);
    }
    if (pathWithoutLocale === '') pathWithoutLocale = '/';
    
    // Set new URL with new locale
    const newPath = `/${newLocale}${pathWithoutLocale === '/' ? '' : pathWithoutLocale}`;
    router.push(newPath);
    setIsOpen(false);
  };
  
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  
  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        className="flex items-center rounded-full p-4 hover:bg-gray-100"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Image 
          src={currentLanguage.flag} 
          alt={`${locale} flag`}
          width={24} 
          height={16}
          className="rounded-sm shadow-sm"
        />
      </button>
      
      {isOpen && (
        <div 
          className={`absolute ${dropUp ? 'bottom-full mb-2' : 'top-full mt-2'} right-0 w-40 bg-white shadow-lg rounded-lg py-1 z-50 border border-gray-100`}
        >
          {LOCALES.map((localeOption) => {
            const { flag, name } = getLanguageDetails(localeOption);
            return (
              <button
                key={localeOption}
                className={`w-full text-left px-4 py-2 flex items-center hover:bg-gray-100 ${
                  localeOption === locale ? 'font-semibold bg-gray-50' : ''
                }`}
                onClick={() => handleLocaleChange(localeOption)}
              >
                <Image 
                  src={flag} 
                  alt={`${localeOption} flag`}
                  width={24} 
                  height={16}
                  className="rounded-sm shadow-sm mr-2"
                />
                {name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
} 