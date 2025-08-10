'use client'

import { useState, useEffect } from 'react'
import { FiLock, FiInfo, FiBarChart2, FiAlertCircle, FiAlertTriangle, FiX, FiArrowLeft, FiChevronDown, FiActivity, FiDownload, FiTrendingUp, FiTrendingDown } from 'react-icons/fi'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { useRouter } from 'next/navigation'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'
import type { WeatherStation } from '@/services/weatherStationService'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  TimeScale,
} from 'chart.js'
import 'chartjs-adapter-date-fns' // Date adapter for time scales
import { Line } from 'react-chartjs-2'
import Link from 'next/link'
import zoomPlugin from 'chartjs-plugin-zoom' // Import the zoom plugin
import React from 'react'


// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  TimeScale, // Register TimeScale for time-based charts
  zoomPlugin // Register zoom plugin
)

interface SensorData {
  id: string
  name: string
  unit: string
  availableForStations: string[]
}

interface TimeSeriesDataPoint {
  timestamp: string;
  value: number | null;
}

interface PredictionDataResponse {
  timestamps: string[];
  values: number[];
  upperBounds: number[];
  lowerBounds: number[];
}

interface HistoricalDataResponse {
  labels: string[];
  temperatureData: number[];
  humidityData: number[];
  waterTemperatureData: number[];
  ambientTemperatureData: number[];
  windSpeedData: number[];
  batteryVoltageData: number[];
  [key: string]: string[] | number[] | any; // Allow any type for flexibility with API response
}

interface CachedData {
  timestamp: number;
  data: TimeSeriesDataPoint[] | PredictionDataResponse;
  type: 'timeSeries' | 'prediction';
}

// Cache duration in milliseconds (10 minutes)
const CACHE_DURATION = 10 * 60 * 1000;

// Function to get cache key for a specific station-sensor combination
const getCacheKey = (stationId: string, sensorId: string, timeRange: string, type: 'timeSeries' | 'prediction') => {
  return `analytics_${type}_${stationId}_${sensorId}_${timeRange}`;
};

// Function to get cached data
const getCachedData = (cacheKey: string): CachedData | null => {
  try {
    const cached = localStorage.getItem(cacheKey);
    if (!cached) return null;
    
    const data: CachedData = JSON.parse(cached);
    const now = Date.now();
    
    // Check if cache is expired
    if (now - data.timestamp > CACHE_DURATION) {
      localStorage.removeItem(cacheKey);
      return null;
    }
    
    return data;
  } catch (error) {
    console.error('Error reading from cache:', error);
    return null;
  }
};

// Function to set cached data
const setCachedData = (cacheKey: string, data: TimeSeriesDataPoint[] | PredictionDataResponse, type: 'timeSeries' | 'prediction') => {
  try {
    const cacheData: CachedData = {
      timestamp: Date.now(),
      data,
      type
    };
    localStorage.setItem(cacheKey, JSON.stringify(cacheData));
  } catch (error) {
    console.error('Error writing to cache:', error);
  }
};

// Generate prediction data - extends historical data with prediction
const generatePredictionData = (historicalData: number[], predictionPoints: number) => {
  const lastValue = historicalData[historicalData.length - 1]
  const trend = (historicalData[historicalData.length - 1] - historicalData[0]) / historicalData.length
  
  const data = []
  for (let i = 0; i < predictionPoints; i++) {
    // Add some randomness to the prediction, but follow the overall trend
    data.push(lastValue + trend * (i + 1) + (Math.random() - 0.5) * 1.5)
  }
  return data
}

