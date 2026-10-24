import {config} from '../../config/config';
import {apiClient} from './client';
import {delay} from '../../mock';

function fileUri(path: string): string {
  if (path.startsWith('file://') || path.startsWith('content://')) {
    return path;
  }
  return `file://${path}`;
}

export const photoApi = {
  async upload(params: {
    uri: string;
    bagId?: string;
    orderId: string;
    mimeType?: string;
    idempotencyKey?: string;
  }): Promise<{id: string; url?: string; verified?: boolean}> {
    if (config.USE_MOCK) {
      await delay();
      return {id: `photo-${Date.now()}`};
    }
    const form = new FormData();
    form.append('orderId', params.orderId);
    if (params.bagId) {
      form.append('bagId', params.bagId);
    }
    form.append('photo', {
      uri: fileUri(params.uri),
      name: 'bag-photo.jpg',
      type: params.mimeType || 'image/jpeg',
    } as unknown as Blob);
    return apiClient.postForm('/photos', form, {
      headers: params.idempotencyKey ? {'Idempotency-Key': params.idempotencyKey} : undefined,
      retry: false,
    });
  },

  async verify(photoId: string): Promise<{verified: true}> {
    if (config.USE_MOCK) {
      await delay(150);
      return {verified: true};
    }
    return apiClient.put(`/photos/${photoId}/verify`);
  },
};
