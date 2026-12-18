import React from 'react';
import {StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {DeviceStatusStrip} from '../components/headers';
import {OfflineBanner, SyncFailedToast} from '../components/banners';
import {MainNavigator} from './MainNavigator';
import {palette} from '../theme';

/** Persistent operational chrome that wraps every authenticated screen. */
export const MainShell: React.FC = () => {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <DeviceStatusStrip />
      <OfflineBanner />
      <SyncFailedToast />
      <View style={styles.body}>
        <MainNavigator />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.statusStrip},
  body: {flex: 1, backgroundColor: palette.screen},
});
