const path = require('path');
const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const {assertBrandEnvFile, profilePathFor, resolveBuildBrand} = require('./brand.config');

// Build-time brand (APP_BRAND, unset = selorg). Only this brand's profile and
// assets are bundled: `@active-brand-profile` resolves to one file.
const APP_BRAND = resolveBuildBrand();
// `bundle ... --dev false` (Android release task, iOS Release configurations)
// is a release bundle: placeholder or Selorg API URLs are refused for Sodakku.
const devFlag = process.argv.indexOf('--dev');
const RELEASE_BUNDLE =
  process.argv.includes('bundle') &&
  devFlag !== -1 &&
  String(process.argv[devFlag + 1]).toLowerCase() === 'false';
assertBrandEnvFile(APP_BRAND, {release: RELEASE_BUNDLE});
const ACTIVE_BRAND_PROFILE = profilePathFor(APP_BRAND);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * decode-uri-component is overridden with the vendored CommonJS build.
 * npm installs that override as a junction, and Metro drops it when the
 * junction's real path sits outside the drive the bundler was started from.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  // Transform results inline @env values, which differ per brand. Keying the
  // cache on the brand stops a Sodakku bundle reusing Selorg output (and back).
  cacheVersion: `brand:${APP_BRAND}`,
  resolver: {
    resolveRequest: (context, moduleName, platform) => {
      if (moduleName === '@active-brand-profile') {
        return {type: 'sourceFile', filePath: ACTIVE_BRAND_PROFILE};
      }
      return context.resolveRequest(context, moduleName, platform);
    },
    extraNodeModules: {
      'decode-uri-component': path.resolve(
        __dirname,
        'vendor/decode-uri-component-cjs',
      ),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
