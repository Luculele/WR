import { redirect } from 'next/navigation';

// When users visit URLs that don't exist, they'll see this page
// If they try to access a URL without a locale, they'll be redirected to their preferred locale
export default function NotFound() {
  // Redirect to the default locale, which will show the not-found page in that locale
  redirect('/en');
} 