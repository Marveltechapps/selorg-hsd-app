import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleProp, ViewStyle} from 'react-native';
import {keyframes} from '../../theme';

interface PulsingDotProps {
  size?: number;
  color: string;
  haloColor?: string;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/** hsdBlink: opacity 1 → 0.2 → 1 */
export const PulsingDot: React.FC<PulsingDotProps> = ({
  size = 9,
  color,
  haloColor,
  duration = keyframes.bandBlink,
  style,
}) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, duration]);

  const opacity = anim.interpolate({inputRange: [0, 1], outputRange: [1, 0.2]});

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity,
        },
        haloColor && {
          shadowColor: haloColor,
          shadowOpacity: 0.6,
          shadowRadius: size,
          shadowOffset: {width: 0, height: 0},
        },
        style,
      ]}
    />
  );
};
