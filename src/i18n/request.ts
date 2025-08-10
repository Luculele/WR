import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';
import fs from 'fs';
import path from 'path';

// Dynamic import function for JSON
function importTranslations() {
  const result: Record<string, Record<string, any>> = {};
  
  // For each supported locale
  for (const locale of routing.locales) {
    result[locale] = {};
    
    // Get the directory where the translations are stored
    const localeDir = path.join(process.cwd(), 'src', 'messages', locale);
    
    // Only proceed if directory exists
    if (fs.existsSync(localeDir)) {
      // Read all JSON files in the directory
      const files = fs.readdirSync(localeDir)
        .filter(file => file.endsWith('.json'));
        
      // For each file, import it and add to the result
      for (const file of files) {
        const namespace = path.basename(file, '.json');
        // Dynamic import using require (works at build time for Next.js)
        const translations = require(`../messages/${locale}/${file}`);
        result[locale][namespace] = translations;
      }
    }
  }
  
  return result;
}

// Load all translations
const messages = importTranslations();

export default getRequestConfig(async ({ requestLocale }) => {
  // Typically corresponds to the `[locale]` segment
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    locale,
    messages: messages[locale]
  };
}); 