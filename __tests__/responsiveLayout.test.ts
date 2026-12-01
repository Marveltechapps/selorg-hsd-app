import { resolveResponsiveLayout, tabBarSideInset } from '../src/hooks/useResponsiveLayout';

const WINDOWS = [
  { label: '4.0in', width: 320, height: 568 },
  { label: '6.1in', width: 390, height: 844 },
  { label: '6.7in', width: 430, height: 932 },
  { label: '7in portrait', width: 600, height: 960 },
  { label: '8in portrait', width: 800, height: 1280 },
  { label: '10in landscape', width: 1200, height: 800 },
  { label: '11in portrait', width: 834, height: 1194 },
  { label: '13in landscape', width: 1366, height: 1024 },
  { label: 'phone landscape', width: 844, height: 390 },
];

describe('hsd responsive layout', () => {
  it.each(WINDOWS)('$label column fits the window', ({ width, height }) => {
    const layout = resolveResponsiveLayout(width, height);
    if (layout.contentMaxWidth) {
      expect(layout.contentMaxWidth).toBeLessThanOrEqual(width);
      expect(layout.contentMaxWidth).toBeGreaterThan(0);
    }
    expect(layout.isNarrow).toBe(width < 380);
  });

  it('keeps portrait phones full width', () => {
    const phone = resolveResponsiveLayout(390, 844);
    expect(phone.isTablet).toBe(false);
    expect(phone.columns).toBe(1);
    expect(phone.contentMaxWidth).toBe(390);
    expect(phone.isCompactHeight).toBe(false);
  });

  it('marks a short landscape phone as compact height without shrinking the page', () => {
    const landscape = resolveResponsiveLayout(844, 390);
    expect(landscape.isLandscape).toBe(true);
    expect(landscape.isTablet).toBe(false);
    expect(landscape.isCompactHeight).toBe(true);
    expect(landscape.contentMaxWidth).toBe(844);
    expect(landscape.columns).toBe(1);
  });

  it('fills 7-inch through 13-inch windows with the same single column as a phone', () => {
    const seven = resolveResponsiveLayout(600, 960);
    const ten = resolveResponsiveLayout(800, 1280);
    const eleven = resolveResponsiveLayout(834, 1194);
    const thirteen = resolveResponsiveLayout(1366, 1024);
    expect(seven.isTablet).toBe(true);
    expect(seven.contentMaxWidth).toBe(600);
    expect(seven.columns).toBe(1);
    expect(seven.horizontalPadding).toBeLessThanOrEqual(24);
    expect(ten.contentMaxWidth).toBe(800);
    expect(ten.columns).toBe(1);
    expect(eleven.contentMaxWidth).toBe(834);
    expect(eleven.columns).toBe(1);
    expect(thirteen.contentMaxWidth).toBe(1366);
    expect(thirteen.columns).toBe(1);
  });

  it('keeps the bottom nav full width on phones and tablets', () => {
    expect(tabBarSideInset(320)).toBe(0);
    expect(tabBarSideInset(600)).toBe(0);
    expect(tabBarSideInset(1366)).toBe(0);
  });
});
