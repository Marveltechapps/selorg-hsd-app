export {colors, palette, syncChip, netChip, scannerBand, feedbackStyles} from './colors';
export {typography, fontFamily, fontWeight, fontSize, textPresets} from './typography';
export {spacing, layout} from './spacing';
export {radius} from './radius';
export {shadows} from './shadows';
export {timings, keyframes} from './animations';

import {colors, palette} from './colors';
import {typography} from './typography';
import {spacing, layout} from './spacing';
import {radius} from './radius';
import {shadows} from './shadows';
import {timings, keyframes} from './animations';

export const theme = {
  colors,
  palette,
  typography,
  spacing,
  layout,
  radius,
  shadows,
  timings,
  keyframes,
} as const;

export type Theme = typeof theme;
