import {config} from '../config/config';

export const delay = (ms: number = config.MOCK_LATENCY_MS): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, ms));
