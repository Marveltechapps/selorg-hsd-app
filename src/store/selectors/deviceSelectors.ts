import {createSelector} from '@reduxjs/toolkit';
import {palette} from '../../theme';
import type {RootState} from '../index';

const selectDevice = (s: RootState) => s.device;

/** Mirrors the status-chip branch of renderVals() in the prototype. */
export const selectSyncChip = createSelector([selectDevice], d => {
  if (d.syncing) {
    return {label: 'SYNCING…', bg: 'rgba(59,130,246,0.2)', color: palette.infoSoft};
  }
  if (d.syncFailed) {
    return {label: 'SYNC FAILED', bg: 'rgba(239,68,68,0.2)', color: palette.dangerSofter};
  }
  if (d.pendingSync > 0) {
    return {
      label: `${d.pendingSync} PENDING`,
      bg: 'rgba(245,158,11,0.2)',
      color: palette.warningSoft,
    };
  }
  return {label: 'SYNCED', bg: 'rgba(72,187,120,0.2)', color: palette.accentSoft};
});

export const selectNetChip = createSelector([selectDevice], d => {
  const online = d.network === 'online';
  return {
    label: online ? 'ONLINE' : 'OFFLINE',
    color: online ? palette.accentSoft : palette.dangerSofter,
    bg: online ? 'rgba(72,187,120,0.2)' : 'rgba(239,68,68,0.2)',
  };
});

export const selectBatteryColor = (s: RootState) =>
  s.device.batteryLow ? palette.dangerSoft : palette.slate400;

export const selectBatteryLabel = (s: RootState) => `🔋${s.device.battery}%`;

export const selectShowOfflineBanner = (s: RootState) =>
  s.device.network === 'offline' && s.auth.status === 'authenticated';

export const selectIsOffline = (s: RootState) => s.device.network === 'offline';
