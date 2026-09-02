import {createSlice} from '@reduxjs/toolkit';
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
};

const deviceSlice = createSlice({
  name: 'device',
  initialState,
  reducers: {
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
    syncStart(state) {
      state.syncing = true;
      state.syncFailed = false;
    },
    syncDone(state) {
      state.syncing = false;
      state.pendingSync = 0;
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
    expireSession(state) {
      state.sessionExpired = true;
    },
    clearExpiredSession(state) {
      state.sessionExpired = false;
    },
    resetDevice() {
      return {...initialState};
    },
  },
});

export const deviceActions = deviceSlice.actions;
export default deviceSlice.reducer;
