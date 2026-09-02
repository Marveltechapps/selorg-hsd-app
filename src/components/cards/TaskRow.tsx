import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';
import type {Task} from '../../types';

interface TaskRowProps {
  task: Task;
  onToggle: (id: string) => void;
}

export const TaskRow: React.FC<TaskRowProps> = ({task, onToggle}) => (
  <Pressable
    accessibilityRole="checkbox"
    accessibilityState={{checked: task.done}}
    onPress={() => onToggle(task.id)}
    style={({pressed}) => [styles.row, pressed && styles.pressed]}>
    <View style={[styles.box, {backgroundColor: task.done ? palette.accent : palette.borderDisabled}]}>
      <AppText size={14} weight="800" color={palette.white}>
        {task.done ? '✓' : ''}
      </AppText>
    </View>
    <View style={styles.mid}>
      <AppText
        size={14}
        weight="700"
        color={task.done ? palette.inkTertiary : palette.ink}>
        {task.title}
      </AppText>
      <AppText size={12} color={palette.inkSecondary}>
        {task.sub}
      </AppText>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  row: {
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {opacity: 0.8},
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mid: {flex: 1},
});
