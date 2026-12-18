import {apiClient} from '../src/services/api/client';

jest.mock('../src/services/socket/socketService', () => ({
  socketService: {
    connect: jest.fn(),
    disconnect: jest.fn(),
    reconnect: jest.fn(),
    on: jest.fn(() => () => {}),
  },
}));

const fetchMock = jest.fn();

function jsonResponse(status: number, body: unknown, ok = status < 400) {
  return {
    ok,
    status,
    text: () => Promise.resolve(JSON.stringify(body)),
  };
}

describe('HSD API client network classification', () => {
  beforeAll(() => {
    (globalThis as {fetch: typeof fetch}).fetch = fetchMock as unknown as typeof fetch;
  });

  beforeEach(() => {
    fetchMock.mockReset();
  });

  it('keeps a real dropped connection as Network unavailable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(apiClient.get('/orders/current')).rejects.toMatchObject({
      status: 0,
      code: 'network',
      message: 'Network unavailable.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not label an HTTP error as a network failure', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        success: false,
        message: 'Please upload a photo or provide dataUrl/base64',
        error: {appCode: 'PHOTO_REQUIRED', message: 'Please upload a photo or provide dataUrl/base64'},
      }),
    );
    await expect(apiClient.post('/photos', {orderId: 'ORD-1'})).rejects.toMatchObject({
      status: 400,
      code: 'PHOTO_REQUIRED',
      message: 'Please upload a photo or provide dataUrl/base64',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not label a non-JSON server page as Network unavailable', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      text: () => Promise.resolve('<html>bad gateway</html>'),
    });
    await expect(apiClient.get('/dashboard')).rejects.toMatchObject({
      status: 502,
      code: 'bad_response',
      message: 'Request failed (502)',
    });
  });

  it('does not label a local TypeError as Network unavailable', async () => {
    fetchMock.mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'id')"));
    await expect(apiClient.get('/devices/current')).rejects.toMatchObject({
      status: 0,
      code: 'client',
      message: "Cannot read properties of undefined (reading 'id')",
    });
  });
});
