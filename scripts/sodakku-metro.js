#!/usr/bin/env node
/**
 * Sodakku-only Metro launcher. Starts Metro for APP_BRAND=sodakku with the
 * Sodakku transformer, which routes dev API discovery to port 3334.
 *
 *   node scripts/sodakku-metro.js [metro args...]
 */
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const root = path.join(__dirname, '..');
const cli = path.join(root, 'node_modules', 'react-native', 'cli.js');
const args = process.argv.slice(2);
const child = spawn(process.execPath, [
  path.join(__dirname, 'brand-exec.js'),
  'sodakku',
  cli,
  'start',
  '--reset-cache',
  '--port', '8084',
  '--config', path.join(root, 'metro.sodakku.config.js'),
  ...args,
], { cwd: root, stdio: 'inherit', env: { ...process.env, APP_BRAND: 'sodakku' } });
child.on('exit', (code) => process.exit(code ?? 0));
child.on('error', (err) => { console.error(err.message); process.exit(1); });
