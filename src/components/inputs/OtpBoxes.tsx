import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette, radius} from '../../theme';

interface OtpBoxesProps {
  digits: string[];
  length?: number;
}

export const OtpBoxes: React.FC<OtpBoxesProps> = ({digits, length = 4}) => {
  const {isCompactHeight, isNarrow, width} = useResponsiveLayout();
  const capBoxes = width >= 600;
  const boxHeight = isCompactHeight || isNarrow ? 52 : 64;
  const filled = digits.filter(Boolean).length;
  return (
    <View style={[styles.row, capBoxes && styles.rowCapped]}>
      {Array.from({length}).map((_, i) => {
        const active = i < filled || i === filled;
        return (
          <View
            key={i}
            style={[
              styles.box,
              capBoxes ? styles.boxCapped : styles.boxFlex,
              {height: boxHeight, borderColor: active ? palette.green700 : palette.border},
            ]}>
            <AppText size={isCompactHeight ? 24 : 28} weight="800">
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
  rowCapped: {justifyContent: 'center', alignSelf: 'center', width: '100%'},
  box: {
    borderWidth: 2,
    borderRadius: radius.xl,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFlex: {flex: 1, minWidth: 0},
  boxCapped: {flex: 0, width: 76, maxWidth: 76},
});
