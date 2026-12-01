import React, {useCallback, useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AppText} from '../../components/common';
import {IconTextButton, PrimaryButton, SecondaryButton} from '../../components/buttons';
import {OtpBoxes, NumericKeypad} from '../../components/inputs';
import {useAuth, useOtp} from '../../hooks';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {OTP_RESEND_COOLDOWN_MS} from '../../constants/config';
import {isValidOtp} from '../../utils';
import {palette} from '../../theme';
import type {AuthStackParamList} from '../../types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Otp'>;

export const OtpScreen: React.FC<Props> = ({navigation}) => {
  const {verify, resendOtp, auth} = useAuth();
  const {digits, otp, dest, append, remove} = useOtp();
  const {contentStyle, isLandscape, isCompactHeight} = useResponsiveLayout();
  const [cooldown, setCooldown] = useState(Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000));
  const [otpError, setOtpError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (!attempted) {
      return;
    }
    setOtpError(isValidOtp(otp) ? null : 'Enter the 4-digit OTP.');
  }, [attempted, otp]);

  const onResend = useCallback(async () => {
    if (cooldown > 0 || auth.sendingOtp) {
      return;
    }
    setOtpError(null);
    const ok = await resendOtp();
    if (ok) {
      setCooldown(Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000));
      setAttempted(false);
    }
  }, [auth.sendingOtp, cooldown, resendOtp]);

  const onVerify = useCallback(async () => {
    if (auth.verifying) {
      return;
    }
    setAttempted(true);
    if (!isValidOtp(otp)) {
      setOtpError('Enter the 4-digit OTP.');
      return;
    }
    setOtpError(null);
    await verify();
  }, [auth.verifying, otp, verify]);

  const fieldError = otpError;
  const backendError = auth.error && !otpError ? auth.error : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            contentStyle,
            isLandscape && styles.scrollLandscape,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <IconTextButton
            label="‹ Change number"
            onPress={() => navigation.goBack()}
            style={styles.back}
            testID="otp-back"
          />
          <AppText preset="h1">Verify OTP</AppText>
          <AppText preset="subtitle" style={styles.dest} numberOfLines={2}>
            Code sent to {dest}
          </AppText>

          <View style={styles.boxes}>
            <OtpBoxes digits={digits} />
          </View>

          {fieldError ? (
            <AppText size={12} color={palette.danger} style={styles.error}>
              {fieldError}
            </AppText>
          ) : null}
          {backendError ? (
            <AppText size={12} color={palette.danger} style={styles.error}>
              {backendError}
            </AppText>
          ) : null}

          <PrimaryButton
            label={auth.verifying ? 'VERIFYING…' : 'VERIFY & CONTINUE'}
            onPress={onVerify}
            disabled={auth.verifying}
            style={styles.cta}
            testID="otp-verify"
          />

          <SecondaryButton
            label={
              auth.sendingOtp
                ? 'RESENDING…'
                : cooldown > 0
                  ? `RESEND OTP IN ${cooldown}s`
                  : 'RESEND OTP'
            }
            onPress={onResend}
            disabled={cooldown > 0 || auth.sendingOtp}
            style={styles.resend}
            testID="otp-resend"
          />

          <View style={[styles.keypad, isCompactHeight && styles.keypadCompact]}>
            <NumericKeypad onDigit={append} onDelete={remove} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.screen},
  flex: {flex: 1},
  scroll: {flexGrow: 1, paddingHorizontal: 28, paddingTop: 24, paddingBottom: 28},
  scrollLandscape: {paddingTop: 12, paddingBottom: 16},
  back: {marginBottom: 16, alignSelf: 'flex-start'},
  dest: {marginTop: 6},
  boxes: {marginTop: 32},
  error: {marginTop: 12},
  cta: {marginTop: 24},
  resend: {marginTop: 10},
  keypad: {marginTop: 20},
  keypadCompact: {marginTop: 12},
});
