import {useMemo} from 'react';
import {useWindowDimensions, type ViewStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

/** Breakpoints based on the shorter side / width — not device model names. */
export const BREAKPOINTS = {
  phoneMax: 599,
  tabletMin: 600,
  largeTablet: 800,
  xlTablet: 1024,
} as const;

export function resolveResponsiveLayout(width: number, height: number) {
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  const isLandscape = w > h && h > 0;
  const shortest = Math.min(w, h);
  // Landscape phones stay phones. A 7" tablet (shortest side ~600) is a tablet.
  const isTablet = shortest >= BREAKPOINTS.tabletMin;
  const isCompactHeight = h > 0 && h < 700;
  const isNarrow = w > 0 && w < 380;
  // Home, tasks, profile and login split into panes when this is above 1.
  // That reflow is what left a blank half of the iPad. Keep the phone stack.
  const columns = 1;

  return {
    width: w,
    height: h,
    isLandscape,
    shortest,
    isTablet,
    isCompactHeight,
    isNarrow,
    /** Page width is the window. Callers must not center a smaller column. */
    contentMaxWidth: w,
    columns,
    horizontalPadding: isTablet ? (w >= BREAKPOINTS.xlTablet ? 24 : 20) : 20,
  };
}

/** Bottom nav spans the window, same as the page content. */
export function tabBarSideInset(_windowWidth?: number, _max = 720): number {
  return 0;
}

export function useResponsiveLayout() {
  const {width, height} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const snapshot = resolveResponsiveLayout(width, height);

  const contentStyle = useMemo<ViewStyle>(
    () => ({
      width: '100%',
      alignSelf: 'stretch',
    }),
    [],
  );

  /** Extra bottom padding for sticky footers / CTAs above home indicator. */
  const footerPaddingBottom = 14 + insets.bottom;

  return {
    ...snapshot,
    insets,
    contentStyle,
    footerPaddingBottom,
  };
}
