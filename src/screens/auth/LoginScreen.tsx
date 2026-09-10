import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AppText, FlexSpacer} from '../../components/common';
import {SegmentedControl, PrimaryButton} from '../../components/buttons';
import {TextField} from '../../components/inputs';
import {useAuth} from '../../hooks';
import {useAppDispatch} from '../../store/hooks';
import {authActions} from '../../store/slices/authSlice';
import {palette} from '../../theme';
import type {AuthStackParamList} from '../../types';

const logo = require('../../assets/images/selorg-logo.png');

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const {auth, canSend, sendOtp} = useAuth();
  const isPhone = auth.method === 'phone';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.body}>
        <Image source={logo} style={styles.logo} />
        <AppText preset="h1">HSD Scanner</AppText>
        <AppText preset="subtitle" style={styles.subtitle}>
          Sign in to your handheld device
        </AppText>

        <SegmentedControl
          style={styles.segment}
          value={auth.method}
          onChange={m => dispatch(authActions.setLoginMethod(m))}
          options={[
            {value: 'phone', label: '📱 PHONE'},
            {value: 'email', label: '✉ EMAIL'},
          ]}
        />

        {isPhone ? (
          <TextField
            containerStyle={styles.field}
            label="MOBILE NUMBER"
            value={auth.mobile}
            onChangeText={t => dispatch(authActions.setMobile(t))}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="98765 43210"
            testID="login-mobile"
            prefix={
              <AppText size={17} weight="700" color={palette.inkSecondary}>
                +91
              </AppText>
            }
          />
        ) : (
          <TextField
            containerStyle={styles.field}
            label="EMAIL ADDRESS"
            value={auth.email}
            onChangeText={t => dispatch(authActions.setEmail(t))}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="you@selorg.in"
            testID="login-email"
            prefix={<AppText size={17}>✉</AppText>}
          />
        )}

        {auth.error ? (
          <AppText size={12} color={palette.danger} style={styles.error}>
            {auth.error}
          </AppText>
        ) : null}

        <PrimaryButton
          label={auth.sendingOtp ? 'SENDING…' : 'SEND OTP'}
          onPress={() => sendOtp(navigation)}
          disabled={!canSend || auth.sendingOtp}
          style={styles.cta}
          testID="login-send-otp"
        />

        <FlexSpacer />
        <AppText preset="caption" align="center">
          Device HHD-07 · Darkstore DS-BLR-04
        </AppText>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.screen},
  body: {flex: 1, paddingHorizontal: 28, paddingTop: 40, paddingBottom: 28},
  logo: {width: 60, height: 60, borderRadius: 16, marginBottom: 24},
  subtitle: {marginTop: 6},
  segment: {marginTop: 32},
  field: {marginTop: 20},
  error: {marginTop: 10},
  cta: {marginTop: 20},
});
