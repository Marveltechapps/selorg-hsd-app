import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Image, StyleSheet, View} from 'react-native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {AuthNavigator} from './AuthNavigator';
import {MainShell} from './MainShell';
import {useAppSelector} from '../store/hooks';
import type {RootStackParamList} from '../types';
import {palette} from '../theme';
import {brandAssets} from '../brands';

const Stack = createNativeStackNavigator<RootStackParamList>();

const BrandSplash: React.FC<{source: number}> = ({source}) => (
  <View
    style={[styles.brandSplash, {backgroundColor: brandAssets.splashBackground ?? palette.screen}]}
    testID="brand-splash">
    <Image source={source} style={styles.brandSplashImage} resizeMode="contain" />
  </View>
);

export const RootNavigator: React.FC = () => {
  const status = useAppSelector(s => s.auth.status);
  const splashMinMs = brandAssets.splash ? brandAssets.splashMinMs ?? 0 : 0;
  const [splashHeld, setSplashHeld] = useState(splashMinMs > 0);

  useEffect(() => {
    if (!splashHeld) {
      return;
    }
    const t = setTimeout(() => setSplashHeld(false), splashMinMs);
    return () => clearTimeout(t);
  }, [splashHeld, splashMinMs]);

  if (status === 'bootstrapping' || splashHeld) {
    if (brandAssets.splash) {
      return <BrandSplash source={brandAssets.splash} />;
    }
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={palette.green700} size="large" />
      </View>
    );
  }

  const authed = status === 'authenticated';

  return (
    <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade'}}>
      {authed ? (
        <Stack.Screen name="Main" component={MainShell} />
      ) : (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      )}
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.screen,
  },
  brandSplash: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  brandSplashImage: {width: '100%', height: '100%'},
});
