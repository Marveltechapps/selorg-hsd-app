import React, {useCallback, useState} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {TaskRow} from '../../components/cards';
import {LoadingState, ErrorState, EmptyState} from '../../components/feedback';
import {SecondaryButton, SegmentedControl} from '../../components/buttons';
import {useCompletedOrders, useTasks} from '../../hooks';
import {formatClock} from '../../utils/dateUtils';
import {palette, radius} from '../../theme';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import type {CompletedOrder} from '../../types';

type Tab = 'checklist' | 'completed';

const TABS: {value: Tab; label: string}[] = [
  {value: 'checklist', label: 'Checklist'},
  {value: 'completed', label: 'Completed orders'},
];

function formatDuration(seconds?: number): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatDay(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const day = sameDay
    ? 'Today'
    : d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short'});
  return `${day} · ${formatClock(d)}`;
}

const CompletedOrderRow: React.FC<{order: CompletedOrder}> = ({order}) => {
  const pickTime = formatDuration(order.pickTimeSeconds);
  const exceptions = [
    order.notFoundLines ? `${order.notFoundLines} not found` : null,
    order.substitutedLines ? `${order.substitutedLines} substituted` : null,
  ].filter(Boolean);
  return (
    <View style={styles.orderRow} testID={`completed-${order.id}`}>
      <View style={styles.orderHead}>
        <AppText size={14} weight="800">
          {order.id}
        </AppText>
        <AppText size={12} color={palette.inkSecondary}>
          {formatDay(order.completedAt)}
        </AppText>
      </View>
      <AppText size={12} color={palette.inkSecondary}>
        {order.rider ? `Rider ${order.rider}` : 'Handed over'}
      </AppText>
      <AppText size={12} color={palette.inkSecondary}>
        {`${order.scannedUnits == null ? `${order.units} units` : `${order.scannedUnits}/${order.units} units`} · ${order.lines} lines${pickTime ? ` · ${pickTime}` : ''}`}
      </AppText>
      {exceptions.length ? (
        <AppText size={12} color={palette.warningDeep}>
          {exceptions.join(' · ')}
        </AppText>
      ) : null}
    </View>
  );
};

const CompletedOrdersList: React.FC = () => {
  const {orders, status, load, loadMore, loadMoreError} = useCompletedOrders();
  const columns = useResponsiveLayout().columns >= 2 ? 2 : 1;

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === 'loading' && orders.length === 0) {
    return <LoadingState label="Loading completed orders…" />;
  }
  if (status === 'error' && orders.length === 0) {
    return <ErrorState message="Could not load completed orders." onRetry={load} />;
  }
  if (status === 'ready' && orders.length === 0) {
    return <EmptyState title="NO COMPLETED ORDERS YET" subtitle="Orders you rack appear here" />;
  }
  return (
    <FlatList
      key={`completed-${columns}`}
      style={styles.listFlex}
      data={orders}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? styles.row : undefined}
      keyExtractor={o => o.id}
      renderItem={({item}) => (
        <View style={columns > 1 ? styles.cell : undefined}>
          <CompletedOrderRow order={item} />
        </View>
      )}
      onEndReached={() => void loadMore()}
      onEndReachedThreshold={0.4}
      ListFooterComponent={
        loadMoreError ? (
          <View style={styles.toggleFail}>
            <AppText size={12} color={palette.danger}>
              Could not load more orders.
            </AppText>
            <SecondaryButton
              label="RETRY"
              onPress={() => void loadMore()}
              testID="completed-load-more-retry"
            />
          </View>
        ) : null
      }
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
    />
  );
};

export const TasksScreen: React.FC = () => {
  const [tab, setTab] = useState<Tab>('checklist');
  const columns = useResponsiveLayout().columns >= 2 ? 2 : 1;
  const {
    tasks,
    status,
    load,
    toggle,
    pendingIds,
    toggleError,
    retryFailedToggle,
  } = useTasks();

  return (
    <>
    <SubHeader title="Tasks" />
    <Screen padded>
      <AppText preset="h3" style={styles.title}>
        Tasks
      </AppText>
      <SegmentedControl options={TABS} value={tab} onChange={setTab} style={styles.tabs} />
      {tab === 'completed' ? (
        <CompletedOrdersList />
      ) : status === 'loading' && tasks.length === 0 ? (
        <LoadingState label="Loading tasks…" />
      ) : status === 'error' && tasks.length === 0 ? (
        <ErrorState message="Could not load tasks." onRetry={load} />
      ) : tasks.length === 0 ? (
        <EmptyState title="NO TASKS TODAY" subtitle="Your checklist for this shift will appear here" />
      ) : (
        <>
          {toggleError ? (
            <View style={styles.toggleFail}>
              <AppText size={12} color={palette.danger} style={styles.toggleFailText}>
                {toggleError}
              </AppText>
              <SecondaryButton
                label="RETRY"
                onPress={retryFailedToggle}
                testID="task-toggle-retry"
              />
            </View>
          ) : null}
          <FlatList
            key={`tasks-${columns}`}
            style={styles.listFlex}
            data={tasks}
            numColumns={columns}
            columnWrapperStyle={columns > 1 ? styles.row : undefined}
            keyExtractor={t => t.id}
            renderItem={({item}) => (
              <View style={columns > 1 ? styles.cell : undefined}>
                <TaskRow
                  task={item}
                  pending={!!pendingIds[item.id]}
                  onToggle={toggle}
                />
              </View>
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </Screen>
    </>
  );
};

const styles = StyleSheet.create({
  title: {marginBottom: 14},
  tabs: {marginBottom: 14},
  listFlex: {flex: 1},
  list: {gap: 10, paddingBottom: 8},
  row: {gap: 10},
  cell: {flex: 1},
  toggleFail: {marginBottom: 12, gap: 8},
  toggleFailText: {marginBottom: 2},
  orderRow: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.lg,
    padding: 14,
    gap: 4,
  },
  orderHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
});
