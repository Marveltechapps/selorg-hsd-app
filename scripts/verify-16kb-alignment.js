#!/usr/bin/env node
/**
 * Verifies ELF LOAD segment alignment (>= 16 KB / 0x4000) for all .so files
 * inside a release APK or AAB. Exit 0 only when every library passes.
 *
 * Usage:
 *   node scripts/verify-16kb-alignment.js [path-to.apk|aab]
 * Default: looks under android/app/build/outputs and C:/nh|C:/hsd-out.
 */
const {execFileSync, execSync} = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ALIGN_MIN = 0x4000;
const appRoot = path.join(__dirname, '..');

function findReadelf() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
    path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
  const ndkRoot = path.join(sdk, 'ndk');
  if (!fs.existsSync(ndkRoot)) {
    throw new Error(`NDK not found under ${ndkRoot}`);
  }
  const preferred = ['28.2.13676358', '27.1.12297006', '30.0.16138531'];
  const versions = fs.readdirSync(ndkRoot);
  const ordered = [
    ...preferred.filter(v => versions.includes(v)),
    ...versions.filter(v => !preferred.includes(v)).sort().reverse(),
  ];
  for (const v of ordered) {
    const candidate = path.join(
      ndkRoot,
      v,
      'toolchains',
      'llvm',
      'prebuilt',
      process.platform === 'win32' ? 'windows-x86_64' : `${process.platform}-x86_64`,
      'bin',
      process.platform === 'win32' ? 'llvm-readelf.exe' : 'llvm-readelf',
    );
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('llvm-readelf not found in any NDK');
}

function findZipalign() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
    path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
  const bt = path.join(sdk, 'build-tools');
  const versions = fs.readdirSync(bt).sort().reverse();
  for (const v of versions) {
    const candidate = path.join(bt, v, process.platform === 'win32' ? 'zipalign.exe' : 'zipalign');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function defaultArtifact() {
  const candidates = [
    path.join(appRoot, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab'),
    path.join(appRoot, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
    'C:/hsd-out/selorg-hsd-app-release.aab',
    'C:/hsd-out/selorg-hsd-app-release.apk',
    'C:/nh/01/outputs/bundle/release/app-release.aab',
    'C:/nh/01/outputs/apk/release/app-release.apk',
    // Selorg flavor outputs (Gradle task names include the flavor since the Sodakku brand).
    'C:/nh/01/outputs/bundle/selorgRelease/app-selorg-release.aab',
    'C:/nh/01/outputs/apk/selorg/release/app-selorg-release.apk',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function unzipSoFiles(artifact, outDir) {
  fs.rmSync(outDir, {recursive: true, force: true});
  fs.mkdirSync(outDir, {recursive: true});
  // APK/AAB are ZIP containers; use Node's zip API (Windows tar is unreliable here).
  const {execFileSync: run} = require('child_process');
  if (process.platform === 'win32') {
    const ps = [
      `Add-Type -AssemblyName System.IO.Compression.FileSystem;`,
      `[System.IO.Compression.ZipFile]::ExtractToDirectory('${artifact.replace(/'/g, "''")}', '${outDir.replace(/'/g, "''")}')`,
    ].join(' ');
    execSync(`powershell -NoProfile -Command "${ps}"`, {stdio: 'ignore'});
  } else {
    execSync(`unzip -qq "${artifact}" -d "${outDir}"`, {stdio: 'ignore', shell: true});
  }
  const base = path.join(outDir, 'base');
  // Bundletool AABs often ship `base` as a directory already; some nest a zip.
  if (fs.existsSync(base) && fs.statSync(base).isFile()) {
    const baseDir = path.join(outDir, 'base_unzipped');
    fs.mkdirSync(baseDir, {recursive: true});
    if (process.platform === 'win32') {
      const ps = [
        `Add-Type -AssemblyName System.IO.Compression.FileSystem;`,
        `[System.IO.Compression.ZipFile]::ExtractToDirectory('${base.replace(/'/g, "''")}', '${baseDir.replace(/'/g, "''")}')`,
      ].join(' ');
      try {
        execSync(`powershell -NoProfile -Command "${ps}"`, {stdio: 'ignore'});
      } catch {
        /* ignore */
      }
    }
  }
}

function collectSo(dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) collectSo(p, list);
    else if (ent.name.endsWith('.so')) list.push(p);
  }
  return list;
}

function maxLoadAlign(readelf, soPath) {
  const out = execFileSync(readelf, ['-l', soPath], {encoding: 'utf8'});
  let max = 0;
  // LOAD lines look like: LOAD 0x... 0x... 0x... 0x... 0x... R E 0x4000
  for (const line of out.split(/\r?\n/)) {
    if (!/\bLOAD\b/.test(line)) continue;
    const parts = line.trim().split(/\s+/);
    const alignTok = parts[parts.length - 1];
    const align = parseInt(alignTok, 16);
    if (!Number.isNaN(align)) max = Math.max(max, align);
  }
  return max;
}

function main() {
  const artifact = process.argv[2] || defaultArtifact();
  if (!artifact) {
    console.error('No APK/AAB found. Pass a path or build release first.');
    process.exit(2);
  }
  console.log(`Checking: ${artifact}`);
  const readelf = findReadelf();
  console.log(`readelf: ${readelf}`);

  const work = path.join(os.tmpdir(), `verify-16kb-${Date.now()}`);
  try {
    unzipSoFiles(artifact, work);
    const sos = collectSo(work).filter(p => /arm64-v8a|armeabi-v7a|x86_64|x86/.test(p));
    if (sos.length === 0) {
      console.error('No .so libraries found in artifact');
      process.exit(3);
    }

    const bad = [];
    const good = [];
    for (const so of sos.sort()) {
      const align = maxLoadAlign(readelf, so);
      const rel = path.relative(work, so);
      const ok = align >= ALIGN_MIN;
      const line = `${ok ? 'OK ' : 'BAD'} align=0x${align.toString(16)} ${rel}`;
      console.log(line);
      (ok ? good : bad).push({rel, align});
    }

    const zipalign = findZipalign();
    if (zipalign && artifact.endsWith('.apk')) {
      try {
        execFileSync(zipalign, ['-c', '-v', '4', artifact], {encoding: 'utf8'});
        console.log('zipalign -c 4: OK');
      } catch (e) {
        console.warn('zipalign check warning:', e.message);
      }
    }

    console.log(`\nSummary: ${good.length} OK, ${bad.length} BAD (need >= 0x4000)`);
    if (bad.length) {
      console.error('Incompatible libraries:');
      for (const b of bad) console.error(`  0x${b.align.toString(16)} ${b.rel}`);
      process.exit(1);
    }
    console.log('All native libraries are 16 KB page-size compatible.');
  } finally {
    fs.rmSync(work, {recursive: true, force: true});
  }
}

main();
