import {config} from '../../config/config';
import {readPhotoDataUrl} from '../camera/readPhotoDataUrl';
import {delay} from '../../mock';
import {apiClient} from './client';
import {createIdempotencyKey} from './mappers';
import type {ApiError} from '../../types';

function fileUri(path: string): string {
  if (path.startsWith('file://') || path.startsWith('content://')) {
    return path;
  }
  return `file://${path}`;
}

/** Express accepts 12 MB JSON. Larger than that cannot be a photo upload. */
const MAX_JSON_PHOTO_CHARS = 12_000_000;
const UPLOAD_TIMEOUT_MS = 60_000;

export interface PhotoUploadResult {
  id: string;
  url?: string;
  verified?: boolean;
}

export const photoApi = {
  async upload(params: {
    uri: string;
    bagId?: string;
    orderId: string;
    mimeType?: string;
    idempotencyKey?: string;
  }): Promise<PhotoUploadResult> {
    if (config.USE_MOCK) {
      await delay();
      return {id: `photo-${Date.now()}`, verified: true};
    }
    const idempotencyKey = params.idempotencyKey || createIdempotencyKey('photo');
    const headers = {'Idempotency-Key': idempotencyKey};

    let dataUrl: string | null = null;
    try {
      dataUrl = await readPhotoDataUrl(params.uri);
    } catch {
      dataUrl = null;
    }

    if (dataUrl) {
      if (dataUrl.length > MAX_JSON_PHOTO_CHARS) {
        throw {
          status: 413,
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Photo is too large. Retake it and try again.',
        } as ApiError;
      }
      return apiClient.post<PhotoUploadResult>(
        '/photos',
        {
          orderId: params.orderId,
          ...(params.bagId ? {bagId: params.bagId} : {}),
          dataUrl,
        },
        {headers, timeoutMs: UPLOAD_TIMEOUT_MS},
      );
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
    return apiClient.postForm<PhotoUploadResult>('/photos', form, {
      headers,
      timeoutMs: UPLOAD_TIMEOUT_MS,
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

  /**
   * Upload, then verify only when the server did not already accept the photo.
   * A second call after a successful upload was surfacing a false network error
   * on the photo screen while the header still said online.
   */
  async uploadAndConfirm(params: {
    uri: string;
    bagId?: string;
    orderId: string;
    mimeType?: string;
    idempotencyKey?: string;
  }): Promise<PhotoUploadResult> {
    const uploaded = await this.upload(params);
    if (uploaded?.verified === true) {
      return uploaded;
    }
    if (!uploaded?.id) {
      throw {
        status: 502,
        code: 'bad_response',
        message: 'Photo upload did not return an id.',
      } as ApiError;
    }
    await this.verify(uploaded.id);
    return {...uploaded, verified: true};
  },
};
