import {palette, feedbackStyles} from '../../theme';
import type {RootState} from '../index';

/** Mirrors the scanner-band branch of renderVals(). */
export const selectScannerBand = (s: RootState) => {
  const d = s.device;
  const sc = s.scanner;
  if (!d.scannerAvailable) {
    return {
      label: 'SCANNER UNAVAILABLE',
      bg: palette.dangerTint12,
      color: palette.danger,
    };
  }
  if (sc.scanning) {
    return {label: 'SCANNING…', bg: palette.greenTint12, color: palette.green700};
  }
  return {label: 'SCANNER READY', bg: palette.accentTint12, color: palette.accent};
};

export const selectModeLabel = (s: RootState) =>
  s.scanner.scanMode === 'auto' ? 'AUTO' : 'TAP';

export const selectFeedbackStyle = (s: RootState) => {
  const fb = s.scanner.feedback;
  return fb ? feedbackStyles[fb.kind] : feedbackStyles.success;
};
