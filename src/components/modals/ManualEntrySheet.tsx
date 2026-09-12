import React, {useEffect, useState} from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {AppText} from '../common/AppText';
import {PrimaryButton} from '../buttons/PrimaryButton';
import {SecondaryButton} from '../buttons/SecondaryButton';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {scannerActions} from '../../store/slices/scannerSlice';
import {scanRunner, routeToScanKind} from '../../services/scan/scanRunner';
import {navigationRef} from '../../navigation/navigationRef';
import {MANUAL_CODE_MAX_LENGTH, validateManualCode} from '../../utils';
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
  const scanning = useAppSelector(s => s.scanner.scanning);
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const screen = routeToScanKind(
    navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined,
  );

  useEffect(() => {
    if (!open) {
      setError(null);
      setAttempted(false);
      setSubmitting(false);
    }
  }, [open]);

  const close = () => {
    if (submitting || scanning) {
      return;
    }
    dispatch(scannerActions.closeManual());
  };

  const onChange = (t: string) => {
    dispatch(scannerActions.setManualValue(t));
    if (attempted) {
      setError(validateManualCode(t));
    } else {
      setError(null);
    }
  };

  const submit = async () => {
    if (submitting || scanning) {
      return;
    }
    setAttempted(true);
    const message = validateManualCode(value);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await scanRunner.submitManual(value, screen);
      if (result.ok) {
        // SUCCESS: close sheet; scan feedback / navigation comes from runner.
        dispatch(scannerActions.closeManual());
      } else {
        // FAILED: keep sheet + value for RETRY.
        setError(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || scanning;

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
        onChangeText={onChange}
        placeholder="e.g. BAG-25-M-4471"
        placeholderTextColor={palette.inkTertiary}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={MANUAL_CODE_MAX_LENGTH}
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!busy}
        style={[styles.input, error ? styles.inputError : null]}
        testID="manual-input"
      />
      {error ? (
        <AppText size={12} color={palette.danger} style={styles.error}>
          {error}
        </AppText>
      ) : (
        <AppText size={11} color={palette.inkTertiary} style={styles.error}>
          Max {MANUAL_CODE_MAX_LENGTH} characters
        </AppText>
      )}
      <View style={styles.actions}>
        <SecondaryButton
          label="CANCEL"
          onPress={close}
          disabled={busy}
          style={styles.cancel}
        />
        <PrimaryButton
          label={busy ? 'SUBMITTING…' : error && attempted ? 'RETRY' : 'CONFIRM CODE'}
          onPress={submit}
          disabled={busy}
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
  inputError: {borderColor: palette.danger},
  error: {marginTop: 8},
  actions: {flexDirection: 'row', gap: 10, marginTop: 16},
  cancel: {flexBasis: '34%', minHeight: 54, justifyContent: 'center'},
  confirm: {flex: 1, minHeight: 54, justifyContent: 'center'},
});
