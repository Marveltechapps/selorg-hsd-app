module.exports = {
  root: true,
  extends: '@react-native',
  env: {
    es2020: true,
  },
  ignorePatterns: ['design-source/', '_html_source/', 'node_modules/', 'vendor/'],
  rules: {
    'react-native/no-inline-styles': 'off',
  },
};
