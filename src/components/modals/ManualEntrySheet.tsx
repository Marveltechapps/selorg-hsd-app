import React from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {AppText} from '../common/AppText';
import {PrimaryButton} from '../buttons/PrimaryButton';
import {SecondaryButton} from '../buttons/SecondaryButton';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {scannerActions} from '../../store/slices/scannerSlice';
import {scanRunner, routeToScanKind} from '../../services/scan/scanRunner';
import {navigationRef} from '../../navigation/navigationRef';
import {palette, radius, fontFamily} from '../../theme';

const titleFor = (screen: string | null): string => {
  if (screen === 'rack') {
    return 'Enter rack code';
  }
  if (screen === 'pick') {
    return 'Enter item barcode';
  }
  return 'Enter bag code';
};

export const ManualEntrySheet: React.FC = () => {
  const dispatch = useAppDispatch();
  const open = useAppSelector(s => s.scanner.manualOpen);
  const value = useAppSelector(s => s.scanner.manualValue);

  const screen = routeToScanKind(
    navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined,
  );
  const close = () => dispatch(scannerActions.closeManual());
  const submit = () => scanRunner.submitManual(value, screen);

  return (
    <BottomSheet visible={open} onDismiss={close}>
      <AppText size={20} weight="800">
        {titleFor(screen)}
      </AppText>
      <AppText size={13} color={palette.inkSecondary} style={styles.hint}>
        Type the code printed under the barcode
      </AppText>
      <TextInput
        value={value}
        onChangeText={t => dispatch(scannerActions.setManualValue(t))}
        placeholder="e.g. BAG-25-M-4471"
        placeholderTextColor={palette.inkTertiary}
        autoCapitalize="characters"
        autoCorrect={false}
        style={styles.input}
        testID="manual-input"
      />
      <View style={styles.actions}>
        <SecondaryButton label="CANCEL" onPress={close} style={styles.cancel} />
        <PrimaryButton
          label="CONFIRM CODE"
          onPress={submit}
          disabled={!value.trim()}
          style={styles.confirm}
          testID="manual-confirm"
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  hint: {marginTop: 4},
  input: {
    marginTop: 16,
    height: 56,
    borderWidth: 2,
    borderColor: palette.green700,
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: fontFamily.mono,
    color: palette.ink,
  },
  actions: {flexDirection: 'row', gap: 10, marginTop: 16},
  cancel: {flexBasis: '34%', height: 54},
  confirm: {flex: 1, height: 54},
});
