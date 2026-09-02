import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

export const BagLinkedChip: React.FC<{text: string}> = ({text}) => (
  <View style={styles.chip}>
    <AppText size={13} weight="700" color={palette.green600Text}>
      👝 {text}
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  chip: {
    backgroundColor: palette.accentTint10,
    borderWidth: 2,
    borderColor: palette.accentTint30,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
});
