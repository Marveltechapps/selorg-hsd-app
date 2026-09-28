import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';
import {mapAvailability} from './mappers';
import type {PickerAvailability} from '../../types';

const MOCK_AVAILABILITY: PickerAvailability = {
  eligible: true,
  code: null,
  message: null,
  isOnline: true,
  onBreak: false,
  activeShift: null,
  startableShift: null,
};

async function post(path: string): Promise<PickerAvailability> {
  if (config.USE_MOCK) {
    await delay();
    return MOCK_AVAILABILITY;
  }
  const payload = await apiClient.post<Record<string, unknown>>(path, {}, {retry: false});
  return mapAvailability(payload) ?? MOCK_AVAILABILITY;
}

/** Whether the backend will assign orders to this Picker, and the shift controls behind it. */
export const availabilityApi = {
  async get(): Promise<PickerAvailability | null> {
    if (config.USE_MOCK) {
      await delay();
      return MOCK_AVAILABILITY;
    }
    return mapAvailability(await apiClient.get<Record<string, unknown>>('/availability'));
  },

  startShift: () => post('/availability/shift/start'),

  endShift: () => post('/availability/shift/end'),
};
