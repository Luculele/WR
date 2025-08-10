'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { FiCpu, FiCommand, FiActivity, FiUpload, FiSearch, FiCheck, FiX, FiTrash2, FiSave, FiRefreshCw, FiDownload, FiSettings, FiLink, FiEye } from 'react-icons/fi'
import { FirmwareBinary, WeatherStation } from '@/services/firmwareService'
import { JsonView } from 'react-json-view-lite'
import 'react-json-view-lite/dist/index.css'

interface StationCommands {
  camera_parameters: {
    start_day: string;
    start_night: string;
    day_on_time: number;
    day_off_time: number;
    night_on_time: number;
    night_off_time: number;
    eco_mode_trigger_voltage: number;
    Cam_override: 'on' | 'off' | null;
  };
  offsets: {
    voltage_battery: number;
    temp_c: number;
    humidity: number;
    wind_max_meter_sec: number;
    wind_avg_meter_sec: number;
    wind_direction_deg: number;
    temp_mpl: number;
    pressure_mpl: number;
    altitude_mpl: number;
    water_temp: number;
  };
  sample_frequency: number;
  server_connection_frequency: number;
  restart_command: boolean;
  server_connection_frequency_day: number;
  server_connection_frequency_night: number;
  watchdog_timeout_sec: number;
  clear_data_command: boolean;
}

interface StationLog {
  timestamp: string;
  log_type: string;
  log_data: any;
}

interface StationStatus {
  station_id: string;
  status: string;
  firmware_id: number | null;
  firmware_version: string | null;
  firmware_name: string | null;
  current_properties: any;
  commands: any;
  has_pending_changes: boolean;
}

