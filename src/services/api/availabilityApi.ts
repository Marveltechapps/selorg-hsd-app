import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';
import {mapAvailability} from './mappers';
import {readShiftLocation} from '../location/shiftLocation';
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

async function post(path: string, body: Record<string, unknown> = {}): Promise<PickerAvailability> {
  if (config.USE_MOCK) {
    await delay();
    return MOCK_AVAILABILITY;
  }
  const payload = await apiClient.post<Record<string, unknown>>(path, body, {retry: false});
  // Never assume a state the server didn't report: re-read it, and fail if it is still unknown.
  const availability = mapAvailability(payload) ?? (await availabilityApi.get());
  if (!availability) {
    throw new Error('Could not confirm your shift status. Please refresh.');
  }
  return availability;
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

  startShift: async () => {
    if (config.USE_MOCK) {
      return post('/availability/shift/start');
    }
    const location = await readShiftLocation();
    return post('/availability/shift/start', {
      latitude: location.latitude,
      longitude: location.longitude,
      mocked: location.mocked,
    });
  },

  endShift: () => post('/availability/shift/end'),
};
