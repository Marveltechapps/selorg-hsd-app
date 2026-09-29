import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {PrimaryButton} from '../buttons/PrimaryButton';
import {PulsingDot} from './PulsingDot';
import {palette} from '../../theme';

export const LoadingState: React.FC<{label?: string}> = ({label = 'Loading…'}) => (
  <View style={styles.center}>
    <ActivityIndicator color={palette.green700} size="large" />
    <AppText preset="small" style={styles.gap}>
      {label}
    </AppText>
  </View>
);

export const ErrorState: React.FC<{message?: string; onRetry?: () => void}> = ({
  message = 'Something went wrong.',
  onRetry,
}) => (
  <View style={styles.center}>
    <AppText size={40}>✕</AppText>
    <AppText preset="bodyStrong" align="center" style={styles.gap}>
      {message}
    </AppText>
    {onRetry ? (
      <PrimaryButton label="RETRY" onPress={onRetry} style={styles.retry} />
    ) : null}
  </View>
);

export const EmptyState: React.FC<{
  title: string;
  subtitle?: string;
  live?: boolean;
}> = ({title, subtitle, live = false}) => (
  <View style={styles.center}>
    {live ? (
      <PulsingDot size={16} color={palette.accent} haloColor={palette.accent} duration={1600} />
    ) : (
      <AppText size={40}>▢</AppText>
    )}
    <AppText preset="display" align="center" style={styles.emptyTitle}>
      {title}
    </AppText>
    {subtitle ? (
      <AppText size={14} weight="700" color={palette.accent}>
        {subtitle}
      </AppText>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24},
  gap: {marginTop: 4},
  retry: {marginTop: 12, alignSelf: 'stretch'},
  emptyTitle: {lineHeight: 34},
});
