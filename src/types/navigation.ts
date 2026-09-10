import type {NavigatorScreenParams} from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Otp: undefined;
};

export type MainTabsParamList = {
  Home: undefined;
  Tasks: undefined;
  Profile: undefined;
};

export type MainStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabsParamList> | undefined;
  OrderReceived: undefined;
  BagScan: undefined;
  OrderOverview: undefined;
  ActivePick: undefined;
  Completion: undefined;
  Photo: undefined;
  RackScan: undefined;
  OrderComplete: undefined;
  ProfileEdit: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Main: NavigatorScreenParams<MainStackParamList> | undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends MainStackParamList, AuthStackParamList {}
  }
}
