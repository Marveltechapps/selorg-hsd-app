import React from 'react';
import {FlatList, StyleSheet} from 'react-native';
import {Screen, AppText} from '../../components/common';
import {TaskRow} from '../../components/cards';
import {LoadingState, ErrorState} from '../../components/feedback';
import {useTasks} from '../../hooks';

export const TasksScreen: React.FC = () => {
  const {tasks, status, load, toggle} = useTasks();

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
        <FlatList
          data={tasks}
          keyExtractor={t => t.id}
          renderItem={({item}) => <TaskRow task={item} onToggle={toggle} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  title: {marginBottom: 14},
  list: {gap: 10},
});
