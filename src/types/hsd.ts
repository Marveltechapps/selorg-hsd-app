export type ScanMode = 'tap' | 'auto';

export type ScanKind = 'success' | 'error' | 'duplicate' | 'reject' | 'queued';

export type ScanScreen = 'bagScan' | 'pick' | 'rack';

export interface ScanFeedback {
  kind: ScanKind;
  title: string;
  detail: string;
}

export interface ScannerState {
  scanning: boolean;
  scanMode: ScanMode;
  feedback: ScanFeedback | null;
  manualOpen: boolean;
  manualValue: string;
  torchOn: boolean;
}
