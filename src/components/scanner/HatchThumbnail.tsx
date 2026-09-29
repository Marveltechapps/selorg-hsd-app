import React from 'react';
import {StyleSheet, View} from 'react-native';
import {palette, radius} from '../../theme';

/** stand-in for the repeating-linear-gradient hatch thumbnail in the prototype */
export const HatchThumbnail: React.FC<{size?: number; rounded?: number}> = ({
  size = 44,
  rounded = radius.md,
}) => {
  const stripes = Math.ceil((size * 1.5) / 12);
  return (
    <View style={[styles.wrap, {width: size, height: size, borderRadius: rounded}]}>
      <View style={[styles.inner, {transform: [{rotate: '45deg'}]}]}>
        {Array.from({length: stripes}).map((_, i) => (
          <View
            key={i}
            style={{
              width: 6,
              height: size * 2,
              backgroundColor: i % 2 === 0 ? palette.hatchLight : palette.border,
            }}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {overflow: 'hidden', backgroundColor: palette.hatchLight},
  inner: {flexDirection: 'row', position: 'absolute', top: -20, left: -20},
});
