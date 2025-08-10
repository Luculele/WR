import { create } from 'zustand'
import type { WeatherStation } from '@/services/weatherStationService';
import type { Region } from '@/services/regionService';

interface User {
  email: string
  name: string
  subscription: 'none' | 'pro' | 'business' | 'enterprise'
  token: string
  deviceId?: string
  profileImage?: string
  phone?: string
  is_admin?: boolean
}

interface SubscriptionStore {
  user: User | null
  setUser: (user: User | null) => void
  isPaidUser: boolean
  getIsPaidUser: () => boolean
  stations: WeatherStation[]
  getStations: () => WeatherStation[]
  fetchStations: () => Promise<void>
  regions: Region[]
  maxRegions: number
  getRegions: () => Region[]
  fetchRegions: () => Promise<void>
  addRegion: (regionId: string) => Promise<boolean>
  fetchSubscription: () => Promise<void>
}

export const useSubscriptionStore = create<SubscriptionStore>((set, get) => ({
  user: null,
  stations: [],
  regions: [],
  maxRegions: 0,
  isPaidUser: false,
  
  setUser: (user: User | null) => {
    set({ 
      user, 
      isPaidUser: user?.subscription !== 'none'
    })
    
    if (user) {
      // If we have a user, fetch stations and regions
      get().fetchStations()
      get().fetchRegions()
    } else {
      // If user is null (logged out), reset stations and regions
      set({ stations: [], regions: [], maxRegions: 0 })
    }
  },
  
  getIsPaidUser: () => {
    const { user } = get()
    
    // Try to get from state first
    if (user) {
      return user.subscription !== 'none'
    }
    
    // If not in state, try localStorage
    try {
      // Check if localStorage is available (only in browser context)
      if (typeof window !== 'undefined' && window.localStorage) {
        const storedUser = localStorage.getItem('weatherev_user')
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser)
          return parsedUser.subscription !== 'none'
        }
      }
    } catch (error) {
      console.error('Error retrieving user from localStorage:', error)
    }
    
    // Default to false if no user info is available
    return false
  },
  
  getStations: () => {
    return get().stations
  },
  
  fetchStations: async () => {
    const { user } = get()
    
    try {
      // If no user or not authenticated, return empty array
      if (!user?.token) {
        set({ stations: [] })
        return
      }
      
      // Ensure device ID exists
      if (!user.deviceId) {
        console.error('Missing device ID for fetchStations, cannot proceed')
        set({ stations: [] })
        return
      }
      
      // Use the API endpoint instead of direct database access
      const headers: HeadersInit = {
        'Authorization': `Bearer ${user.token}`,
        'x-device-id': user.deviceId
      }
      
      const response = await fetch('/api/stations', { headers })
      
      if (!response.ok) {
        throw new Error('Failed to fetch stations')
      }
      
      const stations = await response.json()
      set({ stations })
    } catch (error) {
      console.error('Error fetching stations:', error)
      // If there's an error, set empty array
      set({ stations: [] })
      window.location.href = 'login/?error=session_expired'
    }
  },
  
  getRegions: () => {
    return get().regions
  },
  
  fetchRegions: async () => {
    const { user } = get()
    
    try {
      // If no user or not authenticated, return empty array
      if (!user?.token) {
        set({ regions: [], maxRegions: 0 })
        return
      }
      
      // Ensure device ID exists
      if (!user.deviceId) {
        console.error('Missing device ID for fetchRegions, cannot proceed')
        set({ regions: [], maxRegions: 0 })
        return
      }
      
      const headers: HeadersInit = {
        'Authorization': `Bearer ${user.token}`,
        'x-device-id': user.deviceId
      }
      
      const response = await fetch('/api/regions', { headers })
      
      if (!response.ok) {
        throw new Error('Failed to fetch regions')
      }
      
      const { regions, maxRegions } = await response.json()
      set({ regions, maxRegions })
    } catch (error) {
      console.error('Error fetching regions:', error)
      // If there's an error, set empty array
      set({ regions: [], maxRegions: 0 })
      window.location.href = 'login/?error=session_expired'
    }
  },
  
  addRegion: async (regionId: string) => {
    const { user } = get()
    
    try {
      // If no user or not authenticated, return false
      if (!user?.token) {
        return false
      }
      
      // Ensure device ID exists
      if (!user.deviceId) {
        console.error('Missing device ID for addRegion, cannot proceed')
        return false
      }
      
      const headers: HeadersInit = {
        'Authorization': `Bearer ${user.token}`,
        'Content-Type': 'application/json',
        'x-device-id': user.deviceId
      }
      
      const response = await fetch('/api/regions', {
        method: 'POST',
        headers,
        body: JSON.stringify({ regionId })
      })
      
      if (!response.ok) {
        throw new Error('Failed to add region')
      }
      
      // Update the region in state to mark as added
      set(state => ({
        regions: state.regions.map(region => 
          region.id === regionId ? { ...region, isAdded: true } : region
        )
      }))
      
      // Refresh stations since the user now has access to new stations
      get().fetchStations()
      
      return true
    } catch (error) {
      console.error('Error adding region:', error)
      return false
    }
  },
  
  fetchSubscription: async () => {
    try {
      const user = get().user
      
      if (!user?.token) {
        console.log('No user or token found, cannot fetch subscription')
        return
      }
      
      // Ensure device ID exists
      if (!user.deviceId) {
        console.error('Missing device ID for fetchSubscription, cannot proceed')
        return
      }
      
      const response = await fetch('/api/me/subscription', {
        headers: {
          'Authorization': `Bearer ${user.token}`,
          'x-device-id': user.deviceId
        }
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch subscription')
      }
      
      const data = await response.json()
      const updatedUser = { ...user, subscription: data.subscription }
      
      // Update localStorage safely
      if (typeof window !== 'undefined') {
        localStorage.setItem('weatherev_user', JSON.stringify(updatedUser))
      }
      
      set({ user: updatedUser })
    } catch (error) {
      console.error('Error fetching subscription:', error)
      window.location.href = 'login/?error=session_expired'
    }
  }
})) 