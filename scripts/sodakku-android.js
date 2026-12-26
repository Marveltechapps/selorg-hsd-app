#!/usr/bin/env node
/**
 * Sodakku-only Android dev runner. Forwards device port 3334 to the local
 * Sodakku backend and starts the Sodakku debug app.
 *
 *   node scripts/sodakku-android.js [run-android args...]
 */
'use strict';
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const root = path.join(__dirname, '..');

function adb(args) {
  try {
    return execFileSync('adb', args, { encoding: 'utf8' });
  } catch {
    return '';
  }
}
const devices = adb(['devices'])
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.trim())
  .filter((line) => /\tdevice$/.test(line))
  .map((line) => line.split(/\s+/)[0]);
for (const id of devices) {
  for (const port of ["3334","8084"]) {
    adb(['-s', id, 'reverse', `tcp:${port}`, `tcp:${port}`]);
  }
}

const [entry, ...rest] = ["node_modules/react-native/cli.js", "run-android", "--mode", "sodakkuDebug", "--appId", "com.sodakku.hsd", "--port", "8084"];
const child = spawn(process.execPath, [
  path.join(__dirname, 'brand-exec.js'),
  'sodakku',
  path.join(root, entry),
  ...rest,
  ...process.argv.slice(2),
], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, APP_BRAND: 'sodakku', SELORG_API_PORT: '3334' },
});
child.on('exit', (code) => process.exit(code ?? 0));
child.on('error', (err) => { console.error(err.message); process.exit(1); });
