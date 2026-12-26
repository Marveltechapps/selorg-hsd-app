/**
 * Node-side brand selection (brand.config.js), used by babel, Metro, Jest and
 * scripts/brand-exec.js.
 */
const {
  envFileFor,
  envFileIssues,
  profilePathFor,
  resolveBuildBrand,
} = require('../../../brand.config');

describe('resolveBuildBrand', () => {
  it('defaults to selorg when APP_BRAND is unset or empty', () => {
    expect(resolveBuildBrand({})).toBe('selorg');
    expect(resolveBuildBrand({ APP_BRAND: '' })).toBe('selorg');
    expect(resolveBuildBrand({ APP_BRAND: '   ' })).toBe('selorg');
  });

  it('accepts the known brands, case-insensitively', () => {
    expect(resolveBuildBrand({ APP_BRAND: 'selorg' })).toBe('selorg');
    expect(resolveBuildBrand({ APP_BRAND: 'Sodakku' })).toBe('sodakku');
  });

  it('throws on an unknown brand instead of silently using Selorg', () => {
    expect(() => resolveBuildBrand({ APP_BRAND: 'sodaku' })).toThrow(/Unknown APP_BRAND/);
  });
});

describe('env files', () => {
  it('keeps Selorg on its existing .env', () => {
    expect(envFileFor('selorg')).toBe('.env');
    expect(envFileFor('sodakku')).toBe('.env.sodakku');
  });

  it('maps each brand to its own profile file', () => {
    expect(profilePathFor('selorg')).toMatch(/src[\\/]brand[\\/]profiles[\\/]selorg\.ts$/);
    expect(profilePathFor('sodakku')).toMatch(/src[\\/]brand[\\/]profiles[\\/]sodakku\.ts$/);
  });

  it('never checks the Selorg .env (behaviour unchanged)', () => {
    expect(envFileIssues('selorg', 'API_BASE_URL=https://api.selorg.com/api/v1/hhd', { release: true })).toEqual([]);
  });

  it('requires APP_BRAND=sodakku in the Sodakku env file', () => {
    expect(envFileIssues('sodakku', 'APP_MODE=development').join('\n')).toMatch(/APP_BRAND=sodakku/);
    expect(envFileIssues('sodakku', 'APP_BRAND=selorg').join('\n')).toMatch(/APP_BRAND=sodakku/);
  });

  it('refuses any Selorg host in the Sodakku env file', () => {
    const issues = envFileIssues(
      'sodakku',
      'APP_BRAND=sodakku\nPROD_API_BASE_URL=https://api.selorg.com/api/v1/hhd\nWEB_APP_URL=https://www.selorg.com',
    );
    expect(issues).toHaveLength(2);
    expect(issues.join('\n')).toMatch(/Selorg host/);
  });

  it('accepts the committed placeholder template for development', () => {
    const fs = require('fs');
    const path = require('path');
    const example = fs.readFileSync(path.join(__dirname, '../../../.env.sodakku.example'), 'utf8');
    expect(envFileIssues('sodakku', example)).toEqual([]);
  });

  it('refuses placeholder, missing or non-https API URLs for a release bundle', () => {
    const fs = require('fs');
    const path = require('path');
    const example = fs.readFileSync(path.join(__dirname, '../../../.env.sodakku.example'), 'utf8');
    expect(envFileIssues('sodakku', example, { release: true })).toEqual([]);
    const placeholder = example.replace(/^PROD_API_BASE_URL=.*$/m, 'PROD_API_BASE_URL=https://api.sodakku-placeholder.invalid/api/v1/hhd');
    expect(envFileIssues('sodakku', placeholder, { release: true }).join('\n')).toMatch(/placeholder/);
    expect(envFileIssues('sodakku', 'APP_BRAND=sodakku', { release: true }).join('\n')).toMatch(/required/);
    expect(
      envFileIssues('sodakku', 'APP_BRAND=sodakku\nPROD_API_BASE_URL=http://api.example.org/api/v1/hhd', {
        release: true,
      }).join('\n'),
    ).toMatch(/https/);
    expect(
      envFileIssues('sodakku', 'APP_BRAND=sodakku\nPROD_API_BASE_URL=https://api.example.org/api/v1/hhd', {
        release: true,
      }),
    ).toEqual([]);
  });
});
