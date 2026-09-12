import React from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {Screen, AppText} from '../../components/common';
import {TaskRow} from '../../components/cards';
import {LoadingState, ErrorState} from '../../components/feedback';
import {SecondaryButton} from '../../components/buttons';
import {useTasks} from '../../hooks';
import {palette} from '../../theme';

export const TasksScreen: React.FC = () => {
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
    <Screen padded>
      <AppText preset="h3" style={styles.title}>
        Tasks
      </AppText>
      {status === 'loading' && tasks.length === 0 ? (
        <LoadingState label="Loading tasks…" />
      ) : status === 'error' && tasks.length === 0 ? (
        <ErrorState message="Could not load tasks." onRetry={load} />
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
            style={styles.listFlex}
            data={tasks}
            keyExtractor={t => t.id}
            renderItem={({item}) => (
              <TaskRow
                task={item}
                pending={!!pendingIds[item.id]}
                onToggle={toggle}
              />
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  title: {marginBottom: 14},
  listFlex: {flex: 1},
  list: {gap: 10, paddingBottom: 8},
  toggleFail: {marginBottom: 12, gap: 8},
  toggleFailText: {marginBottom: 2},
});
