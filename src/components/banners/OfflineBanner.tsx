import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {useAppSelector} from '../../store/hooks';
import {selectShowOfflineBanner} from '../../store/selectors';
import {palette} from '../../theme';

export const OfflineBanner: React.FC = () => {
  const visible = useAppSelector(selectShowOfflineBanner);
  if (!visible) {
    return null;
  }
  return (
    <View style={styles.banner}>
      <AppText size={12} weight="700" color={palette.warningDeep} align="center">
        Working offline · item scans are queued and replay when back online
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {backgroundColor: palette.warningBg, paddingVertical: 6, paddingHorizontal: 12},
});
