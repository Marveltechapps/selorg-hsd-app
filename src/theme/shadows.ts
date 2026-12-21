import {Platform, ViewStyle} from 'react-native';
import {brand} from '../brand';

/**
 * button: box-shadow: 0 8px 20px -6px rgba(46,125,50,.45)
 * card:   box-shadow: 0 4px 14px -8px rgba(0,0,0,.15)
 */
export const shadows: Record<'button' | 'card' | 'none', ViewStyle> = {
  button: Platform.select({
    ios: {
      shadowColor: brand.colors.buttonShadow,
      shadowOffset: {width: 0, height: 8},
      shadowOpacity: 0.45,
      shadowRadius: 12,
    },
    android: {elevation: 6},
    default: {},
  }) as ViewStyle,
  card: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.15,
      shadowRadius: 10,
    },
    android: {elevation: 2},
    default: {},
  }) as ViewStyle,
  none: {},
};
