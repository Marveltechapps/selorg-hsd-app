import React from 'react';
import {Pressable, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedControlProps<T>) {
  return (
    <View style={[styles.track, style]}>
      {options.map(opt => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{selected: active}}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, active && styles.segmentActive]}>
            <AppText
              size={13}
              weight="800"
              color={active ? palette.onPrimary : palette.inkSecondary}
              style={styles.label}>
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: palette.inset,
    borderRadius: radius.lg,
    padding: 4,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  segmentActive: {backgroundColor: palette.green700},
  label: {letterSpacing: 0.3},
});
