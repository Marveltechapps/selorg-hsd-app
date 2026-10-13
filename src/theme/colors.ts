/**
 * Every colour is lifted verbatim from the HSD Scanner prototype
 * (design-source/HSD Scanner.dc.html). Names are semantic; raw hexes are the
 * single source. Do not introduce colours outside this file. The brand keys
 * (`green700`, `green800`, `greenTint*`, `primaryText`, `onPrimary`) come from
 * the active brand in `src/brands`; the names are kept from the Selorg design.
 */
import {brandColors} from '../brands';

/** `#RRGGBB` → `rgba(r,g,b,a)` with a two-decimal alpha. */
const tint = (hex: string, alpha: number): string => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
};

export const palette = {
  // brand primary
  green700: brandColors.primary,
  green800: brandColors.primaryPressed,
  green600Text: '#166534',
  greenTint06: tint(brandColors.primary, 0.06),
  greenTint10: tint(brandColors.primary, 0.1),
  greenTint12: tint(brandColors.primary, 0.12),
  primaryText: brandColors.primaryText,
  onPrimary: brandColors.onPrimary,

  // accent / success
  accent: '#48BB78',
  accentTint12: 'rgba(72,187,120,0.12)',
  accentTint18: 'rgba(72,187,120,0.18)',
  accentTint10: 'rgba(72,187,120,0.10)',
  accentTint30: 'rgba(72,187,120,0.30)',
  accentSoft: '#86EFAC',
  accentDashed: '#A7D3A9',
  successBg: '#ECFDF5',

  // ink
  ink: '#1A1A1A',
  inkSecondary: '#6B7280',
  inkTertiary: '#9CA3AF',
  slate400: '#94A3B8',
  slate500: '#64748B',

  // surfaces
  screen: '#F8FAFC',
  card: '#FFFFFF',
  inset: '#F1F5F9',
  hatchLight: '#EEF2F7',
  border: '#E2E8F0',
  borderDisabled: '#CBD5E1',
  pageBg: '#E5E7EB',

  // dark
  viewport: '#0B0F19',
  statusStrip: '#101828',
  simButton: '#1E293B',
  simBorder: '#334155',
  simTextDim: '#CBD5E1',

  // danger
  danger: '#EF4444',
  dangerDark: '#B91C1C',
  dangerDeep: '#991B1B',
  dangerDeepest: '#7F1D1D',
  dangerSoft: '#F87171',
  dangerSofter: '#FCA5A5',
  dangerBg: '#FEF2F2',
  dangerTint08: 'rgba(239,68,68,0.08)',
  dangerTint12: 'rgba(239,68,68,0.12)',
  dangerBorder35: 'rgba(239,68,68,0.35)',

  // warning / duplicate
  warning: '#F59E0B',
  warningSoft: '#FCD34D',
  warningDeep: '#92400E',
  warningBg: '#FEF3C7',
  warningBgSoft: '#FFFBEB',

  // info / offline queue
  info: '#3B82F6',
  infoSoft: '#93C5FD',
  infoDeep: '#1E40AF',
  infoBg: '#EFF6FF',

  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

export const colors = {
  primary: palette.green700,
  primaryPressed: palette.green800,
  primaryOnTint: palette.green600Text,

  screenBg: palette.screen,
  cardBg: palette.card,
  insetBg: palette.inset,
  border: palette.border,
  borderStrong: palette.border,
  borderDisabled: palette.borderDisabled,

  textPrimary: palette.ink,
  textSecondary: palette.inkSecondary,
  textTertiary: palette.inkTertiary,
  textOnPrimary: palette.onPrimary,

  success: palette.accent,
  danger: palette.danger,
  warning: palette.warning,
  info: palette.info,

  statusStrip: palette.statusStrip,
  viewport: palette.viewport,
} as const;

/** Sync-chip style tuples — mirrors renderVals() in the prototype. */
export const syncChip = {
  syncing: {label: 'SYNCING…', bg: 'rgba(59,130,246,0.2)', color: palette.infoSoft},
  failed: {label: 'SYNC FAILED', bg: 'rgba(239,68,68,0.2)', color: palette.dangerSofter},
  pending: {bg: 'rgba(245,158,11,0.2)', color: palette.warningSoft},
  synced: {label: 'SYNCED', bg: 'rgba(72,187,120,0.2)', color: palette.accentSoft},
} as const;

export const netChip = {
  online: {label: 'ONLINE', color: palette.accentSoft, bg: 'rgba(72,187,120,0.2)'},
  offline: {label: 'OFFLINE', color: palette.dangerSofter, bg: 'rgba(239,68,68,0.2)'},
} as const;

/** Scanner band styles — mirrors renderVals(). */
export const scannerBand = {
  unavailable: {label: 'SCANNER UNAVAILABLE', bg: palette.dangerTint12, color: palette.danger},
  scanning: {label: 'SCANNING…', bg: palette.greenTint12, color: palette.primaryText},
  ready: {label: 'SCANNER READY', bg: palette.accentTint12, color: palette.accent},
} as const;

/** Scan-feedback style map — mirrors fbMap in the prototype. */
export const feedbackStyles = {
  success: {bg: '#ECFDF5', accent: '#48BB78', text: '#166534', icon: '✓', tag: 'CONFIRMED', dismissable: false},
  queued: {bg: '#EFF6FF', accent: '#3B82F6', text: '#1E40AF', icon: '⧖', tag: 'QUEUED OFFLINE', dismissable: false},
  duplicate: {bg: '#FFFBEB', accent: '#F59E0B', text: '#92400E', icon: '⧉', tag: 'CHECK', dismissable: true},
  error: {bg: '#FEF2F2', accent: '#EF4444', text: '#991B1B', icon: '✕', tag: 'FAILED', dismissable: true},
  reject: {bg: '#FEF2F2', accent: '#B91C1C', text: '#7F1D1D', icon: '!', tag: 'REJECTED', dismissable: true},
} as const;
