import React, {useEffect} from 'react';
import NetInfo from '@react-native-community/netinfo';
import {useAuth} from '../hooks';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {deviceActions} from '../store/slices/deviceSlice';
import {scannerActions} from '../store/slices/scannerSlice';
import {storageService} from '../services/storage/storageService';
import {STORAGE_KEYS} from '../constants/config';
import {deviceApi} from '../services/api';
import {loadPendingScans, replayPendingScans} from '../services/scan/offlineQueue';
import {config} from '../config/config';

/** Runs launch-time bootstrap + heartbeat + network/offline replay. Renders nothing. */
export const AppInit: React.FC = () => {
  const dispatch = useAppDispatch();
  const {bootstrap} = useAuth();
  const authed = useAppSelector(s => s.auth.status === 'authenticated');
  const deviceId = useAppSelector(s => s.auth.operator?.deviceId);
  const battery = useAppSelector(s => s.device.battery);

  useEffect(() => {
    bootstrap();
    storageService.getItem<'auto' | 'tap'>(STORAGE_KEYS.scanMode).then(mode => {
      if (mode === 'auto' || mode === 'tap') {
        dispatch(scannerActions.setScanMode(mode));
      }
    });
  }, [bootstrap, dispatch]);

  useEffect(() => {
    let cancelled = false;
    loadPendingScans().then(rows => {
      if (!cancelled) {
        dispatch(deviceActions.setPendingCount(rows.length));
      }
    });
    const unsub = NetInfo.addEventListener(state => {
      const online = Boolean(state.isConnected) && state.isInternetReachable !== false;
      dispatch(deviceActions.setNetwork(online ? 'online' : 'offline'));
      if (!online || !authed) {
        return;
      }
      dispatch(deviceActions.syncStart());
      replayPendingScans()
        .then(({remaining}) => {
          dispatch(deviceActions.setPendingCount(remaining));
          dispatch(deviceActions.setSyncing(false));
          if (remaining === 0) {
            dispatch(deviceActions.syncDone());
          }
        })
        .catch(() => {
          dispatch(deviceActions.setSyncing(false));
        });
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authed, dispatch]);

  useEffect(() => {
    if (!authed) {
      return;
    }
    const sendHeartbeat = () => {
      deviceApi
        .heartbeat({
          deviceId: deviceId && deviceId !== 'N/A' ? deviceId : undefined,
          batteryLevel: battery,
        })
        .catch(() => {});
    };
    sendHeartbeat();
    const iv = setInterval(sendHeartbeat, config.HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(iv);
  }, [authed, deviceId, battery]);

  return null;
};
