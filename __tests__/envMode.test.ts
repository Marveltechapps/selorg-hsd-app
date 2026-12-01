import { ensureHhdApiBase, resolveAppMode } from '../src/config/env';

describe('HSD APP_MODE resolution', () => {
  it('debug builds select development when override is empty', () => {
    expect(resolveAppMode(true, '')).toBe('development');
  });

  it('release builds select production when override is empty', () => {
    expect(resolveAppMode(false, '')).toBe('production');
  });

  it('module default override is empty (debug → development)', () => {
    expect(resolveAppMode(true)).toBe('development');
  });

  it('module default override is empty (release → production)', () => {
    expect(resolveAppMode(false)).toBe('production');
  });

  it('explicit production override still wins (local-only use)', () => {
    expect(resolveAppMode(true, 'production')).toBe('production');
  });

  it('explicit development override wins in release', () => {
    expect(resolveAppMode(false, 'development')).toBe('development');
  });
});

describe('HSD API base', () => {
  it('appends /hhd when the base stops at /api/v1', () => {
    expect(ensureHhdApiBase('https://api.selorg.com/api/v1')).toBe(
      'https://api.selorg.com/api/v1/hhd',
    );
  });

  it('leaves an HHD base unchanged', () => {
    expect(ensureHhdApiBase('https://api.selorg.com/api/v1/hhd/')).toBe(
      'https://api.selorg.com/api/v1/hhd',
    );
  });

  it('uses the HHD fallback when the base is empty', () => {
    expect(ensureHhdApiBase('')).toBe('https://api.selorg.com/api/v1/hhd');
  });
});
