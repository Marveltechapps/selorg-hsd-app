import React from 'react';
import {StyleSheet, View} from 'react-native';
import {KeypadButton} from '../buttons/KeypadButton';

interface NumericKeypadProps {
  onDigit: (d: string) => void;
  onDelete: () => void;
}

export const NumericKeypad: React.FC<NumericKeypadProps> = ({onDigit, onDelete}) => (
  <View style={styles.grid}>
    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
      <View key={d} style={styles.cell}>
        <KeypadButton label={d} onPress={() => onDigit(d)} testID={`otp-key-${d}`} />
      </View>
    ))}
    <View style={styles.cell} />
    <View style={styles.cell}>
      <KeypadButton label="0" onPress={() => onDigit('0')} testID="otp-key-0" />
    </View>
    <View style={styles.cell}>
      <KeypadButton label="⌫" onPress={onDelete} muted testID="otp-key-del" />
    </View>
  </View>
);

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  cell: {width: '33.333%', padding: 5},
});
