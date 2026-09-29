import React, {useCallback, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Screen, AppText} from '../../components/common';
import {SecondaryButton} from '../../components/buttons';
import {SubHeader} from '../../components/headers';
import {dashboardApi, type DashboardNotification} from '../../services/api/dashboardApi';
import {palette} from '../../theme';

export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [rows, setRows] = useState<DashboardNotification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardApi.get();
      setRows(data.notifications ?? []);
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

  return (
    <Screen scroll padded>
      <SubHeader title="Notifications" onBack={() => navigation.goBack()} />
      {loading ? (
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
        <View key={`${row.id}-${row.at}`} style={styles.card}>
          <AppText size={15} weight="800">
            {row.title}
          </AppText>
          <AppText size={13} color={palette.inkSecondary}>
            {row.body}
          </AppText>
        </View>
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
    gap: 4,
  },
});
