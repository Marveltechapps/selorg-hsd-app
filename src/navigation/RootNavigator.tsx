import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {AuthNavigator} from './AuthNavigator';
import {MainShell} from './MainShell';
import {useAppSelector} from '../store/hooks';
import type {RootStackParamList} from '../types';
import {palette} from '../theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const status = useAppSelector(s => s.auth.status);

  if (status === 'bootstrapping') {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={palette.splashSpinner} size="large" />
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
    backgroundColor: palette.splashBackground,
  },
});
