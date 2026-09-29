import {configureStore} from '@reduxjs/toolkit';
import auth from './slices/authSlice';
import device from './slices/deviceSlice';
import pick from './slices/pickSlice';
import scanner from './slices/scannerSlice';
import sim from './slices/simSlice';

export const store = configureStore({
  reducer: {auth, device, pick, scanner, sim},
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
