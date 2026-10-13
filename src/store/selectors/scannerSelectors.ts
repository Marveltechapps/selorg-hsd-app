import {createSelector} from '@reduxjs/toolkit';
import {palette, feedbackStyles} from '../../theme';
import type {RootState} from '../index';

const selectScannerAvailable = (s: RootState) => s.device.scannerAvailable;
const selectScanning = (s: RootState) => s.scanner.scanning;

/** Mirrors the scanner-band branch of renderVals(). */
export const selectScannerBand = createSelector(
  [selectScannerAvailable, selectScanning],
  (scannerAvailable, scanning) => {
  if (!scannerAvailable) {
    return {
      label: 'SCANNER UNAVAILABLE',
      bg: palette.dangerTint12,
      color: palette.danger,
    };
  }
  if (scanning) {
    return {label: 'SCANNING…', bg: palette.greenTint12, color: palette.primaryText};
  }
  return {label: 'SCANNER READY', bg: palette.accentTint12, color: palette.accent};
  },
);

export const selectModeLabel = (s: RootState) =>
  s.scanner.scanMode === 'auto' ? 'AUTO' : 'TAP';

export const selectFeedbackStyle = (s: RootState) => {
  const fb = s.scanner.feedback;
  return fb ? feedbackStyles[fb.kind] : feedbackStyles.success;
};
