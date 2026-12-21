/**
 * Sodakku HSD scanner.
 *
 * Logo and colours are the approved Sodakku HSD logo
 * (assets/brand/sodakku/hsd-logo.png); the colours were sampled from it:
 * yellow #F7C91E, navy outline #162F4D.
 *
 * Every other value is a placeholder on the reserved .invalid domain until
 * Sodakku approves the real one (see pendingApprovals). A Sodakku release
 * bundle is refused while the API URL is still a placeholder.
 */
import type {BrandProfile} from '../types';

const PD = 'sodakku-placeholder.invalid';

export const sodakkuProfile: BrandProfile = {
  id: 'sodakku',
  rnComponentName: 'SodakkuHSD',
  displayName: 'Sodakku',
  appName: 'Sodakku Scanner',
  logTag: 'SodakkuHSD',
  support: {
    // Empty: the app has no helpline to dial until one is approved.
    phone: '',
  },
  web: {
    appUrl: `https://www.${PD}`,
  },
  api: {
    prodOriginFallback: `https://api.${PD}`,
  },
  login: {
    emailPlaceholder: 'you@example.com',
  },
  colors: {
    primary: '#162F4D',
    primaryPressed: '#0E1F35',
    primaryOnTint: '#162F4D',
    primaryTint06: 'rgba(247,201,30,0.12)',
    primaryTint10: 'rgba(247,201,30,0.18)',
    primaryTint12: 'rgba(247,201,30,0.22)',
    primaryDashedBorder: '#E2B714',
    buttonShadow: '#B8920A',
    // Yellow brackets stay visible over the camera image (navy would not).
    scanFrame: '#F7C91E',
    primaryFill: '#F7C91E',
    onPrimaryFill: '#162F4D',
    splashBackground: '#F7C91E',
    splashSpinner: '#162F4D',
  },
  assets: {
    logo: require('../../../assets/brand/sodakku/hsd-logo.png'),
  },
  pendingApprovals: [
    'support.phone (HSD operator helpline)',
    'web.appUrl (legal pages domain)',
    'api.prodOriginFallback and PROD_API_BASE_URL in .env.sodakku',
    'appName "Sodakku Scanner" (same pattern as the existing app name)',
    'Android upload keystore (android/keystore-sodakku.properties)',
    'Apple team and version numbers',
  ],
};

export default sodakkuProfile;
