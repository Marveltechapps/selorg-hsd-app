import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface SimSliceState {
  panelOpen: boolean;
}

const initialState: SimSliceState = {panelOpen: false};

const simSlice = createSlice({
  name: 'sim',
  initialState,
  reducers: {
    setPanelOpen(state, action: PayloadAction<boolean>) {
      state.panelOpen = action.payload;
    },
    togglePanel(state) {
      state.panelOpen = !state.panelOpen;
    },
  },
});

export const simActions = simSlice.actions;
export default simSlice.reducer;
