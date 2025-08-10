import { redirect } from 'next/navigation';

export default function Page() {
  // This should never be rendered, as the middleware should catch the request
  // and redirect to the appropriate locale page
  redirect('/');
  
  // Return null to satisfy React's requirement
  return null;
}