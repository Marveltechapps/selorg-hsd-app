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

/** Shared params for order pick-flow screens. */
export type OrderFlowParams = {
  orderId: string;
};

export type MainStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabsParamList> | undefined;
  OrderReceived: OrderFlowParams;
  BagScan: OrderFlowParams;
  OrderOverview: OrderFlowParams;
  ActivePick: OrderFlowParams;
  Completion: OrderFlowParams;
  Photo: OrderFlowParams;
  RackScan: OrderFlowParams;
  OrderComplete: OrderFlowParams;
  ProfileEdit: undefined;
  Notifications: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Main: NavigatorScreenParams<MainStackParamList> | undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
