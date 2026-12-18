import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {PrimaryButton, SecondaryButton} from '../../components/buttons';
import {OperatorCard, OrderAssignedCard} from '../../components/cards';
import {EmptyState} from '../../components/feedback';
import {useOrderResume} from '../../hooks';
import {useProfile} from '../../hooks/useProfile';
import {dashboardApi} from '../../services/api/dashboardApi';
import {orderApi} from '../../services/api/orderApi';
import {availabilityApi} from '../../services/api/availabilityApi';
import {mapHhdScanMessage} from '../../services/api/mappers';
import {notifyAssignmentExpired} from '../../services/api/assignmentExpiry';
import {socketService} from '../../services/socket/socketService';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {pickActions} from '../../store/slices/pickSlice';
import {resetToMainTabs} from '../../navigation/navigationRef';
import {CURRENT_ORDER_POLL_MS} from '../../constants/config';
import {config} from '../../config/config';
import {formatClock} from '../../utils/dateUtils';
import {palette, radius} from '../../theme';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import type {ApiError, HsdOrder, MainStackParamList, Operator, OrderQueue} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

/** Order already auto-resumed in this app process, so Home does not keep bouncing back into it. */
let autoResumedOrderId: string | null = null;

const QUEUE_EVENTS = [
  'order:available',
  'assignorder:assigned',
  'order.created',
  'order.confirmed',
  'order.cancelled',
  'assignment:assigned',
  'assignment:expired',
  'assignment:released',
  'assignment:completed',
  'assignment:cancelled',
  'hub:changed',
];

