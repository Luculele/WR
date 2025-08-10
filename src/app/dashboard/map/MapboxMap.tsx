'use client'
// @ts-nocheck - Disable type checking for this file to make it work in production

import { useEffect, useRef, useState } from 'react'
import 'mapbox-gl/dist/mapbox-gl.css'
import { WeatherStation } from '@/services/weatherStationService'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'

// Try to load mapbox-gl directly
let mapboxgl: any = null;
// We'll lazy load it in the browser

// Define coordinate type for clarity
type Coordinate = [number, number];

interface BoundingBox {
  sw: Coordinate;
  ne: Coordinate;
}

interface MapboxMapProps {
  stations: WeatherStation[]
  onStationSelect: (station: WeatherStation) => void
  selectedStation: WeatherStation | null
}

export default function MapboxMap({ stations, onStationSelect, selectedStation }: MapboxMapProps) {
  const { t } = useDashboardTranslations('map')
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [mapError, setMapError] = useState<string | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const popupRef = useRef<any>(null)
  const markersRef = useRef<Record<string, any>>({})
  
  // Format numbers to 1 decimal place
  const formatValue = (value: number | null | undefined): string => {
    if (value === null || value === undefined) return 'N/A';
    return value.toFixed(1);
  };
  
  // Check if we're on mobile
  useEffect(() => {
    const checkIfMobile = () => {
      setIsMobile(window.innerWidth < 640)
    }
    
    checkIfMobile()
    window.addEventListener('resize', checkIfMobile)
    
    return () => {
      window.removeEventListener('resize', checkIfMobile)
    }
  }, [])
  
  // Calculate bounding box for stations with valid coordinates
  const calculateBoundingBox = (stations: WeatherStation[]): BoundingBox | null => {
    const validStations = stations.filter(station => 
      station.coordinates && 
      station.coordinates.length === 2 &&
      !isNaN(station.coordinates[0]) && 
      !isNaN(station.coordinates[1])
    );
    
    if (validStations.length === 0) return null;
    
    // Initialize bounds with the first station
    let minLng = validStations[0].coordinates![0];
    let maxLng = validStations[0].coordinates![0];
    let minLat = validStations[0].coordinates![1];
    let maxLat = validStations[0].coordinates![1];
    
    // Expand bounds to include all stations
    validStations.forEach(station => {
      const [lng, lat] = station.coordinates!;
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    });
    
    // Add padding
    const padding = 0.05; // ~5% padding around the bounds
    return {
      sw: [minLng - padding, minLat - padding], // Southwest corner
      ne: [maxLng + padding, maxLat + padding]  // Northeast corner
    };
  };
  
  // Initialize map when component mounts
  useEffect(() => {
    if (!mapContainer.current || initialized) return;
    setInitialized(true);
    
    // Debug information
    // console.log("Initializing map with container:", mapContainer.current);
    
    // Import and initialize map asynchronously
    const initializeMap = async () => {
      try {
        // Wait for a bit to ensure DOM is ready
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Check if container is still mounted
        if (!mapContainer.current) {
          throw new Error("Map container is no longer available");
        }
        
        // Load mapbox library
        const mapboxgl = (await import('mapbox-gl')).default;
        const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || 'pk.eyJ1IjoibWlyby1yYXZhIiwiYSI6ImNsYWk4M3pyYjAwNGszbnM5dWY2NmIydHgifQ.lJQS1OURQdEZhh2X9Vh_4g';
        
        if (!token) {
          throw new Error("Missing Mapbox token");
        }
        
        // Set token
        mapboxgl.accessToken = token;
        
        // Calculate bounds from stations
        const boundingBox = calculateBoundingBox(stations);
        let mapCenter: [number, number] = [0, 0];
        let mapZoom = 1;
        
        // Set initial map options based on stations
        if (boundingBox) {
          // Just pick a point in the middle of the bounding box as fallback center
          const centerLng = (boundingBox.sw[0] + boundingBox.ne[0]) / 2;
          const centerLat = (boundingBox.sw[1] + boundingBox.ne[1]) / 2;
          mapCenter = [centerLng, centerLat];
          mapZoom = 5; // Zoom level that shows a reasonable area
        }
        
        // Create map with explicit center and zoom
        const map = new mapboxgl.Map({
          container: mapContainer.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: mapCenter,
          zoom: mapZoom
        });
        
        // Store map reference for other hooks
        mapRef.current = map;
        
        // Add navigation control
        map.addControl(new mapboxgl.NavigationControl(), 'top-right');
        
        // Handle map load event
        map.on('load', () => {
          // console.log("Map loaded successfully");
          setIsLoading(false);
          
          // Fit bounds if we have stations
          if (boundingBox) {
            try {
              // Use a different approach to fit bounds
              // @ts-ignore - We already checked boundingBox is not null
              map.fitBounds([boundingBox.sw, boundingBox.ne], { padding: 50 });
            } catch (err) {
              console.error("Error fitting bounds:", err);
            }
          }
          
          // Add markers for each station
          stations.forEach((station) => {
            if (!station.coordinates || station.coordinates.length !== 2) return;
            
            // Create marker element
            const el = document.createElement('div');
            el.className = 'station-marker';
            el.style.width = '32px';
            el.style.height = '32px';
            el.style.cursor = 'pointer';
            el.innerHTML = `
              <div class="w-8 h-8 rounded-full flex items-center justify-center ${
                station.status === 'online' ? 'bg-green-500' : 
                station.status === 'offline' ? 'bg-red-500' : 
                'bg-yellow-500'
              }">
                <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
              </div>
            `;
            
            // Add click handler
            el.addEventListener('click', () => {
              onStationSelect(station);
              if (station.coordinates) {
                map.flyTo({
                  center: station.coordinates,
                  zoom: 14
                });
              }
            });
            
            // Format data for hover popup
            const temp = formatValue(station.currentData?.airTemperature);
            const humidity = formatValue(station.currentData?.humidity);
            const wind = formatValue(station.currentData?.avgWindSpeed);
            
            // Create popup for hover
            const popup = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
              offset: 25
            });
            
            // Add hover events
            el.addEventListener('mouseenter', () => {
              if (station.coordinates) {
                popup.setHTML(`
                  <div class="p-2">
                    <strong>${station.name}</strong><br>
                    <span>${t('mapbox.popup.temp')}: ${temp}°C</span><br>
                    <span>${t('mapbox.popup.humidity')}: ${humidity}%</span><br>
                    <span>${t('mapbox.popup.wind')}: ${wind} m/s</span>
                  </div>
                `)
                .setLngLat(station.coordinates)
                .addTo(map);
              }
            });
            
            el.addEventListener('mouseleave', () => {
              popup.remove();
            });
            
            // Add marker to map
            if (station.coordinates) {
              const marker = new mapboxgl.Marker(el)
                .setLngLat(station.coordinates)
                .addTo(map);
              
              // Store marker reference
              markersRef.current[station.id] = marker;
            }
          });
        });
        
        map.on('error', (e: any) => {
          console.error("Map error:", e);
          setMapError(`Map error: ${e.error?.message || 'Unknown error'}`);
          setIsLoading(false);
        });
        
      } catch (error: any) {
        console.error("Failed to initialize map:", error);
        setMapError(`Failed to initialize map: ${error.message}`);
        setIsLoading(false);
      }
    };
    
    initializeMap();
    
    // Cleanup function
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [initialized, stations, onStationSelect, t]);
  
  // Handle showing popup on mobile when selected station changes
  useEffect(() => {
    if (!mapRef.current || !selectedStation || !isMobile || !selectedStation.coordinates) {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      return;
    }
    
    const showStationPopup = async () => {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        
        // Format values with 1 decimal place
        const temperature = formatValue(selectedStation.currentData?.airTemperature);
        const humidity = formatValue(selectedStation.currentData?.humidity);
        const windSpeed = formatValue(selectedStation.currentData?.avgWindSpeed);
        
        // Create popup content
        const popupContent = document.createElement('div');
        popupContent.className = 'p-3 bg-white  rounded-lg shadow-lg max-w-[250px]';
        popupContent.innerHTML = `
          <h3 class="font-semibold text-gray-800 ">${selectedStation.name}</h3>
          <p class="text-xs text-gray-600  mb-2">${selectedStation.location}</p>
          <div class="grid grid-cols-3 gap-2 text-center">
            <div>
              <p class="text-xs text-gray-500 ">${t('mapbox.popup.temp')}</p>
              <p class="font-medium text-gray-800 ">${temperature}${temperature !== 'N/A' ? '°C' : ''}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500 ">${t('mapbox.popup.humidity')}</p>
              <p class="font-medium text-gray-800 ">${humidity}${humidity !== 'N/A' ? '%' : ''}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500 ">${t('mapbox.popup.wind')}</p>
              <p class="font-medium text-gray-800 ">${windSpeed}${windSpeed !== 'N/A' ? ' m/s' : ''}</p>
            </div>
          </div>
        `;
        
        // Remove existing popup if any
        if (popupRef.current) {
          popupRef.current.remove();
        }
        
        // Create and add the popup
        popupRef.current = new mapboxgl.Popup({ closeButton: true, closeOnClick: false })
          .setLngLat(selectedStation.coordinates as [number, number])
          .setDOMContent(popupContent)
          .addTo(mapRef.current);
        
        // Fly to the selected station
        mapRef.current.flyTo({
          center: selectedStation.coordinates,
          zoom: 15
        });
      } catch (error) {
        console.error("Error showing popup:", error);
      }
    };
    
    showStationPopup();
  }, [selectedStation, isMobile, formatValue, t]);
  
  return (
    <div 
      id="mapbox-container"
      ref={mapContainer} 
      className="w-full h-[calc(100vh-12rem)] rounded-lg overflow-hidden bg-gray-100  relative"
    >
      {/* Show loading indicator */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-opacity-70 bg-white   z-10">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      )}
      
      {/* Show error message if there is one */}
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-opacity-90 bg-white   z-20">
          <div className="text-center p-6 max-w-md">
            <svg className="w-16 h-16 mx-auto text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-700 ">{t('mapbox.loadingError.title')}</h3>
            <p className="text-gray-500  mt-2">{mapError}</p>
            <button 
              onClick={() => window.location.reload()} 
              className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
            >
              {t('mapbox.loadingError.reloadButton')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
} 