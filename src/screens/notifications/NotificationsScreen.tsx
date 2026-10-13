import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SecondaryButton} from '../../components/buttons';
import {SubHeader} from '../../components/headers';
import {notificationApi, type HsdNotification} from '../../services/api/notificationApi';
import {socketService} from '../../services/socket/socketService';
import {formatClock} from '../../utils/dateUtils';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [rows, setRows] = useState<HsdNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await notificationApi.list();
      setRows(page.items);
      setUnread(page.unreadCount);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const seen = useRef(new Set<string>());
  useEffect(() => {
    seen.current = new Set(rows.map(r => r.id));
  }, [rows]);

  useEffect(
    () =>
      socketService.on('notification:new', payload => {
        const row = payload as HsdNotification;
        if (!row?.id || seen.current.has(row.id)) {
          return;
        }
        seen.current.add(row.id);
        setRows(prev => [row, ...prev]);
        setUnread(n => n + 1);
      }),
    [],
  );

  const markLocal = (id: string) => {
    setRows(prev => prev.map(r => (r.id === id ? {...r, read: true} : r)));
    setUnread(n => Math.max(0, n - 1));
  };

  const open = (row: HsdNotification) => {
    if (!row.read) {
      markLocal(row.id);
      notificationApi.markRead(row.id).catch(() => {});
    }
    if (row.type === 'task_assigned') {
      navigation.navigate('MainTabs', {screen: 'Tasks'});
    } else if (row.type === 'order_assigned') {
      navigation.navigate('MainTabs', {screen: 'Home'});
    }
  };

  const markAll = async () => {
    setRows(prev => prev.map(r => ({...r, read: true})));
    setUnread(0);
    try {
      await notificationApi.markAllRead();
    } catch {
      void load();
    }
  };

  return (
    <Screen scroll padded>
      <SubHeader
        title="Notifications"
        meta={unread > 0 ? `${unread} unread` : undefined}
        onBack={() => navigation.goBack()}
        right={
          unread > 0 ? (
            <Pressable onPress={markAll} hitSlop={8} testID="notifications-read-all">
              <AppText size={12} weight="800" color={palette.primaryText}>
                MARK ALL READ
              </AppText>
            </Pressable>
          ) : undefined
        }
      />
      {loading && rows.length === 0 ? (
        <AppText size={13} color={palette.inkSecondary}>
          Loading…
        </AppText>
      ) : null}
      {error ? (
        <View style={styles.gap}>
          <AppText size={13} color={palette.danger}>
            {error}
          </AppText>
          <SecondaryButton label="RETRY" onPress={() => void load()} testID="notifications-retry" />
        </View>
      ) : null}
      {!loading && !error && rows.length === 0 ? (
        <AppText size={14} color={palette.inkSecondary} testID="notifications-empty">
          No order updates yet.
        </AppText>
      ) : null}
      {rows.map(row => (
        <Pressable
          key={row.id}
          onPress={() => open(row)}
          accessibilityRole="button"
          accessibilityState={{selected: !row.read}}
          style={({pressed}) => [styles.card, !row.read && styles.unread, pressed && styles.pressed]}
          testID={`notification-${row.id}`}>
          <View style={styles.head}>
            {!row.read ? <View style={styles.dot} /> : null}
            <AppText size={15} weight={row.read ? '700' : '800'} style={styles.title}>
              {row.title}
            </AppText>
            <AppText size={11} color={palette.inkTertiary}>
              {formatClock(new Date(row.at))}
            </AppText>
          </View>
          <AppText size={13} color={palette.inkSecondary}>
            {row.body}
          </AppText>
        </Pressable>
      ))}
    </Screen>
  );
};

const styles = StyleSheet.create({
  gap: {gap: 8, marginTop: 12},
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    gap: 4,
  },
  unread: {borderColor: palette.green700, backgroundColor: palette.greenTint06},
  pressed: {opacity: 0.8},
  head: {flexDirection: 'row', alignItems: 'center', gap: 8},
  dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: palette.green700},
  title: {flex: 1},
});
