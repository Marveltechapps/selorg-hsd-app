export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ApiError {
  status: number;
  code: string;
  message: string;
}

export type Nullable<T> = T | null;
