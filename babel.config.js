const {assertBrandEnvFile, envFileFor, resolveBuildBrand} = require('./brand.config');

module.exports = api => {
  // Brand is chosen at build time from APP_BRAND (unset = selorg). Selorg
  // keeps reading .env exactly as before; Sodakku reads .env.sodakku and
  // never falls back to the Selorg file.
  const brand = resolveBuildBrand();
  api.cache.using(() => brand);
  assertBrandEnvFile(brand);

  return {
    presets: ['@react-native/babel-preset'],
    plugins: [
      [
        'module:react-native-dotenv',
        {
          moduleName: '@env',
          path: envFileFor(brand),
          safe: false,
          allowUndefined: true,
        },
      ],
    ],
  };
};
