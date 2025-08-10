import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { notFound } from 'next/navigation';
import { Inter } from 'next/font/google';
import { routing } from '@/i18n/routing';
import LayoutWrapper from '../../components/layout/LayoutWrapper';
import type { Metadata } from 'next';
import { getMessages, setRequestLocale } from 'next-intl/server';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Weather Revolution - Hyper-Local Weather for Outdoor Athletes',
  description: 'Real-time weather data and forecasts from smart stations at your favorite sport locations.',
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params: paramsPromise
}: {
  children: React.ReactNode;
  params: Promise<{locale: string}>;
}) {
  // Await the params before accessing the locale
  const params = await paramsPromise;
  const locale = params.locale;
  
  // Validate that the locale is supported
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering
  setRequestLocale(locale);
  
  // Get messages for the client-side
  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <LayoutWrapper>{children}</LayoutWrapper>
    </NextIntlClientProvider>
  );
} 