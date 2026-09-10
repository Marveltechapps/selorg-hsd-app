import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {HsdOrder, HsdOrderStatus, PickItem} from '../../types';
import {mockItems, mockOrder, mockTotalUnits} from '../../mock';
import {config} from '../../config/config';

interface PickSliceState {
  order: HsdOrder;
  items: PickItem[];
  totalUnits: number;
  itemIndex: number;
  scannedCount: number;
  scannedUnits: number;
  photoTaken: boolean;
  photoUri: string | null;
  pickComplete: boolean;
  loading: boolean;
  error: string | null;
}

const emptyOrder: HsdOrder = {
  id: '',
  assignedAt: '',
  priority: 'normal',
  units: 0,
  lines: 0,
  zone: '',
  slaLabel: '',
  recommendedBag: '',
  status: 'pending',
  bag: {code: '', size: ''},
  rack: {code: '', slot: '', rider: ''},
};

const freshCounters = {
  itemIndex: 0,
  scannedCount: 0,
  scannedUnits: 0,
  photoTaken: false,
  photoUri: null as string | null,
  pickComplete: false,
};

const initialState: PickSliceState = {
  order: config.USE_MOCK ? mockOrder : emptyOrder,
  items: config.USE_MOCK ? mockItems.map(i => ({...i})) : [],
  totalUnits: config.USE_MOCK ? mockTotalUnits : 0,
  ...freshCounters,
  loading: false,
  error: null,
};

const pickSlice = createSlice({
  name: 'pick',
  initialState,
  reducers: {
    setOrder(state, action: PayloadAction<HsdOrder>) {
      state.order = action.payload;
      state.error = null;
    },
    setItems(state, action: PayloadAction<PickItem[]>) {
      state.items = action.payload.map(i => ({...i, status: 'pending'}));
      state.totalUnits = action.payload.reduce((a, b) => a + b.qty, 0);
    },
    setOrderStatus(state, action: PayloadAction<HsdOrderStatus>) {
      state.order.status = action.payload;
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
      state.loading = false;
    },
    /** ACCEPT & START PICKING / START PICKING / sim jump — reset the run */
    resetRun(state) {
      Object.assign(state, freshCounters);
      state.error = null;
      state.items = state.items.map(i => ({...i, status: 'pending'}));
    },
    registerScan(state) {
      const item = state.items[state.itemIndex];
      if (!item) {
        return;
      }
      state.scannedCount += 1;
      state.scannedUnits += 1;
      if (state.scannedCount >= item.qty) {
        state.items[state.itemIndex] = {...item, status: 'scanned'};
        if (state.itemIndex >= state.items.length - 1) {
          state.pickComplete = true;
        } else {
          state.itemIndex += 1;
          state.scannedCount = 0;
        }
      }
    },
    markNotFound(state) {
      const item = state.items[state.itemIndex];
      if (!item) {
        return;
      }
      state.items[state.itemIndex] = {...item, status: 'not_found'};
      if (state.itemIndex >= state.items.length - 1) {
        state.pickComplete = true;
      } else {
        state.itemIndex += 1;
        state.scannedCount = 0;
      }
    },
    capturePhoto(state, action: PayloadAction<{uri: string}>) {
      state.photoTaken = true;
      state.photoUri = action.payload.uri;
    },
    clearPhoto(state) {
      state.photoTaken = false;
      state.photoUri = null;
    },
    patchBag(state, action: PayloadAction<{code: string; size: string}>) {
      state.order.bag = action.payload;
    },
    patchRack(state, action: PayloadAction<{code: string; slot: string; rider: string}>) {
      state.order.rack = action.payload;
    },
    setPickTimeSeconds(state, action: PayloadAction<number>) {
      state.order.pickTimeSeconds = action.payload;
    },
  },
});

export const pickActions = pickSlice.actions;
export default pickSlice.reducer;
