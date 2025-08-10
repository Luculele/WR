'use client'

import { useState, useEffect, Suspense } from 'react'
import { FiDroplet, FiThermometer, FiWind, FiSun, FiCloudRain, FiBarChart2, FiCompass, FiNavigation, FiMapPin, FiBattery, FiCamera, FiLock, FiAlertTriangle } from 'react-icons/fi'
import { useSearchParams } from 'next/navigation'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { useRouter } from 'next/navigation'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'
import dynamic from 'next/dynamic'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  DoughnutController,
} from 'chart.js'
import { Line, Doughnut } from 'react-chartjs-2'
import { WeatherStation, isStationOffline } from '@/services/weatherStationService'

// Dynamically import the video player component with no SSR
const StationVideoPlayer = dynamic(() => import('@/components/Dashboard/StationVideoPlayer'), {
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em]" role="status">
        <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">Loading video player...</span>
      </div>
    </div>
  ),
  ssr: false
})

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  DoughnutController,
  Title,
  Tooltip,
  Legend
)

// Helper functions
function getWindDirection(degrees: number): string {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(degrees / 22.5) % 16;
  return directions[index];
}

function getBatteryLevel(voltage: number | null): { level: 'high' | 'medium' | 'low' | 'critical', percentage: number } {
  // Default to 0 if null
  const actualVoltage = voltage ?? 0;
  
  // Assuming 12V battery where 12.7V+ is full and 11.0V is empty
  const percentage = Math.max(0, Math.min(100, ((actualVoltage - 11.0) / 1.7) * 100));
  
  if (percentage > 75) return { level: 'high', percentage };
  if (percentage > 50) return { level: 'medium', percentage };
  if (percentage > 25) return { level: 'low', percentage };
  return { level: 'critical', percentage };
}

// Get local timezone offset in hours, accounting for daylight saving time
function getTimezoneOffsetHours(): number {
  // Get the timezone offset in minutes
  const offsetInMinutes = new Date().getTimezoneOffset();
  
  // Get the current date to check for DST
  const now = new Date();
  
  // Check if we're in DST by comparing January 1st (non-DST) with current date
  const january = new Date(now.getFullYear(), 0, 1);
  const isDST = now.getTimezoneOffset() !== january.getTimezoneOffset();
  
  // Invert the offset (getTimezoneOffset returns opposite of what we need)
  // and adjust for DST if necessary
  const baseOffset = -offsetInMinutes / 60;
  
  return baseOffset;
}

// Helper that always returns a string version of formatTimestamp, for TypeScript safety
function formatTimestampString(timestamp: string | null): string {
  if (!timestamp) return 'Unknown';
  
  try {
    // Parse the UTC timestamp
    const utcDate = new Date(timestamp);
    
    // Get local timezone offset
    const offsetHours = getTimezoneOffsetHours();
    
    // Apply timezone offset by adding hours
    const localDate = new Date(utcDate.getTime() + offsetHours * 60 * 60 * 1000);
    
    // Return as string
    return localDate.toISOString();
  } catch (error) {
    return 'Invalid date';
  }
}

// Helper to calculate time since last update
function getTimeSinceLastUpdate(lastUpdatedStr: string | null): { days: number; hours: number; minutes: number } {
  if (!lastUpdatedStr) return { days: 0, hours: 0, minutes: 0 };
  
  const lastUpdated = new Date(lastUpdatedStr);
  const now = new Date();
  
  // Get difference in milliseconds
  const diffMs = now.getTime() - lastUpdated.getTime();
  
  // Calculate days, hours, minutes
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  
  return { days, hours, minutes };
}

