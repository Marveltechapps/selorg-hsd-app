import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {palette, radius} from '../../theme';

interface OtpBoxesProps {
  digits: string[];
  length?: number;
}

export const OtpBoxes: React.FC<OtpBoxesProps> = ({digits, length = 4}) => {
  const filled = digits.filter(Boolean).length;
  return (
    <View style={styles.row}>
      {Array.from({length}).map((_, i) => {
        // prototype: border green when filled OR is the active (next) slot; else grey
        const active = i < filled || i === filled;
        return (
          <View key={i} style={[styles.box, {borderColor: active ? palette.green700 : palette.border}]}>
            <AppText size={28} weight="800">
              {digits[i] ?? ''}
            </AppText>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 12, justifyContent: 'space-between'},
  box: {
    flex: 1,
    height: 64,
    borderWidth: 2,
    borderRadius: radius.xl,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
