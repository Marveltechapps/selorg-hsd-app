import {photoApi} from '../src/services/api/photoApi';
import {apiClient} from '../src/services/api/client';
import {readPhotoDataUrl} from '../src/services/camera/readPhotoDataUrl';

jest.mock('../src/services/socket/socketService', () => ({
  socketService: {connect: jest.fn(), reconnect: jest.fn(), disconnect: jest.fn(), on: jest.fn(() => () => {})},
}));

jest.mock('../src/services/camera/readPhotoDataUrl', () => ({
  readPhotoDataUrl: jest.fn(),
}));

jest.mock('../src/services/api/client', () => ({
  apiClient: {
    post: jest.fn(),
    postForm: jest.fn(),
    put: jest.fn(),
  },
}));

const readPhoto = readPhotoDataUrl as jest.Mock;
const post = apiClient.post as jest.Mock;
const postForm = apiClient.postForm as jest.Mock;
const put = apiClient.put as jest.Mock;

const params = {uri: 'file:///bag.jpg', orderId: 'ORD-1', bagId: 'BAG-1'};

describe('HSD photo upload', () => {
  beforeEach(() => {
    readPhoto.mockReset();
    post.mockReset();
    postForm.mockReset();
    put.mockReset();
  });

  it('sends the photo as JSON while the device can read the file', async () => {
    readPhoto.mockResolvedValue('data:image/jpeg;base64,abc');
    post.mockResolvedValue({id: 'ph-1', verified: true});

    await expect(photoApi.uploadAndConfirm(params)).resolves.toMatchObject({
      id: 'ph-1',
      verified: true,
    });

    expect(post).toHaveBeenCalledWith(
      '/photos',
      {orderId: 'ORD-1', bagId: 'BAG-1', dataUrl: 'data:image/jpeg;base64,abc'},
      expect.objectContaining({
        timeoutMs: 60_000,
        headers: {'Idempotency-Key': expect.stringMatching(/^photo-/)},
      }),
    );
    expect(postForm).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('still verifies when the upload was stored but not yet verified', async () => {
    readPhoto.mockResolvedValue('data:image/jpeg;base64,abc');
    post.mockResolvedValue({id: 'ph-2', verified: false});
    put.mockResolvedValue({verified: true});

    await photoApi.uploadAndConfirm(params);

    expect(put).toHaveBeenCalledWith('/photos/ph-2/verify');
  });

  it('reports an oversized photo instead of a network failure', async () => {
    readPhoto.mockResolvedValue(`data:image/jpeg;base64,${'a'.repeat(12_000_000)}`);

    await expect(photoApi.upload(params)).rejects.toMatchObject({
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Photo is too large. Retake it and try again.',
    });
    expect(post).not.toHaveBeenCalled();
    expect(postForm).not.toHaveBeenCalled();
  });

  it('does not hide a server rejection behind a second upload', async () => {
    readPhoto.mockResolvedValue('data:image/jpeg;base64,abc');
    post.mockRejectedValue({status: 400, code: 'PHOTO_REQUIRED', message: 'Please upload a photo'});

    await expect(photoApi.upload(params)).rejects.toMatchObject({
      status: 400,
      code: 'PHOTO_REQUIRED',
    });
    expect(postForm).not.toHaveBeenCalled();
  });

  it('uses multipart when the captured file cannot be read', async () => {
    readPhoto.mockRejectedValue(new Error('Could not read the captured photo'));
    postForm.mockResolvedValue({id: 'ph-4', verified: true});

    await photoApi.upload(params);

    expect(post).not.toHaveBeenCalled();
    expect(postForm).toHaveBeenCalled();
  });

  it('surfaces a dropped JSON upload instead of reporting it as a second network failure', async () => {
    readPhoto.mockResolvedValue('data:image/jpeg;base64,abc');
    post.mockRejectedValue({status: 0, code: 'network', message: 'Network unavailable.'});

    await expect(photoApi.uploadAndConfirm(params)).rejects.toMatchObject({code: 'network'});
    expect(postForm).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
});
