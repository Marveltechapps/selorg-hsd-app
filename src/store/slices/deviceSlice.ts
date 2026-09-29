import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {DeviceState} from '../../types';

const initialState: DeviceState = {
  network: 'online',
  pendingSync: 0,
  syncing: false,
  syncFailed: false,
  battery: 82,
  batteryLow: false,
  scannerAvailable: true,
  sessionExpired: false,
  sessionEndReason: null,
};

const deviceSlice = createSlice({
  name: 'device',
  initialState,
  reducers: {
    setNetwork(state, action: PayloadAction<DeviceState['network']>) {
      state.network = action.payload;
    },
    setNetworkOffline(state) {
      state.network = 'offline';
    },
    toggleNetwork(state) {
      state.network = state.network === 'online' ? 'offline' : 'online';
    },
    addPending(state) {
      state.pendingSync += 1;
      state.syncFailed = false;
    },
    incrementPending(state) {
      state.pendingSync += 1;
    },
    setPendingCount(state, action: PayloadAction<number>) {
      state.pendingSync = Math.max(0, action.payload);
      if (state.pendingSync === 0) {
        state.syncFailed = false;
      }
    },
    syncStart(state) {
      state.syncing = true;
      state.syncFailed = false;
    },
    setSyncing(state, action: PayloadAction<boolean>) {
      state.syncing = action.payload;
    },
    syncDone(state) {
      state.syncing = false;
      state.pendingSync = 0;
      state.syncFailed = false;
    },
    failSync(state) {
      state.syncing = false;
      state.syncFailed = true;
      state.pendingSync = state.pendingSync || 3;
    },
    toggleLowBattery(state) {
      state.batteryLow = !state.batteryLow;
      state.battery = state.batteryLow ? 9 : 82;
    },
    toggleScanner(state) {
      state.scannerAvailable = !state.scannerAvailable;
    },
    expireSession(state, action: PayloadAction<string | undefined>) {
      state.sessionExpired = true;
      state.sessionEndReason = action.payload ?? null;
    },
    clearExpiredSession(state) {
      state.sessionExpired = false;
      state.sessionEndReason = null;
    },
    resetDevice() {
      return {...initialState};
    },
  },
});

export const deviceActions = deviceSlice.actions;
export default deviceSlice.reducer;
