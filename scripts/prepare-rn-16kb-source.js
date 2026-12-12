#!/usr/bin/env node
/**
 * Prepares a no-space RN + Hermes checkout for 16 KB page-size from-source builds.
 * Required because Hermes CMake breaks when the checkout path contains spaces.
 *
 * On Windows Gradle resolves file("/tmp/...") to C:\tmp\..., so we always write
 * under C:/tmp on win32 and /tmp elsewhere.
 */
const {execSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const appRoot = path.join(__dirname, '..');
const rnSrc = path.join(appRoot, 'node_modules', 'react-native');
const hermesTar = path.join(rnSrc, 'sdks', 'download', 'hermes.tar.gz');
const isWin = os.platform() === 'win32';
const tmpRoot = isWin ? 'C:/tmp' : '/tmp';
const outRn = path.join(tmpRoot, 'rn-075-hsd');
const outHermes = path.join(tmpRoot, 'hermes-src-hsd');
const extractDir = path.join(tmpRoot, 'hermes-extract-16kb-hsd');
const codegenTmp = path.join(tmpRoot, '@react-native');

function run(cmd) {
  console.log(`$ ${cmd}`);
  execSync(cmd, {stdio: 'inherit', shell: true});
}

function rmrf(p) {
  fs.rmSync(p, {recursive: true, force: true});
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, {recursive: true});
  fs.cpSync(src, dest, {recursive: true, dereference: true});
}

if (!fs.existsSync(rnSrc)) {
  console.error('react-native missing; run npm install first');
  process.exit(1);
}

// Ensure local RN patches (NDK 27.1, flexible page sizes, fbjni/fresco) are applied.
run(`node "${path.join(__dirname, 'apply-rn-16kb-patches.js')}"`);

if (!fs.existsSync(hermesTar)) {
  console.error(`Missing ${hermesTar}. Run a Gradle configure once to download Hermes.`);
  process.exit(1);
}

fs.mkdirSync(tmpRoot, {recursive: true});
rmrf(outHermes);
rmrf(extractDir);
fs.mkdirSync(extractDir, {recursive: true});

// Prefer Git tar for .tar.gz on Windows. Convert C:\... → /c/... so Git tar
// does not treat "C:" as a remote host.
function toGitTarPath(p) {
  const abs = path.resolve(p).replace(/\\/g, '/');
  const m = abs.match(/^([A-Za-z]):\/(.*)$/);
  return m ? `/${m[1].toLowerCase()}/${m[2]}` : abs;
}
const tarCmd = isWin
  ? `"C:\\Program Files\\Git\\usr\\bin\\tar.exe" -xzf "${toGitTarPath(hermesTar)}" -C "${toGitTarPath(extractDir)}"`
  : `tar -xzf "${hermesTar}" -C "${extractDir}"`;
run(tarCmd);

const nested = fs
  .readdirSync(extractDir)
  .map(n => path.join(extractDir, n))
  .find(p => fs.existsSync(path.join(p, 'CMakeLists.txt')));
if (!nested) {
  console.error('Could not find Hermes CMakeLists.txt in tarball');
  process.exit(1);
}
copyDir(nested, outHermes);
rmrf(extractDir);

rmrf(outRn);
fs.mkdirSync(outRn, {recursive: true});
copyDir(rnSrc, outRn);
// Drop heavy/conflict dirs that were copied, then link hermes.
rmrf(path.join(outRn, 'sdks', 'hermes'));
rmrf(path.join(outRn, 'ReactAndroid', '.cxx'));
rmrf(path.join(outRn, 'ReactAndroid', 'hermes-engine', '.cxx'));
rmrf(path.join(outRn, 'ReactAndroid', 'build'));
rmrf(path.join(outRn, 'ReactAndroid', 'hermes-engine', 'build'));

const hermesLink = path.join(outRn, 'sdks', 'hermes');
fs.mkdirSync(path.dirname(hermesLink), {recursive: true});
try {
  fs.symlinkSync(outHermes, hermesLink, 'junction');
} catch {
  copyDir(outHermes, hermesLink);
}

// Build-from-source resolves codegen as a sibling of the RN checkout's parent tmp.
const nm = path.join(appRoot, 'node_modules');
const codegen = path.join(nm, '@react-native', 'codegen');
fs.mkdirSync(codegenTmp, {recursive: true});
const codegenLink = path.join(codegenTmp, 'codegen');
rmrf(codegenLink);
try {
  fs.symlinkSync(codegen, codegenLink, 'junction');
} catch {
  copyDir(codegen, codegenLink);
}
const codegenAlt = path.join(tmpRoot, 'react-native-codegen');
rmrf(codegenAlt);
try {
  fs.symlinkSync(codegen, codegenAlt, 'junction');
} catch {
  copyDir(codegen, codegenAlt);
}

// Codegen (and other RN build scripts) resolve deps from the RN checkout's
// node_modules. Junction the whole app node_modules so packages like `yargs`
// are visible when Gradle runs node under C:/tmp/rn-075-hsd.
const outNm = path.join(outRn, 'node_modules');
rmrf(outNm);
try {
  fs.symlinkSync(nm, outNm, 'junction');
} catch (e) {
  console.warn('Full node_modules junction failed, linking key packages:', e.message);
  fs.mkdirSync(outNm, {recursive: true});
  for (const pkg of [
    'mkdirp',
    'jsc-android',
    '@react-native',
    'yargs',
    'yargs-parser',
    'cliui',
    'hermes-parser',
    'invariant',
  ]) {
    const target = path.join(nm, pkg);
    const link = path.join(outNm, pkg);
    rmrf(link);
    if (!fs.existsSync(target)) continue;
    try {
      fs.symlinkSync(target, link, 'junction');
    } catch {
      copyDir(target, link);
    }
  }
}

console.log('Prepared', outRn, 'and', outHermes);
