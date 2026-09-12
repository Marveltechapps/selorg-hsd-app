import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {ScanFeedback, ScannerState} from '../../types';

const initialState: ScannerState = {
  scanning: false,
  // Default to auto-cycle so scan screens advance on success without a tap.
  scanMode: 'auto',
  feedback: null,
  manualOpen: false,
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
    showFeedback(state, action: PayloadAction<ScanFeedback>) {
      state.feedback = action.payload;
      state.scanning = false;
    },
    dismissFeedback(state) {
      state.feedback = null;
    },
    openManual(state) {
      state.manualOpen = true;
      state.manualValue = '';
    },
    closeManual(state) {
      state.manualOpen = false;
    },
    setManualValue(state, action: PayloadAction<string>) {
      // Align with HHD Zod max(128) for barcodeData / itemCode
      state.manualValue = action.payload.toUpperCase().slice(0, 128);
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
