/** 4-based spacing scale + the screen paddings the prototype repeats. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  s: 6,
  sm: 8,
  m: 10,
  md: 12,
  lg: 14,
  xl: 16,
  xl2: 20,
  xl3: 24,
  xl4: 28,
  xl5: 32,
  xl6: 40,
  xl7: 64,
} as const;

export const layout = {
  screenPaddingH: 20,
  screenPaddingHWide: 28,
  screenPaddingV: 16,
  authPaddingTop: 64,
  headerHeight: 48,
  primaryButtonHeight: 56,
  primaryButtonHeightLg: 58,
  inputHeight: 56,
  keypadKeyHeight: 52,
  otpBoxHeight: 64,
} as const;
