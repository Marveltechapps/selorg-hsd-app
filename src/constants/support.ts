import {Alert, Linking} from 'react-native';

/** HSD operator helpline (same number as the rider and picker apps). */
export const SUPPORT_PHONE = '+91 9444183378';

export function callSupport(): Promise<void> {
  const tel = `tel:${SUPPORT_PHONE.replace(/[^\d+]/g, '')}`;
  return Linking.openURL(tel).catch(() => {
    Alert.alert('Call support', `Unable to place a call. Dial ${SUPPORT_PHONE}`);
  });
}
