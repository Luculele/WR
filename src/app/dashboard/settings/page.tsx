'use client'

import { useState, useEffect, Suspense, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { FiUser, FiCreditCard, FiPhone, FiMail, FiLock, FiUpload, FiCheck, FiX } from 'react-icons/fi'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'


// Define subscription plan interface
interface SubscriptionPlan {
  id: string;
  name: string;
  price: string;
  currency: string;
  features: string[];
  cta: string;
  popular?: boolean;
}

// Define user interface to match store expectations
interface User {
  email: string;
  name: string;
  subscription: "none" | "pro" | "business" | "enterprise";
  token: string;
  profileImage?: string;
  phone?: string;
}

function SettingsPageContent() {
  const { t } = useDashboardTranslations('settings')
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLoaded, setIsLoaded] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [activeTab, setActiveTab] = useState('profile')
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [message, setMessage] = useState({ type: '', text: '' })
  const isPaidUser = useSubscriptionStore(state => state.getIsPaidUser())
  const storeUser = useSubscriptionStore(state => state.user)
  const storeSetUser = useSubscriptionStore(state => state.setUser)
  const [imageError, setImageError] = useState('')
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [currentSubscription, setCurrentSubscription] = useState<any>(null)
  const [loading, setLoading] = useState({
    profile: false,
    password: false,
    image: false,
    subscription: false,
    portal: false
  })

  useEffect(() => {
    if (!storeUser) {
      router.push('/')
      return
    }

    // Set user data from store
    setUser(storeUser as User)
    setFormData({
      name: storeUser.name || '',
      email: storeUser.email || '',
      phone: storeUser.phone || '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    })

    // Check for tab parameter in URL
    const tabParam = searchParams.get('tab')
    if (tabParam) {
      setActiveTab(tabParam)
    }
    
    // Fetch subscription plans
    fetchPlans()
    
    // If user is a paid user, fetch the current subscription
    if (isPaidUser) {
      fetchCurrentSubscription()
    }
    
    setIsLoaded(true)
  }, [router, searchParams, storeUser, isPaidUser])
  
  const fetchPlans = async () => {
    try {
      // For plans, we should include the user token and device ID if available for analytics
      const token = localStorage.getItem('weatherev_token')
      const user = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const headers: HeadersInit = {}
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
        if (user.deviceId) {
          headers['x-device-id'] = user.deviceId
        }
      }
      
      const response = await fetch('/api/subscriptions/plans', { headers })
      if (response.ok) {
        const data = await response.json()
        setPlans(data)
      }
    } catch (error) {
      console.error('Error fetching plans:', error)
      window.location.href = `login/?error=${error}`
    }
  }
  
  const fetchCurrentSubscription = async () => {
    try {
      const token = localStorage.getItem('weatherev_token')
      if (!token) return
      
      const user = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      if (!user.deviceId) {
        console.error('Missing device ID for subscription request')
        return
      }
      
      const response = await fetch('/api/subscriptions/user', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': user.deviceId
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setCurrentSubscription(data)
      } else {
        console.log('No current subscription found for user.');
        setCurrentSubscription(null); 
      }
    } catch (error) {
      console.error('Error fetching current subscription:', error)
      setMessage({ type: 'error', text: t('alerts.error.fetchSubscription') })
      setCurrentSubscription(null); 
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(prev => ({ ...prev, profile: true }))
    
    try {
      const token = localStorage.getItem('weatherev_token')
      if (!token) {
        router.push('/')
        return
      }
      
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      if (!userData.deviceId) {
        console.error('Missing device ID for profile update')
        setMessage({ type: 'error', text: t('alerts.error.deviceAuth') })
        setLoading(prev => ({ ...prev, profile: false }))
        return
      }
      
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone
        })
      })
      
      if (response.ok) {
        // Update local store with existing user data plus new fields
        if (storeUser) {
          const updatedUser: User = { 
            ...storeUser as User, 
            name: formData.name, 
            email: formData.email, 
            phone: formData.phone 
          }
          storeSetUser(updatedUser)
          setUser(updatedUser)
        }
        
        setMessage({ type: 'success', text: t('alerts.success.profileUpdated') })
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || t('alerts.error.profileUpdate') })
      }
    } catch (error) {
      console.error('Error updating profile:', error)
      setMessage({ type: 'error', text: t('alerts.error.generic') })
    } finally {
      setLoading(prev => ({ ...prev, profile: false }))
      setTimeout(() => setMessage({ type: '', text: '' }), 3000)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate passwords
    if (formData.newPassword !== formData.confirmPassword) {
      setMessage({ type: 'error', text: t('alerts.error.passwordsDoNotMatch') })
      return
    }
    
    setLoading(prev => ({ ...prev, password: true }))
    
    try {
      const token = localStorage.getItem('weatherev_token')
      if (!token) {
        router.push('/')
        return
      }
      
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      if (!userData.deviceId) {
        console.error('Missing device ID for password change')
        setMessage({ type: 'error', text: t('alerts.error.deviceAuth') })
        setLoading(prev => ({ ...prev, password: false }))
        return
      }
      
      const response = await fetch('/api/user/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        },
        body: JSON.stringify({
          currentPassword: formData.currentPassword,
          newPassword: formData.newPassword
        })
      })
      
      if (response.ok) {
        setMessage({ type: 'success', text: t('alerts.success.passwordUpdated') })
        
        // Reset password fields
        setFormData(prev => ({
          ...prev,
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        }))
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || t('alerts.error.passwordUpdate') })
      }
    } catch (error) {
      console.error('Error updating password:', error)
      setMessage({ type: 'error', text: t('alerts.error.generic') })
    } finally {
      setLoading(prev => ({ ...prev, password: false }))
      setTimeout(() => setMessage({ type: '', text: '' }), 3000)
    }
  }

  const handleCheckoutRedirect = async (priceId: string) => {
    setLoading(prev => ({ ...prev, subscription: true }))
    setMessage({ type: '', text: '' })

    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')

      if (!token || !userData.deviceId) {
        setMessage({ type: 'error', text: t('alerts.error.deviceAuth') })
        router.push('/')
        return
      }

      const response = await fetch('/api/subscriptions/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        },
        body: JSON.stringify({ priceId })
      })

      if (response.ok) {
        const data = await response.json()
        if (data.url) {
          window.location.href = data.url
        } else {
          throw new Error('Checkout session URL not found.')
        }
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || t('alerts.error.checkoutCreate') })
        setLoading(prev => ({ ...prev, subscription: false }))
      }
    } catch (error: any) {
      console.error('Error creating checkout session:', error)
      setMessage({ type: 'error', text: t('alerts.error.generic') })
      setLoading(prev => ({ ...prev, subscription: false }))
    } finally {
    }
  }

  const handleSubscribe = (priceId: string) => {
    handleCheckoutRedirect(priceId)
  }

  const handleUpgradeSubscription = (priceId: string) => {
    handleCheckoutRedirect(priceId)
  }

  const handleManageSubscription = async () => {
    setLoading(prev => ({ ...prev, portal: true }))
    setMessage({ type: '', text: '' })

    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')

      if (!token || !userData.deviceId) {
        setMessage({ type: 'error', text: t('alerts.error.deviceAuth') })
        router.push('/')
        return
      }

      const response = await fetch('/api/subscriptions/create-billing-portal-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      })

      if (response.ok) {
        const data = await response.json()
        if (data.url) {
          window.location.href = data.url
        } else {
          throw new Error('Billing Portal URL not found.')
        }
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || t('alerts.error.portalCreate') })
        setLoading(prev => ({ ...prev, portal: false }))
      }
    } catch (error: any) {
      console.error('Error creating billing portal session:', error)
      setMessage({ type: 'error', text: t('alerts.error.generic') })
      setLoading(prev => ({ ...prev, portal: false }))
    } finally {
    }
  }

  // Function to handle profile image change
  const handleProfileImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Check file size (1MB = 1048576 bytes)
    if (file.size > 1048576) {
      setImageError(t('alerts.error.imageSizeLimit'))
      return
    }

    setImageError('')
    setLoading(prev => ({ ...prev, image: true }))
    
    // Convert image to base64
    const reader = new FileReader()
    reader.onload = async (event) => {
      if (event.target?.result) {
        const imageData = event.target.result as string
        const imageType = file.type
        
        try {
          const token = localStorage.getItem('weatherev_token')
          if (!token) {
            router.push('/')
            return
          }
          
          const user = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
          if (!user.deviceId) {
            console.error('Missing device ID for profile image update')
            setMessage({ type: 'error', text: t('alerts.error.deviceAuth') })
            setLoading(prev => ({ ...prev, image: false }))
            return
          }
          
          console.log('Uploading image of type:', imageType, 'size:', file.size)
          
          const response = await fetch('/api/user/image', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
              'x-device-id': user.deviceId
            },
            body: JSON.stringify({
              imageData,
              imageType
            })
          })
          
          const data = await response.json()
          
          if (response.ok && storeUser) {
            // Update user with new profile image, ensuring we preserve the token
            const updatedUser: User = { ...(storeUser as User), profileImage: data.profileImage }
            storeSetUser(updatedUser)
            setUser(updatedUser)
            
            try {
              // Get current user data and temporarily remove the old profile image
              const storedUser = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
              const { profileImage: oldImage, ...userWithoutImage } = storedUser
              
              // First try to clear space by removing the old image
              localStorage.setItem('weatherev_user', JSON.stringify(userWithoutImage))
              
              // Now try to save with the new image
              localStorage.setItem('weatherev_user', JSON.stringify({
                ...userWithoutImage,
                profileImage: data.profileImage
              }))
            } catch (storageError) {
              console.warn('Failed to update localStorage - storage might be full:', storageError)
              // Don't show error to user since the image update was successful in the database
            }
            
            setMessage({ type: 'success', text: t('alerts.success.imageUpdated') })
          } else {
            console.error('Error from API:', data.error)
            setMessage({ type: 'error', text: data.error || t('alerts.error.imageUpdate') })
            setImageError(data.error || t('alerts.error.imageUpdate'))
          }
        } catch (error) {
          console.error('Error updating profile image:', error)
          setMessage({ type: 'error', text: t('alerts.error.generic') })
          setImageError(t('alerts.error.generic'))
        } finally {
          setLoading(prev => ({ ...prev, image: false }))
          setTimeout(() => setMessage({ type: '', text: '' }), 5000)
        }
      }
    }
    
    reader.onerror = (error) => {
      console.error('FileReader error:', error)
      setImageError(t('alerts.error.imageReadError'))
      setLoading(prev => ({ ...prev, image: false }))
    }
    
    reader.readAsDataURL(file)
  }

  if (!isLoaded) {
    return <div className="p-8 text-center">{t('loading')}</div>
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
          <p className="text-gray-600 ">
            {t('pageSubtitle')}
          </p>
        </div>
      </div>
      
      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('profile')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'profile'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {t('tabs.profile')}
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'security'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {t('tabs.security')}
          </button>
          <button
            onClick={() => setActiveTab('subscription')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'subscription'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {t('tabs.subscription')}
          </button>
        </nav>
      </div>
      
      {/* Alert Messages */}
      {message.text && (
        <div className={`mb-6 p-4 rounded-md ${
          message.type === 'success' 
            ? 'bg-green-50 text-green-800 border border-green-200' 
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {message.text}
        </div>
      )}
      
      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Profile Picture */}
          <div className="card flex flex-col items-center p-6">
            <div className="relative mb-4">
              <div className="h-32 w-32 rounded-full overflow-hidden bg-gray-100 border border-gray-200">
                <Image 
                  src={user?.profileImage || "/perfil.webp"} 
                  alt="Profile"
                  width={128}
                  height={128}
                  className="h-full w-full object-cover"
                />
              </div>
              <label htmlFor="profile-image-upload" className="absolute bottom-0 right-0 p-2 bg-blue-500 text-white rounded-full shadow-md hover:bg-blue-600 cursor-pointer">
                <FiUpload size={16} />
                <input 
                  id="profile-image-upload" 
                  type="file" 
                  accept="image/*" 
                  className="hidden"
                  onChange={handleProfileImageChange}
                  disabled={loading.image}
                />
              </label>
            </div>
            {imageError && (
              <p className="text-red-500 text-xs text-center mb-2">{imageError}</p>
            )}
            <h3 className="text-lg font-semibold">{user?.name || 'User'}</h3>
            <p className="text-gray-600 ">{user?.email || 'user@example.com'}</p>
            <p className="text-sm text-gray-500 mt-1">
              {t('profile.pictureSection.userSince')} {new Date().toLocaleDateString()}
            </p>
          </div>
          
          {/* Right Column - Contact Info */}
          <div className="card lg:col-span-2">
            <h2 className="text-xl font-semibold mb-4">{t('profile.contactSection.title')}</h2>
            <form onSubmit={handleProfileUpdate} className="space-y-4">
              <div>
                <label className="block mb-1 font-medium" htmlFor="name">
                  <FiUser className="inline mr-2" /> {t('profile.contactSection.fullName')}
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  className="input w-full"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  disabled={loading.profile}
                />
              </div>
              
              <div>
                <label className="block mb-1 font-medium" htmlFor="email">
                  <FiMail className="inline mr-2" /> {t('profile.contactSection.email')}
                </label>
                <div className="flex flex-col space-y-2">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="input w-full bg-gray-100 "
                    value={formData.email}
                    disabled={true}
                    readOnly
                  />
                  <p className="text-sm text-gray-500  mt-1">
                    {t('profile.contactSection.emailChangeInfo')}
                  </p>
                  <button 
                    type="button" 
                    className="btn btn-secondary text-sm w-fit"
                    onClick={() => window.location.href = `mailto:support@weatherevolution.ch?subject=Email Change Request - User ${user?.email}`}
                  >
                    {t('profile.contactSection.contactSupport')}
                  </button>
                </div>
              </div>
              
              <div>
                <label className="block mb-1 font-medium" htmlFor="phone">
                  <FiPhone className="inline mr-2" /> {t('profile.contactSection.phone')}
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  className="input w-full"
                  value={formData.phone}
                  onChange={handleInputChange}
                  disabled={loading.profile}
                />
              </div>
              
              <button 
                type="submit" 
                className="btn btn-primary mt-4"
                disabled={loading.profile}
              >
                {loading.profile ? t('profile.contactSection.saving') : t('profile.contactSection.saveChanges')}
              </button>
            </form>
          </div>
        </div>
      )}
      
      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="card max-w-2xl">
          <h2 className="text-xl font-semibold mb-4">{t('security.title')}</h2>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="block mb-1 font-medium" htmlFor="currentPassword">
                <FiLock className="inline mr-2" /> {t('security.currentPassword')}
              </label>
              <input
                id="currentPassword"
                name="currentPassword"
                type="password"
                className="input w-full"
                value={formData.currentPassword}
                onChange={handleInputChange}
                required
                disabled={loading.password}
              />
            </div>
            
            <div>
              <label className="block mb-1 font-medium" htmlFor="newPassword">
                <FiLock className="inline mr-2" /> {t('security.newPassword')}
              </label>
              <input
                id="newPassword"
                name="newPassword"
                type="password"
                className="input w-full"
                value={formData.newPassword}
                onChange={handleInputChange}
                required
                disabled={loading.password}
              />
            </div>
            
            <div>
              <label className="block mb-1 font-medium" htmlFor="confirmPassword">
                <FiLock className="inline mr-2" /> {t('security.confirmPassword')}
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                className="input w-full"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
                disabled={loading.password}
              />
            </div>
            
            <button 
              type="submit" 
              className="btn btn-primary mt-4"
              disabled={loading.password}
            >
              {loading.password ? t('security.updating') : t('security.updatePassword')}
            </button>
          </form>
        </div>
      )}
      
      {/* Subscription Tab */}
      {activeTab === 'subscription' && (
        <div>
          {/* Current Subscription (for paying users) */}
          {isPaidUser && currentSubscription && (
            <div className="card mb-6">
              <h2 className="text-xl font-semibold mb-4">{t('subscription.currentSubscription.title')}</h2>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h3 className="text-lg font-medium">{t('subscription.currentSubscription.planName', { name: currentSubscription.planName || 'Current Plan' })}</h3>
                  {currentSubscription.status === 'active' && currentSubscription.endDate && (
                    <p className="text-gray-600 ">
                      {t('subscription.currentSubscription.activeUntil', { date: new Date(currentSubscription.endDate).toLocaleDateString() })}
                    </p>
                  )}
                  {currentSubscription.status === 'canceled' && currentSubscription.endDate && (
                     <p className="text-orange-600 ">
                      {t('subscription.currentSubscription.canceledOn', { date: new Date(currentSubscription.endDate).toLocaleDateString() })}
                    </p>
                  )}
                   {currentSubscription.status !== 'active' && currentSubscription.status !== 'canceled' && (
                     <p className="text-gray-600 ">
                       {t('subscription.currentSubscription.status', { status: currentSubscription.status })}
                     </p>
                   )}
                  {currentSubscription.status === 'active' && currentSubscription.autoRenew !== undefined && (
                    <p className="text-sm text-gray-500 mt-1">
                      {currentSubscription.autoRenew 
                        ? t('subscription.currentSubscription.renewsOn', { date: new Date(currentSubscription.endDate).toLocaleDateString() })
                        : t('subscription.currentSubscription.expiresOn', { date: new Date(currentSubscription.endDate).toLocaleDateString() })
                      }
                    </p>
                  )}
                </div>
                <button 
                  onClick={handleManageSubscription} 
                  className="btn btn-secondary w-full sm:w-auto"
                  disabled={loading.portal}
                >
                  {loading.portal 
                    ? t('subscription.currentSubscription.redirecting')
                    : t('subscription.currentSubscription.manageButton')
                  }
                </button>
              </div>
            </div>
          )}
          
          {/* Plans Section - logic remains mostly the same */}
          <h2 className="text-xl font-semibold mb-4">
            {currentSubscription ? t('subscription.plans.changePlan') : t('subscription.plans.choosePlan')}
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              let hidePlan = false;
              if (isPaidUser && currentSubscription?.planId) {
                const currentPlanId = currentSubscription.planId;
                 if (
                   (currentPlanId === 'pro' && plan.id === 'pro') || 
                   (currentPlanId === 'business' && (plan.id === 'pro' || plan.id === 'business')) ||
                   (currentPlanId === 'enterprise')
                 ) {
                 }
              }
              if (hidePlan) return null;

              const isCurrentPlan = isPaidUser && currentSubscription?.stripePriceId === plan.id && currentSubscription?.status === 'active';

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-lg p-6 flex flex-col justify-between h-full ${
                    isCurrentPlan 
                      ? 'bg-green-50 border-2 border-green-500'
                      : plan.popular
                        ? 'bg-primary-50 border-2 border-primary-500'
                        : 'bg-gray-50 border border-gray-200 '
                  }`}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                      <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-sm font-medium shadow-md">
                        {t('subscription.plans.mostPopular')}
                      </span>
                    </div>
                  )}
                  
                  <div className="text-center mb-6">
                    <h3 className="text-xl font-semibold mb-2">{plan.name}</h3>
                    <div className="text-3xl font-bold mb-2">
                      {plan.price}
                      {plan.currency && <span className="text-lg text-gray-600 ">/{plan.currency}</span>}
                    </div>
                    <p className="text-gray-600 ">{t('subscription.plans.perMonth')}</p>
                  </div>
                  
                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-center text-gray-700 ">
                        <FiCheck className="text-green-500 mr-2 flex-shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  
                  {isCurrentPlan ? (
                     <button
                       className="w-full py-2 px-4 rounded-lg font-medium bg-gray-200 text-gray-600 cursor-not-allowed"
                       disabled={true}
                     >
                       {t('subscription.plans.currentPlanButton')} 
                     </button>
                  ) : (
                    <button
                      onClick={() => isPaidUser ? handleUpgradeSubscription(plan.id) : handleSubscribe(plan.id)}
                      className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                        plan.popular
                          ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md'
                          : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                      }`}
                      disabled={loading.subscription}
                    >
                      {loading.subscription 
                        ? t('subscription.currentSubscription.processing') 
                        : isPaidUser ? t('subscription.plans.changePlanButton') : plan.cta 
                      }
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  )
} 

export default function SettingsPage() {
  const { t } = useDashboardTranslations('settings')
  return (
    <Suspense fallback={<div className="p-8 text-center">{t('loading')}</div>}>
      <SettingsPageContent />
    </Suspense> 
  )
}