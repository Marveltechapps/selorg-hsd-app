/**
 * Read a captured photo as a data URL without going through multipart.
 * Android's fetch FormData upload reports "Network request failed" for a
 * file the camera just wrote, even when the device is online.
 */
export function readPhotoDataUrl(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Could not read the captured photo'));
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const blob = xhr.response as Blob | null;
      if (!blob) {
        fail();
        return;
      }
      const reader = new FileReader();
      reader.onerror = fail;
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result.startsWith('data:')) {
          fail();
          return;
        }
        resolve(result);
      };
      reader.readAsDataURL(blob);
    };
    xhr.onerror = fail;
    xhr.responseType = 'blob';
    xhr.open('GET', uri);
    xhr.send();
  });
}
