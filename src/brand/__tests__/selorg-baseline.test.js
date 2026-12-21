/**
 * Selorg must behave exactly as before white-labelling. These values are the
 * literals the HSD app used before; if one changes, Selorg changed.
 */
const fs = require('fs');
const path = require('path');
const {selorgProfile} = require('../profiles/selorg');

const root = path.join(__dirname, '../../..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');

describe('Selorg HSD profile (unchanged values)', () => {
  it('keeps names, links and contacts', () => {
    expect(selorgProfile).toMatchObject({
      id: 'selorg',
      rnComponentName: 'SelorgHSDScanner',
      logTag: 'SelorgHSD',
      support: {phone: '+91 9444183378'},
      web: {appUrl: 'https://www.selorg.com'},
      api: {prodOriginFallback: 'https://api.selorg.com'},
      login: {emailPlaceholder: 'you@selorg.in'},
      pendingApprovals: [],
    });
    expect(JSON.parse(read('app.json')).name).toBe(selorgProfile.rnComponentName);
  });

  it('keeps the green theme; fills equal the old green with white text', () => {
    expect(selorgProfile.colors).toEqual({
      primary: '#2E7D32',
      primaryPressed: '#1B5E20',
      primaryOnTint: '#166534',
      primaryTint06: 'rgba(46,125,50,0.06)',
      primaryTint10: 'rgba(46,125,50,0.10)',
      primaryTint12: 'rgba(46,125,50,0.12)',
      primaryDashedBorder: '#A7D3A9',
      buttonShadow: '#2E7D32',
      scanFrame: '#2E7D32',
      primaryFill: '#2E7D32',
      onPrimaryFill: '#FFFFFF',
      // in-app loading screen: old palette.screen background, green spinner
      splashBackground: '#F8FAFC',
      splashSpinner: '#2E7D32',
    });
  });

  // Only meaningful in the Selorg run (`npm test`); `npm run test:sodakku` bundles Sodakku.
  const selorgRun = require('../../../brand.config').resolveBuildBrand() === 'selorg';
  (selorgRun ? it : it.skip)('active app values (npm test) are the old Selorg literals', () => {
    const {palette} = require('../../theme/colors');
    const {SUPPORT_PHONE} = require('../../constants/support');
    const {PROD_WEB_APP_URL} = require('../../constants/legal');
    expect(palette.green700).toBe('#2E7D32');
    expect(palette.accentDashed).toBe('#A7D3A9');
    expect(palette.splashBackground).toBe(palette.screen);
    expect(SUPPORT_PHONE).toBe('+91 9444183378');
    expect(PROD_WEB_APP_URL).toBe('https://www.selorg.com');
  });
});

describe('Selorg HSD native config (unchanged)', () => {
  const gradle = read('android/app/build.gradle');

  it('keeps applicationId com.selorg.hhdapp and version in defaultConfig', () => {
    expect(gradle).toMatch(/defaultConfig \{\s*applicationId "com\.selorg\.hhdapp"/);
    expect(gradle).toContain('versionCode 14');
    expect(gradle).toContain('versionName "1.1.1"');
  });

  it('signs Selorg releases with keystore.properties exactly as before', () => {
    const selorgFlavor = gradle.match(/selorg \{[\s\S]*?\n {8}\}/)[0];
    expect(selorgFlavor).toContain('RN_MAIN_COMPONENT", \'"SelorgHSDScanner"\'');
    expect(selorgFlavor).toContain('signingConfig signingConfigs.release');
    expect(selorgFlavor).not.toContain('sodakku');
  });

  it('still exports Selorg releases under the old file names', () => {
    expect(gradle).toContain('"${flavor}-hsd-app-release.apk"');
    expect(gradle).toContain('["selorg", "sodakku"].each');
  });

  it('keeps the Selorg iOS settings, launch screen and component', () => {
    const pbx = read('ios/SelorgHSDScanner.xcodeproj/project.pbxproj');
    expect(pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.selorg\.hhdapp;/g)).toHaveLength(2);
    expect(pbx.match(/DEVELOPMENT_TEAM = 387A8ZCB5C;/g)).toHaveLength(2);
    expect(pbx.match(/MARKETING_VERSION = 1\.0\.1;/g)).toHaveLength(2);
    expect(read('ios/SelorgHSDScanner/AppDelegate.mm')).toContain(': @"SelorgHSDScanner"');
    expect(read('ios/SelorgHSDScanner/Info.plist')).toContain('<string>Selorg Scanner</string>');
    expect(read('android/app/src/main/res/values/styles.xml')).not.toContain('windowBackground');
  });

  it('uses the Selorg release task in the release npm script', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts['android:bundle:release']).toContain(':app:bundleSelorgRelease');
    expect(pkg.scripts.android).toContain('--mode selorgDebug --appId com.selorg.hhdapp');
  });
});
