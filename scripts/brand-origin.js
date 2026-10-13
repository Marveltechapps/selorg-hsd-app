/**
 * Reads a partner brand's API origin from env/<brand>/.env for select-brand.js.
 *
 * This app has no dotenv plugin: Selorg's production origin stays hardcoded in
 * src/config/env.ts, and a partner's origin is written into
 * src/brands/active.generated.ts. Nothing is inherited from Selorg. Errors name keys only.
 */
const fs = require('fs');
const path = require('path');

const SELORG_HOST = /(^|\.)selorg\.(com|in)$/i;
const LOOPBACK = /^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0|\[::1\])/i;

function parseEnv(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '');
    out[m[1]] = v;
  }
  return out;
}

/** @returns {{origin: string, errors: string[]}} */
function partnerApiOrigin(root, brand) {
  const file = path.join(root, 'env', brand, '.env');
  if (!fs.existsSync(file)) {
    return { origin: '', errors: [`No env/${brand}/.env; nothing is inherited from Selorg.`] };
  }
  const env = parseEnv(fs.readFileSync(file, 'utf8'));
  const errors = [];
  if ((env.BRAND_KEY || '').trim() !== brand) errors.push(`BRAND_KEY must be "${brand}".`);
  const origin = (env.PROD_API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!origin) {
    errors.push(`PROD_API_ORIGIN is required for ${brand} and is missing or empty.`);
    return { origin: '', errors };
  }
  let url = null;
  try {
    url = new URL(origin);
  } catch {
    errors.push('PROD_API_ORIGIN is not a valid URL.');
  }
  if (url) {
    if (url.protocol !== 'https:') errors.push('PROD_API_ORIGIN must use https.');
    if (url.pathname !== '/' || url.search || url.hash) errors.push('PROD_API_ORIGIN must be an origin only (no path).');
    if (SELORG_HOST.test(url.hostname)) errors.push('PROD_API_ORIGIN points at a Selorg host.');
    if (LOOPBACK.test(url.hostname)) errors.push('PROD_API_ORIGIN must be a public host.');
  }
  return { origin: errors.length ? '' : origin, errors };
}

module.exports = { parseEnv, partnerApiOrigin };
