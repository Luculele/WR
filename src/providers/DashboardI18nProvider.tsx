'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type Locale = 'en' | 'it' | 'fr' | 'de';

// Create a type for translations
type TranslationsType = {
  [namespace: string]: {
    [locale in Locale]?: Record<string, any>;
  };
};

// Dynamically load all translation files
function loadTranslations(): TranslationsType {
  const translations: TranslationsType = {};
  
  // Define supported locales
  const locales: Locale[] = ['en', 'it', 'fr', 'de'];
  
  try {
    // Load English translations to get the list of available namespaces
    // This uses webpack's require.context to import all JSON files in the messages/en directory
    // @ts-ignore - webpack's require.context is not recognized by TypeScript
    const enContext = require.context('@/messages/en', false, /\.json$/);
    
    // Get all namespaces from filenames (removing the .json extension)
    const namespaces = enContext.keys().map((key: string) => {
      // Extract filename without extension
      // Example: './dashboard.json' -> 'dashboard'
      return key.replace(/^\.\//, '').replace(/\.json$/, '');
    });
    
    // Load translations for each namespace and locale
    namespaces.forEach((namespace: string) => {
      translations[namespace] = {};
      
      // Load translations for each locale
      locales.forEach(locale => {
        try {
          // Dynamic import syntax
          translations[namespace][locale] = require(`@/messages/${locale}/${namespace}.json`);
        } catch (error) {
          console.warn(`Could not load translations for ${locale}/${namespace}`);
          // If a translation file is missing, default to English
          if (locale !== 'en') {
            translations[namespace][locale] = translations[namespace]['en'];
          }
        }
      });
    });
  } catch (error) {
    console.error('Error loading translations:', error);
  }
  
  return translations;
}

// Load all translation files
const translations = loadTranslations();

interface DashboardI18nContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (namespace: string, key: string, params?: Record<string, any>) => string;
  raw: (namespace: string, key: string) => any;
}

const DashboardI18nContext = createContext<DashboardI18nContextType | null>(null);

export function DashboardI18nProvider({ children }: { children: ReactNode }) {
  // Get initial locale from localStorage or default to 'en'
  const [locale, setLocale] = useState<Locale>('en');
  
  useEffect(() => {
    const savedLocale = localStorage.getItem('dashboard_locale') as Locale;
    if (savedLocale && ['en', 'it', 'fr', 'de'].includes(savedLocale)) {
      setLocale(savedLocale);
    } else {
      // Use browser language or navigator.language as fallback
      const browserLang = navigator.language.split('-')[0];
      if (['en', 'it', 'fr', 'de'].includes(browserLang)) {
        setLocale(browserLang as Locale);
      }
    }
  }, []);
  
  // Save locale to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('dashboard_locale', locale);
  }, [locale]);
  
  // Nested key access (supports 'foo.bar.baz' notation)
  const getNestedValue = (obj: any, path: string) => {
    return path.split('.').reduce((prev, curr) => {
      return prev && prev[curr] !== undefined ? prev[curr] : undefined;
    }, obj);
  };
  
  // Translation function (similar to next-intl's useTranslations)
  const t = (namespace: string, key: string, params?: Record<string, any>) => {
    const nsTranslations = translations[namespace]?.[locale];
    if (!nsTranslations) return key;
    
    let value = getNestedValue(nsTranslations, key);
    if (value === undefined) return key;
    
    if (typeof value === 'string' && params) {
      // Replace {key} with params.key
      Object.keys(params).forEach(paramKey => {
        value = value.replace(new RegExp(`{${paramKey}}`, 'g'), params[paramKey]);
      });
    }
    
    return value;
  };

  // Function to get raw value (for arrays or objects in translations)
  const raw = (namespace: string, key: string) => {
    const nsTranslations = translations[namespace]?.[locale];
    if (!nsTranslations) return undefined;
    
    return getNestedValue(nsTranslations, key);
  };
  
  return (
    <DashboardI18nContext.Provider value={{ locale, setLocale, t, raw }}>
      {children}
    </DashboardI18nContext.Provider>
  );
}

// Custom hook to use the translation context
export function useDashboardTranslations(namespace: string) {
  const context = useContext(DashboardI18nContext);
  if (!context) {
    throw new Error('useDashboardTranslations must be used within a DashboardI18nProvider');
  }
  
  return {
    t: (key: string, params?: Record<string, any>) => context.t(namespace, key, params),
    raw: (key: string) => context.raw(namespace, key),
    locale: context.locale,
    setLocale: context.setLocale
  };
} 