import {useEffect} from 'react';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {useAppSelector} from '../store/hooks';
import {resetToMainTabs} from '../navigation/navigationRef';
import type {MainStackParamList} from '../types';

type OrderFlowRoute = Exclude<
  keyof MainStackParamList,
  'MainTabs' | 'ProfileEdit' | 'Notifications' | 'Settings'
>;

/**
 * Ensures Redux has an active order while on an order-flow screen.
 * If the route carries orderId and Redux is empty/mismatched after hydrate
 * races, fall back to Home rather than rendering a blank pick UI.
 */
export function useRequireActiveOrder(routeName: OrderFlowRoute): string {
  const route = useRoute<RouteProp<MainStackParamList, typeof routeName>>();
  const orderId = useAppSelector(s => s.pick.order.id);
  const paramId =
    route.params && 'orderId' in route.params ? route.params.orderId : undefined;

  useEffect(() => {
    if (!orderId) {
      resetToMainTabs();
      return;
    }
    if (paramId && paramId !== orderId) {
      // Prefer Redux (source of truth after Home hydrate); still keep user in flow.
      return;
    }
  }, [orderId, paramId]);

  return orderId;
}
