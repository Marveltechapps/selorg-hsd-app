import {createNavigationContainerRef} from '@react-navigation/native';
import type {RootStackParamList, MainStackParamList} from '../types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

type MainScreen = keyof MainStackParamList;

/**
 * Navigate to a screen inside the authenticated MainNavigator from anywhere
 * (simulator, scan engine, session flow) using the root container ref.
 */
export function navigate(name: MainScreen | string, params?: object): void {
  if (!navigationRef.isReady()) {
    return;
  }
  navigationRef.navigate('Main' as never, {screen: name, params} as never);
}

/** Jump to a bottom tab (clears the order-flow stack above the tabs). */
export function resetToMainTabs(tab: 'Home' | 'Tasks' | 'Profile' = 'Home'): void {
  if (!navigationRef.isReady()) {
    return;
  }
  navigationRef.navigate('Main' as never, {
    screen: 'MainTabs',
    params: {screen: tab},
  } as never);
}

export function goBack(): void {
  if (navigationRef.isReady() && navigationRef.canGoBack()) {
    navigationRef.goBack();
  }
}
