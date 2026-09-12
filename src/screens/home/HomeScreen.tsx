import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {PrimaryButton} from '../../components/buttons';
import {OperatorCard, OrderAssignedCard} from '../../components/cards';
import {EmptyState} from '../../components/feedback';
import {usePickSession} from '../../hooks';
import {useProfile} from '../../hooks/useProfile';
import {dashboardApi} from '../../services/api/dashboardApi';
import {orderApi} from '../../services/api/orderApi';
import {socketService} from '../../services/socket/socketService';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {pickActions} from '../../store/slices/pickSlice';
import {CURRENT_ORDER_POLL_MS} from '../../constants/config';
import {config} from '../../config/config';
import {palette} from '../../theme';
import {resolveResumePickRoute} from '../../navigation/resumePickRoute';
import type {HsdOrder, MainStackParamList, Operator} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const {operator} = useProfile();
  const {accept} = usePickSession();
  const pickError = useAppSelector(s => s.pick.error);
  const pickComplete = useAppSelector(s => s.pick.pickComplete);
  const photoTaken = useAppSelector(s => s.pick.photoTaken);
  const [displayOperator, setDisplayOperator] = useState<Operator>(operator);
  const [activeOrder, setActiveOrder] = useState<HsdOrder | null>(null);
  const [available, setAvailable] = useState<HsdOrder[]>([]);
  const [pollError, setPollError] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    dashboardApi
      .get()
      .then(data => {
        if (cancelled) {
          return;
        }
        const stats = dashboardApi.formatStats(data.statistics);
        setDisplayOperator(prev => ({
          ...prev,
          todayComplete: stats.todayComplete,
          accuracy: stats.accuracy,
          avgTime: stats.avgTime,
          deviceId: data.user.deviceId || prev.deviceId,
          shift: `${data.shift.startTime} — ${data.shift.endTime}`,
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const pollOrders = useCallback(async () => {
    if (inFlight.current || config.USE_MOCK) {
      return;
    }
    inFlight.current = true;
    try {
      const [current, pool] = await Promise.all([
        orderApi.getCurrent(),
        orderApi.listAvailable(),
      ]);
      if (current.order) {
        dispatch(pickActions.setOrder(current.order));
        if (current.items.length) {
          dispatch(pickActions.setItems(current.items));
        }
        setActiveOrder(current.order);
      } else {
        setActiveOrder(null);
      }
      setAvailable(pool.filter(o => o.id !== current.order?.id));
      setPollError(null);
    } catch (e: unknown) {
      const message =
        e && typeof e === 'object' && 'message' in e
          ? String((e as {message?: string}).message)
          : 'Could not refresh orders';
      setPollError(message);
    } finally {
      inFlight.current = false;
    }
  }, [dispatch]);

  useFocusEffect(
    useCallback(() => {
      pollOrders();
      // Fallback only — primary refresh is socket-driven below.
      const iv = setInterval(pollOrders, CURRENT_ORDER_POLL_MS);
      const offAvailable = socketService.on('order:available', () => {
        void pollOrders();
      });
      const offAssigned = socketService.on('assignorder:assigned', () => {
        void pollOrders();
      });
      const offCreated = socketService.on('order.created', () => {
        void pollOrders();
      });
      const offConfirmed = socketService.on('order.confirmed', () => {
        void pollOrders();
      });
      return () => {
        clearInterval(iv);
        offAvailable();
        offAssigned();
        offCreated();
        offConfirmed();
      };
    }, [pollOrders]),
  );

  const continueActive = () => {
    if (!activeOrder) {
      return;
    }
    dispatch(pickActions.setOrder(activeOrder));
    const route = resolveResumePickRoute({
      order: activeOrder,
      pickComplete,
      photoTaken,
    });
    navigation.navigate(route, {orderId: activeOrder.id});
  };

  const acceptAvailable = async (order: HsdOrder) => {
    if (acceptingId) {
      return;
    }
    setAcceptingId(order.id);
    dispatch(pickActions.setError(null));
    try {
      await accept(order.id);
      navigation.navigate('OrderReceived', {orderId: order.id});
    } catch {
      void pollOrders();
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <Screen scroll padded>
      <OperatorCard operator={displayOperator} />
      {pollError ? (
        <View style={styles.pollFail}>
          <AppText size={12} color={palette.danger} align="center">
            {pollError}
          </AppText>
          <PrimaryButton
            label="RETRY"
            onPress={pollOrders}
            disabled={!!acceptingId}
            testID="home-poll-retry"
          />
        </View>
      ) : null}
      {pickError ? (
        <AppText size={12} color={palette.danger} align="center" style={styles.pollError}>
          {pickError}
        </AppText>
      ) : null}

      {activeOrder ? (
        <View style={styles.section}>
          <AppText size={16} weight="800">
            Your order
          </AppText>
          <OrderAssignedCard order={activeOrder} />
          <PrimaryButton
            label="CONTINUE PICKING →"
            onPress={continueActive}
            testID="home-continue-active"
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <AppText size={16} weight="800">
          Available orders
        </AppText>
        {available.length === 0 && !activeOrder ? (
          <EmptyState title={'WAITING FOR\nORDER…'} subtitle="LIVE · Hub pool" live />
        ) : available.length === 0 ? (
          <AppText size={13} color={palette.inkSecondary}>
            No other orders in this hub right now.
          </AppText>
        ) : (
          available.map(order => (
            <View key={order.id} style={styles.availableCard}>
              <OrderAssignedCard order={order} />
              <PrimaryButton
                label={acceptingId === order.id ? 'ACCEPTING…' : `ACCEPT ${order.id}`}
                onPress={() => acceptAvailable(order)}
                disabled={!!acceptingId}
                testID={`home-accept-${order.id}`}
              />
            </View>
          ))
        )}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  section: {marginTop: 18, gap: 12},
  availableCard: {gap: 10},
  pollError: {marginTop: 12},
  pollFail: {marginTop: 12, gap: 8},
});
