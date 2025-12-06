/**
 * BreatheWise Real Sensor Data Service
 * Handles real-time sensor data integration
 */

class SensorService {
  constructor() {
    this.baseUrl = 'api/sensors';
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second
    this.isConnected = false;
    this.subscribers = [];
    this.lastData = {};
    this.dataHistory = {};
    this.updateInterval = null;
  }

  /**
   * Initialize the sensor service
   */
  async initialize() {
    console.log('🔌 Initializing Sensor Service...');
    await this.connect();
    this.startDataUpdates();
  }

  /**
   * Connect to sensor data source
   */
  async connect() {
    try {
      // First, try to get current sensor data
      const response = await this.fetchSensorData();

      if (response.success) {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        console.log('✅ Sensor Service Connected');
        this.notifySubscribers('connected', response.data);
      } else {
        throw new Error(response.message || 'Failed to connect to sensors');
      }
    } catch (error) {
      console.error('❌ Sensor Connection Failed:', error.message);
      this.handleConnectionError();
    }
  }

  /**
   * Fetch current sensor data from API
   */
  async fetchSensorData() {
    try {
      const response = await fetch(`api/getrecentdata.php`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        timeout: 5000
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        message: error.message,
        error: error
      };
    }
  }

  /**
   * Start periodic data updates
   */
  startDataUpdates() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    // Update every 2 seconds for real-time feel
    this.updateInterval = setInterval(async () => {
      if (this.isConnected) {
        await this.updateSensorData();
      }
    }, 2000);
  }

  /**
   * Update sensor data and notify subscribers
   */
  async updateSensorData() {
    try {
      const result = await this.fetchSensorData();

      if (result.success) {
        const sensorData = this.processSensorData(result.data);
        this.lastData = sensorData;
        this.updateDataHistory(sensorData);
        this.notifySubscribers('data', sensorData);
      } else {
        console.warn('⚠️ Sensor data fetch failed:', result.message);
      }
    } catch (error) {
      console.error('❌ Error updating sensor data:', error);
      this.handleConnectionError();
    }
  }

  /**
   * Process raw sensor data
   */
  processSensorData(rawData) {
    const processed = {
      timestamp: Date.now(),
      sensors: {}
    };

    // Process each sensor reading
    if (rawData.sensors) {
      Object.keys(rawData.sensors).forEach(sensorType => {
        const reading = rawData.sensors[sensorType];
        const mappedType = sensorType;
        processed.sensors[mappedType] = {
          value: this.validateReading(mappedType, reading.value),
          unit: reading.unit || this.getDefaultUnit(mappedType),
          status: this.determineStatus(mappedType, reading.value),
          lastUpdate: reading.timestamp || Date.now()
        };
      });
    }

    return processed;
  }

  /**
   * Validate sensor reading
   */
  validateReading(sensorType, value) {
    if (value === null || value === undefined || isNaN(value)) {
      console.warn(`⚠️ Invalid reading for ${sensorType}:`, value);
      return 0;
    }

    // Apply sensor-specific validation
    switch (sensorType) {
      case 'pm25':
      case 'pm1':
      case 'pm10':
        return Math.max(0, parseFloat(value));
      case 'co2':
        return Math.max(0, Math.min(5000, parseFloat(value)));
      case 'voc':
        return Math.max(0, parseFloat(value));
      case 'temperature':
        return parseFloat(value);
      case 'humidity':
        return Math.max(0, Math.min(100, parseFloat(value)));
      default:
        return parseFloat(value);
    }
  }

  /**
   * Get default unit for sensor type
   */
  getDefaultUnit(sensorType) {
    const units = {
      pm25: 'µg/m³',
      pm1: 'µg/m³',
      pm10: 'µg/m³',
      co2: 'ppm',
      voc: 'ppb',
      temperature: '°C',
      humidity: '%'
    };
    return units[sensorType] || 'units';
  }

  /**
   * Determine sensor status based on reading
   */
  determineStatus(sensorType, value) {
    const thresholds = {
      pm25: { good: [0, 12], moderate: [13, 35], poor: [36, 55], severe: [56, 1000] },
      pm1: { good: [0, 12], moderate: [13, 35], poor: [36, 55], severe: [56, 1000] },
      pm10: { good: [0, 54], moderate: [54, 154], poor: [154, 254], severe: [254, 354] },
      co2: { good: [0, 800], moderate: [801, 1200], poor: [1201, 1500], severe: [1501, 5000] },
      voc: { good: [0, 200], moderate: [201, 500], poor: [501, 1000], severe: [1001, 5000] },
      temperature: { good: [18, 24], moderate: [15, 17, 25, 27], poor: [10, 14, 28, 32], severe: [-10, 9, 33, 40] },
      humidity: { good: [40, 60], moderate: [30, 39, 61, 70], poor: [20, 29, 71, 80], severe: [0, 19, 81, 100] }
    };

    const sensorThresholds = thresholds[sensorType];
    if (!sensorThresholds) return 'unknown';

    // Handle temperature and humidity ranges differently due to multiple ranges
    if (sensorType === 'temperature' || sensorType === 'humidity') {
      const ranges = sensorThresholds;
      if ((value >= ranges.severe[0] && value <= ranges.severe[1]) ||
          (value >= ranges.severe[2] && value <= ranges.severe[3])) return 'severe';
      if ((value >= ranges.poor[0] && value <= ranges.poor[1]) ||
          (value >= ranges.poor[2] && value <= ranges.poor[3])) return 'poor';
      if ((value >= ranges.moderate[0] && value <= ranges.moderate[1]) ||
          (value >= ranges.moderate[2] && value <= ranges.moderate[3])) return 'moderate';
      if (value >= ranges.good[0] && value <= ranges.good[1]) return 'good';
      return 'severe'; // Default to severe for out of range values
    }

    // Standard range checking for other sensors
    if (value >= sensorThresholds.severe[0]) return 'severe';
    if (value >= sensorThresholds.poor[0]) return 'poor';
    if (value >= sensorThresholds.moderate[0]) return 'moderate';
    return 'good';
  }

  /**
   * Update data history for charts
   */
  updateDataHistory(newData) {
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    Object.keys(newData.sensors).forEach(sensorType => {
      if (!this.dataHistory[sensorType]) {
        this.dataHistory[sensorType] = { labels: [], values: [] };
      }

      const history = this.dataHistory[sensorType];
      history.labels.push(timestamp);
      history.values.push(newData.sensors[sensorType].value);

      // Keep only last 12 data points
      if (history.labels.length > 12) {
        history.labels.shift();
        history.values.shift();
      }
    });
  }

  /**
   * Handle connection errors
   */
  handleConnectionError() {
    this.isConnected = false;
      this.reconnectAttempts++;

    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      console.log(`🔄 Reconnecting... Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);

      setTimeout(() => {
        this.connect();
      }, this.reconnectDelay);

      // Exponential backoff
      this.reconnectDelay *= 2;
    } else {
      console.error('❌ Max reconnection attempts reached. Service disconnected.');
      this.notifySubscribers('disconnected', { error: 'Max reconnection attempts reached' });
    }
  }

  /**
   * Subscribe to sensor data updates
   */
  subscribe(callback) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter(sub => sub !== callback);
    };
  }

  /**
   * Notify all subscribers
   */
  notifySubscribers(event, data) {
    this.subscribers.forEach(callback => {
      try {
        callback(event, data);
      } catch (error) {
        console.error('❌ Error notifying subscriber:', error);
      }
    });
  }

  /**
   * Get current sensor data
   */
  getCurrentData() {
    return this.lastData;
  }

  /**
   * Get data history for charts
   */
  getDataHistory(sensorType) {
    return this.dataHistory[sensorType] || { labels: [], values: [] };
  }

  /**
   * Get connection status
   */
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      maxAttempts: this.maxReconnectAttempts
    };
  }

  /**
   * Manually trigger data update
   */
  async refreshData() {
    await this.updateSensorData();
  }

  /**
   * Clean up resources
   */
  destroy() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    if (this.offlineInterval) {
      clearInterval(this.offlineInterval);
    }
    this.subscribers = [];
  }
}

// Create global sensor service instance
window.SensorService = new SensorService();
