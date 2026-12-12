import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Keyboard, Platform, StyleSheet, TextInput, View} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {AppText} from '../common/AppText';
import {PrimaryButton} from '../buttons/PrimaryButton';
import {SecondaryButton} from '../buttons/SecondaryButton';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {scannerActions} from '../../store/slices/scannerSlice';
import {selectCurrentItem} from '../../store/selectors';
import {reviewDemoCode} from '../../demo/reviewDemo';
import {scanRunner} from '../../services/scan/scanRunner';
import {MANUAL_CODE_MAX_LENGTH, validateManualCode} from '../../utils';
import {palette, radius, fontFamily} from '../../theme';
import type {ScanScreenKind} from '../../types';

const COPY: Record<ScanScreenKind, {title: string; hint: string; placeholder: string}> = {
  bag: {
    title: 'Enter bag code',
    hint: 'Type the code printed under the bag QR',
    placeholder: 'BAG-…',
  },
  pick: {
    title: 'Enter item barcode',
    hint: 'Type the barcode number or SKU printed on the item',
    placeholder: 'Barcode / SKU',
  },
  rack: {
    title: 'Enter rack code',
    hint: 'Type the rack code printed under the barcode',
    placeholder: 'Rack-A1-Slot1',
  },
};

export const ManualEntrySheet: React.FC = () => {
  const dispatch = useAppDispatch();
  const open = useAppSelector(s => s.scanner.manualOpen);
  const screen = useAppSelector(s => s.scanner.manualScreen);
  const value = useAppSelector(s => s.scanner.manualValue);
  const processing = useAppSelector(s => s.scanner.processing);
  const token = useAppSelector(s => s.auth.token);
  const itemSku = useAppSelector(s => selectCurrentItem(s)?.sku);
  const inputRef = useRef<TextInput>(null);
  const [error, setError] = useState<{title?: string; message: string} | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  // Focus only once the Modal window is attached; focusing earlier (autoFocus on mount)
  // targets a window without input focus on Android and the IME never opens.
  const onShow = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const busy = submitting || processing;

  const close = () => {
    if (submitting) {
      return;
    }
    Keyboard.dismiss();
    dispatch(scannerActions.closeManual());
  };

  const onChange = (t: string) => {
    dispatch(scannerActions.setManualValue(t));
    if (error) {
      setError(null);
    }
  };

  const submit = async () => {
    if (busy) {
      return;
    }
    const message = validateManualCode(value);
    if (message) {
      setError({message});
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await scanRunner.submitManual(value, screen);
      if (result.ok) {
        // Success feedback and navigation come from the runner.
        Keyboard.dismiss();
        dispatch(scannerActions.closeManual());
        return;
      }
      setError({title: result.title, message: result.message});
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const copy = COPY[screen ?? 'bag'];
  const demoCode = reviewDemoCode(token, screen, itemSku);
  const hint = demoCode ? `Demo account · enter ${demoCode}` : copy.hint;
  const canSubmit = !busy && value.trim().length > 0;

  return (
    <BottomSheet visible={open} onDismiss={close} onShow={onShow}>
      <AppText size={20} weight="800">
        {copy.title}
      </AppText>
      <AppText size={13} color={palette.inkSecondary} style={styles.hint}>
        {hint}
      </AppText>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        placeholder={copy.placeholder}
        placeholderTextColor={palette.inkTertiary}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        importantForAutofill="no"
        // No suggestion strip or composing text on Android keyboards, so every keystroke
        // is committed immediately (barcodes are not words).
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'ascii-capable'}
        maxLength={MANUAL_CODE_MAX_LENGTH}
        returnKeyType="done"
        blurOnSubmit={false}
        onSubmitEditing={submit}
        showSoftInputOnFocus
        style={[styles.input, error ? styles.inputError : null]}
        accessibilityLabel={copy.title}
        testID="manual-input"
      />
      {error ? (
        <View style={styles.error}>
          {error.title ? (
            <AppText size={13} weight="800" color={palette.danger}>
              {error.title}
            </AppText>
          ) : null}
          <AppText size={12} color={palette.danger}>
            {error.message}
          </AppText>
        </View>
      ) : (
        <AppText size={11} color={palette.inkTertiary} style={styles.error}>
          Max {MANUAL_CODE_MAX_LENGTH} characters
        </AppText>
      )}
      <View style={styles.actions}>
        <SecondaryButton
          label="CANCEL"
          onPress={close}
          disabled={submitting}
          style={styles.cancel}
          testID="manual-cancel"
        />
        <PrimaryButton
          label={busy ? 'VERIFYING…' : error ? 'RETRY' : 'CONFIRM CODE'}
          onPress={submit}
          disabled={!canSubmit}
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
  error: {marginTop: 8, gap: 2},
  actions: {flexDirection: 'row', gap: 10, marginTop: 16},
  cancel: {flexBasis: '34%', minHeight: 54, justifyContent: 'center'},
  confirm: {flex: 1, minHeight: 54, justifyContent: 'center'},
});
