import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

export default function Footer() {
  const t = useTranslations('common')
  const year = new Date().getFullYear()
  
  return (
    <footer className="bg-gray-900 text-white py-12">
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-4 gap-8">
          <div>
            <h3 className="font-bold text-lg mb-4">Weather Revolution</h3>
            <p className="text-gray-400">Real-time weather data for outdoor sports enthusiasts and clubs.</p>
          </div>
          
          <div>
            <h3 className="font-bold text-lg mb-4">Quick Links</h3>
            <ul className="space-y-2 text-gray-400">
              <li><Link href="/register" className="hover:text-white transition-colors">{t('footer.register')}</Link></li>
              <li><Link href="/pricing" className="hover:text-white transition-colors">{t('footer.pricing')}</Link></li>
              <li><Link href="/about" className="hover:text-white transition-colors">{t('footer.about')}</Link></li>
              <li><Link href="/technology" className="hover:text-white transition-colors">{t('footer.technology')}</Link></li>
            </ul>
          </div>
          
          <div>
            <h3 className="font-bold text-lg mb-4">Support</h3>
            <ul className="space-y-2 text-gray-400">
              <li><Link href="/faq" className="hover:text-white transition-colors">{t('footer.faq')}</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">{t('footer.contact')}</Link></li>
              <li><Link href="/terms" className="hover:text-white transition-colors">{t('footer.terms')}</Link></li>
              <li><Link href="/privacy" className="hover:text-white transition-colors">{t('footer.privacy')}</Link></li>
            </ul>
          </div>
          
          <div>
            <h3 className="font-bold text-lg mb-4">Connect</h3>
            <div className="flex space-x-4 text-gray-400">
              {/* Ensure Font Awesome is configured globally or replace icons */}
              <Link href="#" className="hover:text-white transition-colors text-xl"><i className="fab fa-facebook"></i></Link>
              <Link href="#" className="hover:text-white transition-colors text-xl"><i className="fab fa-twitter"></i></Link>
              <Link href="#" className="hover:text-white transition-colors text-xl"><i className="fab fa-instagram"></i></Link>
              <Link href="#" className="hover:text-white transition-colors text-xl"><i className="fab fa-linkedin"></i></Link>
            </div>
          </div>
        </div>
        
        <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-500 text-sm">
          <p>{t.rich('footer.copyright', { year: year })}</p>
        </div>
      </div>
    </footer>
  )
} 