import React from 'react';
import {StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {SecondaryButton} from '../buttons/SecondaryButton';
import type {CameraStatus} from '../camera/LiveCamera';

interface ScannerActionsProps {
  torchOn: boolean;
  torchAvailable: boolean;
  cameraStatus: CameraStatus;
  onToggleTorch: () => void;
  onManual: () => void;
  manualDisabled?: boolean;
  testIDPrefix: string;
  style?: StyleProp<ViewStyle>;
}

function torchLabel(torchOn: boolean, available: boolean, status: CameraStatus): string {
  if (available) {
    return torchOn ? '🔦 LIGHT ON' : '🔦 LIGHT';
  }
  if (status === 'ready') {
    return '🔦 NO LIGHT';
  }
  return '🔦 LIGHT';
}

/** Flashlight + manual-entry controls shared by every scan step. */
export const ScannerActions: React.FC<ScannerActionsProps> = ({
  torchOn,
  torchAvailable,
  cameraStatus,
  onToggleTorch,
  onManual,
  manualDisabled = false,
  testIDPrefix,
  style,
}) => (
  <View style={[styles.row, style]}>
    <SecondaryButton
      label={torchLabel(torchOn, torchAvailable, cameraStatus)}
      onPress={onToggleTorch}
      active={torchOn}
      disabled={!torchAvailable}
      style={styles.flex}
      testID={`${testIDPrefix}-torch`}
    />
    <SecondaryButton
      label="⌨ MANUAL"
      onPress={onManual}
      disabled={manualDisabled}
      style={styles.flex}
      testID={`${testIDPrefix}-manual`}
    />
  </View>
);

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 10},
  flex: {flex: 1},
});
