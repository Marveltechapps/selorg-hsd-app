import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {pickActions} from '../store/slices/pickSlice';
import {scannerActions} from '../store/slices/scannerSlice';
import {orderApi, photoApi, itemApi} from '../services/api';
import {mapHhdScanMessage} from '../services/api/mappers';
import type {ApiError} from '../types';

function errorMessage(err: unknown, fallback: string): string {
  const e = err as ApiError;
  return mapHhdScanMessage(e?.code, e?.message || fallback);
}

export function usePickSession() {
  const dispatch = useAppDispatch();
  const pick = useAppSelector(s => s.pick);

  /** ACCEPT & START PICKING — reset the run, keep on flow */
  const accept = useCallback(async (orderId?: string) => {
    const id = orderId || pick.order.id;
    dispatch(pickActions.setError(null));
    dispatch(pickActions.resetRun());
    try {
      const claimed = await orderApi.accept(id);
      if (claimed.order) {
        dispatch(pickActions.setOrder(claimed.order));
        if (claimed.items.length) {
          dispatch(pickActions.setItems(claimed.items));
        }
      }
    } catch (err) {
      const message = errorMessage(err, 'Could not accept this order');
      dispatch(pickActions.setError(message));
      throw new Error(message);
    }
  }, [dispatch, pick.order.id]);

  /** START PICKING → */
  const startPicking = useCallback(async () => {
    dispatch(pickActions.setError(null));
    try {
      await orderApi.setStatus(pick.order.id, 'picking');
      dispatch(pickActions.setOrderStatus('picking'));
      const items = await itemApi.listForOrder(pick.order.id);
      if (items.length) {
        dispatch(pickActions.setItems(items));
      }
    } catch (err) {
      const e = err as ApiError;
      const alreadyPicking =
        e?.code === 'INVALID_TRANSITION' && /picking/i.test(e?.message || '');
      if (alreadyPicking) {
        dispatch(pickActions.setOrderStatus('picking'));
        const items = await itemApi.listForOrder(pick.order.id);
        if (items.length) {
          dispatch(pickActions.setItems(items));
        }
        return;
      }
      const message = errorMessage(err, 'Could not start picking');
      dispatch(pickActions.setError(message));
      throw new Error(message);
    }
  }, [dispatch, pick.order.id]);

  /**
   * Confirm the pick summary before handover.
   * Handover is what marks the order completed.
   */
  const confirmToPhoto = useCallback(async () => {
    dispatch(pickActions.setError(null));
    dispatch(pickActions.clearPhoto());
    const unresolved = pick.items.some(
      item =>
        item.status !== 'scanned' &&
        item.status !== 'not_found' &&
        item.status !== 'substituted' &&
        item.status !== 'completed' &&
        (item.scannedQty ?? 0) < item.qty,
    );
    if (unresolved) {
      const message = 'Scan or resolve every item before handover';
      dispatch(pickActions.setError(message));
      throw new Error(message);
    }
  }, [dispatch, pick.items]);

  const capturePhoto = useCallback((uri: string) => {
    dispatch(pickActions.capturePhoto({uri}));
  }, [dispatch]);

  const retakePhoto = useCallback(() => {
    dispatch(pickActions.clearPhoto());
  }, [dispatch]);

  const verifyPhoto = useCallback(async () => {
    const uri = pick.photoUri;
    if (!uri) {
      throw new Error('Capture a photo first');
    }
    const {id} = await photoApi.upload({
      uri,
      ...(pick.order.bag.code ? {bagId: pick.order.bag.code} : {}),
      orderId: pick.order.id,
    });
    await photoApi.verify(id);
  }, [pick.order.bag.code, pick.order.id, pick.photoUri]);

  /** READY FOR NEXT ORDER */
  const readyForNext = useCallback(() => {
    dispatch(pickActions.resetRun());
    dispatch(scannerActions.resetScanner());
  }, [dispatch]);

  return {
    pick,
    accept,
    startPicking,
    confirmToPhoto,
    capturePhoto,
    retakePhoto,
    verifyPhoto,
    readyForNext,
  };
}
