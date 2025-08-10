'use client';

import React, { useState } from 'react';
import { FiBell, FiPlus, FiTrash, FiMail, FiInfo, FiX, FiArrowLeft, FiTrash2, FiAlertCircle } from 'react-icons/fi';
import { useSubscriptionStore } from '@/store/subscriptionStore';
import { useRouter } from 'next/navigation';
import { useDashboardTranslations } from '@/providers/DashboardI18nProvider';

interface Email {
  id: string;
  address: string;
}

interface StationData {
  id: string;
  name: string;
  location: string;
}

interface SensorData {
  id: string;
  name: string;
  unit: string;
  availableForStations: string[];
}

interface Alert {
  id: string;
  name: string;
  description: string;
  type: 'value' | 'range' | 'time';
  station: string;
  sensor: string;
  condition: string;
  threshold: number;
  value?: number;
  comparison?: 'greater' | 'less';
  minValue?: number;
  maxValue?: number;
  emails: string[];
  targetTime?: Date;
}

export default function AlertsPage() {
  const { t } = useDashboardTranslations('alerts');
  const { user, getIsPaidUser, getStations } = useSubscriptionStore();
  const router = useRouter();
  const isPaidUser = getIsPaidUser();
  const [stations, setStations] = useState<StationData[]>(getStations());
  const [emails, setEmails] = useState<Email[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [showAddAlert, setShowAddAlert] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [newAlert, setNewAlert] = useState<Partial<Alert>>({
    name: '',
    description: '',
    type: 'value',
    station: '',
    sensor: '',
    condition: '',
    threshold: 0,
    value: 0,
    comparison: 'greater',
    minValue: 0,
    maxValue: 0,
    emails: [],
    targetTime: new Date(),
  });
  const [currentSensorValue, setCurrentSensorValue] = useState<number | null>(null)
  const [formErrors, setFormErrors] = useState<string[]>([])

  // Available sensors
  const sensors: SensorData[] = [
    { id: 'atmosphericPressure', name: 'Atmospheric Pressure', unit: 'hPa', availableForStations: stations.map(s => s.id) },
    { id: 'airTemperature', name: 'Air Temperature', unit: '°C', availableForStations: stations.map(s => s.id) },
    { id: 'ambientTemperature', name: 'Ambient Temperature', unit: '°C', availableForStations: stations.map(s => s.id) },
    { id: 'humidity', name: 'Humidity', unit: '%', availableForStations: stations.map(s => s.id) },
    { id: 'maxWindSpeed', name: 'Max Wind Speed', unit: 'km/h', availableForStations: stations.map(s => s.id) },
    { id: 'avgWindSpeed', name: 'Avg Wind Speed', unit: 'km/h', availableForStations: stations.map(s => s.id) },
    { id: 'rainfall', name: 'Rainfall', unit: 'mm', availableForStations: stations.map(s => s.id) },
    { id: 'waterTemperature', name: 'Water Temperature', unit: '°C', availableForStations: stations.map(s => s.id) },
  ]

  // Selection state
  const [selectedStations, setSelectedStations] = useState<string[]>([])
  const [selectedSensors, setSelectedSensors] = useState<string[]>([])
  const [showPrediction, setShowPrediction] = useState(true)

  // Get current sensor value when station and sensor are selected
  const updateCurrentValue = (stationId: string, sensorId: string) => {
    if (stationId && sensorId) {
      // In a real app, this would be an API call to get the current value
      // For now, we'll simulate with a random value based on the sensor type
      const selectedSensor = sensors.find(s => s.id === sensorId)
      let simulatedValue = 0
      
      if (selectedSensor) {
        switch(sensorId) {
          case 'airTemperature':
          case 'ambientTemperature':
            simulatedValue = 15 + Math.random() * 15; // 15-30°C
            break;
          case 'humidity':
            simulatedValue = 30 + Math.random() * 50; // 30-80%
            break;
          case 'waterTemperature':
            simulatedValue = 10 + Math.random() * 15; // 10-25°C
            break;
          case 'atmosphericPressure':
            simulatedValue = 980 + Math.random() * 40; // 980-1020 hPa
            break;
          case 'rainfall':
            simulatedValue = Math.random() * 10; // 0-10mm
            break;
          case 'maxWindSpeed':
          case 'avgWindSpeed':
            simulatedValue = Math.random() * 30; // 0-30 km/h
            break;
          default:
            simulatedValue = Math.random() * 100;
        }
        setCurrentSensorValue(Number(simulatedValue.toFixed(1)))
      }
    } else {
      setCurrentSensorValue(null)
    }
  }

  const addEmail = () => {
    if (newEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      setEmails([...emails, { id: Date.now().toString(), address: newEmail }]);
      setNewEmail('');
    }
  };

  const removeEmail = (id: string) => {
    setEmails(emails.filter(email => email.id !== id));
  };

  const addAlert = () => {
    // Reset any previous errors
    const errors: string[] = [];
    
    // Validate required fields
    if (!newAlert.type) {
      errors.push("Alert type is required");
    }
    if (!newAlert.station) {
      errors.push("Station selection is required");
    }
    if (!newAlert.sensor) {
      errors.push("Sensor selection is required");
    }
    if (!newAlert.emails?.length) {
      errors.push("At least one email recipient is required");
    }
    
    // Type-specific validations
    if (newAlert.type === 'value') {
      if (newAlert.value === undefined || newAlert.value === null) {
        errors.push("Value is required for value-based alerts");
      }
      if (!newAlert.comparison) {
        errors.push("Comparison operator is required for value-based alerts");
      }
    }
    
    if (newAlert.type === 'range') {
      if (newAlert.minValue === undefined || newAlert.minValue === null) {
        errors.push("Minimum value is required for range-based alerts");
      }
      if (newAlert.maxValue === undefined || newAlert.maxValue === null) {
        errors.push("Maximum value is required for range-based alerts");
      }
    }
    
    if (newAlert.type === 'time') {
      if (!newAlert.targetTime) {
        errors.push("Target time is required for time-based alerts");
      }
    }
    
    // If there are errors, show them and don't proceed
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    // Ensure required fields exist before proceeding
    if (!newAlert.type || !newAlert.station || !newAlert.sensor || !newAlert.emails?.length) {
      setFormErrors(["Missing required alert information"]);
      return;
    }

    const selectedStation = stations.find(s => s.id === newAlert.station);
    const selectedSensor = sensors.find(s => s.id === newAlert.sensor);

    if (!selectedStation || !selectedSensor) {
      setFormErrors(["Invalid station or sensor selection"]);
      return;
    }

    const alert: Alert = {
      id: Date.now().toString(),
      name: `${selectedSensor.name} Alert - ${selectedStation.name}`,
      description: `Alert for ${selectedSensor.name} at ${selectedStation.name}`,
      type: newAlert.type as 'value' | 'range' | 'time',
      station: newAlert.station!,
      sensor: newAlert.sensor!,
      condition: newAlert.type === 'value' 
        ? `${newAlert.comparison === 'greater' ? '>' : '<'} ${newAlert.value}`
        : newAlert.type === 'range'
        ? `Outside range ${newAlert.minValue} - ${newAlert.maxValue}`
        : `At ${new Date(newAlert.targetTime!).toLocaleString()}`,
      threshold: newAlert.type === 'value' 
        ? newAlert.value || 0
        : newAlert.type === 'range'
        ? (newAlert.minValue || 0) + (newAlert.maxValue || 0) / 2
        : 0,
      value: newAlert.value,
      comparison: newAlert.comparison,
      minValue: newAlert.minValue,
      maxValue: newAlert.maxValue,
      emails: newAlert.emails || [],
      targetTime: newAlert.targetTime,
    };

    setAlerts([...alerts, alert]);
    setShowAddAlert(false);
    setFormErrors([]); // Clear any errors
    setNewAlert({
      name: '',
      description: '',
      type: 'value',
      station: '',
      sensor: '',
      condition: '',
      threshold: 0,
      value: 0,
      comparison: 'greater',
      minValue: 0,
      maxValue: 0,
      emails: [],
      targetTime: new Date(),
    });
    setSelectedStations([]);
    setSelectedSensors([]);
    setCurrentSensorValue(null);
  };

  const removeAlert = (id: string) => {
    setAlerts(alerts.filter(alert => alert.id !== id));
  };

  // Function to check if an alert is triggered
  const isAlertTriggered = (alert: Alert): boolean => {
    // Get the current value for this alert's station/sensor
    const currentValue = getSimulatedSensorValue(alert.station, alert.sensor);
    
    if (alert.type === 'value') {
      if (alert.comparison === 'greater') {
        return currentValue > (alert.value || 0);
      } else {
        return currentValue < (alert.value || 0);
      }
    } else if (alert.type === 'range') {
      return currentValue < (alert.minValue || 0) || currentValue > (alert.maxValue || 0);
    }
    
    // For time-based alerts, just return false as they're future events
    return false;
  };
  
  // Get simulated sensor value for a specific station/sensor
  const getSimulatedSensorValue = (stationId: string, sensorId: string): number => {
    // In a real app, this would be an API call to get the current value
    // Same simulation as updateCurrentValue
    let simulatedValue = 0;
    const selectedSensor = sensors.find(s => s.id === sensorId);
    
    if (selectedSensor) {
      switch(sensorId) {
        case 'airTemperature':
        case 'ambientTemperature':
          simulatedValue = 15 + Math.random() * 15; // 15-30°C
          break;
        case 'humidity':
          simulatedValue = 30 + Math.random() * 50; // 30-80%
          break;
        case 'waterTemperature':
          simulatedValue = 10 + Math.random() * 15; // 10-25°C
          break;
        case 'atmosphericPressure':
          simulatedValue = 980 + Math.random() * 40; // 980-1020 hPa
          break;
        case 'rainfall':
          simulatedValue = Math.random() * 10; // 0-10mm
          break;
        case 'maxWindSpeed':
        case 'avgWindSpeed':
          simulatedValue = Math.random() * 30; // 0-30 km/h
          break;
        default:
          simulatedValue = Math.random() * 100;
      }
    }
    
    return Number(simulatedValue.toFixed(1));
  };

  // Function to handle redirection to subscription page
  const handleUpgradeClick = () => {
    router.push('/dashboard/settings?tab=subscription');
  };

  return (
    <div>
      {showHelpModal ? (
        // Help Modal
        <div className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white  rounded-lg w-full max-w-3xl relative max-h-[90vh] flex flex-col">
            <div className="flex-none p-4 border-b ">
              <div className="flex items-center">
                <button 
                  onClick={() => setShowHelpModal(false)}
                  className="mr-4 flex items-center text-blue-600 hover:text-blue-800  "
                >
                  <FiArrowLeft className="mr-2" />
                  {t('helpModal.backButton')}
                </button>
                <div className="mr-4 bg-blue-100  p-3 rounded-full">
                  <FiInfo size={24} className="text-blue-600 " />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900 ">
                  {t('helpModal.title')}
                </h1>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 md:p-6">
              <div className="space-y-6">
                <p className="text-lg font-medium text-gray-700 ">
                  {t('helpModal.introduction')}
                </p>
                
                <div>
                  <h2 className="text-xl font-semibold mb-3 text-gray-800 ">
                    {t('helpModal.emailRecipientsTitle')}
                  </h2>
                  <p className="text-gray-600  mb-4">
                    {t('helpModal.emailRecipientsDescription')}
                  </p>
                </div>

                <div>
                  <h2 className="text-xl font-semibold mb-3 text-gray-800 ">
                    {t('helpModal.alertTypesTitle')}
                  </h2>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 ">{t('helpModal.valueBased.title')}</h3>
                      <p className="text-gray-600 ">
                        {t('helpModal.valueBased.description')}
                      </p>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 ">{t('helpModal.rangeBased.title')}</h3>
                      <p className="text-gray-600 ">
                        {t('helpModal.rangeBased.description')}
                      </p>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 ">{t('helpModal.timeBased.title')}</h3>
                      <p className="text-gray-600 ">
                        {t('helpModal.timeBased.description')}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="text-xl font-semibold mb-3 text-gray-800 ">
                    {t('helpModal.bestPracticesTitle')}
                  </h2>
                  <ul className="list-disc pl-6 space-y-2 text-gray-600 ">
                    <li>{t('helpModal.bestPracticesList.0')}</li>
                    <li>{t('helpModal.bestPracticesList.1')}</li>
                    <li>{t('helpModal.bestPracticesList.2')}</li>
                    <li>{t('helpModal.bestPracticesList.3')}</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Title Section */}
          <div className="p-4 sm:p-6 lg:p-8">
            <div className="mb-6 flex justify-between items-center">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold">{t('pageTitle')}</h1>
                <p className="text-gray-600 ">
                  {t('pageSubtitle')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {!isPaidUser && (
                  <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                    {t('premiumFeature')}
                  </div>
                )}
                <button
                  onClick={() => setShowHelpModal(true)}
                  className="text-blue-600 hover:text-blue-800   flex items-center gap-2"
                >
                  <FiInfo className="text-lg" />
                  <span>{t('needHelp')}</span>
                </button>
              </div>
            </div>

            {/* Premium Feature Alert for Non-paying Users */}
            {!isPaidUser && (
              <div className="bg-white  rounded-lg p-6 shadow mb-6">
                <div className="flex items-center mb-3">
                  <FiAlertCircle className="text-blue-500 mr-2" size={24} />
                  <h3 className="text-lg font-semibold text-gray-900  mb-1">{t('upgrade.title')}</h3>
                </div>
                <p className="text-gray-600  mb-4">
                  {t('upgrade.description')}
                </p>
                <button 
                  className="btn btn-primary"
                  onClick={handleUpgradeClick}
                >
                  {t('upgrade.button')}
                </button>
              </div>
            )}

            {/* Email Recipients Section */}
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold">{t('emailRecipients.title')}</h2>
              </div>
              {isPaidUser ? (
                <>
                  <div className="flex gap-2 mb-4">
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder={t('emailRecipients.placeholder')}
                      className="flex-1 p-2 border rounded"
                    />
                    <button
                      onClick={addEmail}
                      className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
                    >
                      <FiPlus />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {emails.map(email => (
                      <div key={email.id} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                        <div className="flex items-center gap-2">
                          <FiMail className="text-gray-500" />
                          <span>{email.address}</span>
                        </div>
                        <button
                          onClick={() => removeEmail(email.id)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <FiTrash />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="bg-gray-50  p-4 rounded-lg border border-gray-200 ">
                  <p className="text-gray-500  text-center">
                    {t('emailRecipients.emptyState')}
                  </p>
                </div>
              )}
            </div>

            {/* Alerts Section */}
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold">{t('alerts.title')}</h2>
              </div>

              {/* Alert Creation Box */}
              <div className="bg-white  p-6 rounded-lg shadow mb-8">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">{t('alerts.createTitle')}</h3>
                  {isPaidUser ? (
                    <button
                      onClick={() => {
                        if (showAddAlert) {
                          // Reset form when hiding
                          setFormErrors([]);
                        }
                        setShowAddAlert(!showAddAlert);
                      }}
                      className="text-blue-600 hover:text-blue-800   flex items-center gap-2"
                    >
                      <FiPlus className="text-lg" />
                      <span>{showAddAlert ? t('alerts.hideForm') : t('alerts.showForm')}</span>
                    </button>
                  ) : (
                    <div className="text-sm text-gray-500  italic">{t('alerts.availableWithPremium')}</div>
                  )}
                </div>

                {isPaidUser && showAddAlert && (
                  <div className="space-y-4">
                    <div>
                      <label className="block mb-1">{t('alertForm.alertType')}</label>
                      <select
                        value={newAlert.type}
                        onChange={(e) => setNewAlert({ ...newAlert, type: e.target.value as Alert['type'] })}
                        className="w-full p-2 border rounded"
                      >
                        <option value="value">{t('alertForm.valueType')}</option>
                        <option value="range">{t('alertForm.rangeType')}</option>
                        <option value="time">{t('alertForm.timeType')}</option>
                      </select>
                    </div>

                    {/* Station Selection */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700  mb-1">
                        {t('alertForm.selectStation')}
                      </label>
                      <select
                        value={selectedStations[0] || ''}
                        onChange={(e) => {
                          setSelectedStations(e.target.value ? [e.target.value] : []);
                          updateCurrentValue(e.target.value, selectedSensors[0] || '');
                          setNewAlert({ ...newAlert, station: e.target.value });
                        }}
                        className="w-full px-3 py-2 border border-gray-300  rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500  "
                      >
                        <option value="">{t('alertForm.selectAStation')}</option>
                        {stations.map(station => (
                          <option key={station.id} value={station.id}>
                            {station.name} ({station.location})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Sensor Selection */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700  mb-1">
                        {t('alertForm.selectSensor')}
                      </label>
                      <select
                        value={selectedSensors[0] || ''}
                        onChange={(e) => {
                          setSelectedSensors(e.target.value ? [e.target.value] : []);
                          updateCurrentValue(selectedStations[0] || '', e.target.value);
                          setNewAlert({ ...newAlert, sensor: e.target.value });
                        }}
                        className="w-full px-3 py-2 border border-gray-300  rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500  "
                      >
                        <option value="">{t('alertForm.selectASensor')}</option>
                        {sensors.map(sensor => (
                          <option key={sensor.id} value={sensor.id}>
                            {sensor.name} ({sensor.unit})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block mb-1">{t('alertForm.recipients')}</label>
                      <div className="space-y-2">
                        {emails.map(email => (
                          <label key={email.id} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={newAlert.emails?.includes(email.address)}
                              onChange={(e) => {
                                const newEmails = e.target.checked
                                  ? [...(newAlert.emails || []), email.address]
                                  : (newAlert.emails || []).filter(e => e !== email.address);
                                setNewAlert({ ...newAlert, emails: newEmails });
                              }}
                            />
                            {email.address}
                          </label>
                        ))}
                      </div>
                    </div>

                    {newAlert.type === 'value' && (
                      <div className="space-y-2">
                        {selectedStations[0] && selectedSensors[0] && currentSensorValue !== null && (
                          <div className="p-3 bg-blue-50  border border-blue-100  rounded-md mb-3">
                            <div className="flex items-center">
                              <FiInfo className="text-blue-500 mr-2" />
                              <span className="text-sm text-blue-700 ">
                                {t('alertForm.currentValue')}: <strong>{currentSensorValue}</strong> {sensors.find(s => s.id === selectedSensors[0])?.unit}
                              </span>
                            </div>
                          </div>
                        )}
                        <div>
                          <label className="block mb-1">{t('alertForm.value')}</label>
                          <input
                            type="number"
                            value={newAlert.value || ''}
                            onChange={(e) => setNewAlert({ ...newAlert, value: e.target.value ? parseFloat(e.target.value) : 0 })}
                            className="w-full p-2 border rounded"
                          />
                        </div>
                        <div>
                          <label className="block mb-1">{t('alertForm.comparison')}</label>
                          <select
                            value={newAlert.comparison}
                            onChange={(e) => setNewAlert({ ...newAlert, comparison: e.target.value as 'greater' | 'less' })}
                            className="w-full p-2 border rounded"
                          >
                            <option value="greater">{t('alertForm.greaterThan')}</option>
                            <option value="less">{t('alertForm.lessThan')}</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {newAlert.type === 'range' && (
                      <div className="space-y-2">
                        {selectedStations[0] && selectedSensors[0] && currentSensorValue !== null && (
                          <div className="p-3 bg-blue-50  border border-blue-100  rounded-md mb-3">
                            <div className="flex items-center">
                              <FiInfo className="text-blue-500 mr-2" />
                              <span className="text-sm text-blue-700 ">
                                {t('alertForm.currentValue')}: <strong>{currentSensorValue}</strong> {sensors.find(s => s.id === selectedSensors[0])?.unit}
                              </span>
                            </div>
                          </div>
                        )}
                        <div>
                          <label className="block mb-1">{t('alertForm.minimumValue')}</label>
                          <input
                            type="number"
                            value={newAlert.minValue || ''}
                            onChange={(e) => setNewAlert({ ...newAlert, minValue: e.target.value ? parseFloat(e.target.value) : 0 })}
                            className="w-full p-2 border rounded"
                          />
                        </div>
                        <div>
                          <label className="block mb-1">{t('alertForm.maximumValue')}</label>
                          <input
                            type="number"
                            value={newAlert.maxValue || ''}
                            onChange={(e) => setNewAlert({ ...newAlert, maxValue: e.target.value ? parseFloat(e.target.value) : 0 })}
                            className="w-full p-2 border rounded"
                          />
                        </div>
                      </div>
                    )}

                    {newAlert.type === 'time' && (
                      <div>
                        <label className="block mb-1">{t('alertForm.targetTime')}</label>
                        <input
                          type="datetime-local"
                          value={newAlert.targetTime ? new Date(newAlert.targetTime).toISOString().slice(0, 16) : ''}
                          onChange={(e) => setNewAlert({ ...newAlert, targetTime: new Date(e.target.value) })}
                          className="w-full p-2 border rounded"
                        />
                      </div>
                    )}

                    {/* Error Messages */}
                    {formErrors.length > 0 && (
                      <div className="bg-red-50 border border-red-200 text-red-800 rounded-md p-4 mb-4">
                        <div className="flex items-start">
                          <FiAlertCircle className="text-red-600 mt-0.5 mr-2" size={18} />
                          <div>
                            <h4 className="font-medium mb-1">{t('alertForm.errorTitle')}</h4>
                            <ul className="list-disc pl-5 space-y-1 text-sm">
                              {formErrors.map((error, index) => (
                                <li key={index}>{error}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 mt-4">
                      <button
                        onClick={() => {
                          setShowAddAlert(false);
                          setNewAlert({ 
                            name: '',
                            description: '',
                            type: 'value',
                            station: '',
                            sensor: '',
                            condition: '',
                            threshold: 0,
                            value: 0,
                            comparison: 'greater',
                            minValue: 0,
                            maxValue: 0,
                            emails: [],
                            targetTime: new Date(),
                          });
                          setFormErrors([]);
                        }}
                        className="px-4 py-2 border rounded hover:bg-gray-100"
                      >
                        {t('alertForm.cancelButton')}
                      </button>
                      <button
                        onClick={addAlert}
                        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                      >
                        {t('alertForm.addButton')}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {isPaidUser ? (
                alerts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center p-12 bg-gray-50  rounded-lg">
                    <FiBell size={48} className="text-gray-400 mb-4" />
                    <h3 className="text-xl font-medium mb-2">{t('alerts.noAlertsTitle')}</h3>
                    <p className="text-gray-500 max-w-md">
                      {t('alerts.noAlertsDescription')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {alerts.map(alert => {
                      const triggered = isAlertTriggered(alert);
                      const currentValue = getSimulatedSensorValue(alert.station, alert.sensor);
                      const selectedSensor = sensors.find(s => s.id === alert.sensor);
                      
                      return (
                        <div 
                          key={alert.id} 
                          className={`${
                            triggered 
                              ? 'bg-orange-50 border-orange-200  ' 
                              : 'bg-blue-50 border-blue-200  '
                          } p-4 rounded-lg shadow border`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <h3 className="font-bold flex items-center gap-2">
                                <FiBell className={`${triggered ? 'text-orange-500' : 'text-blue-500'}`} />
                                {alert.type === 'value' 
                                  ? t('alertItem.valueAlert') 
                                  : alert.type === 'range' 
                                    ? t('alertItem.rangeAlert') 
                                    : t('alertItem.timeAlert')}
                              </h3>
                              <p className="text-gray-700 ">{t('alertItem.station')}: {
                                stations.find(s => s.id === alert.station)?.name || alert.station
                              }</p>
                              <p className="text-gray-700 ">{t('alertItem.sensor')}: {
                                sensors.find(s => s.id === alert.sensor)?.name || alert.sensor
                              }</p>
                              <p className="text-gray-700 ">{t('alertItem.recipients')}: {alert.emails.join(', ')}</p>
                              {alert.type === 'value' && (
                                <p className="text-gray-700 ">
                                  {t('alertItem.triggerWhen')} {alert.comparison === 'greater' ? '>' : '<'} {alert.value}
                                </p>
                              )}
                              {alert.type === 'range' && (
                                <p className="text-gray-700 ">
                                  {t('alertItem.triggerRange')}: {alert.minValue} - {alert.maxValue}
                                </p>
                              )}
                              {alert.type === 'time' && (
                                <p className="text-gray-700 ">
                                  {t('alertItem.triggerAt')}: {new Date(alert.targetTime!).toLocaleString()}
                                </p>
                              )}
                            </div>
                            
                            <div className="flex items-start gap-4">
                              <div className={`text-right ${
                                triggered ? 'text-orange-700 ' : 'text-blue-700 '
                              }`}>
                                <p className="text-sm font-medium">{t('alertItem.currentValue')}</p>
                                <p className="text-xl font-bold">{currentValue} {selectedSensor?.unit}</p>
                                <p className="text-xs mt-1 font-medium">
                                  {triggered ? t('alertItem.alertTriggered') : t('alertItem.monitoring')}
                                </p>
                              </div>
                              
                              <button
                                onClick={() => removeAlert(alert.id)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <FiTrash />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-10 px-4">
                  <FiBell className="text-blue-500  mb-3" size={48} />
                  <h3 className="text-xl font-medium mb-2">{t('premiumFeature')}</h3>
                  <p className="text-gray-600  mb-5 max-w-md">
                    {t('alerts.premiumDescription')}
                  </p>
                  <button 
                    className="btn btn-primary" 
                    onClick={handleUpgradeClick}
                  >
                    {t('alerts.upgradeButton')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
} 