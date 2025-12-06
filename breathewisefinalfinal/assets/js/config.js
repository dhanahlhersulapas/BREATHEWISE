window.CONFIG = {
  DISABLE_READINGS: true,        // When true, the UI stays static (no data fetching or mock updates)
  USE_MOCK_DATA: true,           // Set to false to use your backend API/WebSocket
  API_BASE_URL: 'https://breathewise.xyz/api', // Replace with your API
  WS_URL: 'wss://breathewise.xyz/ws',          // Replace with your WebSocket endpoint
  POLL_INTERVAL_MS: 3000,        // Fallback AJAX polling interval
  DEVICE_ID: 'BW-001',
  MAX_POINTS: 500                // Max points kept per sensor in chart buffers
};