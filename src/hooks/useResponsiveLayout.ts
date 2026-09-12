import {useMemo} from 'react';
import {useWindowDimensions, type ViewStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

/** Breakpoints based on shortest side / width — not device model names. */
export const BREAKPOINTS = {
  phoneMax: 599,
  tabletMin: 600,
  contentMax: 560,
  contentMaxWide: 720,
} as const;

export function useResponsiveLayout() {
  const {width, height} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const shortest = Math.min(width, height);
  const isTablet = shortest >= BREAKPOINTS.tabletMin;
  const isCompactHeight = height < 700;
  const isNarrow = width < 380;

  const contentMaxWidth = isTablet
    ? isLandscape
      ? BREAKPOINTS.contentMaxWide
      : BREAKPOINTS.contentMax
    : undefined;

  const contentStyle = useMemo<ViewStyle | undefined>(() => {
    if (!contentMaxWidth) {
      return undefined;
    }
    return {
      width: '100%',
      maxWidth: contentMaxWidth,
      alignSelf: 'center',
    };
  }, [contentMaxWidth]);

  /** Extra bottom padding for sticky footers / CTAs above home indicator. */
  const footerPaddingBottom = 14 + insets.bottom;

  return {
    width,
    height,
    insets,
    isLandscape,
    isTablet,
    isCompactHeight,
    isNarrow,
    contentMaxWidth,
    contentStyle,
    footerPaddingBottom,
  };
}
