import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleProp, ViewStyle} from 'react-native';
import {keyframes} from '../../theme';

/** hsdPop: scale .55 → 1.08 → 1, opacity 0 → 1 */
export const PopIn: React.FC<{children: React.ReactNode; style?: StyleProp<ViewStyle>}> = ({
  children,
  style,
}) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: keyframes.pop,
      easing: Easing.out(Easing.back(2)),
      useNativeDriver: true,
    }).start();
  }, [anim]);

  return (
    <Animated.View
      style={[
        {
          opacity: anim,
          transform: [
            {scale: anim.interpolate({inputRange: [0, 1], outputRange: [0.55, 1]})},
          ],
        },
        style,
      ]}>
      {children}
    </Animated.View>
  );
};
