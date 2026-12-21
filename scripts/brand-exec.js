#!/usr/bin/env node
/**
 * Runs a Node script with APP_BRAND pinned to one brand.
 *
 *   node scripts/brand-exec.js <brand> <script.js> [args...]
 *
 * android/app/build.gradle uses this for each flavor's JS bundle task, so a
 * Selorg release always bundles Selorg and a Sodakku release always bundles
 * Sodakku, whatever APP_BRAND happens to be in the shell. The npm scripts use
 * it to start Metro and run the app for one brand on any OS.
 */
const path = require('path');
const { spawnSync } = require('child_process');
const { assertBrandEnvFile, resolveBuildBrand } = require('../brand.config');

const [, , brandArg, script, ...rest] = process.argv;
if (!brandArg || !script) {
  console.error('Usage: node scripts/brand-exec.js <brand> <script.js> [args...]');
  process.exit(2);
}

const brand = resolveBuildBrand({ APP_BRAND: brandArg });
process.env.APP_BRAND = brand;

// `bundle ... --dev false` is a release bundle: check the brand's env file
// strictly before Metro starts (placeholder or Selorg API URLs are refused).
const devIndex = rest.indexOf('--dev');
const releaseBundle =
  rest.includes('bundle') && devIndex !== -1 && String(rest[devIndex + 1]).toLowerCase() === 'false';
assertBrandEnvFile(brand, { root: path.join(__dirname, '..'), release: releaseBundle });

// A child process (not require) so scripts that only run as the main module
// (e.g. react-native/cli.js) behave exactly as when started directly.
const target = path.resolve(process.cwd(), script);
const result = spawnSync(process.execPath, [target, ...rest], { stdio: 'inherit', env: process.env });
if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status === null ? 1 : result.status);