export default function AnalyticsPage() {
  const { t } = useDashboardTranslations('analytics')
  const router = useRouter()
  const { user, getIsPaidUser, stations, fetchStations } = useSubscriptionStore()
  const isPaidUser = getIsPaidUser()
  const [isClient, setIsClient] = useState(false)
  const [stationData, setStationData] = useState<WeatherStation[]>(stations)
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [historicalData, setHistoricalData] = useState<HistoricalDataResponse | null>(null)
  const [timeSeriesData, setTimeSeriesData] = useState<{[stationId: string]: {[sensorId: string]: TimeSeriesDataPoint[]}}>({})
  const [predictionData, setPredictionData] = useState<{[stationId: string]: {[sensorId: string]: PredictionDataResponse}}>({})
  
  // Chart reference for zoom reset
  const chartRef = React.useRef(null);
  
  // Available sensors
  const sensors: SensorData[] = [
    { id: 'atmosphericPressure', name: 'Atmospheric Pressure', unit: 'hPa', availableForStations: stationData.map(s => s.id) },
    { id: 'airTemperature', name: 'Air Temperature', unit: '°C', availableForStations: stationData.map(s => s.id) },
    { id: 'ambientTemperature', name: 'Ambient Temperature', unit: '°C', availableForStations: stationData.map(s => s.id) },
    { id: 'humidity', name: 'Humidity', unit: '%', availableForStations: stationData.map(s => s.id) },
    { id: 'maxWindSpeed', name: 'Max Wind Speed', unit: 'km/h', availableForStations: stationData.map(s => s.id) },
    { id: 'avgWindSpeed', name: 'Avg Wind Speed', unit: 'km/h', availableForStations: stationData.map(s => s.id) },
    { id: 'rainfall', name: 'Rainfall', unit: 'mm', availableForStations: stationData.map(s => s.id) },
    { id: 'waterTemperature', name: 'Water Temperature', unit: '°C', availableForStations: stationData.map(s => s.id) },
    { id: 'batteryVoltage', name: 'Battery Voltage', unit: 'V', availableForStations: stationData.map(s => s.id) },
  ]

  // Selection state
  const [selectedStations, setSelectedStations] = useState<string[]>([])
  const [selectedSensors, setSelectedSensors] = useState<string[]>([])
  const [showPrediction, setShowPrediction] = useState(true)

  // Time range option
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('24h')
  
  // Function to fetch historical data for selected stations and sensors
  const fetchHistoricalData = async () => {
    if (!isPaidUser || !user?.token || selectedStations.length === 0 || selectedSensors.length === 0) {
      return;
    }
    
    setLoading(true);
    try {
      // Calculate time range based on selection
      const endDate = new Date();
      let startDate = new Date();
      let tableName = '';
      
      switch (timeRange) {
        case '24h':
          startDate.setHours(startDate.getHours() - 24);
          tableName = 'station_data'; // Raw data for 24h
          break;
        case '7d':
          startDate.setDate(startDate.getDate() - 7);
          tableName = 'hourly_station_data'; // Hourly data for 7d
          break;
        case '30d':
          startDate.setDate(startDate.getDate() - 30);
          tableName = 'hourly_station_data'; // Use hourly data for 30d too
          break;
      }
      
      // Create a map to store time series data for each station and sensor
      const timeSeriesDataMap: {[stationId: string]: {[sensorId: string]: TimeSeriesDataPoint[]}} = {};
      // Create a map to store prediction data for each station and sensor
      const predictionDataMap: {[stationId: string]: {[sensorId: string]: PredictionDataResponse}} = {};
      
      // Fetch data for all selected stations
      for (const stationId of selectedStations) {
        timeSeriesDataMap[stationId] = {};
        
        // Fetch time series data for each selected sensor for this station
        for (const sensorId of selectedSensors) {
          // Check cache first for time series data
          const timeSeriesCacheKey = getCacheKey(stationId, sensorId, timeRange, 'timeSeries');
          const cachedTimeSeries = getCachedData(timeSeriesCacheKey);
          
          if (cachedTimeSeries && cachedTimeSeries.type === 'timeSeries') {
            timeSeriesDataMap[stationId][sensorId] = cachedTimeSeries.data as TimeSeriesDataPoint[];
          } else {
            const timeSeriesUrl = `/api/stations/time-series?stationId=${stationId}&sensorType=${sensorId}&startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`;
            
            const timeSeriesResponse = await fetch(timeSeriesUrl, {
              headers: {
                'Authorization': `Bearer ${user.token}`,
                'x-device-id': user.deviceId || ''
              }
            });
            
            if (timeSeriesResponse.ok) {
              const data = await timeSeriesResponse.json();
              timeSeriesDataMap[stationId][sensorId] = data;
              // Cache the time series data
              setCachedData(timeSeriesCacheKey, data, 'timeSeries');
            }
          }
        }
        
        // Fetch prediction data if showPrediction is enabled and not in 30d view
        if (showPrediction && timeRange !== '30d') {
          predictionDataMap[stationId] = {};
          
          for (const sensorId of selectedSensors) {
            // Check cache first for prediction data
            const predictionCacheKey = getCacheKey(stationId, sensorId, timeRange, 'prediction');
            const cachedPrediction = getCachedData(predictionCacheKey);
            
            if (cachedPrediction && cachedPrediction.type === 'prediction') {
              predictionDataMap[stationId][sensorId] = cachedPrediction.data as PredictionDataResponse;
            } else {
              const predictionUrl = `/api/stations/predictions?stationId=${stationId}&sensorType=${sensorId}`;
              
              // Ensure device ID is available
              if (!user.deviceId) {
                console.error('Missing device ID for predictions request');
                continue;
              }
              
              const predictionResponse = await fetch(predictionUrl, {
                headers: {
                  'Authorization': `Bearer ${user.token}`,
                  'x-device-id': user.deviceId
                }
              });
              
              if (predictionResponse.ok) {
                const data = await predictionResponse.json();
                predictionDataMap[stationId][sensorId] = data;
                // Cache the prediction data
                setCachedData(predictionCacheKey, data, 'prediction');
              }
            }
          }
        }
      }
      
      // Update state with the raw data
      setTimeSeriesData(timeSeriesDataMap);
      setPredictionData(Object.keys(predictionDataMap).length > 0 ? predictionDataMap : {});
      
      // For backward compatibility, create a formatted version for historicalData using the first station
      // (This is used by other parts of the code)
      if (selectedStations.length > 0) {
        const firstStationId = selectedStations[0];
        const firstStationData = timeSeriesDataMap[firstStationId];
        
        const formattedData: HistoricalDataResponse = {
          labels: [],
          temperatureData: [],
          humidityData: [],
          waterTemperatureData: [],
          ambientTemperatureData: [],
          windSpeedData: [],
          batteryVoltageData: []
        };
        
        // Pick the first sensor to generate labels
        if (selectedSensors.length > 0 && firstStationData[selectedSensors[0]]) {
          const firstSensorData = firstStationData[selectedSensors[0]];
          
          // Use actual timestamps as labels
          formattedData.labels = firstSensorData.map(point => {
            const date = new Date(point.timestamp);
            if (timeRange === '24h') {
              return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            } else {
              return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
            }
          });
          
          // Fill in data for each sensor type if available
          Object.entries(firstStationData).forEach(([sensorId, dataPoints]) => {
            const apiPropertyName = sensorIdToApiName(sensorId);
            formattedData[apiPropertyName] = dataPoints.map(point => point.value);
          });
        }
        
        setHistoricalData(formattedData);
      }
    } catch (error) {
      console.error('Error fetching historical data:', error);
      window.location.href = 'login/?error=session_expired';
    } finally {
      setLoading(false);
    }
  };
  
  // Helper function to map sensor IDs to API property names
  const sensorIdToApiName = (sensorId: string): string => {
    const mapping: { [key: string]: string } = {
      'atmosphericPressure': 'atmosphericPressureData',
      'airTemperature': 'temperatureData',
      'ambientTemperature': 'ambientTemperatureData',
      'humidity': 'humidityData',
      'maxWindSpeed': 'maxWindSpeedData',
      'avgWindSpeed': 'windSpeedData',
      'rainfall': 'rainfallData',
      'waterTemperature': 'waterTemperatureData',
      'batteryVoltage': 'batteryVoltageData'
    };
    
    return mapping[sensorId] || `${sensorId}Data`;
  };
  
  // Handle time range change
  const handleTimeRangeChange = (newRange: '24h' | '7d' | '30d') => {
    setTimeRange(newRange);
    
    // If changing to 30d, disable predictions
    if (newRange === '30d') {
      setShowPrediction(false);
    }
  };
  
  // Mock data for the chart - using real data where available
  const getChartData = () => {
    // Default empty datasets
    const datasets: any[] = [];
    
    // If no selections or no data, return empty chart data
    if (selectedStations.length === 0 || selectedSensors.length === 0) {
      return { labels: [], datasets };
    }
    
    // Process data for each selected station and sensor
    for (const stationId of selectedStations) {
      const station = stationData.find(s => s.id === stationId);
      if (!station || !timeSeriesData[stationId]) continue;
      
      // Process each selected sensor for this station
      for (const sensorId of selectedSensors) {
        const sensor = sensors.find(s => s.id === sensorId);
        if (!sensor || !sensor.availableForStations.includes(stationId) || !timeSeriesData[stationId][sensorId]) continue;
        
        // Get historical data for this station and sensor
        const historicalData = timeSeriesData[stationId][sensorId] || [];
        
        // Get prediction data if available and enabled
        const sensorPredictions = isPaidUser && showPrediction && timeRange !== '30d' && 
                                predictionData[stationId] ? 
                                predictionData[stationId][sensorId] : undefined;
        
        // Colors for this sensor and station combination
        const datasetIndex = datasets.length;
        const mainColor = getRandomColor(datasetIndex);
        const predictionColor = getRandomColor(datasetIndex, true);
        // Create a transparent version for the confidence bounds
        const predictionColorTransparent = predictionColor ? 
          predictionColor.replace(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*[^)]+\)/, 'rgba($1, $2, $3, 0.2)') : 
          'rgba(200, 200, 200, 0.2)';  // Fallback color
        
        // --------------------------
        // Create dataset for historical data
        // --------------------------
        if (historicalData.length > 0) {
          datasets.push({
            label: `${station.name} - ${sensor.name}`,
            data: historicalData.map(point => ({ 
              x: new Date(point.timestamp).getTime(), 
              y: point.value 
            })),
            borderColor: mainColor,
            backgroundColor: 'transparent',
            borderWidth: 2,
            pointRadius: 2,
            fill: false,
            tension: 0,
          });
        }
        
        // --------------------------
        // Add prediction data if available
        // --------------------------
        if (sensorPredictions && sensorPredictions.timestamps.length > 0) {
          // Use all prediction data points without limitation
          // Predictions typically have ~10 minute intervals
          let filteredPredictionData = {
            timestamps: [...sensorPredictions.timestamps],
            values: [...sensorPredictions.values],
            upperBounds: [...sensorPredictions.upperBounds],
            lowerBounds: [...sensorPredictions.lowerBounds]
          };
          
          // Create prediction dataset
          const predictionPoints = filteredPredictionData.timestamps.map((timestamp, i) => ({
            x: new Date(timestamp).getTime(),
            y: filteredPredictionData.values[i]
          }));
          
          datasets.push({
            label: `${station.name} - ${sensor.name} (Prediction)`,
            data: predictionPoints,
            borderColor: predictionColor,
            backgroundColor: 'transparent',
            borderWidth: 2,
            pointRadius: 1,
            borderDash: [5, 5],
            fill: false,
            tension: 0,
          });
          
          // Create upper and lower bounds datasets if there are predictions
          if (filteredPredictionData.timestamps.length > 0) {
            // Upper bound dataset (BandTop)
            const upperBoundPoints = filteredPredictionData.timestamps.map((timestamp, i) => ({
              x: new Date(timestamp).getTime(),
              y: filteredPredictionData.upperBounds[i]
            }));
            
            datasets.push({
              label: `${station.name} - ${sensor.name} (Upper Bound)`,
              data: upperBoundPoints,
              borderColor: 'transparent',
              backgroundColor: predictionColorTransparent,
              pointRadius: 0,
              tension: 0,
              fill: "+1",
            });
            
            // Lower bound dataset (BandBottom)
            const lowerBoundPoints = filteredPredictionData.timestamps.map((timestamp, i) => ({
              x: new Date(timestamp).getTime(),
              y: filteredPredictionData.lowerBounds[i]
            }));
            
            datasets.push({
              label: `${station.name} - ${sensor.name} (Lower Bound)`,
              data: lowerBoundPoints,
              borderColor: 'transparent',
              backgroundColor: predictionColorTransparent,
              pointRadius: 0,
              tension: 0,
              fill: "-1",
            });
          }
        }
      }
    }
    
    // Return the chart data configured for time scales
    return {
      datasets
    };
  };
  
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'nearest' as const,
      axis: 'x' as const,
      intersect: false,
      // Set a reasonable time threshold in milliseconds (e.g., 30 minutes = 1800000ms)
      includeInvisible: false
    },
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          filter: function(item: any) {
            // Only show items in legend that don't have "Bound" or "Confidence" in their label
            return !item.text.includes('Bound') && !item.text.includes('Prediction');
          }
        }
      },
      title: {
        display: true,
        text: 'Sensor Data Comparison',
      },
      zoom: {
        zoom: {
          wheel: {
            enabled: true,
          },
          pinch: {
            enabled: true
          },
          drag: {
            enabled: true,
            modifierKey: 'shift' as const,
          },
          mode: 'xy' as const,
        },
        pan: {
          enabled: true,
          mode: 'xy' as const,
        },
        limits: {
          x: {minRange: 60 * 60 * 1000}, // Minimum zoom range: 1 hour
        }
      },
      tooltip: {
        // Use a small time window to group points (30 minutes in milliseconds)
        itemSort: function(a: any, b: any) {
          // First sort by base name (to group sensor types)
          const aBaseName = a.dataset.label.replace(' (Prediction)', '');
          const bBaseName = b.dataset.label.replace(' (Prediction)', '');
          
          if (aBaseName !== bBaseName) {
            return aBaseName.localeCompare(bBaseName);
          }
          
          // Then prioritize real data over prediction data
          const aIsPrediction = a.dataset.label.includes('Prediction');
          const bIsPrediction = b.dataset.label.includes('Prediction');
          
          if (aIsPrediction && !bIsPrediction) return 1;
          if (!aIsPrediction && bIsPrediction) return -1;
          
          // If both are the same type, sort by time
          return a.parsed.x - b.parsed.x;
        },
        callbacks: {
          title: function(tooltipItems: any[]) {
            // Only use timestamp from first item in the tooltip
            if (tooltipItems.length > 0) {
              return tooltipItems[0].label;
            }
            return '';
          },
          label: function(context: any) {
            const label = context.dataset.label || '';
            
            // Filter out Upper and Lower bound datasets completely
            if (label.includes('Bound')) {
              return undefined;
            }
            
            // Get all the current tooltip data points
            const tooltipItems = context.chart.tooltip.dataPoints || [];
            
            // Get timestamp for the current point
            const currentTimestamp = context.parsed.x;
            
            // Get base station and sensor name without the "(Prediction)" part
            const baseName = label.replace(' (Prediction)', '');
            
            // Track if we've seen this base sensor name before
            let seenRealDataForThisSensor = false;
            
            // Check all tooltip items to see if we've already included this sensor type
            for (const item of tooltipItems) {
              // Skip the current item
              if (item === context) continue;
              
              const itemLabel = item.dataset.label || '';
              
              // Skip bound datasets
              if (itemLabel.includes('Bound')) continue;
              
              // Get the base name of the current tooltip item
              const itemBaseName = itemLabel.replace(' (Prediction)', '');
              
              // If this is the same station-sensor combo
              if (itemBaseName === baseName) {
                // If current item is a prediction but we've already seen real data, skip
                if (label.includes('Prediction') && !itemLabel.includes('Prediction')) {
                  seenRealDataForThisSensor = true;
                  
                  // If the timestamps are within 1 hour of each other, don't show the prediction
                  if (Math.abs(item.parsed.x - currentTimestamp) < 3600000) {
                    return undefined;
                  }
                }
              }
            }
            
            // If we've seen real data for this sensor and this is a prediction, hide it
            if (seenRealDataForThisSensor && label.includes('Prediction')) {
              return undefined;
            }
            
            const value = context.parsed.y !== null ? context.parsed.y.toFixed(2) : 'No data';
            
            // Find sensor unit
            const sensorName = label.split(' - ')[1]?.replace(' (Prediction)', '') || '';
            const sensor = sensors.find(s => s.name === sensorName);
            const unit = sensor?.unit || '';
            
            return `${label}: ${value} ${unit}`;
          }
        },
        filter: function(tooltipItem: any) {
          // Final filter to ensure bounds never show up
          const label = tooltipItem.dataset.label || '';
          return !label.includes('Bound');
        }
      }
    },
    scales: {
      x: {
        type: 'time' as const,
        time: {
          unit: timeRange === '24h' ? 'hour' as const : 'day' as const,
          displayFormats: {
            hour: 'HH:mm',
            day: 'MMM d',
            minute: 'HH:mm'
          },
          tooltipFormat: timeRange === '24h' ? 'HH:mm' : 'MMM d, HH:mm',
        },
        title: {
          display: true,
          text: 'Time'
        },
        ticks: {
          maxTicksLimit: timeRange === '24h' ? 24 : timeRange === '7d' ? 14 : 30,
          source: 'auto' as const
        }
      },
      y: {
        beginAtZero: false,
        title: {
          display: selectedSensors.length === 1,
          text: selectedSensors.length === 1 ? 
            sensors.find(s => s.id === selectedSensors[0])?.unit || '' : '',
        }
      },
    },
  };
  
  // Helper function to generate colors
  function getRandomColor(index: number, isPrediction = false, alpha = 1) {
    const colors = [
      `rgba(255, 99, 132, ${alpha})`,   // red
      `rgba(54, 162, 235, ${alpha})`,   // blue
      `rgba(255, 206, 86, ${alpha})`,   // yellow
      `rgba(75, 192, 192, ${alpha})`,   // teal
      `rgba(153, 102, 255, ${alpha})`,  // purple
      `rgba(255, 159, 64, ${alpha})`,   // orange
      `rgba(199, 199, 199, ${alpha})`,  // gray
      `rgba(83, 102, 255, ${alpha})`,   // indigo
      `rgba(255, 99, 255, ${alpha})`,   // pink
      `rgba(99, 255, 132, ${alpha})`,   // light green
    ]
    
    // For prediction, use a darker version of the same color
    if (isPrediction) {
      const baseIndex = index % colors.length;
      // Take the same color as the historical data but with a different alpha
      return colors[baseIndex].replace(
        /rgba\((\d+),\s*(\d+),\s*(\d+),\s*[^)]+\)/,
        `rgba($1, $2, $3, 0.7)`
      );
    }
    
    return colors[index % colors.length]
  }
  
  useEffect(() => {
    setIsClient(true)
    setStationData(stations)
  }, [stations])
  
  // Fetch data when selections change
  useEffect(() => {
    if (isPaidUser && selectedStations.length > 0 && selectedSensors.length > 0) {
      fetchHistoricalData();
    }
  }, [isPaidUser, selectedStations, selectedSensors, timeRange, user, showPrediction]);
  
  // Handle selection changes
  const toggleStation = (stationId: string) => {
    setSelectedStations(prev => 
      prev.includes(stationId) 
        ? prev.filter(id => id !== stationId) 
        : [...prev, stationId]
    )
  }
  
  const toggleSensor = (sensorId: string) => {
    setSelectedSensors(prev => 
      prev.includes(sensorId) 
        ? prev.filter(id => id !== sensorId) 
        : [...prev, sensorId]
    )
  }

  // Function to handle redirection to subscription page
  const handleUpgradeClick = () => {
    router.push('/dashboard/settings?tab=subscription')
  }

  if (!isClient) return null

  return (
    <div>
      {showDisclaimerModal ? (
        // Disclaimer Modal
        <div 
          className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowDisclaimerModal(false)}
        >
          <div 
            className="bg-white rounded-lg shadow-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setShowDisclaimerModal(false)}
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-700"
            >
              <FiX size={24} />
            </button>
            
            <div className="px-6 py-8">
              <div className="mb-6 flex items-center">
                <button 
                  onClick={() => setShowDisclaimerModal(false)}
                  className="mr-4 flex items-center text-blue-600 hover:text-blue-800"
                >
                  <FiArrowLeft className="mr-2" />
                  {t('disclaimer.backButton')}
                </button>
                <div className="mr-4 bg-yellow-100 p-3 rounded-full">
                  <FiAlertTriangle size={24} className="text-yellow-600" />
                </div>
                <h1 className="text-3xl font-bold text-gray-900">
                  {t('disclaimer.title')}
                </h1>
              </div>
              
              <div className="prose max-w-none">
                <p className="text-lg font-medium text-gray-700">
                  {t('disclaimer.intro')}
                </p>
                
                <h2 className="text-xl font-semibold mt-6 mb-3 text-gray-800">
                  {t('disclaimer.liability.title')}
                </h2>
                <p className="mb-4 text-gray-600">
                  {t('disclaimer.liability.description')}
                </p>
                
                <h2 className="text-xl font-semibold mt-6 mb-3 text-gray-800">
                  {t('disclaimer.responsibility.title')}
                </h2>
                <p className="mb-4 text-gray-600">
                  {t('disclaimer.responsibility.description')}
                </p>
                <ul className="list-disc pl-6 space-y-2 text-gray-600">
                  {(() => {
                    const points = t('disclaimer.responsibility.points', { returnObjects: true });
                    return Array.isArray(points) 
                      ? points.map((point, index) => <li key={index}>{point}</li>)
                      : <li>{String(points)}</li>;
                  })()}
                </ul>
                
                <h2 className="text-xl font-semibold mt-6 mb-3 text-gray-800">
                  {t('disclaimer.bestPractices.title')}
                </h2>
                <p className="mb-4 text-gray-600">
                  {t('disclaimer.bestPractices.description')}
                </p>
                
                <div className="mt-8 p-4 bg-blue-50 rounded-lg">
                  <p className="text-blue-700 font-medium">
                    {t('disclaimer.contact')} <Link href="/terms" className="text-blue-700 font-medium">Terms & Conditions</Link> page.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="p-4 sm:p-6 lg:p-8">
            <div className="mb-6 flex justify-between items-center">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
                <p className="text-gray-600">
                  {t('pageSubtitle')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {!isPaidUser && (
                  <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                    {t('premiumFeature')}
                  </div>
                )}
              </div>
            </div>
            
            {/* Selection Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {/* Station Selection */}
              <div className="bg-white p-4 rounded-lg shadow">
                <h2 className="text-lg font-semibold mb-3">{t('selectionPanel.stationsTitle')}</h2>
                <div className="space-y-2">
                  {stationData.map(station => (
                    <div key={station.id} className="flex items-center">
                      <input
                        type="checkbox"
                        id={`station-${station.id}`}
                        checked={selectedStations.includes(station.id)}
                        onChange={() => toggleStation(station.id)}
                        className="mr-2 h-4 w-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <label htmlFor={`station-${station.id}`} className="text-sm">
                        {station.name} ({station.location})
                      </label>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Sensor Selection */}
              <div className="bg-white p-4 rounded-lg shadow">
                <h2 className="text-lg font-semibold mb-3">{t('selectionPanel.sensorsTitle')}</h2>
                <div className="space-y-2">
                  {sensors.map(sensor => (
                    <div key={sensor.id} className="flex items-center">
                      <input
                        type="checkbox"
                        id={`sensor-${sensor.id}`}
                        checked={selectedSensors.includes(sensor.id)}
                        onChange={() => toggleSensor(sensor.id)}
                        className="mr-2 h-4 w-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <label htmlFor={`sensor-${sensor.id}`} className="text-sm">
                        {sensor.name} ({sensor.unit})
                      </label>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Options */}
              <div className="bg-white p-4 rounded-lg shadow">
                <h2 className="text-lg font-semibold mb-3">{t('selectionPanel.optionsTitle')}</h2>
                
                {/* Time Range */}
                <div className="mb-4">
                  <h3 className="text-sm font-medium mb-2">{t('selectionPanel.timeRange.title')}</h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleTimeRangeChange('24h')}
                      className={`px-3 py-1 text-sm rounded ${
                        timeRange === '24h' 
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {t('selectionPanel.timeRange.24h')}
                    </button>
                    <button
                      onClick={() => handleTimeRangeChange('7d')}
                      className={`px-3 py-1 text-sm rounded ${
                        timeRange === '7d' 
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {t('selectionPanel.timeRange.7d')}
                    </button>
                    <button
                      onClick={() => handleTimeRangeChange('30d')}
                      className={`px-3 py-1 text-sm rounded ${
                        timeRange === '30d' 
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {t('selectionPanel.timeRange.30d')}
                    </button>
                  </div>
                </div>
                
                {/* Prediction Toggle - Only for paid users */}
                <div>
                  <div className="flex items-center mb-2">
                    <h3 className="text-sm font-medium">{t('selectionPanel.predictions.title')}</h3>
                    {!isPaidUser && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                        <FiLock className="mr-1" size={10} />
                        Premium
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="show-prediction"
                      checked={showPrediction}
                      onChange={() => setShowPrediction(!showPrediction)}
                      disabled={!isPaidUser || timeRange === '30d'}
                      className="mr-2 h-4 w-4 text-blue-600 rounded focus:ring-blue-500 disabled:opacity-50"
                    />
                    <label htmlFor="show-prediction" className={`text-sm ${(!isPaidUser || timeRange === '30d') ? 'opacity-50' : ''}`}>
                      {t('selectionPanel.predictions.label')}
                    </label>
                  </div>
                  
                  {!isPaidUser && (
                    <div className="mt-2 p-3 bg-purple-50 rounded-md text-sm text-purple-800 flex items-start">
                      <FiInfo className="mr-2 mt-0.5 flex-shrink-0" />
                      <p>{t('selectionPanel.predictions.premiumRequired')}</p>
                    </div>
                  )}
                  
                  {isPaidUser && timeRange === '30d' && (
                    <div className="mt-2 p-3 bg-blue-50 rounded-md text-sm text-blue-800 flex items-start">
                      <FiInfo className="mr-2 mt-0.5 flex-shrink-0" />
                      <p>{t('selectionPanel.predictions.not30dAvailable')}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {/* Chart */}
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold">{t('chart.title')}</h2>
                
                <div className="flex space-x-2">
                  {/* Reset zoom button */}
                  {selectedStations.length > 0 && selectedSensors.length > 0 && (
                    <button
                      className="px-3 py-1 text-sm bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-md flex items-center"
                      onClick={() => {
                        if (chartRef && chartRef.current) {
                          // @ts-ignore - Safely access the chartjs instance methods
                          chartRef.current.resetZoom();
                        }
                      }}
                    >
                      {t('chart.resetZoom')}
                    </button>
                  )}
                  
                  {/* Prediction Disclaimer - Aligned with title */}
                  {isPaidUser && showPrediction && (
                    <div 
                      className="bg-blue-50 border border-blue-200 rounded-md p-1.5 cursor-pointer flex items-center shadow-sm hover:bg-blue-100 transition-colors"
                      onClick={() => setShowDisclaimerModal(true)}
                      title="Disclaimer about predictions"
                    >
                      <FiAlertCircle className="text-blue-600" size={14} />
                      <span className="ml-1 text-xs text-blue-700 font-medium">{t('chart.disclaimerButton')}</span>
                    </div>
                  )}
                </div>
              </div>
              
              {selectedStations.length === 0 || selectedSensors.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center p-8 bg-gray-50 rounded-lg">
                  <FiBarChart2 size={48} className="text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium mb-2">{t('chart.noDataTitle')}</h3>
                  <p className="text-gray-500 max-w-md">
                    {t('chart.noDataDescription')}
                  </p>
                </div>
              ) : (
                <div className="h-[500px] relative">
                  {loading ? (
                    <div className="flex h-full w-full items-center justify-center">
                      <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em]" role="status">
                        <span className="absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">{t('chart.loading')}</span>
                      </div>
                    </div>
                  ) : (
                    <Line data={getChartData()} options={chartOptions} ref={chartRef} />
                  )}
                </div>
              )}
              
              {/* Zoom instructions */}
              {selectedStations.length > 0 && selectedSensors.length > 0 && !loading && (
                <div className="mt-3 text-sm text-gray-600 flex items-center">
                  <FiInfo className="mr-1" size={14} />
                  <span>
                    {t('chart.zoomInstructions')}
                  </span>
                </div>
              )}
            </div>
            
            {/* Premium Feature Message for Non-paying Users */}
            {!isPaidUser && (
              <div className="mt-6 p-4 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg text-white shadow-lg">
                <div className="flex items-start">
                  <div className="mr-4 bg-white/20 p-3 rounded-full">
                    <FiLock size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold mb-2">{t('premium.title')}</h3>
                    <p className="mb-4 opacity-90">
                      {t('premium.description')}
                    </p>
                    <button 
                      className="bg-white text-purple-700 px-4 py-2 rounded-md font-medium hover:bg-gray-100 transition-colors"
                      onClick={handleUpgradeClick}
                    >
                      {t('premium.button')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
} 