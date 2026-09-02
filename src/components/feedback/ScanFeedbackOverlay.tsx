import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {PopIn} from './PopIn';
import {PrimaryButton} from '../buttons/PrimaryButton';
import {useAppSelector} from '../../store/hooks';
import {selectFeedbackStyle} from '../../store/selectors';
import {scanRunner} from '../../services/scan/scanRunner';
import {fontFamily} from '../../theme';

export const ScanFeedbackOverlay: React.FC = () => {
  const feedback = useAppSelector(s => s.scanner.feedback);
  const fb = useAppSelector(selectFeedbackStyle);

  if (!feedback) {
    return null;
  }

  return (
    <View style={[StyleSheet.absoluteFill, styles.root, {backgroundColor: fb.bg}]}>
      <PopIn style={[styles.badge, {backgroundColor: fb.accent}]}>
        <AppText size={56} color="#fff">
          {fb.icon}
        </AppText>
      </PopIn>
      <AppText size={12} weight="800" color={fb.text} style={styles.tag}>
        {fb.tag}
      </AppText>
      <AppText size={26} weight="800" color={fb.text} style={styles.title}>
        {feedback.title}
      </AppText>
      <AppText size={15} color={fb.text} align="center" style={styles.detail}>
        {feedback.detail}
      </AppText>
      {fb.dismissable ? (
        <PrimaryButton
          label="RETRY SCAN"
          onPress={() => scanRunner.dismiss()}
          style={[styles.retry, {backgroundColor: fb.accent}]}
          testID="feedback-retry"
        />
      ) : (
        <AppText size={12} color={fb.text} style={styles.auto}>
          ◉ ready for next scan…
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {alignItems: 'center', justifyContent: 'center', padding: 32, zIndex: 50},
  badge: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: {letterSpacing: 1.5, marginTop: 20},
  title: {marginTop: 6},
  detail: {marginTop: 8, maxWidth: 280, lineHeight: 20, opacity: 0.9},
  retry: {marginTop: 24, paddingHorizontal: 40, alignSelf: 'center'},
  auto: {marginTop: 22, opacity: 0.7, fontFamily: fontFamily.mono},
});
