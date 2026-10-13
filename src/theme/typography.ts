import {Platform, TextStyle} from 'react-native';
import {palette} from './colors';

/**
 * The prototype uses `Arial, Helvetica, sans-serif` and `Consolas, monospace`.
 * On device we map to the platform system face and monospace face.
 */
export const fontFamily = {
  sans: Platform.select({ios: 'Helvetica Neue', android: 'sans-serif', default: 'System'}),
  sansMedium: Platform.select({ios: 'Helvetica Neue', android: 'sans-serif-medium', default: 'System'}),
  mono: Platform.select({ios: 'Menlo', android: 'monospace', default: 'monospace'}),
} as const;

export const fontWeight = {
  regular: '400',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const;

export const fontSize = {
  xs: 10,
  s: 11,
  sm: 12,
  base: 13,
  md: 14,
  lg: 15,
  xl: 16,
  xl2: 17,
  xl3: 19,
  xl4: 20,
  xl5: 22,
  xl6: 24,
  xl7: 26,
  xl8: 28,
  xl9: 30,
} as const;

type Preset = TextStyle;

export const textPresets: Record<string, Preset> = {
  display: {fontSize: 30, fontWeight: '800', letterSpacing: -0.5, color: palette.ink},
  h1: {fontSize: 28, fontWeight: '800', letterSpacing: -0.5, color: palette.ink},
  h2: {fontSize: 26, fontWeight: '800', color: palette.ink},
  h3: {fontSize: 22, fontWeight: '800', color: palette.ink},
  title: {fontSize: 20, fontWeight: '800', color: palette.ink},
  subtitle: {fontSize: 15, color: palette.inkSecondary},
  body: {fontSize: 14, color: palette.ink},
  bodyStrong: {fontSize: 14, fontWeight: '700', color: palette.ink},
  small: {fontSize: 13, color: palette.inkSecondary},
  label: {fontSize: 12, fontWeight: '700', color: palette.inkSecondary, letterSpacing: 0.5},
  eyebrow: {fontSize: 13, fontWeight: '800', letterSpacing: 0.5},
  chip: {fontSize: 10, fontWeight: '800', letterSpacing: 0.5},
  caption: {fontSize: 11, color: palette.inkTertiary},
  mono: {fontFamily: fontFamily.mono, fontWeight: '700', color: palette.ink},
  monoBig: {fontFamily: fontFamily.mono, fontWeight: '800', fontSize: 24, color: palette.primaryText},
  buttonLabel: {fontSize: 16, fontWeight: '800', letterSpacing: 0.5, color: palette.white},
};

export const typography = {fontFamily, fontWeight, fontSize, textPresets};
