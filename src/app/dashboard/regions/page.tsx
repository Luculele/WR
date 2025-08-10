'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { FiMapPin, FiLock, FiPlus, FiLoader, FiCheck } from 'react-icons/fi'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { Region } from '@/services/regionService'
import ConfirmRegionModal from './ConfirmRegionModal'
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider'

export default function RegionsPage() {
  const { t, locale } = useDashboardTranslations('regions')
  const router = useRouter()
  const { user, regions, maxRegions, fetchRegions, addRegion } = useSubscriptionStore()
  const [isLoading, setIsLoading] = useState(true)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [addingRegionId, setAddingRegionId] = useState<string | null>(null)
  const [confirmRegion, setConfirmRegion] = useState<Region | null>(null)

  // Extract API-calling logic into a memoized callback
  const loadRegions = useCallback(async () => {
    try {
      setIsLoading(true)
      setErrorKey(null)
      await fetchRegions()
    } catch (err) {
      setErrorKey('error')
      console.error('Error loading regions:', err)
      window.location.href = 'login/?error=session_expired';
    } finally {
      setIsLoading(false)
    }
  }, [fetchRegions])

  // This effect only runs when fetchRegions changes
  useEffect(() => {
    loadRegions()
  }, [loadRegions])

  const addedRegions = regions.filter(region => region.isAdded)
  const availableRegions = regions.filter(region => !region.isAdded)
  const canAddMore = addedRegions.length < maxRegions
  const isPaidUser = user?.subscription !== 'none'

  const handleAddRegion = async (regionId: string) => {
    try {
      setAddingRegionId(regionId)
      const success = await addRegion(regionId)
      if (!success) {
        setErrorKey('error')
      }
    } catch (err) {
      setErrorKey('error')
      console.error('Error adding region:', err)
    } finally {
      setAddingRegionId(null)
      setConfirmRegion(null)
    }
  }

  const handleUpgradeClick = () => {
    router.push('/dashboard/settings?tab=subscription')
  }

  const handleConfirmAdd = () => {
    if (confirmRegion) {
      handleAddRegion(confirmRegion.id)
    }
  }

  // Get the translated error message
  const error = errorKey ? t(errorKey) : null

  // Show loading state
  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
            <p className="text-gray-600 ">
              {t('pageSubtitle')}
            </p>
          </div>
        </div>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200  rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white  rounded-lg shadow-sm p-6">
                <div className="h-4 bg-gray-200  rounded w-3/4 mb-4"></div>
                <div className="h-4 bg-gray-200  rounded w-full mb-4"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-gray-200  rounded w-1/2"></div>
                  <div className="space-y-1">
                    <div className="h-4 bg-gray-200  rounded w-3/4"></div>
                    <div className="h-4 bg-gray-200  rounded w-2/3"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Show error state
  if (error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
            <p className="text-gray-600 ">
              {t('pageSubtitle')}
            </p>
          </div>
        </div>
        <div className="bg-red-50  text-red-800  p-4 rounded-lg">
          {error}
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
          <p className="text-gray-600 ">
            {t('pageDescription')}
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Regions Counter */}
          <div className="bg-white  shadow-sm rounded-lg px-4 py-3 border border-gray-200 ">
            <p className="text-sm text-gray-600 ">
              {maxRegions === -1 
                ? t('regions.counter.unlimited')
                : t('regions.counter.limited', { current: addedRegions.length, max: maxRegions })
              }
            </p>
          </div>
        </div>
      </div>
      
      {user?.subscription === 'none' && (
        <div className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded-full flex items-center text-sm font-medium">
          <FiLock className="mr-2" />
          {t('regions.upgradePrompt')}
        </div>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Available Regions */}
        {availableRegions.map((region) => (
          <div
            key={region.id}
            className="relative rounded-lg p-6 flex flex-col justify-between h-full bg-gray-50  border border-gray-200 "
          >
            <div>
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">{region.name}</h3>
                <p className="text-gray-600 ">
                  {region.description}
                </p>
              </div>
              
              <div className="space-y-3 mb-6">
                <h4 className="text-sm font-medium text-gray-700 ">
                  {t('regions.stationsLabel')}
                </h4>
                <ul className="space-y-2">
                  {region.stations.map((station) => (
                    <li key={station.id} className="flex items-center text-gray-700 ">
                      <div className="w-2 h-2 rounded-full bg-gray-400 mr-2"></div>
                      <span>{station.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {canAddMore ? (
              <button
                onClick={() => setConfirmRegion(region)}
                disabled={addingRegionId === region.id}
                className="w-full py-2 px-4 rounded-lg font-medium transition-colors bg-blue-600 text-white hover:bg-blue-700   shadow-md disabled:opacity-50"
              >
                {addingRegionId === region.id ? (
                  <>
                    <FiLoader className="inline animate-spin mr-2" />
                    {t('buttons.adding')}
                  </>
                ) : (
                  <>
                    <FiPlus className="inline mr-2" />
                    {t('buttons.addRegion')}
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleUpgradeClick}
                className="w-full py-2 px-4 rounded-lg font-medium bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:from-purple-600 hover:to-indigo-700 shadow-md transition-all"
              >
                {t('buttons.upgradePlan')}
              </button>
            )}
          </div>
        ))}

        {/* Added Regions */}
        {addedRegions.map((region) => (
          <div
            key={region.id}
            className="relative rounded-lg p-6 flex flex-col justify-between h-full bg-gray-50  border border-gray-200 "
          >
            <div>
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">{region.name}</h3>
                <p className="text-gray-600 ">
                  {region.description}
                </p>
              </div>
              
              <div className="space-y-3 mb-6">
                <h4 className="text-sm font-medium text-gray-700 ">
                  {t('regions.stationsLabel')}
                </h4>
                <ul className="space-y-2">
                  {region.stations.map((station) => (
                    <li key={station.id} className="flex items-center text-gray-700 ">
                      <div className="w-2 h-2 rounded-full bg-green-500 mr-2"></div>
                      <span>{station.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <button
              disabled
              className="w-full py-2 px-4 rounded-lg font-medium bg-green-100 text-green-800 cursor-not-allowed opacity-75"
            >
              <FiCheck className="inline mr-2" />
              {t('buttons.added')}
            </button>
          </div>
        ))}
      </div>
      
      {user?.subscription === 'none' && (
        <div className="mt-8 text-center">
          <p className="text-sm text-gray-600 ">
            {maxRegions === -1 
              ? t('regions.counter.unlimited') 
              : t('regions.usage', { current: addedRegions.length, max: maxRegions })
            }
          </p>
          <p className="text-xs text-gray-500 ">
            {t('regions.upgradeDescription')}
          </p>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmRegion && (
        <ConfirmRegionModal
          regionName={confirmRegion.name}
          onConfirm={handleConfirmAdd}
          onCancel={() => setConfirmRegion(null)}
        />
      )}
    </div>
  )
}