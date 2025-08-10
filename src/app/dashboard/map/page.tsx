'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { FiLock } from 'react-icons/fi'
import MapboxMap from './MapboxMap'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { WeatherStation } from '@/services/weatherStationService'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'

function MapPageContent() {
  const { t } = useDashboardTranslations('map')
  const searchParams = useSearchParams()
  const router = useRouter()
  const [selectedStation, setSelectedStation] = useState<WeatherStation | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [stations, setStations] = useState<WeatherStation[]>([])
  const { getIsPaidUser, user } = useSubscriptionStore()
  const isPaidUser = getIsPaidUser()

  // Format numbers to 1 decimal place
  const formatValue = (value: number | null | undefined): string => {
    if (value === null || value === undefined) return 'N/A';
    return value.toFixed(1);
  };

  // Function to handle redirection to subscription page
  const handleUpgradeClick = () => {
    router.push('/dashboard/settings?tab=subscription')
  }

  useEffect(() => {
    async function fetchStations() {
      try {
        // Get auth token from user context
        const headers: HeadersInit = {}
        if (user?.token) {
          headers['Authorization'] = `Bearer ${user.token}`
          // Add device ID if available
          if (user.deviceId) {
            headers['x-device-id'] = user.deviceId
          } else {
            console.error('Missing device ID for map stations request')
            setStations([])
            setIsLoading(false)
            return
          }
        }
        
        // Fetch stations from API endpoint
        const response = await fetch('/api/stations', { headers })
        if (!response.ok) {
          throw new Error('Failed to fetch stations')
        }
        
        const stationData = await response.json()
        setStations(stationData)
        
        // Get station ID from URL if present
        const stationId = searchParams.get('station')
        if (stationId) {
          const station = stationData.find((s: WeatherStation) => s.id === stationId)
          if (station) {
            setSelectedStation(station)
          }
        } else {
          // Default to first station if no station selected
          setSelectedStation(stationData[0] || null)
        }
        
        setIsLoading(false)
      } catch (error) {
        console.error('Error fetching stations:', error)
        window.location.href = 'login/?error=session_expired';
        setIsLoading(false)
      }
    }
    
    fetchStations()
  }, [searchParams, isPaidUser, user])

  // Fetch latest data for selected station
  useEffect(() => {
    if (selectedStation?.id && user?.token) {
      const fetchLatestData = async () => {
        try {
          // Ensure device ID is available
          if (!user.deviceId) {
            console.error('Missing device ID for latest station data request')
            return
          }
          
          const headers: HeadersInit = {
            'Authorization': `Bearer ${user.token}`,
            'x-device-id': user.deviceId
          }
          
          const response = await fetch(`/api/stations/latest?stationId=${selectedStation.id}`, { headers })
                    
          if (!response.ok) {
              // Try to parse error response from API
              let errorData = null;
              try {
                  // Try to clone the response to read the body multiple times if necessary, though only reading once here.
                  errorData = await response.clone().json();
              } catch (jsonError) {
                  console.error("Failed to parse error response body:", jsonError);
                  // Throw a generic error if JSON parsing fails, including the status text
                  throw new Error(`HTTP error! status: ${response.status} ${response.statusText}`);
              }

              // Check for the specific error message (e.g., with a 404 status)
              // TODO: Adjust status code (e.g., response.status === 404) if the API uses a specific one for this error
              if (errorData?.error === 'No data available for this station') {
                   console.log('No data available for this station, displaying N/A.');
                   setSelectedStation(prev => {
                     if (prev) {
                       // Set currentData to null to trigger 'N/A' display via formatValue
                       return { ...prev, currentData: null }; 
                     }
                     return prev;
                   });
                   return; // Exit the fetch function gracefully without redirecting
              } else {
                   // Throw an error for other non-ok responses to be caught below
                  throw new Error(`API error! status: ${response.status}, message: ${errorData?.error || errorData?.message || 'Unknown API error'}`);
              }
          }
          
          // If response.ok is true
          const latestData = await response.json()
          if (latestData) {
            setSelectedStation(prev => {
              if (prev) {
                // Merge new data, keeping existing fields if not overwritten
                return {
                  ...prev,
                  currentData: {
                    ...(prev.currentData || {}), // Preserve existing data
                    ...latestData             // Overwrite with new data
                  }
                }
              }
              return prev; // Should not happen if selectedStation.id exists, but safe fallback
            })
          } else {
             // Handle cases where API returns 200 OK but empty/null data if necessary
             console.log("Received OK response but no latest data.");
             // Optionally set currentData to null here too if needed by application logic
             setSelectedStation(prev => prev ? { ...prev, currentData: null } : null);
          }
        } catch (error) {
          // Catch network errors or errors thrown from the !response.ok block
          console.error('Error fetching or processing latest station data:', error)
          // Redirect for any caught error here
          window.location.href = `/en/login?error=session_expired`;
        }
      }
      
      fetchLatestData()
    }
  }, [selectedStation?.id, user])

  if (isLoading) {
    return <div className="p-8 text-center">{t('loading')}</div>
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
          <p className="text-gray-600 ">
            {t('pageSubtitle')}
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          {!isPaidUser && (
            <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white px-3 py-1 rounded-full text-sm font-medium">
              {t('premiumFeature')}
            </div>
          )}
          {/* Selected Station Info - Desktop Only */}
          {selectedStation && isPaidUser && (
            <div className="hidden sm:flex items-center bg-white  shadow-sm rounded-lg px-4 py-3 border border-gray-200 ">
              <div className="mr-4">
                <div className={`w-3 h-3 rounded-full ${
                  selectedStation.status === 'online' ? 'bg-green-500' :
                  selectedStation.status === 'offline' ? 'bg-red-500' :
                  'bg-yellow-500'
                }`}></div>
              </div>
              <div>
                <h3 className="font-semibold">{selectedStation.name}</h3>
                <p className="text-sm text-gray-600 ">{selectedStation.location}</p>
              </div>
              <div className="ml-8 flex space-x-4">
                <div className="text-center">
                  <p className="text-xs text-gray-500 ">{t('mapbox.popup.temp')}</p>
                  <p className="font-medium">
                    {formatValue(selectedStation.currentData?.airTemperature)}°C
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500 ">{t('mapbox.popup.humidity')}</p>
                  <p className="font-medium">
                    {formatValue(selectedStation.currentData?.humidity)}%
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500 ">{t('mapbox.popup.wind')}</p>
                  <p className="font-medium">
                    {formatValue(selectedStation.currentData?.avgWindSpeed)} m/s
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="h-[calc(100vh-13rem)] relative">
          {isPaidUser ? (
            <MapboxMap stations={stations} onStationSelect={setSelectedStation} selectedStation={selectedStation} />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-100  rounded-lg">
              <FiLock size={48} className="text-gray-400 mb-4" />
              <h3 className="text-xl font-semibold text-gray-700  mb-2">
                {t('premiumNotice.title')}
              </h3>
              <p className="text-gray-600  text-center max-w-md">
                {t('premiumNotice.description')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Station Details Panel - Desktop View */}
      {selectedStation && (
        <div className="mt-6 card sm:hidden">
          <h2 className="text-xl font-semibold mb-4">{selectedStation.name}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-gray-500 ">{t('stationDetails.location')}</p>
              <p className="font-medium">{selectedStation.location}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500 ">{t('stationDetails.status')}</p>
              <p className="font-medium capitalize">{selectedStation.status}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500 ">{t('stationDetails.temperature')}</p>
              <p className="font-medium">
                {formatValue(selectedStation.currentData?.airTemperature)}°C
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 ">{t('stationDetails.humidity')}</p>
              <p className="font-medium">
                {formatValue(selectedStation.currentData?.humidity)}%
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500 ">{t('stationDetails.windSpeed')}</p>
              <p className="font-medium">
                {formatValue(selectedStation.currentData?.avgWindSpeed)} m/s
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 

export default function MapPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MapPageContent />
    </Suspense>
  )
}