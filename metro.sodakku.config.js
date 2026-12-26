/**
 * Sodakku-only Metro configuration.
 *
 *   node scripts/sodakku-metro.js
 *
 * Wraps the shared metro.config.js and swaps in the Sodakku transformer, which
 * routes dev API discovery to the local Sodakku backend on port 3334.
 */
const path = require('path');
process.env.APP_BRAND = 'sodakku';
const config = require('./metro.config.js');
config.transformer = {
  ...config.transformer,
  babelTransformerPath: path.resolve(__dirname, 'scripts', 'sodakku-metro-transformer.js'),
};
config.cacheVersion = `${config.cacheVersion || ''}:sodakku-dev-api-3334`;
module.exports = config;