function DashboardContent() {
  const { t } = useDashboardTranslations('dashboard')
  const searchParams = useSearchParams()
  const router = useRouter()
  const user = useSubscriptionStore(state => state.user)
  const isPaidUser = useSubscriptionStore(state => state.getIsPaidUser())
  const stations = useSubscriptionStore(state => state.stations)
  const fetchStations = useSubscriptionStore(state => state.fetchStations)
  
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [chartData, setChartData] = useState<{
    labels: string[];
    datasets: {
      temperature: (number | null)[];
      humidity: (number | null)[];
      waterTemperature: (number | null)[];
      ambientTemperature: (number | null)[];
      windSpeed: (number | null)[];
      batteryVoltage: (number | null)[];
    }
  } | null>(null)
  const [chartLoading, setChartLoading] = useState<boolean>(false)
  const [timezoneOffset, setTimezoneOffset] = useState<number>(0)

  // Set the timezone offset when the component loads
  useEffect(() => {
    setTimezoneOffset(getTimezoneOffsetHours());
  }, []);

  // Function to fetch chart data
  const fetchChartData = async (stationId: string) => {
    if (!isPaidUser || !user?.token) return
    
    // Ensure we have a device ID
    if (!user.deviceId) {
      console.error('Missing device ID for chart data request')
      return
    }
    
    setChartLoading(true)
    try {
      const response = await fetch(`/api/stations/chart-data?stationId=${stationId}`, {
        headers: {
          'Authorization': `Bearer ${user.token}`,
          'x-device-id': user.deviceId
        }
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch chart data')
      }
      
      const data = await response.json()
      
      // Adjust chart timestamps for timezone if labels array exists
      if (data.labels && Array.isArray(data.labels)) {
        const offsetHours = getTimezoneOffsetHours();
        data.labels = data.labels.map((label: string) => {
          try {
            // Parse the UTC timestamp
            // console.log(label);
            const utcDate = new Date(label);
            // Apply timezone offset by simply adding hours
            const localDate = new Date(utcDate.getTime() + offsetHours * 60 * 60 * 1000);
            // Return in the original ISO format
            // console.log(localDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            return localDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
          } catch (error) {
            console.error('Error adjusting timestamp:', error);
            return label; // Return original label if there's an error
          }
        });
      }
      
      setChartData(data)
    } catch (error) {
      console.error('Error fetching chart data:', error)
      window.location.href = `login/?error=${error}`
    } finally {
      setChartLoading(false)
    }
  }

  // Function to handle periodic data refresh
  const refreshData = async () => {
    console.log('Refreshing station data...')
    await fetchStations()
    
    if (selectedStationId && isPaidUser && user?.token) {
      await fetchChartData(selectedStationId)
    }
  }

  useEffect(() => {
    // If redirected from subscription purchase, show success message
    if (searchParams.get('subscribed') === 'true') {
      // Could show a success toast/message here
    }
    
    // Make sure we have the station data
    async function loadStations() {
      setLoading(true)
      await fetchStations()
      setLoading(false)
    }
    
    loadStations()

    // Set up interval for refreshing data every 10 minutes
    const refreshInterval = setInterval(refreshData, 10 * 60 * 1000)
    
    // Clean up interval on component unmount
    return () => clearInterval(refreshInterval)
  }, [searchParams, fetchStations])

  useEffect(() => {
    // Set the first station as selected when stations are loaded
    if (stations.length > 0 && !selectedStationId) {
      setSelectedStationId(stations[0].id)
      if (isPaidUser && stations[0].id) {
        fetchChartData(stations[0].id)
      }
    }
  }, [stations, selectedStationId, isPaidUser])

  // Effect to fetch chart data when selected station changes
  useEffect(() => {
    if (selectedStationId && isPaidUser && user?.token) {
      fetchChartData(selectedStationId)
    }
  }, [selectedStationId, isPaidUser, user])

  // If still loading or no stations found yet, show loading
  if (loading || stations.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]" role="status">
            <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0 [clip:rect(0,0,0,0)]">{t('charts.loading')}</span>
          </div>
          <p className="mt-2">{t('charts.loading')}</p>
        </div>
      </div>
    )
  }

  const selectedStation = stations.find(s => s.id === selectedStationId) || stations[0]
  
  // Get battery status
  const battery = selectedStation.currentData 
    ? getBatteryLevel(selectedStation.currentData.batteryVoltage) 
    : getBatteryLevel(null);

  // Function to handle redirection to subscription page
  const handleUpgradeClick = () => {
    router.push('/dashboard/settings?tab=subscription')
  }

  // Modify the station selection handler to also fetch chart data
  const handleStationChange = (stationId: string) => {
    const station = stations.find(s => s.id === stationId)
    if (station) {
      setSelectedStationId(station.id)
      if (isPaidUser) {
        fetchChartData(station.id)
      }
    }
  }

  // Update selectedStation status based on lastUpdated timestamp
  const selectedStationWithStatus = { 
    ...selectedStation,
    currentData: selectedStation.currentData || null
  };
  
  if (isStationOffline(formatTimestampString(selectedStation.lastUpdated))) {
    selectedStationWithStatus.status = 'offline';
  }
  
  // Calculate time since last update if station is offline
  const timeSinceLastUpdate = selectedStationWithStatus.status === 'offline' 
    ? getTimeSinceLastUpdate(formatTimestampString(selectedStationWithStatus.lastUpdated))
    : null;

  // DEBUG LOGS START
  // console.log('--- DEBUG VIDEO PLAYER CONDITION ---');
  // console.log('isPaidUser:', isPaidUser);
  // console.log('selectedStation:', selectedStation);
  // console.log('selectedStation.currentData:', selectedStation?.currentData);
  // console.log('selectedStation.currentData?.cameraActive:', selectedStation?.currentData?.cameraActive);
  // console.log('New Condition result (ignoring cameraActive):', isPaidUser);
  // console.log('--- END DEBUG ---');
  // DEBUG LOGS END

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t('title')}</h1>
          <p className="text-gray-600 ">
            {t('subtitle')}
          </p>
        </div>
        
        {selectedStationWithStatus.status === 'offline' ? (
          <div className="bg-red-100 text-red-800 px-5 py-3 rounded-full flex flex-wrap items-center text-sm md:text-base font-medium text-center md:text-left">
            <div className="flex items-center justify-center w-full md:w-auto mb-1 md:mb-0">
              <FiAlertTriangle className="text-lg mr-2" />
              <span className="font-semibold">{t('status.offline')}</span>
            </div>
            <div className="w-full md:w-auto md:ml-6 flex flex-col items-center md:items-start">
              <span>{t('status.lastUpdate')}</span>
              <div className="flex items-center justify-center md:justify-start mt-1">
                <span className="font-semibold">{timeSinceLastUpdate?.days}</span>
                <span className="mr-1">{t('status.timeUnits.days')}</span>
                <span className="font-semibold">{timeSinceLastUpdate?.hours}</span>
                <span className="mr-1">{t('status.timeUnits.hours')}</span>
                <span className="font-semibold">{timeSinceLastUpdate?.minutes}</span>
                <span>{t('status.timeUnits.minutes')}{t('status.timeUnits.ago')}</span>
              </div>
            </div>
          </div>
        ) : !isPaidUser && (
          <div className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded-full flex items-center text-sm font-medium">
            <FiLock className="mr-2" />
            {t('status.limitedPreview')}
          </div>
        )}
      </div>
      
      {/* Station Selector */}
      <div className="mb-6">
        <label htmlFor="station-select" className="block text-sm font-medium text-gray-700  mb-2">
          {t('stationSelector.label')}
        </label>
        <select 
          id="station-select"
          className="input w-full sm:w-72"
          value={selectedStation.id}
          onChange={(e) => handleStationChange(e.target.value)}
        >
          {stations.map(station => (
            <option key={station.id} value={station.id}>
              {station.name} - {station.location}
              {station.status === 'offline' ? ` (${t('stationSelector.status.offline')})` : 
              station.status === 'maintenance' ? ` (${t('stationSelector.status.maintenance')})` : ''}
            </option>
          ))}
        </select>
      </div>
      
      {/* Status Card */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold">{selectedStationWithStatus.name}</h2>
            <p className="text-gray-600 ">{selectedStationWithStatus.location}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`px-3 py-1 rounded-full text-sm font-medium 
              ${selectedStationWithStatus.status === 'online' ? 'bg-green-100 text-green-800  ' : 
                selectedStationWithStatus.status === 'offline' ? 'bg-red-100 text-red-800  ' : 
                'bg-yellow-100 text-yellow-800  '}`}>
              {selectedStationWithStatus.status.charAt(0).toUpperCase() + selectedStationWithStatus.status.slice(1)}
            </div>
            
            <div className={`flex items-center px-3 py-1 rounded-full text-sm font-medium 
              ${battery.level === 'high' ? 'bg-green-100 text-green-800  ' : 
                battery.level === 'medium' ? 'bg-blue-100 text-blue-800  ' : 
                battery.level === 'low' ? 'bg-yellow-100 text-yellow-800  ' : 
                'bg-red-100 text-red-800  '}`}>
              <FiBattery className="mr-1" />
              {Math.round(battery.percentage)}%
            </div>
            
            {selectedStationWithStatus.currentData?.cameraActive && (
              <div className="bg-blue-100 text-blue-800   px-3 py-1 rounded-full text-sm font-medium flex items-center">
                <FiCamera className="mr-1" />
                {t('stationInfo.camera.active')}
              </div>
            )}
          </div>
        </div>
        
        <p className="text-sm text-gray-500  mb-4">
          {t('stationInfo.lastUpdated')} {isPaidUser 
            ? (selectedStationWithStatus.lastUpdated 
                ? (() => {
                    // Parse the UTC timestamp
                    const utcDate = new Date(selectedStationWithStatus.lastUpdated);
                    
                    // Get local timezone offset
                    const offsetHours = getTimezoneOffsetHours();
                    
                    // Apply timezone offset by adding hours
                    const localDate = new Date(utcDate.getTime() + offsetHours * 60 * 60 * 1000);
                    
                    // Return localized string
                    return localDate.toLocaleString();
                  })()
                : 'Unknown')
            : t('stationInfo.subscriptionRequired')}
        </p>
        
        {/* Measurement Sections */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-3">{t('sections.atmospheric')}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-4">
            <div className="card bg-blue-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-blue-100 rounded-lg ">
                  <FiThermometer size={20} className="text-blue-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.airTemp')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">
                    {selectedStation.currentData?.airTemperature?.toFixed(1) || 'N/A'}°C
                </h3>
                {!isPaidUser && <p className="text-xs text-gray-500">{t('sections.sampleData')}</p>}
              </div>
            </div>
            
            <div className="card bg-indigo-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-indigo-100 rounded-lg ">
                  <FiBarChart2 size={20} className="text-indigo-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.pressure')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">
                    {selectedStation.currentData?.atmosphericPressure?.toFixed(0) || 'N/A'} hPa
                </h3>
                {!isPaidUser && <p className="text-xs text-gray-500">{t('sections.sampleData')}</p>}
              </div>
            </div>
            
            <div className="card bg-purple-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-purple-100 rounded-lg ">
                  <FiMapPin size={20} className="text-purple-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.altitude')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">{selectedStation.currentData?.altitude?.toFixed(0) || 'N/A'} m</h3>
              </div>
            </div>
            
            <div className="card bg-teal-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-teal-100 rounded-lg ">
                  <FiDroplet size={20} className="text-teal-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.humidity')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">
                    {selectedStation.currentData?.humidity?.toFixed(0) || 'N/A'}%
                </h3>
              </div>
            </div>
            
            <div className="card bg-blue-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-blue-100 rounded-lg ">
                  <FiCloudRain size={20} className="text-blue-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.rainfall')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">{selectedStation.currentData?.rainfall?.toFixed(1) || 'N/A'} mm</h3>
              </div>
            </div>
            
            <div className="card bg-cyan-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-cyan-100 rounded-lg ">
                  <FiThermometer size={20} className="text-cyan-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.waterTemp')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">{selectedStation.currentData?.waterTemperature?.toFixed(1) || 'N/A'}°C</h3>
              </div>
            </div>
            
            <div className="card bg-green-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-green-100 rounded-lg ">
                  <FiWind size={20} className="text-green-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.windSpeed')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">{selectedStation.currentData?.avgWindSpeed?.toFixed(1) || 'N/A'} km/h</h3>
                <p className="text-sm text-gray-500">
                  {selectedStation.currentData?.maxWindSpeed
                    ? `${t('sections.measurements.max')} ${selectedStation.currentData.maxWindSpeed.toFixed(1)} km/h`
                    : 'N/A'}
                </p>
              </div>
            </div>
            
            <div className="card bg-amber-50 ">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-amber-100 rounded-lg ">
                  <FiCompass size={20} className="text-amber-700 " />
                </div>
                <span className="text-xs text-gray-500 ">{t('sections.measurements.windDirection')}</span>
              </div>
              <div className="mt-2">
                <h3 className="text-2xl font-bold">{selectedStation.currentData?.windDirection ? getWindDirection(selectedStation.currentData.windDirection) : 'N/A'}</h3>
                <p className="text-xs text-gray-500">{selectedStation.currentData?.windDirection?.toFixed(0) || 'N/A'}°</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Charts Section */}
      {isPaidUser ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="card">
            <h3 className="text-lg font-semibold mb-4">{t('charts.temperatureTrend')}</h3>
            <div className="h-64 bg-gray-100  rounded-lg">
              <div className="w-full h-full p-4">
                {chartLoading ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em]" role="status">
                      <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">{t('charts.loading')}</span>
                    </div>
                  </div>
                ) : (
                  <Line
                    data={{
                      labels: chartData?.labels || [],
                      datasets: [
                        {
                          label: t('charts.axes.airTemperature'),
                          data: chartData?.datasets.temperature || [],
                          borderColor: '#ef4444',
                          backgroundColor: 'rgba(239, 68, 68, 0.2)',
                          tension: 0.4,
                          yAxisID: 'y'
                        },
                        {
                          label: t('charts.axes.waterTemperature'),
                          data: chartData?.datasets.waterTemperature || [],
                          borderColor: '#0ea5e9',
                          backgroundColor: 'rgba(14, 165, 233, 0.2)',
                          tension: 0.4,
                          yAxisID: 'y'
                        },
                        {
                          label: t('charts.axes.ambientTemperature'),
                          data: chartData?.datasets.ambientTemperature || [],
                          borderColor: '#22c55e',
                          backgroundColor: 'rgba(34, 197, 94, 0.2)',
                          tension: 0.4,
                          yAxisID: 'y'
                        }
                      ]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      interaction: {
                        mode: 'index',
                        intersect: false,
                      },
                      scales: {
                        y: {
                          type: 'linear',
                          display: true,
                          position: 'left',
                          title: {
                            display: true,
                            text: t('charts.axes.temperature')
                          },
                          grid: {
                            display: false
                          }
                        }
                      },
                      plugins: {
                        legend: {
                          position: 'top',
                          labels: {
                            boxWidth: 10,
                            usePointStyle: true
                          }
                        }
                      }
                    }}
                  />
                )}
              </div>
            </div>
          </div>
          
          <div className="card">
            <h3 className="text-lg font-semibold mb-4">{t('charts.windHumidity')}</h3>
            <div className="h-64 bg-gray-100  rounded-lg">
              <div className="w-full h-full p-4">
                {chartLoading ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em]" role="status">
                      <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">{t('charts.loading')}</span>
                    </div>
                  </div>
                ) : (
                  <Line
                    data={{
                      labels: chartData?.labels || [],
                      datasets: [
                        {
                          label: t('charts.axes.windSpeed'),
                          data: chartData?.datasets.windSpeed || [],
                          borderColor: '#22c55e',
                          backgroundColor: 'rgba(34, 197, 94, 0.2)',
                          tension: 0.4,
                          yAxisID: 'y'
                        },
                        {
                          label: t('charts.axes.humidity'),
                          data: chartData?.datasets.humidity || [],
                          borderColor: '#3b82f6',
                          backgroundColor: 'rgba(59, 130, 246, 0.2)',
                          tension: 0.4,
                          yAxisID: 'y1'
                        }
                      ]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      interaction: {
                        mode: 'index',
                        intersect: false,
                      },
                      scales: {
                        y: {
                          type: 'linear',
                          display: true,
                          position: 'left',
                          title: {
                            display: true,
                            text: t('charts.axes.windSpeed')
                          },
                          grid: {
                            display: false
                          }
                        },
                        y1: {
                          type: 'linear',
                          display: true,
                          position: 'right',
                          title: {
                            display: true,
                            text: t('charts.axes.humidity')
                          },
                          grid: {
                            display: false
                          }
                        }
                      },
                      plugins: {
                        legend: {
                          position: 'top',
                          labels: {
                            boxWidth: 10,
                            usePointStyle: true
                          }
                        }
                      }
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center mb-6">
          <div className="text-center p-4 border border-dashed border-gray-300  rounded-lg">
            <p className="text-gray-500  mb-2 font-medium">{t('premium.title')}</p>
            <p className="text-sm text-gray-500  mb-3">{t('premium.historical')}</p>
            <button 
              className="btn-sm btn-outline"
              onClick={handleUpgradeClick}
            >
              {t('premium.upgrade')}
            </button>
          </div>
        </div>
      )}
      
      {/* Camera and Battery Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">{t('camera.title')}</h3>
          <div className="h-64 bg-gray-100  rounded-lg overflow-hidden">
            {isPaidUser ? (
              <div className="w-full h-full relative">
                <StationVideoPlayer 
                  stationName={selectedStation.name} 
                  isActive={true}
                />
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <div className="text-center p-4 border border-dashed border-gray-300  rounded-lg">
                  <p className="text-gray-500  mb-2 font-medium">{t('premium.title')}</p>
                  <p className="text-sm text-gray-500  mb-3">
                    {t('premium.camera')}
                  </p>
                  <button 
                    className="btn-sm btn-outline"
                    onClick={handleUpgradeClick}
                  >
                    {t('premium.upgrade')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">{t('power.title')}</h3>
          <div className="h-64 bg-gray-100  rounded-lg">
            {isPaidUser ? (
              <div className="w-full h-full p-4">
                {chartLoading ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em]" role="status">
                      <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">{t('charts.loading')}</span>
                    </div>
                  </div>
                ) : (
                  <Line
                    data={{
                      labels: chartData?.labels || [],
                      datasets: [
                        {
                          label: t('charts.axes.batteryVoltage'),
                          data: chartData?.datasets.batteryVoltage || [],
                          borderColor: '#3b82f6',
                          backgroundColor: 'rgba(59, 130, 246, 0.2)',
                          tension: 0.4,
                          yAxisID: 'y'
                        }
                      ]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      interaction: {
                        mode: 'index',
                        intersect: false,
                      },
                      scales: {
                        x: {
                          grid: {
                            display: false
                          }
                        },
                        y: {
                          beginAtZero: false,
                          type: 'linear',
                          display: true,
                          position: 'left',
                          title: {
                            display: true,
                            text: t('charts.axes.batteryVoltage')
                          },
                          grid: {
                            display: false
                          }
                        }
                      },
                      plugins: {
                        legend: {
                          position: 'top',
                          labels: {
                            boxWidth: 10,
                            usePointStyle: true
                          }
                        }
                      }
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <div className="text-center p-4 border border-dashed border-gray-300  rounded-lg">
                  <p className="text-gray-500  mb-2 font-medium">{t('premium.title')}</p>
                  <p className="text-sm text-gray-500  mb-3">{t('premium.power')}</p>
                  <button 
                    className="btn-sm btn-outline"
                    onClick={handleUpgradeClick}
                  >
                    {t('premium.upgrade')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
} 

export default function Dashboard() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <DashboardContent />
    </Suspense>
  )
}