function errorText(e: unknown, fallback: string): string {
  const err = e as ApiError | Error | null;
  const code = err && 'code' in err ? String(err.code ?? '') : undefined;
  return mapHhdScanMessage(code, err?.message || fallback);
}

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const layout = useResponsiveLayout();
  const wide = layout.columns >= 2;
  const dispatch = useAppDispatch();
  const {operator} = useProfile();
  const resume = useOrderResume();
  const pickError = useAppSelector(s => s.pick.error);
  const currentOrderId = useAppSelector(s => s.pick.order.id);
  const [stats, setStats] = useState<Partial<Operator>>({});
  const displayOperator: Operator = {...operator, ...stats};
  const [queue, setQueue] = useState<OrderQueue | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [dismissedExpired, setDismissedExpired] = useState<string[]>([]);
  const inFlight = useRef(false);
  const currentOrderRef = useRef(currentOrderId);
  currentOrderRef.current = currentOrderId;

  useEffect(() => {
    let cancelled = false;
    dashboardApi
      .get()
      .then(data => {
        if (cancelled) {
          return;
        }
        const formatted = dashboardApi.formatStats(data.statistics);
        setStats({
          todayComplete: formatted.todayComplete,
          accuracy: formatted.accuracy,
          avgTime: formatted.avgTime,
          ...(data.user.deviceId ? {deviceId: data.user.deviceId} : {}),
          shift: `${data.shift.startTime} — ${data.shift.endTime}`,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const opening = useRef(false);
  const openOrder = useCallback(
    async (order: Pick<HsdOrder, 'id'>) => {
      if (opening.current) {
        return;
      }
      opening.current = true;
      setOpeningId(order.id);
      try {
        await resume(order.id);
      } catch (e) {
        setPollError(errorText(e, 'Could not open this order'));
      } finally {
        opening.current = false;
        setOpeningId(null);
      }
    },
    [resume],
  );

  const pollQueue = useCallback(async () => {
    if (inFlight.current || config.USE_MOCK) {
      return;
    }
    inFlight.current = true;
    try {
      const next = await orderApi.queue();
      setQueue(next);
      setPollError(null);
      const liveIds = new Set(next.orders.map((order) => order.id));
      if (currentOrderRef.current && !liveIds.has(currentOrderRef.current)) {
        autoResumedOrderId = null;
        dispatch(pickActions.resetPick());
      }
      const inProgress = next.inProgressOrderId;
      if (inProgress && autoResumedOrderId !== inProgress && navigation.isFocused()) {
        autoResumedOrderId = inProgress;
        void openOrder({id: inProgress});
      }
    } catch (e) {
      setPollError(errorText(e, 'Could not refresh orders'));
    } finally {
      inFlight.current = false;
    }
  }, [dispatch, navigation, openOrder]);

  useFocusEffect(
    useCallback(() => {
      void pollQueue();
      // Fallback only — primary refresh is socket-driven below.
      const iv = setInterval(pollQueue, CURRENT_ORDER_POLL_MS);
      const offs = QUEUE_EVENTS.map(event => socketService.on(event, () => void pollQueue()));
      return () => {
        clearInterval(iv);
        offs.forEach(off => off());
      };
    }, [pollQueue]),
  );

  // Home stays mounted under the order flow, so this also covers a Picker
  // who is mid-flow when the server takes the order away.
  useEffect(() => {
    const isCurrent = (payload: unknown) => {
      const id = (payload as {orderId?: string} | null)?.orderId;
      return !!id && id === currentOrderRef.current;
    };
    const offExpired = socketService.on('assignment:expired', payload => {
      if (isCurrent(payload)) {
        notifyAssignmentExpired();
      }
    });
    const dropCurrent = (message: string) => (payload: unknown) => {
      if (isCurrent(payload)) {
        dispatch(pickActions.resetPick());
        dispatch(pickActions.setError(message));
        resetToMainTabs();
      }
    };
    const offCancelled = socketService.on(
      'assignment:cancelled',
      dropCurrent(mapHhdScanMessage('ORDER_CANCELLED')),
    );
    const offReleased = socketService.on(
      'assignment:released',
      dropCurrent('This order went back to the hub pool.'),
    );
    const offCompleted = socketService.on('assignment:completed', (payload) => {
      if (!isCurrent(payload)) {
        return;
      }
      autoResumedOrderId = null;
      dispatch(pickActions.resetPick());
      dispatch(
        pickActions.setError('This order was completed from the dashboard and is no longer live.'),
      );
      resetToMainTabs();
    });
    return () => {
      offExpired();
      offCancelled();
      offReleased();
      offCompleted();
    };
  }, [dispatch]);

  const toggleShift = async (start: boolean) => {
    if (shiftBusy) {
      return;
    }
    setShiftBusy(true);
    setShiftError(null);
    try {
      await (start ? availabilityApi.startShift() : availabilityApi.endShift());
    } catch (e) {
      setShiftError(errorText(e, start ? 'Could not start shift' : 'Could not end shift'));
    } finally {
      setShiftBusy(false);
      void pollQueue();
    }
  };

  const availability = queue?.availability ?? null;
  const orders = queue?.orders ?? [];
  const inProgressId = queue?.inProgressOrderId ?? null;
  const expiredNotices = (queue?.recentlyExpired ?? []).filter(
    e => !dismissedExpired.includes(`${e.orderId}@${e.expiredAt}`),
  );
  const canStartShift =
    !!availability &&
    !availability.eligible &&
    (!!availability.startableShift ||
      (!!availability.activeShift && availability.code === 'PICKER_OFFLINE'));

  return (
    <Screen scroll padded>
      <View style={wide ? styles.split : undefined}>
      <View style={wide ? styles.splitCol : undefined}>
      <OperatorCard operator={displayOperator} />

      {availability ? (
        <View
          style={[styles.shiftCard, availability.eligible ? styles.shiftOn : styles.shiftOff]}
          testID="home-shift-card">
          <AppText size={13} weight="800" color={availability.eligible ? palette.green700 : palette.warningDeep}>
            {availability.eligible
              ? `ON SHIFT${availability.activeShift ? ` · ${availability.activeShift.name}` : ''}`
              : 'NOT RECEIVING ORDERS'}
          </AppText>
          <AppText size={12} color={palette.inkSecondary}>
            {availability.eligible
              ? availability.activeShift?.endAt
                ? `Orders are assigned until ${formatClock(availability.activeShift.endAt)}`
                : 'Orders are being assigned to you'
              : availability.message || 'You are not available for orders right now.'}
          </AppText>
          {shiftError ? (
            <AppText size={12} color={palette.danger}>
              {shiftError}
            </AppText>
          ) : null}
          {canStartShift ? (
            <PrimaryButton
              label={shiftBusy ? 'STARTING…' : 'START SHIFT'}
              onPress={() => toggleShift(true)}
              disabled={shiftBusy}
              testID="home-start-shift"
            />
          ) : availability.eligible ? (
            <SecondaryButton
              label={shiftBusy ? 'ENDING…' : 'END SHIFT'}
              onPress={() => toggleShift(false)}
              disabled={shiftBusy || !!inProgressId}
              testID="home-end-shift"
            />
          ) : null}
        </View>
      ) : null}

      {pollError ? (
        <View style={styles.pollFail}>
          <AppText size={12} color={palette.danger} align="center">
            {pollError}
          </AppText>
          <PrimaryButton
            label="RETRY"
            onPress={pollQueue}
            disabled={!!openingId}
            testID="home-poll-retry"
          />
        </View>
      ) : null}
      {pickError ? (
        <AppText size={12} color={palette.danger} align="center" style={styles.pollError}>
          {pickError}
        </AppText>
      ) : null}

      {expiredNotices.map(e => (
        <View key={`${e.orderId}@${e.expiredAt}`} style={styles.expired} testID={`home-expired-${e.orderId}`}>
          <AppText size={12} color={palette.warningDeep} style={styles.expiredText}>
            {`Order ${e.orderId} expired after ${queue?.assignmentTtlMinutes || 20} min without activity and was reassigned.`}
          </AppText>
          <SecondaryButton
            label="OK"
            onPress={() => setDismissedExpired(d => [...d, `${e.orderId}@${e.expiredAt}`])}
          />
        </View>
      ))}

      </View>
      <View style={[styles.section, wide && styles.sectionWide]}>
        <View style={styles.sectionHead}>
          <AppText size={16} weight="800">
            Your orders
          </AppText>
          {queue && queue.maxActive > 0 ? (
            <AppText size={12} weight="700" color={palette.inkSecondary} testID="home-order-count">
              {`${queue.activeCount} / ${queue.maxActive}`}
            </AppText>
          ) : null}
        </View>
        {orders.length === 0 ? (
          <EmptyState
            title={'WAITING FOR\nORDER…'}
            subtitle={availability?.eligible === false ? 'Not receiving orders' : 'LIVE · Assigned automatically'}
            live={availability?.eligible !== false}
          />
        ) : (
          orders.map(order => {
            const inProgress = order.id === inProgressId;
            const blocked = !!inProgressId && !inProgress;
            return (
              <View key={order.id} style={styles.orderCard}>
                <OrderAssignedCard order={order} />
                {order.assignmentExpiresAt ? (
                  <AppText size={11} color={palette.inkSecondary}>
                    {inProgress
                      ? `Keep scanning — reassigned if idle past ${formatClock(order.assignmentExpiresAt)}`
                      : `Reassigned if not started by ${formatClock(order.assignmentExpiresAt)}`}
                  </AppText>
                ) : null}
                <PrimaryButton
                  label={
                    openingId === order.id
                      ? 'OPENING…'
                      : inProgress
                        ? 'CONTINUE PICKING →'
                        : blocked
                          ? 'FINISH CURRENT ORDER FIRST'
                          : `START ${order.id}`
                  }
                  onPress={() => openOrder(order)}
                  disabled={!!openingId || blocked}
                  testID={inProgress ? 'home-continue-active' : `home-start-${order.id}`}
                />
              </View>
            );
          })
        )}
      </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  split: {flexDirection: 'row', alignItems: 'flex-start', gap: 16},
  splitCol: {flex: 1, minWidth: 0},
  sectionWide: {flex: 1, minWidth: 0, marginTop: 0},
  section: {marginTop: 18, gap: 12},
  sectionHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  orderCard: {gap: 8},
  pollError: {marginTop: 12},
  pollFail: {marginTop: 12, gap: 8},
  shiftCard: {marginTop: 14, padding: 14, borderRadius: radius.lg, borderWidth: 2, gap: 8},
  shiftOn: {backgroundColor: palette.successBg, borderColor: palette.accentTint30},
  shiftOff: {backgroundColor: palette.warningBgSoft, borderColor: palette.warningSoft},
  expired: {
    marginTop: 12,
    padding: 12,
    gap: 8,
    borderRadius: radius.lg,
    backgroundColor: palette.warningBg,
  },
  expiredText: {lineHeight: 17},
});
