import {CommonActions, createNavigationContainerRef} from '@react-navigation/native';
import type {RootStackParamList, MainStackParamList, MainTabsParamList} from '../types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

type MainScreen = keyof MainStackParamList;
type MainTab = keyof MainTabsParamList;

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

/**
 * Reset authenticated navigation to MainTabs only (drops order-flow stack)
 * so Android back cannot return to completed pick screens.
 */
export function resetToMainTabs(tab: MainTab = 'Home'): void {
  if (!navigationRef.isReady()) {
    return;
  }

  const tabRoutes: {name: MainTab}[] = [
    {name: 'Home'},
    {name: 'Tasks'},
    {name: 'Profile'},
  ];
  const tabIndex = Math.max(
    0,
    tabRoutes.findIndex(r => r.name === tab),
  );

  navigationRef.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {
            index: 0,
            routes: [
              {
                name: 'MainTabs',
                state: {
                  index: tabIndex,
                  routes: tabRoutes,
                },
              },
            ],
          },
        },
      ],
    }),
  );
}

/**
 * Reset Main stack to MainTabs + one flow screen (dev simulator jumps).
 * Avoids a polluted back stack when jumping mid-flow.
 */
export function resetToMainScreen(
  name: Exclude<MainScreen, 'MainTabs'>,
  params?: object,
): void {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {
            index: 1,
            routes: [
              {
                name: 'MainTabs',
                state: {
                  index: 0,
                  routes: [{name: 'Home'}, {name: 'Tasks'}, {name: 'Profile'}],
                },
              },
              {name, params},
            ],
          },
        },
      ],
    }),
  );
}

export function goBack(): void {
  if (navigationRef.isReady() && navigationRef.canGoBack()) {
    navigationRef.goBack();
  }
}
