import { resolveAppMode } from '../src/config/env';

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
