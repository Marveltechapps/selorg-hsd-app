import React, {useState} from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AppText, FlexSpacer} from '../../components/common';
import {SegmentedControl, PrimaryButton} from '../../components/buttons';
import {TextField} from '../../components/inputs';
import {useAuth} from '../../hooks';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useAppDispatch} from '../../store/hooks';
import {authActions} from '../../store/slices/authSlice';
import {validateLoginIdentity} from '../../utils';
import {palette} from '../../theme';
import type {AuthStackParamList} from '../../types';
import {openLegalPage} from '../../constants/legal';
import {brand} from '../../brand';

const logo = brand.assets.logo;

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const {auth, sendOtp} = useAuth();
  const {contentStyle, isLandscape, columns} = useResponsiveLayout();
  const wide = columns >= 2;
  const isPhone = auth.method === 'phone';
  const [fieldError, setFieldError] = useState<{mobile?: string; email?: string}>({});
  const [attempted, setAttempted] = useState(false);

  const onChangeMobile = (t: string) => {
    dispatch(authActions.setMobile(t));
    if (attempted) {
      const next = validateLoginIdentity({method: 'phone', mobile: t, email: auth.email});
      setFieldError(next?.mobile ? {mobile: next.mobile} : {});
    } else {
      setFieldError({});
    }
  };

  const onChangeEmail = (t: string) => {
    dispatch(authActions.setEmail(t));
    if (attempted) {
      const next = validateLoginIdentity({method: 'email', mobile: auth.mobile, email: t});
      setFieldError(next?.email ? {email: next.email} : {});
    } else {
      setFieldError({});
    }
  };

  const onMethodChange = (m: typeof auth.method) => {
    dispatch(authActions.setLoginMethod(m));
    setFieldError({});
    setAttempted(false);
  };

  const onSubmit = async () => {
    if (auth.sendingOtp) {
      return;
    }
    setAttempted(true);
    const errors = validateLoginIdentity({
      method: auth.method,
      mobile: auth.mobile,
      email: auth.email,
    });
    if (errors) {
      setFieldError({mobile: errors.mobile, email: errors.email});
      return;
    }
    setFieldError({});
    await sendOtp(navigation);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, contentStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          <View style={[styles.body, isLandscape && styles.bodyLandscape, wide && styles.bodySplit]}>
            <View style={wide ? styles.pane : undefined}>
            <Image source={logo} style={styles.logo} />
            <AppText preset="h1">HSD Scanner</AppText>
            <AppText preset="subtitle" style={styles.subtitle}>
              Sign in to your handheld device
            </AppText>
            </View>
            <View style={wide ? styles.pane : undefined}>

            <SegmentedControl
              style={styles.segment}
              value={auth.method}
              onChange={onMethodChange}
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
                onChangeText={onChangeMobile}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={10}
                returnKeyType="done"
                onSubmitEditing={onSubmit}
                placeholder="98765 43210"
                testID="login-mobile"
                error={fieldError.mobile}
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
                onChangeText={onChangeEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={60}
                returnKeyType="done"
                onSubmitEditing={onSubmit}
                placeholder={brand.login.emailPlaceholder}
                testID="login-email"
                error={fieldError.email}
                prefix={<AppText size={17}>✉</AppText>}
              />
            )}

            {auth.error && !fieldError.mobile && !fieldError.email ? (
              <AppText size={12} color={palette.danger} style={styles.error}>
                {auth.error}
              </AppText>
            ) : null}

            <PrimaryButton
              label={auth.sendingOtp ? 'SENDING…' : 'SEND OTP'}
              onPress={onSubmit}
              disabled={auth.sendingOtp}
              style={styles.cta}
              testID="login-send-otp"
            />

            {!isLandscape ? <FlexSpacer /> : <View style={styles.spacerSm} />}
            <AppText preset="caption" align="center">
              Device and darkstore load from your profile after sign-in
            </AppText>
            <AppText preset="caption" align="center" style={styles.legal}>
              <AppText
                preset="caption"
                weight="700"
                color={palette.green700}
                onPress={() => {
                  void openLegalPage('terms');
                }}>
                Terms
              </AppText>
              {'  ·  '}
              <AppText
                preset="caption"
                weight="700"
                color={palette.green700}
                onPress={() => {
                  void openLegalPage('privacy');
                }}>
                Privacy Policy
              </AppText>
            </AppText>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.screen},
  flex: {flex: 1},
  scroll: {flexGrow: 1, paddingHorizontal: 28, paddingTop: 40, paddingBottom: 28},
  body: {flexGrow: 1},
  bodyLandscape: {paddingTop: 8},
  bodySplit: {flexDirection: 'row', alignItems: 'center', gap: 36},
  pane: {flex: 1, minWidth: 0},
  logo: {width: 60, height: 60, borderRadius: 16, marginBottom: 24},
  subtitle: {marginTop: 6},
  segment: {marginTop: 32},
  field: {marginTop: 20},
  error: {marginTop: 10},
  cta: {marginTop: 20},
  spacerSm: {height: 24},
  legal: {marginTop: 14},
});
