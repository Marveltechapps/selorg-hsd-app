import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {ScanFeedback, ScannerState, ScanScreenKind} from '../../types';
import {MANUAL_CODE_MAX_LENGTH} from '../../utils/validators';

const initialState: ScannerState = {
  scanning: false,
  processing: false,
  // Default to auto-cycle so scan screens advance on success without a tap.
  scanMode: 'auto',
  feedback: null,
  manualOpen: false,
  manualScreen: null,
  manualValue: '',
  torchOn: false,
};

const scannerSlice = createSlice({
  name: 'scanner',
  initialState,
  reducers: {
    setScanMode(state, action: PayloadAction<ScannerState['scanMode']>) {
      state.scanMode = action.payload;
    },
    scanStart(state) {
      state.scanning = true;
    },
    scanStop(state) {
      state.scanning = false;
    },
    setProcessing(state, action: PayloadAction<boolean>) {
      state.processing = action.payload;
    },
    showFeedback(state, action: PayloadAction<ScanFeedback>) {
      state.feedback = action.payload;
      state.scanning = false;
    },
    dismissFeedback(state) {
      state.feedback = null;
    },
    openManual(state, action: PayloadAction<ScanScreenKind>) {
      state.manualOpen = true;
      state.manualScreen = action.payload;
      state.manualValue = '';
    },
    closeManual(state) {
      state.manualOpen = false;
      state.manualScreen = null;
    },
    setManualValue(state, action: PayloadAction<string>) {
      // Case is preserved: rack QR payloads carry a mixed-case rider name.
      // Per-step normalisation happens in scanRunner for camera and manual alike.
      state.manualValue = action.payload.slice(0, MANUAL_CODE_MAX_LENGTH);
    },
    toggleTorch(state) {
      state.torchOn = !state.torchOn;
    },
    setTorch(state, action: PayloadAction<boolean>) {
      state.torchOn = action.payload;
    },
    resetScanner() {
      return {...initialState};
    },
  },
});

export const scannerActions = scannerSlice.actions;
export default scannerSlice.reducer;
