/**
 * Build-time brand selection for the HSD app (Node side only).
 *
 * The brand comes from the APP_BRAND environment variable of the build or
 * Metro process. It is never read from user input at runtime.
 *
 *   APP_BRAND unset / ''  -> selorg   (existing behaviour, unchanged)
 *   APP_BRAND=selorg      -> selorg
 *   APP_BRAND=sodakku     -> sodakku
 *   anything else         -> throws
 *
 * babel.config.js, metro.config.js, jest.config.js and scripts/brand-exec.js
 * all use this file, so every tool agrees on the brand.
 */
const fs = require('fs');
const path = require('path');

const DEFAULT_BRAND = 'selorg';

const BRANDS = {
  selorg: {
    id: 'selorg',
    // Selorg keeps its existing single .env file.
    envFile: '.env',
    profile: 'src/brand/profiles/selorg.ts',
  },
  sodakku: {
    id: 'sodakku',
    envFile: '.env.sodakku',
    profile: 'src/brand/profiles/sodakku.ts',
  },
};

/** Hosts a non-Selorg brand must never reach. */
const SELORG_HOST_PATTERN = /(^|[/.@])selorg\.com\b/i;
/** Reserved placeholder domain used until real Sodakku values are approved. */
const PLACEHOLDER_PATTERN = /sodakku-placeholder\.invalid|SODAKKU_PLACEHOLDER/i;

function resolveBuildBrand(env = process.env) {
  const raw = String(env.APP_BRAND == null ? '' : env.APP_BRAND).trim().toLowerCase();
  if (!raw) {return DEFAULT_BRAND;}
  if (!Object.prototype.hasOwnProperty.call(BRANDS, raw)) {
    throw new Error(
      `Unknown APP_BRAND "${env.APP_BRAND}". Expected one of: ${Object.keys(BRANDS).join(', ')}.`,
    );
  }
  return raw;
}

function envFileFor(brand) {
  return BRANDS[brand].envFile;
}

function profilePathFor(brand, root = __dirname) {
  return path.join(root, BRANDS[brand].profile);
}

/** Minimal KEY=VALUE parser (same subset react-native-dotenv reads). */
function parseEnv(content) {
  const out = {};
  for (const line of String(content || '').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) {continue;}
    let value = m[2].trim();
    if (/^(['"]).*\1$/.test(value)) {value = value.slice(1, -1);}
    out[m[1]] = value;
  }
  return out;
}

/**
 * Checks a brand's env file content. Returns a list of problems (empty = ok).
 * Selorg is not checked: its .env stays exactly as it is today.
 */
function envFileIssues(brand, content, { release = false } = {}) {
  if (brand === DEFAULT_BRAND) {return [];}
  const issues = [];
  const vars = parseEnv(content);
  if ((vars.APP_BRAND || '').trim().toLowerCase() !== brand) {
    issues.push(`${envFileFor(brand)} must contain APP_BRAND=${brand}`);
  }
  for (const [key, value] of Object.entries(vars)) {
    if (SELORG_HOST_PATTERN.test(value)) {
      issues.push(`${key} points at a Selorg host (${value}); ${brand} must not use Selorg infrastructure`);
    }
  }
  if (release) {
    const prod = (vars.PROD_API_BASE_URL || vars.API_BASE_URL || '').trim();
    if (!prod) {
      issues.push('PROD_API_BASE_URL is required for a release bundle');
    } else if (!/^https:\/\//i.test(prod)) {
      issues.push(`PROD_API_BASE_URL must be https for a release bundle (${prod})`);
    } else if (PLACEHOLDER_PATTERN.test(prod)) {
      issues.push(`PROD_API_BASE_URL is still a placeholder (${prod}); set the approved ${brand} API URL`);
    }
    const web = (vars.WEB_APP_URL || '').trim();
    if (web && PLACEHOLDER_PATTERN.test(web)) {
      issues.push(`WEB_APP_URL is still a placeholder (${web})`);
    }
  }
  return issues;
}

/** Reads and checks the env file of the brand. Throws with every problem listed. */
function assertBrandEnvFile(brand, { root = __dirname, release = false } = {}) {
  const file = path.join(root, envFileFor(brand));
  if (brand === DEFAULT_BRAND) {return file;}
  if (!fs.existsSync(file)) {
    throw new Error(
      `APP_BRAND=${brand} needs ${envFileFor(brand)} (copy ${envFileFor(brand)}.example). ` +
        'Refusing to fall back to the Selorg .env.',
    );
  }
  const issues = envFileIssues(brand, fs.readFileSync(file, 'utf8'), { release });
  if (issues.length) {
    throw new Error(`${envFileFor(brand)} is not safe to build ${brand}:\n - ${issues.join('\n - ')}`);
  }
  return file;
}

module.exports = {
  BRANDS,
  DEFAULT_BRAND,
  PLACEHOLDER_PATTERN,
  SELORG_HOST_PATTERN,
  assertBrandEnvFile,
  envFileFor,
  envFileIssues,
  parseEnv,
  profilePathFor,
  resolveBuildBrand,
};