export default function AdministrationPage() {
  const router = useRouter()
  const { user } = useSubscriptionStore()
  
  // Add custom styles for the JSON viewer
  useEffect(() => {
    // Add custom styles for react-json-view-lite
    const style = document.createElement('style');
    style.textContent = `
      .react-json-view-lite {
        font-family: monospace !important;
        font-size: 0.85rem !important;
        background-color: transparent !important;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);
  
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('firmware')
  const [firmwareList, setFirmwareList] = useState<FirmwareBinary[]>([])
  const [stations, setStations] = useState<WeatherStation[]>([])
  const [selectedStations, setSelectedStations] = useState<string[]>([])
  const [selectedFirmware, setSelectedFirmware] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [version, setVersion] = useState('')
  const [message, setMessage] = useState({ type: '', text: '' })
  const [loading, setLoading] = useState({
    upload: false,
    search: false,
    update: false,
    delete: false,
    fetch: false,
    save: false,
    clearLogs: false
  })
  const [firmwareName, setFirmwareName] = useState('')
  const [isCompiledBinary, setIsCompiledBinary] = useState(false)
  const [allStations, setAllStations] = useState<WeatherStation[]>([])
  const [filteredStations, setFilteredStations] = useState<WeatherStation[]>([])
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [firmwareToDelete, setFirmwareToDelete] = useState<number | null>(null)
  const [selectedStation, setSelectedStation] = useState<string | null>(null)
  const [stationCommands, setStationCommands] = useState<StationCommands | null>(null)
  const [allStationCommands, setAllStationCommands] = useState<Record<string, StationCommands>>({})
  const [stationStatus, setStationStatus] = useState<StationStatus | null>(null)
  const [stationLogs, setStationLogs] = useState<StationLog[]>([])
  const [statusLoading, setStatusLoading] = useState(false)
  const [logsLoading, setLogsLoading] = useState(false)
  const [websitePages, setWebsitePages] = useState<{path: string, name: string, inMaintenance: boolean}[]>([])
  const [maintenanceLoading, setMaintenanceLoading] = useState(false)
  const [showClearLogsModal, setShowClearLogsModal] = useState(false)
  
  const defaultCommands: StationCommands = {
    camera_parameters: {
      start_day: "08:00",
      start_night: "18:00",
      day_on_time: 15,
      day_off_time: 20,
      night_on_time: 15,
      night_off_time: 20,
      eco_mode_trigger_voltage: 3.6,
      Cam_override: null
    },
    offsets: {
      voltage_battery: 0,
      temp_c: 0,
      humidity: 0,
      wind_max_meter_sec: 0,
      wind_avg_meter_sec: 0,
      wind_direction_deg: 0,
      temp_mpl: 0,
      pressure_mpl: 0,
      altitude_mpl: 0,
      water_temp: 0
    },
    sample_frequency: 60,
    server_connection_frequency: 1800,
    restart_command: false,
    server_connection_frequency_day: 1820,
    server_connection_frequency_night: 1820,
    watchdog_timeout_sec: 0,
    clear_data_command: false
  }

  useEffect(() => {
    // Check if user has admin privileges
    if (user) {
      if (user.is_admin !== true) {
        // Redirect non-admin users
        router.push('/dashboard')
      }
      setIsLoading(false)
    }
  }, [user, router])

  // Load all stations initially
  useEffect(() => {
    const loadStations = async () => {
      setLoading(prev => ({ ...prev, search: true }))
      try {
        const token = localStorage.getItem('weatherev_token')
        const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
        
        const response = await fetch('/api/firmware/stations', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'x-device-id': userData.deviceId
          }
        })

        if (response.ok) {
          const data = await response.json()
          setAllStations(data)
          setFilteredStations(data)
        }
      } catch (error) {
        console.error('Error loading stations:', error)
        setMessage({ type: 'error', text: 'Failed to load stations' })
      } finally {
        setLoading(prev => ({ ...prev, search: false }))
      }
    }

    loadStations()
  }, [])

  // Filter stations when search query changes
  useEffect(() => {
    const filtered = allStations.filter(station => 
      station.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      station.id.toLowerCase().includes(searchQuery.toLowerCase())
    )
    setFilteredStations(filtered)
  }, [searchQuery, allStations])

  // Fetch firmware list when the firmware tab is active
  useEffect(() => {
    if (activeTab === 'firmware') {
      fetchFirmwareList()
    }
  }, [activeTab])
  
  const fetchFirmwareList = async () => {
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const response = await fetch('/api/firmware/list', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setFirmwareList(data)
      }
    } catch (error) {
      console.error('Error fetching firmware list:', error)
      setMessage({ type: 'error', text: 'Failed to fetch firmware list' })
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setUploadFile(file)
    }
  }

  const handleSearch = async () => {
    if (!searchQuery) {
      setStations([])
      return
    }

    setLoading(prev => ({ ...prev, search: true }))
    
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const response = await fetch(`/api/firmware/stations?q=${encodeURIComponent(searchQuery)}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      })

      if (response.ok) {
        const data = await response.json()
        // Merge new stations with existing ones, avoiding duplicates
        setAllStations(prev => {
          const newStations = data.filter(
            (station: WeatherStation) => !prev.some(s => s.id === station.id)
          )
          return [...prev, ...newStations]
        })
        setStations(allStations)
      }
    } catch (error) {
      console.error('Error searching stations:', error)
      setMessage({ type: 'error', text: 'Failed to search stations' })
    } finally {
      setLoading(prev => ({ ...prev, search: false }))
    }
  }

  const handleUpload = async () => {
    if (!uploadFile || !version || !firmwareName) {
      setMessage({ type: 'error', text: 'Please fill in all fields and select a file' })
      return
    }

    // Check file extension for compiled binaries
    if (isCompiledBinary && !uploadFile.name.toLowerCase().endsWith('.bin')) {
      setMessage({ type: 'error', text: 'Compiled binary must be a .bin file' })
      return
    }

    setLoading(prev => ({ ...prev, upload: true }))
    
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const formData = new FormData()
      formData.append('file', uploadFile)
      formData.append('version', version)
      formData.append('name', firmwareName)
      formData.append('isCompiled', String(isCompiledBinary))

      const response = await fetch('/api/firmware/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        },
        body: formData
      })

      if (response.ok) {
        setMessage({ type: 'success', text: 'Firmware uploaded successfully' })
        setUploadFile(null)
        setVersion('')
        setFirmwareName('')
        setIsCompiledBinary(false)
        fetchFirmwareList()
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || 'Failed to upload firmware' })
      }
    } catch (error) {
      console.error('Error uploading firmware:', error)
      setMessage({ type: 'error', text: 'Failed to upload firmware' })
    } finally {
      setLoading(prev => ({ ...prev, upload: false }))
    }
  }

  const handleUpdateStations = async () => {
    if (!selectedStations.length || !selectedFirmware) {
      setMessage({ type: 'error', text: 'Please select stations and firmware version' })
      return
    }

    setLoading(prev => ({ ...prev, update: true }))
    
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const response = await fetch('/api/firmware/stations', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          stationIds: selectedStations,
          firmwareId: selectedFirmware
        })
      })

      if (response.ok) {
        setMessage({ type: 'success', text: 'Firmware update command sent successfully, waiting for stations to update...' })
        setSelectedStations([])
        setSelectedFirmware(null)
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || 'Failed to update station firmware' })
      }
    } catch (error) {
      console.error('Error updating station firmware:', error)
      setMessage({ type: 'error', text: 'Failed to update station firmware' })
    } finally {
      setLoading(prev => ({ ...prev, update: false }))
    }
  }

  const handleDeleteFirmware = async () => {
    if (!firmwareToDelete) return
    
    setLoading(prev => ({ ...prev, delete: true }))
    
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const response = await fetch(`/api/firmware/${firmwareToDelete}/delete`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      })

      if (response.ok) {
        setMessage({ type: 'success', text: 'Firmware deleted successfully' })
        fetchFirmwareList()
      } else {
        const data = await response.json()
        setMessage({ type: 'error', text: data.error || 'Failed to delete firmware' })
      }
    } catch (error) {
      console.error('Error deleting firmware:', error)
      setMessage({ type: 'error', text: 'Failed to delete firmware' })
    } finally {
      setLoading(prev => ({ ...prev, delete: false }))
      setShowDeleteModal(false)
      setFirmwareToDelete(null)
    }
  }

  // Function to open delete confirmation modal
  const openDeleteModal = (firmwareId: number) => {
    setFirmwareToDelete(firmwareId)
    setShowDeleteModal(true)
  }
  
  // Fetch commands for all selected stations
  useEffect(() => {
    const fetchAllStationCommands = async () => {
      if (selectedStations.length === 0) {
        setAllStationCommands({})
        return
      }

      setLoading(prev => ({ ...prev, fetch: true }))
      try {
        const token = localStorage.getItem('weatherev_token')
        const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
        
        const fetchPromises = selectedStations.map(async (stationId) => {
          const response = await fetch(`/api/station/${stationId}/commands`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'x-device-id': userData.deviceId
            }
          })

          if (response.ok) {
            const data = await response.json()
            const parsedCommands = data.commands ? JSON.parse(data.commands) : defaultCommands
            return { stationId, commands: parsedCommands }
          }
          return { stationId, commands: defaultCommands }
        })

        const results = await Promise.all(fetchPromises)
        const commandsMap = results.reduce((acc, { stationId, commands }) => {
          acc[stationId] = commands
          return acc
        }, {} as Record<string, StationCommands>)

        setAllStationCommands(commandsMap)

        // If only one station is selected, set it as the current station commands
        if (selectedStations.length === 1) {
          setStationCommands(commandsMap[selectedStations[0]])
        } else {
          // For multiple stations, create a merged view where only common values are set
          const mergedCommands = buildCommonCommandsObject(commandsMap, selectedStations)
          setStationCommands(mergedCommands)
        }
      } catch (error) {
        console.error('Error fetching station commands:', error)
        setMessage({ type: 'error', text: 'Failed to fetch station commands' })
      } finally {
        setLoading(prev => ({ ...prev, fetch: false }))
      }
    }

    fetchAllStationCommands()
  }, [selectedStations])

  // Add back the save commands function
  const handleSaveCommands = async () => {
    if (!selectedStations.length || !stationCommands) return

    setLoading(prev => ({ ...prev, save: true }))
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      // For multiple stations, use the individual commands from allStationCommands
      const savePromises = selectedStations.map(stationId => {
        // Get the updated commands for this station
        const commandsToSave = selectedStations.length > 1 
          ? allStationCommands[stationId] 
          : stationCommands
        
        return fetch(`/api/station/${stationId}/commands`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'x-device-id': userData.deviceId,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ commands: commandsToSave })
        })
      })

      const results = await Promise.allSettled(savePromises)
      const successCount = results.filter(r => r.status === 'fulfilled').length
      const failureCount = results.filter(r => r.status === 'rejected').length

      if (failureCount === 0) {
        setMessage({ type: 'success', text: `Successfully updated ${successCount} station${successCount > 1 ? 's' : ''}` })
      } else {
        setMessage({ type: 'error', text: `Updated ${successCount} station${successCount > 1 ? 's' : ''}, failed to update ${failureCount} station${failureCount > 1 ? 's' : ''}` })
      }
    } catch (error) {
      console.error('Error updating station commands:', error)
      setMessage({ type: 'error', text: 'Failed to update station commands' })
    } finally {
      setLoading(prev => ({ ...prev, save: false }))
    }
  }

  // Update the type-safe version of buildCommonCommandsObject to fix TS errors
  const buildCommonCommandsObject = (
    commandsMap: Record<string, StationCommands>,
    stationIds: string[]
  ): StationCommands => {
    if (stationIds.length === 0) return defaultCommands
    if (stationIds.length === 1) return commandsMap[stationIds[0]] || defaultCommands

    // Create a deep clone of the default commands
    const result = JSON.parse(JSON.stringify(defaultCommands)) as StationCommands
    
    // Create a map to track which values are common
    const valueMap: Record<string, any> = {}
    
    // For each station, extract its values
    stationIds.forEach((stationId, index) => {
      const commands = commandsMap[stationId]
      if (!commands) return
      
      // Process simple properties
      for (const key in commands) {
        if (typeof commands[key as keyof StationCommands] !== 'object') {
          const propPath = key
          const value = commands[key as keyof StationCommands]
          
          if (index === 0) {
            // First station initializes values
            valueMap[propPath] = { value, common: true }
          } else if (valueMap[propPath]?.common && valueMap[propPath].value !== value) {
            // Mark as not common if different from previous value
            valueMap[propPath].common = false
          }
        }
      }
      
      // Process camera parameters
      for (const key in commands.camera_parameters) {
        const propPath = `camera_parameters.${key}`
        const value = commands.camera_parameters[key as keyof typeof commands.camera_parameters]
        
        if (index === 0) {
          valueMap[propPath] = { value, common: true }
        } else if (valueMap[propPath]?.common && valueMap[propPath].value !== value) {
          valueMap[propPath].common = false
        }
      }
      
      // Process offsets
      for (const key in commands.offsets) {
        const propPath = `offsets.${key}`
        const value = commands.offsets[key as keyof typeof commands.offsets]
        
        if (index === 0) {
          valueMap[propPath] = { value, common: true }
        } else if (valueMap[propPath]?.common && valueMap[propPath].value !== value) {
          valueMap[propPath].common = false
        }
      }
    })
    
    // Apply common values or null for differing values
    for (const path in valueMap) {
      const { common, value } = valueMap[path]
      
      if (path.includes('.')) {
        // Handle nested properties
        const [parent, child] = path.split('.')
        if (common) {
          // @ts-ignore - we know this is a valid path
          result[parent][child] = value
        } else {
          // @ts-ignore - we know this is a valid path
          result[parent][child] = null
        }
      } else {
        // Handle top-level properties
        if (common) {
          // @ts-ignore - we know this is a valid path
          result[path] = value
        } else {
          // @ts-ignore - we know this is a valid path
          result[path] = null
        }
      }
    }
    
    return result
  }

  // Update the helper functions to handle null values properly
  const getDisplayValue = (path: keyof StationCommands) => {
    if (selectedStations.length === 0) return defaultCommands[path];
    if (selectedStations.length === 1) return allStationCommands[selectedStations[0]]?.[path] ?? defaultCommands[path];
    
    // For multiple stations, stationCommands will have null for differing values
    const value = stationCommands?.[path];
    if (value === null) return '';
    return value ?? defaultCommands[path];
  };

  const getNestedDisplayValue = (parentPath: keyof StationCommands, childPath: string) => {
    if (selectedStations.length === 0) return (defaultCommands[parentPath] as any)[childPath];
    if (selectedStations.length === 1) {
      const commands = allStationCommands[selectedStations[0]];
      if (!commands) return (defaultCommands[parentPath] as any)[childPath];
      return (commands[parentPath] as any)?.[childPath] ?? (defaultCommands[parentPath] as any)[childPath];
    }
    
    // For multiple stations, stationCommands will have null for differing values
    if (!stationCommands || !stationCommands[parentPath]) return (defaultCommands[parentPath] as any)[childPath];
    const value = (stationCommands[parentPath] as any)?.[childPath];
    if (value === null) return '';
    return value ?? (defaultCommands[parentPath] as any)[childPath];
  };

  const fetchStationStatus = async (stationId: string) => {
    setStatusLoading(true);
    try {
      const token = localStorage.getItem('weatherev_token');
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}');
      
      const response = await fetch(`/api/station/${stationId}/status`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      });

      if (response.ok) {
        const data = await response.json();
        setStationStatus(data);
      } else {
        setMessage({ type: 'error', text: 'Failed to fetch station status' });
      }
    } catch (error) {
      console.error('Error fetching station status:', error);
      setMessage({ type: 'error', text: 'Failed to fetch station status' });
    } finally {
      setStatusLoading(false);
    }
  };

  const fetchStationLogs = async (stationId: string) => {
    setLogsLoading(true);
    try {
      const token = localStorage.getItem('weatherev_token');
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}');
      
      const response = await fetch(`/api/station/${stationId}/logs`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      });

      if (response.ok) {
        const data = await response.json();
        setStationLogs(data);
      } else {
        setMessage({ type: 'error', text: 'Failed to fetch station logs' });
      }
    } catch (error) {
      console.error('Error fetching station logs:', error);
      setMessage({ type: 'error', text: 'Failed to fetch station logs' });
    } finally {
      setLogsLoading(false);
    }
  };

  // Function to handle clearing logs
  const handleClearLogs = async () => {
    if (selectedStations.length !== 1) return;
    setShowClearLogsModal(false); // Close the modal
    setLoading(prev => ({ ...prev, clearLogs: true }));

    try {
      const token = localStorage.getItem('weatherev_token');
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}');
      const stationId = selectedStations[0];

      const response = await fetch(`/api/station/${stationId}/logs`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      });

      if (response.ok) {
        setMessage({ type: 'success', text: `Logs for station ${stationId} cleared successfully.` });
        setStationLogs([]); // Clear logs from state
      } else {
        const data = await response.json();
        setMessage({ type: 'error', text: data.error || 'Failed to clear station logs' });
      }
    } catch (error) {
      console.error('Error clearing station logs:', error);
      setMessage({ type: 'error', text: 'Failed to clear station logs' });
    } finally {
      setLoading(prev => ({ ...prev, clearLogs: false }));
    }
  };

  // Unified station selection handler
  const handleStationSelect = (stationId: string) => {
    if (activeTab === 'status') {
      // For status tab, we only want a single selection
      setSelectedStations([stationId]);
      fetchStationStatus(stationId);
      fetchStationLogs(stationId);
    } else {
      // For other tabs, toggle the selection
      setSelectedStations(prev => 
        prev.includes(stationId)
          ? prev.filter(id => id !== stationId)
          : [...prev, stationId]
      );
    }
  };

  // Handle select/deselect all stations
  const handleSelectAllStations = () => {
    if (activeTab === 'status') {
      // For status tab, we shouldn't allow selecting all
      setMessage({ type: 'warning', text: 'For Station Status/Logs tab, please select only one station' });
      return;
    }
    if (selectedStations.length === filteredStations.length) {
      setSelectedStations([]);
    } else {
      setSelectedStations(filteredStations.map(s => s.id));
    }
  };

  // When changing tabs, handle station selection appropriately
  useEffect(() => {
    if (activeTab === 'status' && selectedStations.length > 1) {
      // Keep only the first selected station when switching to status tab
      const firstStation = selectedStations[0];
      setSelectedStations([firstStation]);
      fetchStationStatus(firstStation);
      fetchStationLogs(firstStation);
    }
  }, [activeTab]);

  const handleDownloadLogs = () => {
    if (selectedStations.length !== 1 || !stationLogs.length) return;
    
    const dataStr = JSON.stringify(stationLogs, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `station-${selectedStations[0]}-logs.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  // Add back the handleCommandChange function
  const handleCommandChange = (path: string, value: any) => {
    // Create a fresh copy of stationCommands for immutability
    const newCommands = { ...stationCommands } as Record<string, any>;
    
    const pathParts = path.split('.');
    let current = newCommands;
    
    // Navigate to the parent of the target property
    for (let i = 0; i < pathParts.length - 1; i++) {
      if (typeof current[pathParts[i]] === 'object') {
        current[pathParts[i]] = { ...current[pathParts[i]] };
        current = current[pathParts[i]];
      }
    }
    
    // Set the value
    current[pathParts[pathParts.length - 1]] = value;
    
    // Update state with the new commands object
    setStationCommands(newCommands as StationCommands);
    
    // When multiple stations are selected, update all their commands
    if (selectedStations.length > 1) {
      const updatedMap = { ...allStationCommands };
      
      // Update each selected station's commands with the new value
      selectedStations.forEach(stationId => {
        if (!updatedMap[stationId]) {
          updatedMap[stationId] = JSON.parse(JSON.stringify(defaultCommands));
        }
        
        const stationCommands = { ...updatedMap[stationId] };
        let current = stationCommands as Record<string, any>;
        
        // Navigate to the parent of the target property
        for (let i = 0; i < pathParts.length - 1; i++) {
          if (typeof current[pathParts[i]] === 'object') {
            current[pathParts[i]] = { ...current[pathParts[i]] };
            current = current[pathParts[i]];
          }
        }
        
        // Set the value
        current[pathParts[pathParts.length - 1]] = value;
        
        updatedMap[stationId] = stationCommands;
      });
      
      setAllStationCommands(updatedMap);
    }
  };

  // Add a handler function for resetting to defaults
  const handleResetToDefaults = () => {
    if (!selectedStations.length) return;
    
    // Create a deep clone of the default commands
    const resetCommands = JSON.parse(JSON.stringify(defaultCommands));
    
    // Update state with the default commands
    setStationCommands(resetCommands);
    
    // When multiple stations are selected, update all their commands
    if (selectedStations.length > 1) {
      const updatedMap = { ...allStationCommands };
      
      // Update each selected station's commands with default values
      selectedStations.forEach(stationId => {
        updatedMap[stationId] = JSON.parse(JSON.stringify(defaultCommands));
      });
      
      setAllStationCommands(updatedMap);
    }
    
    setMessage({ type: 'info', text: 'All values reset to defaults. Click Save to apply changes.' });
  };

  // Load website pages when the website tab is active
  useEffect(() => {
    if (activeTab === 'website') {
      fetchWebsitePages()
    }
  }, [activeTab])

  const fetchWebsitePages = async () => {
    setMaintenanceLoading(true)
    try {
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const response = await fetch('/api/maintenance/pages', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setWebsitePages(data.pages)
      }
    } catch (error) {
      console.error('Error fetching website pages:', error)
      setMessage({ type: 'error', text: 'Failed to fetch website pages' })
    } finally {
      setMaintenanceLoading(false)
    }
  }

  const toggleMaintenanceMode = async (path: string) => {
    try {
      setMaintenanceLoading(true)
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      const currentPage = websitePages.find(page => page.path === path)
      if (!currentPage) return
      
      const response = await fetch('/api/maintenance/toggle', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          path,
          active: !currentPage.inMaintenance
        })
      })
      
      if (response.ok) {
        setWebsitePages(prev => 
          prev.map(page => 
            page.path === path ? { ...page, inMaintenance: !page.inMaintenance } : page
          )
        )
        setMessage({ 
          type: 'success', 
          text: `${currentPage.name} is now ${!currentPage.inMaintenance ? 'in maintenance mode' : 'online'}`
        })
      } else {
        setMessage({ type: 'error', text: 'Failed to update maintenance status' })
      }
    } catch (error) {
      console.error('Error toggling maintenance mode:', error)
      setMessage({ type: 'error', text: 'Failed to toggle maintenance mode' })
    } finally {
      setMaintenanceLoading(false)
    }
  }

  const previewMaintenancePage = () => {
    window.open('/maintenance', '_blank')
  }

  // If we're still loading, show a loading state
  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-6 py-1">
            <div className="h-6 bg-gray-200  rounded w-3/4"></div>
            <div className="space-y-3">
              <div className="h-4 bg-gray-200  rounded w-5/6"></div>
              <div className="h-4 bg-gray-200  rounded w-4/6"></div>
              <div className="h-4 bg-gray-200  rounded"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold">Administration Panel</h1>
        <p className="text-gray-600 ">
          Manage system operations and monitor weather stations
        </p>
      </div>
      
      {/* Station Search and Selection - Unified Component */}
      {activeTab !== 'website' && (
        <div className="card mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">Station Selection</h3>
            <div className="flex items-center gap-4">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input pl-10 w-64"
                  placeholder="Search stations..."
                />
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              </div>
              <button
                onClick={handleSelectAllStations}
                className="text-sm text-primary-600 hover:text-primary-700"
                disabled={activeTab === 'status'}
              >
                {selectedStations.length === filteredStations.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
          </div>
          
          {activeTab === 'status' && selectedStations.length > 1 && (
            <div className="mb-4 p-3 bg-yellow-50  border border-yellow-200  rounded-md text-yellow-800 ">
              <span>⚠️ For Station Status/Logs tab, please select only one station</span>
            </div>
          )}
          
          <div className="max-h-[200px] overflow-y-auto border border-gray-200  rounded-lg p-4">
            <div className="flex flex-wrap gap-2">
              {filteredStations.map((station) => (
                <button
                  key={station.id}
                  onClick={() => handleStationSelect(station.id)}
                  className={`px-4 py-2 rounded-full transition-colors ${
                    selectedStations.includes(station.id)
                      ? 'bg-primary-100 text-primary-700 border-2 border-primary-500'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200   '
                  }`}
                >
                  <div className="font-medium">{station.name}</div>
                  <div className="text-sm text-gray-500 ">{station.id}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      
      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('firmware')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center ${
              activeTab === 'firmware'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <FiCpu className="mr-2" />
            Firmware Management
          </button>
          <button
            onClick={() => setActiveTab('control')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center ${
              activeTab === 'control'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <FiCommand className="mr-2" />
            Control Center
          </button>
          <button
            onClick={() => setActiveTab('status')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center ${
              activeTab === 'status'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <FiActivity className="mr-2" />
            Station Status/Logs
          </button>
          <button
            onClick={() => setActiveTab('website')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center ${
              activeTab === 'website'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <FiSettings className="mr-2" />
            Website Management
          </button>
        </nav>
      </div>

      {/* Alert Messages */}
      {message.text && (
        <div className={`mb-6 p-4 rounded-md ${
          message.type === 'success' 
            ? 'bg-green-50 text-green-800 border border-green-200' 
            : message.type === 'warning'
            ? 'bg-yellow-50 text-yellow-800 border border-yellow-200'
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {message.text}
        </div>
      )}

      {/* Tab Content */}
      <div className="card">
        {/* Firmware Management Tab */}
        {activeTab === 'firmware' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Section - Firmware Selection and Update */}
            <div className="card">
              <h2 className="text-xl font-semibold mb-4">Update Stations</h2>
              
              {selectedStations.length > 0 && (
                <div className="mt-4">
                  <label className="block mb-1 font-medium">Select Firmware Version</label>
                  <select
                    value={selectedFirmware || ''}
                    onChange={(e) => setSelectedFirmware(Number(e.target.value))}
                    className="input w-full"
                  >
                    <option value="">Choose a firmware version...</option>
                    {firmwareList.map((firmware) => (
                      <option key={firmware.id} value={firmware.id}>
                        v{firmware.version} ({new Date(firmware.uploaded_at).toLocaleDateString()})
                      </option>
                    ))}
                  </select>

                  {selectedFirmware && (
                    <button
                      onClick={handleUpdateStations}
                      className="btn btn-primary w-full mt-4"
                      disabled={loading.update}
                    >
                      {loading.update ? 'Updating...' : `Update ${selectedStations.length} Selected Station${selectedStations.length > 1 ? 's' : ''}`}
                    </button>
                  )}
                </div>
              )}
              
              {selectedStations.length === 0 && (
                <div className="p-4 bg-gray-50  rounded-md text-center text-gray-500">
                  Please select one or more stations above to update firmware
                </div>
              )}
            </div>

            {/* Right Section - Firmware Management */}
            <div className="card">
              <h2 className="text-xl font-semibold mb-4">Firmware Management</h2>

              {/* Upload New Firmware */}
              <div className="mb-6">
                <div className="flex gap-4 mb-4">
                  <div className="flex-1">
                    <input
                      type="text"
                      value={firmwareName}
                      onChange={(e) => setFirmwareName(e.target.value)}
                      className="input w-full"
                      placeholder="Firmware Name"
                    />
                  </div>
                  <div className="w-[170px]">
                    <input
                      type="text"
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      className="input w-full"
                      placeholder="Version (1.0.0)"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="flex-1">
                    <input
                      type="file"
                      onChange={handleFileChange}
                      className="hidden"
                      id="firmware-file"
                      accept={isCompiledBinary ? ".bin" : ".ino"}
                    />
                    <label
                      htmlFor="firmware-file"
                      className="btn btn-secondary w-full cursor-pointer flex items-center justify-center"
                    >
                      <FiUpload className="mr-2" />
                      {uploadFile ? uploadFile.name : 'Choose File'}
                    </label>
                  </div>
                  <button
                    onClick={handleUpload}
                    className="btn btn-primary w-[170px]"
                    disabled={loading.upload || !uploadFile || !version || !firmwareName}
                  >
                    {loading.upload ? 'Uploading...' : 'Upload Firmware'}
                  </button>
                </div>
                <div className="flex items-center mb-4">
                  <input
                    type="checkbox"
                    id="isCompiled"
                    checked={isCompiledBinary}
                    onChange={(e) => {
                      setIsCompiledBinary(e.target.checked)
                      setUploadFile(null) // Clear file when switching type
                    }}
                    className="mr-2"
                  />
                  <label htmlFor="isCompiled" className="text-sm text-gray-600 ">
                    This is a compiled binary file (.bin)
                  </label>
                </div>
              </div>

              {/* Firmware History */}
              <div>
                <h3 className="font-medium mb-4">Firmware History</h3>
                <div className="overflow-y-auto max-h-[calc(100vh-400px)] pr-2">
                  {firmwareList.map((firmware) => (
                    <div
                      key={firmware.id}
                      className="mb-2 p-3 bg-gray-50  rounded flex items-center justify-between"
                    >
                      <div>
                        <div className="font-medium">{firmware.name}</div>
                        <div className="text-sm text-gray-500">
                          v{firmware.version} - Uploaded: {new Date(firmware.uploaded_at).toLocaleString()}
                          <span className={`ml-2 ${firmware.has_source ? 'text-green-600' : 'text-red-600'}`}>
                            (Source)
                          </span>
                          <span className={`ml-2 ${firmware.has_compiled ? 'text-green-600' : 'text-red-600'}`}>
                            (Binary)
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {firmware.has_source ? (
                          <button
                            onClick={() => {
                              router.push(`/dashboard/administration/firmware/${firmware.id}`)
                            }}
                            className="btn btn-secondary px-4 py-2 text-sm"
                          >
                            Edit
                          </button>
                        ) : null}
                        <button
                          onClick={() => openDeleteModal(firmware.id)}
                          className="btn btn-danger px-4 py-2 text-sm"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Control Center Tab */}
        {activeTab === 'control' && (
          <div className="space-y-6">
            {/* Controls Section */}
            {selectedStations.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Column - Sensor Offsets */}
                <div className="space-y-8">
                  {/* Sensor Offsets */}
                  <div className="bg-white  rounded-lg p-6 shadow-sm">
                    <h3 className="font-medium text-lg mb-4">Sensor Offsets</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {Object.entries(defaultCommands.offsets).map(([key, defaultValue]) => (
                        <div key={key}>
                          <label className="block text-sm font-medium mb-1">
                            {key.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            value={selectedStations.length > 1 && stationCommands?.offsets?.[key as keyof typeof defaultCommands.offsets] === null 
                              ? '' 
                              : stationCommands?.offsets?.[key as keyof typeof defaultCommands.offsets] ?? ''}
                            onChange={(e) => {
                              const value = e.target.value === '' ? 0 : Number(e.target.value);
                              handleCommandChange(`offsets.${key}`, value);
                            }}
                            onFocus={(e) => e.target.select()}
                            className="input w-full"
                            placeholder={selectedStations.length > 1 && stationCommands?.offsets?.[key as keyof typeof defaultCommands.offsets] === null 
                              ? "Different values" 
                              : `${defaultValue}`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sampling and Connection */}
                  <div className="bg-white  rounded-lg p-6 shadow-sm">
                    <h3 className="font-medium text-lg mb-4"> Data Sampling and Connection</h3>
                    <div className="grid grid-cols-1 gap-6">
                      <div>
                        <label className="block text-sm font-medium mb-1">Sample Frequency (seconds)</label>
                        <input
                          type="number"
                          value={selectedStations.length > 1 && stationCommands?.sample_frequency === null 
                            ? '' 
                            : stationCommands?.sample_frequency ?? ''}
                          onChange={(e) => {
                            const value = e.target.value === '' ? 0 : Number(e.target.value);
                            handleCommandChange('sample_frequency', value);
                          }}
                          onFocus={(e) => e.target.select()}
                          className="input w-full"
                          placeholder={selectedStations.length > 1 && stationCommands?.sample_frequency === null 
                            ? "Different values" 
                            : `${defaultCommands.sample_frequency}`}
                        />
                      </div>
                      {/* Day Connection Frequency */}
                      <div>
                        <label className="block text-sm font-medium mb-1">Server Connection Frequency Day (seconds)</label>
                        <input
                          type="number"
                          value={selectedStations.length > 1 && stationCommands?.server_connection_frequency_day === null 
                            ? '' 
                            : stationCommands?.server_connection_frequency_day ?? ''}
                          onChange={(e) => {
                            const value = e.target.value === '' ? 0 : Number(e.target.value);
                            handleCommandChange('server_connection_frequency_day', value);
                          }}
                          onFocus={(e) => e.target.select()}
                          className="input w-full"
                          placeholder={selectedStations.length > 1 && stationCommands?.server_connection_frequency_day === null 
                            ? "Different values" 
                            : `${defaultCommands.server_connection_frequency_day}`}
                        />
                      </div>
                      {/* Night Connection Frequency */}
                      <div>
                        <label className="block text-sm font-medium mb-1">Server Connection Frequency Night (seconds)</label>
                        <input
                          type="number"
                          value={selectedStations.length > 1 && stationCommands?.server_connection_frequency_night === null 
                            ? '' 
                            : stationCommands?.server_connection_frequency_night ?? ''}
                          onChange={(e) => {
                            const value = e.target.value === '' ? 0 : Number(e.target.value);
                            handleCommandChange('server_connection_frequency_night', value);
                          }}
                          onFocus={(e) => e.target.select()}
                          className="input w-full"
                          placeholder={selectedStations.length > 1 && stationCommands?.server_connection_frequency_night === null 
                            ? "Different values" 
                            : `${defaultCommands.server_connection_frequency_night}`}
                        />
                      </div>
                      {/* Watchdog Timeout */}
                      <div>
                        <label className="block text-sm font-medium mb-1">Watchdog Timeout (seconds)</label>
                        <input
                          type="number"
                          value={selectedStations.length > 1 && stationCommands?.watchdog_timeout_sec === null 
                            ? '' 
                            : stationCommands?.watchdog_timeout_sec ?? ''}
                          onChange={(e) => {
                            const value = e.target.value === '' ? 0 : Number(e.target.value);
                            handleCommandChange('watchdog_timeout_sec', value);
                          }}
                          onFocus={(e) => e.target.select()}
                          className="input w-full"
                          placeholder={selectedStations.length > 1 && stationCommands?.watchdog_timeout_sec === null 
                            ? "Different values" 
                            : `${defaultCommands.watchdog_timeout_sec}`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column - Camera and Commands */}
                <div className="space-y-8">
                  {/* Camera Parameters */}
                  <div className="bg-white  rounded-lg p-6 shadow-sm">
                    <h3 className="font-medium text-lg mb-4">Camera Parameters</h3>
                    <div className="grid grid-cols-1 gap-6">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium mb-1">Start Day</label>
                          <input
                            type="time"
                            value={selectedStations.length > 1 && stationCommands?.camera_parameters?.start_day === null 
                              ? '' 
                              : stationCommands?.camera_parameters?.start_day ?? ''}
                            onChange={(e) => handleCommandChange('camera_parameters.start_day', e.target.value)}
                            className="input w-full"
                            placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.start_day === null 
                              ? "Different values" 
                              : ''}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">Start Night</label>
                          <input
                            type="time"
                            value={selectedStations.length > 1 && stationCommands?.camera_parameters?.start_night === null 
                              ? '' 
                              : stationCommands?.camera_parameters?.start_night ?? ''}
                            onChange={(e) => handleCommandChange('camera_parameters.start_night', e.target.value)}
                            className="input w-full"
                            placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.start_night === null 
                              ? "Different values" 
                              : ''}
                          />
                        </div>
                      </div>
                      
                      {/* Day Camera Settings */}
                      <div className="p-4 bg-gray-50 rounded-lg">
                        <h4 className="font-medium mb-3">Day Camera Settings</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium mb-1">On Time (seconds)</label>
                            <input
                              type="number"
                              value={selectedStations.length > 1 && stationCommands?.camera_parameters?.day_on_time === null 
                                ? '' 
                                : stationCommands?.camera_parameters?.day_on_time ?? ''}
                              onChange={(e) => {
                                const value = e.target.value === '' ? 0 : Number(e.target.value);
                                handleCommandChange('camera_parameters.day_on_time', value);
                              }}
                              onFocus={(e) => e.target.select()}
                              className="input w-full"
                              placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.day_on_time === null 
                                ? "Different values" 
                                : `${defaultCommands.camera_parameters.day_on_time}`}
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium mb-1">Off Time (seconds)</label>
                            <input
                              type="number"
                              value={selectedStations.length > 1 && stationCommands?.camera_parameters?.day_off_time === null 
                                ? '' 
                                : stationCommands?.camera_parameters?.day_off_time ?? ''}
                              onChange={(e) => {
                                const value = e.target.value === '' ? 0 : Number(e.target.value);
                                handleCommandChange('camera_parameters.day_off_time', value);
                              }}
                              onFocus={(e) => e.target.select()}
                              className="input w-full"
                              placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.day_off_time === null 
                                ? "Different values" 
                                : `${defaultCommands.camera_parameters.day_off_time}`}
                            />
                          </div>
                        </div>
                      </div>
                      
                      {/* Night Camera Settings */}
                      <div className="p-4 bg-gray-50 rounded-lg">
                        <h4 className="font-medium mb-3">Night Camera Settings</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium mb-1">On Time (seconds)</label>
                            <input
                              type="number"
                              value={selectedStations.length > 1 && stationCommands?.camera_parameters?.night_on_time === null 
                                ? '' 
                                : stationCommands?.camera_parameters?.night_on_time ?? ''}
                              onChange={(e) => {
                                const value = e.target.value === '' ? 0 : Number(e.target.value);
                                handleCommandChange('camera_parameters.night_on_time', value);
                              }}
                              onFocus={(e) => e.target.select()}
                              className="input w-full"
                              placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.night_on_time === null 
                                ? "Different values" 
                                : `${defaultCommands.camera_parameters.night_on_time}`}
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium mb-1">Off Time (seconds)</label>
                            <input
                              type="number"
                              value={selectedStations.length > 1 && stationCommands?.camera_parameters?.night_off_time === null 
                                ? '' 
                                : stationCommands?.camera_parameters?.night_off_time ?? ''}
                              onChange={(e) => {
                                const value = e.target.value === '' ? 0 : Number(e.target.value);
                                handleCommandChange('camera_parameters.night_off_time', value);
                              }}
                              onFocus={(e) => e.target.select()}
                              className="input w-full"
                              placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.night_off_time === null 
                                ? "Different values" 
                                : `${defaultCommands.camera_parameters.night_off_time}`}
                            />
                          </div>
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium mb-1">Eco Mode Trigger Voltage</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedStations.length > 1 && stationCommands?.camera_parameters?.eco_mode_trigger_voltage === null 
                            ? '' 
                            : stationCommands?.camera_parameters?.eco_mode_trigger_voltage ?? ''}
                          onChange={(e) => {
                            const value = e.target.value === '' ? 0 : Number(e.target.value);
                            handleCommandChange('camera_parameters.eco_mode_trigger_voltage', value);
                          }}
                          onFocus={(e) => e.target.select()}
                          className="input w-full"
                          placeholder={selectedStations.length > 1 && stationCommands?.camera_parameters?.eco_mode_trigger_voltage === null 
                            ? "Different values" 
                            : `${defaultCommands.camera_parameters.eco_mode_trigger_voltage}`}
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium mb-1">Camera Override</label>
                        <select
                          value={selectedStations.length > 1 && stationCommands?.camera_parameters?.Cam_override === null 
                            ? '' 
                            : stationCommands?.camera_parameters?.Cam_override ?? ''}
                          onChange={(e) => handleCommandChange('camera_parameters.Cam_override', e.target.value || null)}
                          className="input w-full"
                        >
                          <option value="">{selectedStations.length > 1 && stationCommands?.camera_parameters?.Cam_override === null 
                            ? "Different values" 
                            : "None"}</option>
                          <option value="on">On</option>
                          <option value="off">Off</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Commands */}
                  <div className="bg-white  rounded-lg p-3 shadow-sm">
                    <label className="flex items-center space-x-2 py-2" >
                      <input
                        type="checkbox"
                        checked={selectedStations.length > 1 && stationCommands?.restart_command === null 
                          ? false 
                          : stationCommands?.restart_command ?? false}
                        onChange={(e) => handleCommandChange('restart_command', e.target.checked)}
                        className="form-checkbox h-4 w-4 text-primary-600"
                        ref={el => {
                          if (el) {
                            el.indeterminate = selectedStations.length > 1 && stationCommands?.restart_command === null;
                          }
                        }}
                      />
                      <span>Restart Command</span>
                    </label>
                    {/* Clear Data Command Checkbox */}
                    <label className="flex items-center space-x-2 py-2" >
                      <input
                        type="checkbox"
                        checked={selectedStations.length > 1 && stationCommands?.clear_data_command === null 
                          ? false 
                          : stationCommands?.clear_data_command ?? false}
                        onChange={(e) => handleCommandChange('clear_data_command', e.target.checked)}
                        className="form-checkbox h-4 w-4 text-primary-600"
                        ref={el => {
                          if (el) {
                            el.indeterminate = selectedStations.length > 1 && stationCommands?.clear_data_command === null;
                          }
                        }}
                      />
                      <span>Clear Data Command</span>
                    </label>
                  </div>
                </div>

                {/* Save Button - Full Width Below Grid */}
                <div className="col-span-full mt-8">
                  <div className="flex justify-center gap-4">
                    <button
                      onClick={handleResetToDefaults}
                      className="btn btn-secondary flex items-center justify-center gap-2"
                      disabled={selectedStations.length === 0}
                    >
                      <FiRefreshCw className="text-sm" />
                      <span>Reset to Defaults</span>
                    </button>
                    
                    <button
                      onClick={handleSaveCommands}
                      className="btn btn-primary flex items-center justify-center gap-2"
                      disabled={loading.save}
                    >
                      <FiSave />
                      <span>{loading.save ? 'Saving...' : `Save Changes to ${selectedStations.length} Station${selectedStations.length > 1 ? 's' : ''}`}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p>Select one or more stations to view and edit their control parameters</p>
              </div>
            )}
          </div>
        )}

        {/* Station Status/Logs Tab */}
        {activeTab === 'status' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold">Station Status & Logs</h2>
                <p className="text-gray-600 ">
                  Monitor station status and access detailed system logs
                </p>
              </div>
              {selectedStations.length === 1 && (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      fetchStationStatus(selectedStations[0]);
                      fetchStationLogs(selectedStations[0]);
                    }}
                    className="btn btn-secondary flex items-center gap-2"
                    disabled={statusLoading || logsLoading}
                  >
                    <FiRefreshCw className={statusLoading || logsLoading ? 'animate-spin' : ''} />
                    Refresh
                  </button>
                  <button
                    onClick={handleDownloadLogs}
                    className="btn btn-secondary flex items-center gap-2"
                    disabled={!stationLogs.length}
                  >
                    <FiDownload />
                    Download Logs
                  </button>
                  <button
                    onClick={() => setShowClearLogsModal(true)}
                    className="btn btn-danger flex items-center gap-2"
                    disabled={logsLoading || loading.clearLogs}
                  >
                    <FiTrash2 />
                    {loading.clearLogs ? 'Clearing...' : 'Clear Logs'}
                  </button>
                </div>
              )}
            </div>

            {selectedStations.length === 1 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Panel - Logs History */}
                <div className="card">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-medium">Logs for Station {selectedStations[0]}</h3>
                  </div>
                  <div className="h-[600px] overflow-y-auto space-y-2">
                    {logsLoading ? (
                      <div className="flex items-center justify-center h-full">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
                      </div>
                    ) : stationLogs.length > 0 ? (
                      stationLogs.map((log, index) => {
                        // Extract firmware version from log data if it exists
                        let firmwareVersion = '';
                        let spiffsUsage = 'N/A'; // Default to N/A
                        try {
                          const logData = typeof log.log_data === 'string' 
                            ? JSON.parse(log.log_data) 
                            : log.log_data;
                          
                          firmwareVersion = logData?.firmware_version 
                            ? `v${logData.firmware_version}` 
                            : '';
                            
                          if (logData?.spiffs_usage_percent !== undefined && logData?.spiffs_usage_percent !== null) {
                            spiffsUsage = `${logData.spiffs_usage_percent}%`;
                          }
                        } catch (e) {
                          // If parsing fails, just continue without firmware version or SPIFFS usage
                        }
                        
                        // Get message from log data if it exists
                        let message = '';
                        try {
                          const logData = typeof log.log_data === 'string' 
                            ? JSON.parse(log.log_data) 
                            : log.log_data;
                          
                          message = logData?.message || JSON.stringify(logData);
                        } catch (e) {
                          message = 'Unable to parse log data';
                        }
                        
                        // Format timestamp to UTC
                        const timestamp = new Date(log.timestamp).toISOString();
                        
                        return (
                          <div
                            key={index}
                            className="p-3 bg-gray-50 rounded-lg font-mono text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                log.log_type === 'error' ? 'bg-red-100 text-red-800' :
                                log.log_type === 'debug' ? 'bg-blue-100 text-blue-800' :
                                log.log_type === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-gray-100 text-gray-800'
                              }`}>
                                {log.log_type.toUpperCase()}
                              </span>
                              
                              {firmwareVersion && (
                                <span className="text-gray-700">
                                  | {firmwareVersion}
                                </span>
                              )}
                              
                              <span className="text-gray-600">
                                | SPIFFS: {spiffsUsage}
                              </span>
                              
                              <span className="text-gray-500">
                                | {timestamp}
                              </span>
                              
                              <span className="text-gray-700">
                                → {message}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        No logs available for this station
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Panel - Current Status */}
                <div className="space-y-6">
                  {/* Status Card */}
                  <div className="card">
                    <h3 className="font-medium mb-4">Current Station State</h3>
                    {statusLoading ? (
                      <div className="flex items-center justify-center h-32">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
                      </div>
                    ) : stationStatus ? (
                      <>
                        <div className="flex flex-col gap-3 mb-6">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${
                              stationStatus.status === 'online' ? 'bg-green-500' :
                              stationStatus.status === 'offline' ? 'bg-red-500' :
                              'bg-yellow-500'
                            }`} />
                            <span className="capitalize">{stationStatus.status}</span>
                            
                            {stationStatus.firmware_version && (
                              <div className="flex items-center ml-4">
                                <span className="text-gray-500 ">Firmware:</span>
                                <span className="ml-2 font-medium">
                                  {stationStatus.firmware_name && `${stationStatus.firmware_name} `}
                                  v{stationStatus.firmware_version}
                                </span>
                              </div>
                            )}
                            
                            {stationStatus.has_pending_changes && (
                              <div className="ml-auto flex items-center">
                                <span className="text-yellow-600  text-sm bg-yellow-50  px-2 py-1 rounded-full border border-yellow-200 ">
                                  ⚠️ Pending updates
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="font-mono text-sm">
                          {stationStatus.current_properties ? (
                            <JsonView
                              data={typeof stationStatus.current_properties === 'string' 
                                ? JSON.parse(stationStatus.current_properties) 
                                : stationStatus.current_properties}
                              shouldExpandNode={() => true}
                            />
                          ) : (
                            <div className="text-gray-500 italic">No current properties available</div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        No status data available
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                {selectedStations.length > 1 ? 
                  'Please select only one station to view its status and logs' : 
                  'Please select a station to view its status and logs'}
              </div>
            )}
          </div>
        )}

        {/* Website Management Tab */}
        {activeTab === 'website' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold">Website Management</h2>
                <p className="text-gray-600">
                  Manage website settings and maintenance mode
                </p>
              </div>
              <button
                onClick={previewMaintenancePage}
                className="btn btn-secondary flex items-center gap-2"
              >
                <FiEye />
                Preview Maintenance Page
              </button>
            </div>
            
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h3 className="font-medium text-lg mb-4">Maintenance Mode</h3>
              <p className="text-gray-600 mb-6">
                Toggle maintenance mode for specific pages. When a page is in maintenance mode, 
                visitors will be redirected to a friendly maintenance page.
              </p>
              
              {maintenanceLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full bg-white border border-gray-200 rounded-lg">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="py-3 px-4 text-left text-sm font-medium text-gray-500 uppercase tracking-wider">
                          Page
                        </th>
                        <th className="py-3 px-4 text-left text-sm font-medium text-gray-500 uppercase tracking-wider">
                          URL Path
                        </th>
                        <th className="py-3 px-4 text-left text-sm font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="py-3 px-4 text-right text-sm font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {websitePages.length > 0 ? (
                        websitePages.map((page, index) => (
                          <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="py-3 px-4 text-sm font-medium">
                              {page.name}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-500">
                              <div className="flex items-center">
                                <FiLink className="mr-2 text-gray-400" size={14} />
                                {page.path}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                page.inMaintenance
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-green-100 text-green-800'
                              }`}>
                                {page.inMaintenance ? 'Maintenance' : 'Online'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => toggleMaintenanceMode(page.path)}
                                className={`inline-flex items-center px-3 py-1 border border-transparent text-sm leading-4 font-medium rounded-md shadow-sm text-white ${
                                  page.inMaintenance
                                    ? 'bg-green-600 hover:bg-green-700'
                                    : 'bg-yellow-600 hover:bg-yellow-700'
                                }`}
                              >
                                {page.inMaintenance ? (
                                  <>
                                    <FiCheck className="mr-1" />
                                    Bring Online
                                  </>
                                ) : (
                                  <>
                                    <FiX className="mr-1" />
                                    Set to Maintenance
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-gray-500">
                            No pages available. Add pages in the database or refresh.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white  rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-semibold mb-4">Confirm Deletion</h3>
            <p className="mb-6 text-gray-600 ">
              Are you sure you want to delete this firmware? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="btn btn-secondary"
                disabled={loading.delete}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteFirmware}
                className="btn bg-red-600 hover:bg-red-700 text-white"
                disabled={loading.delete}
              >
                {loading.delete ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Logs Confirmation Modal */}
      {showClearLogsModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white  rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-semibold mb-4">Confirm Clear Logs</h3>
            <p className="mb-6 text-gray-600 ">
              Are you sure you want to delete all logs for station {selectedStations[0]}? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowClearLogsModal(false)}
                className="btn btn-secondary"
                disabled={loading.clearLogs}
              >
                Cancel
              </button>
              <button
                onClick={handleClearLogs}
                className="btn bg-red-600 hover:bg-red-700 text-white"
                disabled={loading.clearLogs}
              >
                {loading.clearLogs ? 'Clearing...' : 'Clear Logs'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 