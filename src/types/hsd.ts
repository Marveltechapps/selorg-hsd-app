export type ScanMode = 'tap' | 'auto';

export type ScanKind = 'success' | 'error' | 'duplicate' | 'reject' | 'queued';

export type ScanScreen = 'bagScan' | 'pick' | 'rack';

export type ScanScreenKind = 'bag' | 'pick' | 'rack';

export interface ScanFeedback {
  kind: ScanKind;
  title: string;
  detail: string;
}

export interface ScannerState {
  /** Decoder armed (auto mode keeps this on while a scan screen is focused). */
  scanning: boolean;
  /** A scanned/manual code is being validated by the backend. */
  processing: boolean;
  scanMode: ScanMode;
  feedback: ScanFeedback | null;
  manualOpen: boolean;
  /** Scan step the manual sheet was opened from. */
  manualScreen: ScanScreenKind | null;
  manualValue: string;
  /** Operator intent; the camera only lights the torch when it is running and has a flash unit. */
  torchOn: boolean;
}
