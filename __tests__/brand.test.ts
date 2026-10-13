import {BRAND_KEY, brandAssets} from '../src/brands';
import selorg from '../src/brands/selorg';
import sodakku from '../src/brands/sodakku';
import {colors, palette, scannerBand} from '../src/theme/colors';

describe('active brand', () => {
  it('defaults to selorg', () => {
    expect(BRAND_KEY).toBe('selorg');
    expect(brandAssets.splash).toBeUndefined();
  });

  it('keeps the original Selorg palette values', () => {
    expect(palette.green700).toBe('#2E7D32');
    expect(palette.green800).toBe('#1B5E20');
    expect(palette.green600Text).toBe('#166534');
    expect(palette.greenTint06).toBe('rgba(46,125,50,0.06)');
    expect(palette.greenTint10).toBe('rgba(46,125,50,0.10)');
    expect(palette.greenTint12).toBe('rgba(46,125,50,0.12)');
    expect(palette.primaryText).toBe('#2E7D32');
    expect(palette.onPrimary).toBe('#FFFFFF');
    expect(colors.primary).toBe('#2E7D32');
    expect(colors.textOnPrimary).toBe('#FFFFFF');
    expect(scannerBand.scanning.color).toBe('#2E7D32');
  });
});

describe('brand registry', () => {
  it('selorg uses the existing logo and no splash artwork', () => {
    expect(selorg.assets.logo).toBeDefined();
    expect(selorg.assets.splash).toBeUndefined();
  });

  it('sodakku uses #F3E008 and a full-screen splash', () => {
    expect(sodakku.colors.primary).toBe('#F3E008');
    expect(sodakku.colors.onPrimary).not.toBe('#FFFFFF');
    expect(sodakku.assets.splash).toBeDefined();
    expect(sodakku.assets.splashBackground).toMatch(/^#[0-9A-F]{6}$/);
  });
});
