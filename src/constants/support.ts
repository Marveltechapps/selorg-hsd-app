import {Alert, Linking} from 'react-native';
import {brand} from '../brand';

/** HSD operator helpline (same number as the rider and picker apps). */
export const SUPPORT_PHONE = brand.support.phone;

export function callSupport(): Promise<void> {
  if (!SUPPORT_PHONE) {
    Alert.alert('Call support', 'Support number not available yet.');
    return Promise.resolve();
  }
  const tel = `tel:${SUPPORT_PHONE.replace(/[^\d+]/g, '')}`;
  return Linking.openURL(tel).catch(() => {
    Alert.alert('Call support', `Unable to place a call. Dial ${SUPPORT_PHONE}`);
  });
}
