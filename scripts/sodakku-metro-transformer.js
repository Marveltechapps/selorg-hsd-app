/**
 * Sodakku-only Metro transformer.
 *
 * Used only by scripts/sodakku-metro.js (APP_BRAND=sodakku). It points the
 * shared dev API host discovery at the local Sodakku backend port 3334.
 * The shared metro.config.js and the shared source files are not changed.
 */
'use strict';
const path = require('path');
const upstream = require('@react-native/metro-babel-transformer');
const root = path.join(__dirname, '..');
const TARGETS = [
  {
    "file": "src/config/config.ts",
    "from": "const DEV_API_PORT = envPort || '3333';",
    "to": "const DEV_API_PORT = envPort || '3334';"
  }
];

function normalize(p) {
  return path.relative(root, p).split(path.sep).join('/');
}

module.exports = {
  transform(params) {
    const rel = normalize(params.filename);
    const target = TARGETS.find((t) => t.file === rel);
    if (target && params.src.includes(target.from)) {
      return upstream.transform({ ...params, src: params.src.split(target.from).join(target.to) });
    }
    return upstream.transform(params);
  },
  getCacheKey() {
    return `${upstream.getCacheKey()}:sodakku-dev-api-3334`;
  },
};
