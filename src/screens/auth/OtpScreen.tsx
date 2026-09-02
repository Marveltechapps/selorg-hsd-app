import React from 'react';
import {StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AppText} from '../../components/common';
import {IconTextButton, PrimaryButton} from '../../components/buttons';
import {OtpBoxes, NumericKeypad} from '../../components/inputs';
import {useAuth, useOtp} from '../../hooks';
import {palette} from '../../theme';
import type {AuthStackParamList} from '../../types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Otp'>;

export const OtpScreen: React.FC<Props> = ({navigation}) => {
  const {verify, auth} = useAuth();
  const {digits, complete, dest, append, remove} = useOtp();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.body}>
        <IconTextButton
          label="‹ Change number"
          onPress={() => navigation.goBack()}
          style={styles.back}
          testID="otp-back"
        />
        <AppText preset="h1">Verify OTP</AppText>
        <AppText preset="subtitle" style={styles.dest}>
          Code sent to {dest}
        </AppText>

        <View style={styles.boxes}>
          <OtpBoxes digits={digits} />
        </View>

        {auth.error ? (
          <AppText size={12} color={palette.danger} style={styles.error}>
            {auth.error}
          </AppText>
        ) : null}

        <PrimaryButton
          label="VERIFY & CONTINUE"
          onPress={verify}
          disabled={!complete || auth.verifying}
          style={styles.cta}
          testID="otp-verify"
        />

        <View style={styles.keypad}>
          <NumericKeypad onDigit={append} onDelete={remove} />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.screen},
  body: {flex: 1, paddingHorizontal: 28, paddingTop: 24, paddingBottom: 28},
  back: {marginBottom: 24},
  dest: {marginTop: 6},
  boxes: {marginTop: 40},
  error: {marginTop: 12},
  cta: {marginTop: 24},
  keypad: {marginTop: 20},
});
