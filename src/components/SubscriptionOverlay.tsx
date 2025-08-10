import { useState, useEffect } from 'react';
import { FiCheck, FiX, FiEye, FiLoader } from 'react-icons/fi';
import { logger } from '@/utils/logger'; // Assuming logger utility exists

// Interface matching the PlanForFrontend structure from the API
interface SubscriptionPlan {
  id: string; // Stripe Price ID
  internalId: string; // e.g., 'pro', 'business'
  name: string;
  price: string;
  currency: string;
  features: string[];
  cta: string;
  popular?: boolean;
}

interface SubscriptionOverlayProps {
  // onSubscribe removed as action redirects externally
  onClose?: () => void;
}

// Removed hardcoded plans

export default function SubscriptionOverlay({ onClose }: SubscriptionOverlayProps) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [loadingCheckout, setLoadingCheckout] = useState<string | null>(null); // Store ID of plan being processed
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPlans = async () => {
      setLoadingPlans(true);
      setError(null);
      try {
        // --- Add Authentication Headers --- 
        const token = localStorage.getItem('weatherev_token');
        const user = JSON.parse(localStorage.getItem('weatherev_user') || '{}');
        
        const headers: HeadersInit = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
          if (user.deviceId) {
            headers['x-device-id'] = user.deviceId;
          }
        }
        // --- End Add Authentication Headers ---

        // No auth needed for public plans endpoint usually -> Now sending auth headers
        const response = await fetch('/api/subscriptions/plans', { headers });
        if (!response.ok) {
          // Check for specific unauthorized status
          if (response.status === 401) {
            throw new Error('Unauthorized: Please log in to view plans.');
          }
          throw new Error(`Failed to fetch plans: ${response.statusText} (Status: ${response.status})`);
        }
        const data = await response.json();
        setPlans(data as SubscriptionPlan[]); // Assume API returns correct shape
      } catch (err: any) {
        logger.error(`Error fetching subscription plans for overlay: ${err}`);
        // Provide a more specific error message if possible
        setError(err.message || 'Could not load subscription plans. Please try again later.');
      } finally {
        setLoadingPlans(false);
      }
    };

    fetchPlans();
  }, []);

  const handleCheckoutRedirect = async (priceId: string) => {
    setLoadingCheckout(priceId); // Set loading specific to this plan
    setError(null);

    try {
      // --- Need Authentication for Checkout --- 
      // This component might be shown to non-logged-in users.
      // If the user MUST be logged in to subscribe, handle that flow first.
      // If they can subscribe first, then login/register, the webhook needs
      // to handle potentially unattributed subscriptions.
      // For now, assume user needs to be logged in and info is in localStorage.
      const token = localStorage.getItem('weatherev_token');
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}');

      if (!token || !userData.deviceId) {
        setError('Authentication required. Please log in to subscribe.');
        // Optionally redirect to login: router.push('/login') - requires useRouter
        setLoadingCheckout(null);
        return;
      }
      // --- End Auth Check ---

      const response = await fetch('/api/subscriptions/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        },
        body: JSON.stringify({ priceId })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.url) {
          window.location.href = data.url; // Redirect to Stripe
          // Keep loading state as we are navigating away
        } else {
          throw new Error('Checkout session URL not found.');
        }
      } else {
        const data = await response.json();
        throw new Error(data.error || 'Could not initiate checkout.');
      }
    } catch (err: any) {
      logger.error(`Error initiating checkout session: ${err}`);
      setError(err.message || 'An unexpected error occurred. Please try again.');
      setLoadingCheckout(null); // Stop loading only if redirect fails
    }
    // No finally block needed to reset loading if redirect is successful
  };
  
  const handleContactClick = () => {
    // Example: redirect to a contact page or mailto link
    window.location.href = 'https://www.weatherevolution.ch/en/contact'; 
  };

  // Removed handleSubscribe function

  const handleViewDemo = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm">
      <div className="bg-white rounded-lg max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6 m-4 relative">
        {onClose && (
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-500 hover:text-gray-700"
            aria-label="Close"
          >
            <FiX size={24} />
          </button>
        )}
        
        {/* Demo button might not be needed if overlay always requires action or close */}
        {/* <button ... onClick={handleViewDemo} ... > View Demo </button> */}
        
        <div className="text-center mb-8 mt-12"> {/* Adjusted margin-top */} 
          <h2 className="text-3xl font-bold mb-2">Choose Your Plan</h2>
          <p className="text-gray-600 ">
            Subscribe to access premium weather data and features.
          </p>
        </div>

        {/* Loading State */} 
        {loadingPlans && (
          <div className="flex justify-center items-center min-h-[200px]">
            <FiLoader className="animate-spin text-primary-500" size={40} />
          </div>
        )}

        {/* Error State */} 
        {error && (
          <div className="text-center text-red-600 bg-red-50 p-4 rounded-md mb-6">
            <p>{error}</p>
          </div>
        )}

        {/* Plans Grid */} 
        {!loadingPlans && plans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id} // Use Stripe Price ID as key
                className={`relative rounded-lg p-6 flex flex-col justify-between h-full border ${ 
                  plan.popular
                    ? 'bg-primary-50 border-2 border-primary-500'
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                {/* Popular Badge */} 
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-sm font-medium shadow-md">
                      Most Popular
                    </span>
                  </div>
                )}
                
                {/* Plan Details */} 
                <div className="text-center mb-6">
                  <h3 className="text-xl font-semibold mb-2">{plan.name}</h3>
                  <div className="text-3xl font-bold mb-2">
                    {plan.price} {/* Price is already formatted string */}
                    {plan.currency && <span className="text-lg text-gray-600 ">/{plan.currency}</span>}
                  </div>
                  <p className="text-gray-600 ">per month</p> {/* Adjust if billing period varies */}
                </div>
                
                {/* Features List */} 
                <ul className="space-y-3 mb-6 flex-grow">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start text-gray-700 ">
                      <FiCheck className="text-green-500 mr-2 mt-1 flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                
                {/* Action Button */} 
                <button
                  onClick={() => 
                    plan.internalId === 'enterprise' 
                      ? handleContactClick() 
                      : handleCheckoutRedirect(plan.id) // Pass Stripe Price ID
                  }
                  className={`w-full py-2 px-4 rounded-lg font-medium transition-colors flex items-center justify-center ${ 
                    plan.popular
                      ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md'
                      : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                  }`}
                  // Disable button if it's the one being processed or if any checkout is loading
                  disabled={loadingCheckout === plan.id || (loadingCheckout !== null && loadingCheckout !== plan.id)}
                >
                  {loadingCheckout === plan.id ? (
                    <FiLoader className="animate-spin" size={20} />
                  ) : (
                    plan.cta // Use CTA text from API
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        {!loadingPlans && plans.length === 0 && !error && (
           <div className="text-center text-gray-500 min-h-[200px] flex items-center justify-center">
             <p>No subscription plans are currently available.</p>
           </div>
        )}
        
        {/* Footer / Contact Link */} 
        <div className="mt-8 text-center text-sm text-gray-500 ">
          <p className="mt-2">
            Need help choosing? <button onClick={handleContactClick} className="text-primary-600 hover:text-primary-700 font-medium">Contact our sales team</button>
          </p>
        </div>
      </div>
    </div>
  );
} 