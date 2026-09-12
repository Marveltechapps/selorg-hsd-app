import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {useAppSelector} from '../../store/hooks';
import {useDeviceStatus} from '../../hooks/useDeviceStatus';
import {palette, radius} from '../../theme';

export const SyncFailedToast: React.FC = () => {
  const syncFailed = useAppSelector(s => s.device.syncFailed);
  const pendingSync = useAppSelector(s => s.device.pendingSync);
  const {syncNow} = useDeviceStatus();

  if (!syncFailed) {
    return null;
  }

  return (
    <View style={styles.strip}>
      <AppText size={12} weight="700" color={palette.dangerDeep} style={styles.msg}>
        Sync failed — {pendingSync} scan(s) still pending
      </AppText>
      <Pressable
        accessibilityRole="button"
        onPress={syncNow}
        style={({pressed}) => [styles.retry, pressed && styles.pressed]}>
        <AppText size={11} weight="800" color={palette.dangerDeep}>
          RETRY
        </AppText>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: palette.dangerBg,
    borderBottomWidth: 1,
    borderBottomColor: palette.dangerSofter,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  msg: {flexShrink: 1},
  retry: {
    borderWidth: 1,
    borderColor: palette.danger,
    backgroundColor: palette.card,
    borderRadius: radius.sm,
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {opacity: 0.7},
});
