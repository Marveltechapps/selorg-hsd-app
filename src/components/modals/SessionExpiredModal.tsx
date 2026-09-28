import React, {useState} from 'react';
import {Modal, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {PrimaryButton} from '../buttons/PrimaryButton';
import {useAppSelector} from '../../store/hooks';
import {useAuth} from '../../hooks/useAuth';
import {palette, radius} from '../../theme';

export const SessionExpiredModal: React.FC = () => {
  const visible = useAppSelector(s => s.device.sessionExpired);
  const accessReason = useAppSelector(s => s.device.sessionEndReason);
  const {forceSignOut} = useAuth();
  const [pending, setPending] = useState(false);

  const onSignInAgain = async () => {
    if (pending) {
      return;
    }
    setPending(true);
    try {
      await forceSignOut();
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onSignInAgain}>
      <View style={styles.scrim}>
        <View style={styles.card}>
          <AppText size={44}>⏱</AppText>
          <AppText size={20} weight="800" style={styles.title}>
            {accessReason ? 'Access denied' : 'Session expired'}
          </AppText>
          <AppText size={14} color={palette.inkSecondary} align="center" style={styles.body}>
            {accessReason ??
              'Your session timed out for security. Sign in again to continue — your progress is saved.'}
          </AppText>
          <PrimaryButton
            label={pending ? 'SIGNING OUT…' : 'SIGN IN AGAIN'}
            onPress={onSignInAgain}
            disabled={pending}
            style={styles.cta}
            testID="session-signin"
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(11,15,25,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.xl4,
    padding: 28,
    alignItems: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 420,
  },
  title: {marginTop: 8},
  body: {marginTop: 6},
  cta: {marginTop: 20, alignSelf: 'stretch', height: 52},
});
