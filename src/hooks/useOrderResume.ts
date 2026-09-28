import {useCallback} from 'react';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useAppDispatch} from '../store/hooks';
import {pickActions} from '../store/slices/pickSlice';
import {orderApi} from '../services/api/orderApi';
import {resolveResumePickRoute} from '../navigation/resumePickRoute';
import type {MainStackParamList} from '../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/**
 * Re-enter an assigned order exactly where the backend says it is: loads the
 * order and its lines, restores scan progress, and opens the screen for the
 * persisted step. Nothing is taken from local state, so it survives restarts.
 */
export function useOrderResume() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();

  return useCallback(
    async (orderId: string) => {
      const {order, items} = await orderApi.get(orderId);
      if (!order) {
        throw new Error('This order is no longer assigned to you.');
      }
      dispatch(pickActions.setOrder(order));
      dispatch(pickActions.restoreItems(items));
      const route = resolveResumePickRoute({
        order,
        pickComplete: items.length > 0 && items.every(i => i.status !== 'pending'),
        photoTaken: false,
      });
      navigation.navigate(route, {orderId: order.id});
    },
    [dispatch, navigation],
  );
}
