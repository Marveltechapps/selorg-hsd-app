import {useCallback, useEffect} from 'react';
import {useStore} from 'react-redux';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import type {RootState} from '../store';
import {scannerActions} from '../store/slices/scannerSlice';
import {pickActions} from '../store/slices/pickSlice';
import {simActions} from '../store/slices/simSlice';
import {useDeviceStatus} from './useDeviceStatus';
import {scanRunner, routeToScanKind} from '../services/scan/scanRunner';
import {navigate, resetToMainTabs, resetToMainScreen, navigationRef} from '../navigation/navigationRef';
import type {ScanKind, ScanMode} from '../types';

export function useSimulator() {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const panelOpen = useAppSelector(s => s.sim.panelOpen);
  const scanMode = useAppSelector(s => s.scanner.scanMode);
  const deviceStatus = useDeviceStatus();

  useEffect(() => {
    scanRunner.bind({
      dispatch,
      getState: store.getState,
      navigate: (name, params) => navigate(name, params),
    });
  }, [dispatch, store]);

  const currentScanKind = useCallback(
    () =>
      routeToScanKind(
        navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined,
      ),
    [],
  );

  const simScan = useCallback(
    (kind: ScanKind) => scanRunner.run(kind, currentScanKind()),
    [currentScanKind],
  );

  const setScanMode = useCallback(
    (mode: ScanMode) => dispatch(scannerActions.setScanMode(mode)),
    [dispatch],
  );

  const orderParams = useCallback(() => {
    const orderId = store.getState().pick.order.id;
    return orderId ? {orderId} : undefined;
  }, [store]);

  const jumpHome = useCallback(() => resetToMainTabs(), []);
  const jumpBag = useCallback(
    () => resetToMainScreen('BagScan', orderParams()),
    [orderParams],
  );
  const jumpPick = useCallback(() => {
    dispatch(pickActions.resetRun());
    resetToMainScreen('ActivePick', orderParams());
  }, [dispatch, orderParams]);
  const jumpRack = useCallback(
    () => resetToMainScreen('RackScan', orderParams()),
    [orderParams],
  );

  const togglePanel = useCallback(() => dispatch(simActions.togglePanel()), [dispatch]);
  const closePanel = useCallback(() => dispatch(simActions.setPanelOpen(false)), [dispatch]);

  return {
    panelOpen,
    scanMode,
    togglePanel,
    closePanel,
    simScan,
    setScanMode,
    jumpHome,
    jumpBag,
    jumpPick,
    jumpRack,
    ...deviceStatus,
  };
}
