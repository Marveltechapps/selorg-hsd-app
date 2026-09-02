import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {pickActions} from '../store/slices/pickSlice';
import {scannerActions} from '../store/slices/scannerSlice';
import {orderApi, photoApi, itemApi} from '../services/api';

export function usePickSession() {
  const dispatch = useAppDispatch();
  const pick = useAppSelector(s => s.pick);

  /** ACCEPT & START PICKING — reset the run, keep on flow */
  const accept = useCallback(async () => {
    dispatch(pickActions.resetRun());
    try {
      await orderApi.accept(pick.order.id);
    } catch {
      // non-blocking in mock/offline
    }
  }, [dispatch, pick.order.id]);

  /** START PICKING → */
  const startPicking = useCallback(async () => {
    dispatch(pickActions.resetRun());
    dispatch(pickActions.setOrderStatus('picking'));
    try {
      await orderApi.setStatus(pick.order.id, 'picking');
      await itemApi.listForOrder(pick.order.id);
    } catch {
      // ignore
    }
  }, [dispatch, pick.order.id]);

  /** CONFIRM → BAG PHOTO */
  const confirmToPhoto = useCallback(async () => {
    dispatch(pickActions.clearPhoto());
    try {
      await orderApi.completePick(pick.order.id);
    } catch {
      // ignore
    }
  }, [dispatch, pick.order.id]);

  const capturePhoto = useCallback(() => {
    dispatch(pickActions.capturePhoto());
    photoApi
      .upload({bagId: pick.order.bag.code, orderId: pick.order.id})
      .catch(() => {});
  }, [dispatch, pick.order.bag.code, pick.order.id]);

  const verifyPhoto = useCallback(async () => {
    try {
      const {id} = await photoApi.upload({
        bagId: pick.order.bag.code,
        orderId: pick.order.id,
      });
      await photoApi.verify(id);
    } catch {
      // ignore
    }
  }, [pick.order.bag.code, pick.order.id]);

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
    verifyPhoto,
    readyForNext,
  };
}
