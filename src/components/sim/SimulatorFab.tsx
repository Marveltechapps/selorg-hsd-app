import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppText} from '../common/AppText';
import {useAppDispatch} from '../../store/hooks';
import {simActions} from '../../store/slices/simSlice';
import {palette, shadows} from '../../theme';

/** Dev-only floating toggle for the simulator panel (replaces the always-on side panel). */
export const SimulatorFab: React.FC = () => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  if (!__DEV__) {
    return null;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open simulator"
      onPress={() => dispatch(simActions.togglePanel())}
      style={({pressed}) => [
        styles.fab,
        shadows.button,
        {bottom: 90 + insets.bottom},
        pressed && styles.pressed,
      ]}
      testID="sim-fab">
      <AppText size={18}>🛠</AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.statusStrip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {opacity: 0.8},
});
