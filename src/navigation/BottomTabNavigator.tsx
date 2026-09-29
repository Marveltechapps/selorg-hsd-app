import React from 'react';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {HomeScreen} from '../screens/home/HomeScreen';
import {TasksScreen} from '../screens/tasks/TasksScreen';
import {ProfileScreen} from '../screens/profile/ProfileScreen';
import {BottomNavBar} from '../components/navigation';
import type {MainTabsParamList} from '../types';

const Tab = createBottomTabNavigator<MainTabsParamList>();

const renderTabBar = (props: BottomTabBarProps) => <BottomNavBar {...props} />;

export const BottomTabNavigator: React.FC = () => (
  <Tab.Navigator screenOptions={{headerShown: false}} tabBar={renderTabBar}>
    <Tab.Screen name="Home" component={HomeScreen} />
    <Tab.Screen name="Tasks" component={TasksScreen} />
    <Tab.Screen name="Profile" component={ProfileScreen} />
  </Tab.Navigator>
);
