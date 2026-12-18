const path = require('path');
const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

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
  resolver: {
    extraNodeModules: {
      'decode-uri-component': path.resolve(
        __dirname,
        'vendor/decode-uri-component-cjs',
      ),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
