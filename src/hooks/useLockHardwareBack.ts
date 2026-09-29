import {useCallback, useEffect, useRef} from 'react';
import {BackHandler} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {MainStackParamList} from '../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

interface Options {
  /**
   * When hardware/gesture back is pressed, run this instead of popping.
   * The hook sets allowLeave before invoking so a reset/navigate can proceed.
   */
  onBlockedLeave?: () => void;
}

/**
 * Blocks Android hardware back and swipe-back from removing the current screen.
 * Use `allowLeave()` before intentional CTA navigation.
 */
export function useLockHardwareBack(options?: Options): {
  allowLeave: () => void;
} {
  const navigation = useNavigation<Nav>();
  const allowRef = useRef(false);
  const onBlockedLeaveRef = useRef(options?.onBlockedLeave);
  onBlockedLeaveRef.current = options?.onBlockedLeave;

  const allowLeave = useCallback(() => {
    allowRef.current = true;
  }, []);

  useEffect(() => {
    const onHardware = () => {
      if (allowRef.current) {
        return false;
      }
      const redirect = onBlockedLeaveRef.current;
      if (redirect) {
        allowRef.current = true;
        redirect();
      }
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onHardware);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', e => {
      const actionType = e.data.action.type;
      if (allowRef.current || actionType === 'RESET') {
        return;
      }
      e.preventDefault();
      const redirect = onBlockedLeaveRef.current;
      if (redirect) {
        allowRef.current = true;
        redirect();
      }
    });
    return unsub;
  }, [navigation]);

  return {allowLeave};
}
