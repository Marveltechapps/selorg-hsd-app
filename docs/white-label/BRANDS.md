# HSD scanner brands (Selorg, Sodakku)

One codebase builds two separate apps. The brand is chosen **when the app is
built**, never at runtime.

| | Selorg (unchanged) | Sodakku |
|---|---|---|
| Android application ID | `com.selorg.hhdapp` | `com.sodakku.hsd` |
| iOS bundle ID | `com.selorg.hhdapp` | `com.sodakku.hsd` |
| App name | SelorgHSDScanner (Android) / Selorg Scanner (iOS) | Sodakku Scanner |
| RN component | `SelorgHSDScanner` | `SodakkuHSD` |
| JS env file | `.env` | `.env.sodakku` |
| Android signing | `android/keystore.properties` | `android/keystore-sodakku.properties` |
| Launch splash | none on Android (as before); iOS text launch screen | approved logo on yellow `#F7C91E` |
| Theme | green `#2E7D32` | yellow `#F7C91E` buttons with navy `#162F4D` text; navy elsewhere |
| Release export (`C:/hsd-out`) | `selorg-hsd-app-release.apk/.aab` (as before) | `sodakku-hsd-app-release.apk/.aab` |

The HSD app has no Firebase, deep links or Maps key, so there is nothing to
separate there. Status colours (success green, warning, danger) are the same
for both brands.

## How the brand is chosen

- `APP_BRAND` (unset = `selorg`, unknown value = error) is read by
  `brand.config.js`, which Babel, Metro, Jest and `scripts/brand-exec.js` share.
- Babel's `react-native-dotenv` reads `.env` for Selorg and `.env.sodakku` for
  Sodakku (never the Selorg file).
- Metro resolves `@active-brand-profile` to one file in `src/brand/profiles/`,
  so a bundle contains one brand only. The theme's brand colours come from it.
- Android: flavors `selorg` and `sodakku`. Each flavor's release JS bundle
  task is pinned to its brand in `android/app/build.gradle`.
- iOS: `Debug-Sodakku` / `Release-Sodakku` configurations (scheme `Sodakku`).
  `ios/.xcode.env` sets `APP_BRAND` from the configuration.

## Commands

| | Selorg | Sodakku |
|---|---|---|
| Metro | `npm start` | `npm run start:sodakku` |
| Run Android | `npm run android` | `npm run android:sodakku` (start Metro with `start:sodakku` first) |
| Run iOS | `npm run ios` | `npm run ios:sodakku` (after `pod install`) |
| Release AAB | `npm run android:bundle:release` (`:app:bundleSelorgRelease`) | `npm run android:bundle:release:sodakku` |
| Tests | `npm test` | `npm run test:sodakku` |

Gradle task names now include the flavor: `assembleSelorgDebug`,
`bundleSelorgRelease`, `assembleSodakkuDebug`, and so on. Build output still
goes to `C:/nh/...` (set in `android/settings.gradle`).

## Safety checks

- `.env.sodakku` must say `APP_BRAND=sodakku` and may not contain any
  `selorg.com` URL. A Sodakku release bundle also needs a real https API URL
  (not the `sodakku-placeholder.invalid` placeholder).
- At startup a Sodakku build refuses to call any `selorg.com` host.
- A Sodakku Android release is refused without its own keystore, or if that
  keystore is the Selorg one.

## Before the first Sodakku release

See `pendingApprovals` in `src/brand/profiles/sodakku.ts`.
