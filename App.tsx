import React from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DefaultTheme,
  type Theme,
} from '@react-navigation/native';
import {store} from './src/store';
import {useAppSelector} from './src/store/hooks';
import {navigationRef} from './src/navigation/navigationRef';
import {RootNavigator} from './src/navigation/RootNavigator';
import {RootOverlays} from './src/navigation/RootOverlays';
import {AppInit} from './src/app/AppInit';
import {palette} from './src/theme';

const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: palette.green700,
    background: palette.screen,
    card: palette.card,
    text: palette.ink,
    border: palette.border,
    notification: palette.danger,
  },
};

const AppStatusBar: React.FC = () => {
  const authed = useAppSelector(s => s.auth.status === 'authenticated');
  return (
    <StatusBar
      barStyle={authed ? 'light-content' : 'dark-content'}
      backgroundColor={authed ? palette.statusStrip : palette.screen}
    />
  );
};

const App: React.FC = () => (
  <Provider store={store}>
    <SafeAreaProvider>
      <AppStatusBar />
      <View style={styles.root}>
        <NavigationContainer ref={navigationRef} theme={navTheme}>
          <AppInit />
          <RootNavigator />
        </NavigationContainer>
        <RootOverlays />
      </View>
    </SafeAreaProvider>
  </Provider>
);

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: palette.screen},
});

export default App;
