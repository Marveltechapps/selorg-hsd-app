import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {BottomTabNavigator} from './BottomTabNavigator';
import {
  OrderReceivedScreen,
  BagScanScreen,
  OrderOverviewScreen,
  ActivePickScreen,
  CompletionScreen,
  PhotoScreen,
  RackScanScreen,
  OrderCompleteScreen,
  ProfileEditScreen,
} from '../screens';
import type {MainStackParamList} from '../types';

const Stack = createNativeStackNavigator<MainStackParamList>();

export const MainNavigator: React.FC = () => (
  <Stack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
    <Stack.Screen name="MainTabs" component={BottomTabNavigator} />
    <Stack.Screen name="OrderReceived" component={OrderReceivedScreen} />
    <Stack.Screen name="BagScan" component={BagScanScreen} />
    <Stack.Screen name="OrderOverview" component={OrderOverviewScreen} />
    <Stack.Screen name="ActivePick" component={ActivePickScreen} />
    <Stack.Screen name="Completion" component={CompletionScreen} />
    <Stack.Screen name="Photo" component={PhotoScreen} />
    <Stack.Screen name="RackScan" component={RackScanScreen} />
    <Stack.Screen name="OrderComplete" component={OrderCompleteScreen} />
    <Stack.Screen name="ProfileEdit" component={ProfileEditScreen} />
  </Stack.Navigator>
);
