/**
 * Sodakku HSD is a separate app: own ids, own signing, and no Selorg value
 * or host anywhere in its profile.
 */
const fs = require('fs');
const path = require('path');
const {sodakkuProfile} = require('../profiles/sodakku');

const root = path.join(__dirname, '../../..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
const exists = rel => fs.existsSync(path.join(root, rel));

describe('Sodakku HSD profile', () => {
  it('contains no Selorg name, host or contact', () => {
    const {assets, ...rest} = sodakkuProfile;
    expect(JSON.stringify(rest)).not.toMatch(/selorg/i);
    expect(JSON.stringify(rest)).not.toContain('9444183378');
  });

  it('uses its own component name and the documented Sodakku hosts', () => {
    expect(sodakkuProfile.rnComponentName).toBe('SodakkuHSD');
    expect(sodakkuProfile.api.prodOriginFallback).toBe('https://api.sodakku.com');
    expect(sodakkuProfile.web.appUrl).toBe('https://www.sodakku.com');
    expect(sodakkuProfile.support.phone).toBe('+919498050649');
    expect(sodakkuProfile.pendingApprovals.length).toBeGreaterThan(0);
  });

  it('uses the approved logo and the yellow theme from it', () => {
    expect(read('src/brand/profiles/sodakku.ts')).toContain('assets/brand/sodakku/hsd-logo.png');
    expect(exists('assets/brand/sodakku/hsd-logo.png')).toBe(true);
    expect(sodakkuProfile.colors.primaryFill).toBe('#F7C91E');
    expect(sodakkuProfile.colors.onPrimaryFill).toBe('#A12702');
    expect(sodakkuProfile.colors.primary).toBe('#A12702');
    expect(sodakkuProfile.colors.splashBackground).toBe('#F7C91E');
  });
});

describe('Sodakku API isolation', () => {
  const {assertBrandApiIsolation} = require('../../config/env');

  it('refuses Selorg hosts for a non-Selorg build and leaves Selorg alone', () => {
    expect(() => assertBrandApiIsolation('https://api.selorg.com/api/v1/hhd', 'sodakku')).toThrow(/Selorg host/);
    expect(assertBrandApiIsolation('https://api.example.org/api/v1/hhd', 'sodakku')).toBe('https://api.example.org/api/v1/hhd');
    expect(assertBrandApiIsolation('https://api.selorg.com/api/v1/hhd', 'selorg')).toBe('https://api.selorg.com/api/v1/hhd');
  });
});

describe('Sodakku HSD Android', () => {
  const gradle = read('android/app/build.gradle');
  const flavor = gradle.match(/sodakku \{[\s\S]*?\n {8}\}/)[0];

  it('has its own application id, component and signing', () => {
    expect(flavor).toContain('applicationId "com.sodakku.hsd"');
    expect(flavor).toContain('RN_MAIN_COMPONENT", \'"SodakkuHSD"\'');
    expect(flavor).toContain('signingConfigs.sodakkuRelease');
    expect(flavor).not.toMatch(/signingConfigs\.release\b/);
    expect(gradle).toContain('rootProject.file("keystore-sodakku.properties")');
  });

  it('pins each flavor JS bundle to its brand', () => {
    expect(gradle).toContain("task.nodeExecutableAndArgs.set(['node', 'scripts/brand-exec.js', bundleBrand])");
    expect(gradle).toContain('debuggableVariants = ["selorgDebug", "sodakkuDebug"]');
  });

  it('has its own name, icons and yellow launch splash', () => {
    expect(read('android/app/src/sodakku/res/values/strings.xml')).toContain('Sodakku Scanner');
    expect(read('android/app/src/sodakku/res/values/colors.xml')).toContain('#F7C91E');
    expect(read('android/app/src/sodakku/res/values/styles.xml')).toContain('@drawable/splash_background');
    expect(exists('android/app/src/sodakku/res/drawable-xxhdpi/splash_logo.png')).toBe(true);
    for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      for (const n of ['ic_launcher', 'ic_launcher_round']) {
        expect(exists(`android/app/src/sodakku/res/mipmap-${d}/${n}.png`)).toBe(true);
      }
    }
    expect(read('android/app/src/main/java/com/selorghsdscanner/MainActivity.kt')).toContain('BuildConfig.RN_MAIN_COMPONENT');
  });
});

describe('Sodakku HSD iOS', () => {
  const pbx = read('ios/SelorgHSDScanner.xcodeproj/project.pbxproj');
  const plist = read('ios/Sodakku/Info-Sodakku.plist');

  it('has Debug-Sodakku / Release-Sodakku with its own bundle id and no Selorg team', () => {
    expect(pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.sodakku\.hsd;/g)).toHaveLength(2);
    expect(pbx.match(/INFOPLIST_FILE = "Sodakku\/Info-Sodakku\.plist";/g)).toHaveLength(2);
    expect(pbx.match(/ASSETCATALOG_COMPILER_APPICON_NAME = "AppIcon-Sodakku";/g)).toHaveLength(2);
    expect(pbx.match(/DEVELOPMENT_TEAM = "\$\(SODAKKU_DEVELOPMENT_TEAM\)";/g)).toHaveLength(2);
  });

  it('has its own name, component and launch screen', () => {
    expect(plist).toContain('<string>Sodakku Scanner</string>');
    expect(plist).toContain('<key>RNMainComponent</key>\n\t<string>SodakkuHSD</string>');
    expect(plist).not.toMatch(/selorg/i);
    const launch = read('ios/Sodakku/LaunchScreen-Sodakku.storyboard');
    expect(launch).toContain('image="SodakkuSplashLogo"');
    expect(launch).not.toMatch(/selorg/i);
  });

  it('bundles Sodakku JS for Sodakku configurations', () => {
    expect(read('ios/.xcode.env')).toMatch(/\*Sodakku\*\) export APP_BRAND=sodakku/);
    expect(read('ios/Podfile')).toContain("'Debug-Sodakku' => :debug, 'Release-Sodakku' => :release");
  });
});
