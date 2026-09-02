import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

export const photoApi = {
  async upload(params: {uri?: string; bagId: string; orderId: string}): Promise<{id: string}> {
    if (config.USE_MOCK) {
      await delay();
      return {id: `photo-${Date.now()}`};
    }
    // Real impl would send multipart/form-data with the captured file.
    return apiClient.post('/photos', params);
  },

  async verify(photoId: string): Promise<{verified: true}> {
    if (config.USE_MOCK) {
      await delay(150);
      return {verified: true};
    }
    return apiClient.put(`/photos/${photoId}/verify`);
  },
};
