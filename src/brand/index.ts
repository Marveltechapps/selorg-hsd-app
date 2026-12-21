/**
 * Active brand of this build.
 *
 * `@active-brand-profile` is resolved at build time (metro.config.js /
 * jest.config.js) from APP_BRAND, so a bundle contains exactly one brand.
 * Nothing at runtime (user input, API responses, deep links) can change it.
 */
import {APP_BRAND as ENV_APP_BRAND} from '@env';
import activeProfile from '@active-brand-profile';
import type {BrandProfile} from './types';

export * from './types';

/**
 * The env file may name the brand too (.env.sodakku must). If it names a
 * different brand from the bundled profile, stop at startup rather than run
 * with mixed configuration.
 */
export function assertProfileMatchesEnv(
  profile: BrandProfile,
  envBrand: unknown,
): BrandProfile {
  const declared =
    typeof envBrand === 'string' ? envBrand.trim().toLowerCase() : '';
  if (declared && declared !== profile.id) {
    throw new Error(
      `Brand mismatch: bundle profile is "${profile.id}" but the env file says APP_BRAND=${declared}.`,
    );
  }
  return profile;
}

export const brand: BrandProfile = assertProfileMatchesEnv(
  activeProfile,
  ENV_APP_BRAND,
);

export default brand;
