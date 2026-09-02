import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {AuthNavigator} from './AuthNavigator';
import {MainShell} from './MainShell';
import {useAppSelector} from '../store/hooks';
import type {RootStackParamList} from '../types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const authed = useAppSelector(s => s.auth.status === 'authenticated');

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
