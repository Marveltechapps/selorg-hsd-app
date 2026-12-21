/**
 * The bundled profile follows APP_BRAND. `npm test` runs this as Selorg;
 * `npm run test:sodakku` runs it as Sodakku.
 */
const {resolveBuildBrand} = require('../../../brand.config');

describe('active brand', () => {
  it('matches the build-time APP_BRAND', () => {
    const {brand} = require('..');
    expect(brand.id).toBe(resolveBuildBrand());
  });

  it('feeds the theme, legal URL and support number from the same profile', () => {
    const {brand} = require('..');
    const {palette} = require('../../theme/colors');
    const {PROD_WEB_APP_URL} = require('../../constants/legal');
    const {SUPPORT_PHONE} = require('../../constants/support');
    expect(palette.green700).toBe(brand.colors.primary);
    expect(palette.primaryFill).toBe(brand.colors.primaryFill);
    expect(palette.onPrimaryFill).toBe(brand.colors.onPrimaryFill);
    expect(PROD_WEB_APP_URL).toBe(brand.web.appUrl);
    expect(SUPPORT_PHONE).toBe(brand.support.phone);
  });
});
