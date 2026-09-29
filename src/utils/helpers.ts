import type {ViewStyle, TextStyle} from 'react-native';

export const noop = () => {};

export const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export const range = (n: number) => Array.from({length: n}, (_, i) => i);

type Style = ViewStyle | TextStyle | false | null | undefined;

/** merge an array of conditional styles (cx-style) */
export const sx = (...styles: Style[]) => styles.filter(Boolean) as (ViewStyle | TextStyle)[];
