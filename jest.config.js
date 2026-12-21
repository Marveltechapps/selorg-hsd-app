const {profilePathFor, resolveBuildBrand} = require('./brand.config');

/**
 * Same settings as the former "jest" block in package.json, plus the brand
 * profile. `npm test` runs Selorg; `npm run test:sodakku` runs Sodakku.
 */
module.exports = {
  preset: 'react-native',
  setupFiles: ['./jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?@react-native|react-native|@react-navigation|react-redux|@reduxjs/toolkit|immer|redux|redux-thunk|reselect|@react-native-community/netinfo|react-native-vision-camera)',
  ],
  moduleNameMapper: {
    '^@active-brand-profile$': profilePathFor(resolveBuildBrand()),
  },
};
