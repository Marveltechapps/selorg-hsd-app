/**
 * Environment configuration. In a bare RN app these would come from
 * react-native-config / .env; kept inline here so the project runs with zero
 * native setup. Flip USE_MOCK to false and set API_BASE_URL to go live.
 */
export const config = {
  API_BASE_URL: 'http://localhost:3333/api/v1/hhd',
  WS_URL: 'http://localhost:3333',
  WS_PATH: '/hhd-socket.io',
  USE_MOCK: false,
  REQUEST_TIMEOUT_MS: 15000,
  MOCK_LATENCY_MS: 450,
  HEARTBEAT_INTERVAL_MS: 30000,
} as const;

export type AppConfig = typeof config;
