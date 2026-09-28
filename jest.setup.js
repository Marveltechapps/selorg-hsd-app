/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => {
  const inset = {top: 0, right: 0, bottom: 0, left: 0};
  return {
    SafeAreaProvider: ({children}) => children,
    SafeAreaConsumer: ({children}) => children(inset),
    SafeAreaView: ({children}) => children,
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => ({x: 0, y: 0, width: 390, height: 844}),
  };
});

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(() => Promise.resolve({isConnected: true, isInternetReachable: true})),
}));

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useIsFocused: () => true,
    useFocusEffect: (effect) => {
      React.useEffect(() => {
        const cleanup = effect();
        return typeof cleanup === 'function' ? cleanup : undefined;
      }, [effect]);
    },
  };
});

jest.mock('react-native-vision-camera', () => {
  const React = require('react');
  const devices = [{id: 'back', position: 'back', hasTorch: true, physicalDevices: ['wide-angle-camera']}];
  return {
    Camera: React.forwardRef((props, _ref) => React.createElement('Camera', props)),
    useCameraDevice: () => devices[0],
    useCameraDevices: () => (globalThis.__cameraDevices ?? devices),
    getCameraDevice: (list, position) => list.find(d => d.position === position),
    useCodeScanner: ({onCodeScanned}) => ({onCodeScanned}),
  };
});
