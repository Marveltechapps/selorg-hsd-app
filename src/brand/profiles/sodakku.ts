/**
 * Sodakku HSD scanner.
 *
 * Logo and colours are the approved Sodakku HSD logo
 * (assets/brand/sodakku/hsd-logo.png). Primary fill is yellow #F7C91E.
 * Secondary / ink is red #A12702.
 *
 * Every other value is a placeholder on the reserved .invalid domain until
 * Sodakku approves the real one (see pendingApprovals). A Sodakku release
 * bundle is refused while the API URL is still a placeholder.
 */
import type {BrandProfile} from '../types';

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
    appUrl: 'https://www.sodakku.com',
  },
  api: {
    prodOriginFallback: 'https://api.sodakku.com',
  },
  login: {
    emailPlaceholder: 'you@example.com',
  },
  colors: {
    primary: '#A12702',
    primaryPressed: '#7A1D01',
    primaryOnTint: '#A12702',
    primaryTint06: 'rgba(247,201,30,0.12)',
    primaryTint10: 'rgba(247,201,30,0.18)',
    primaryTint12: 'rgba(247,201,30,0.22)',
    primaryDashedBorder: '#E2B714',
    buttonShadow: '#B8920A',
    // Yellow brackets stay visible over the camera image.
    scanFrame: '#F7C91E',
    primaryFill: '#F7C91E',
    onPrimaryFill: '#A12702',
    splashBackground: '#F7C91E',
    splashSpinner: '#A12702',
  },
  assets: {
    logo: require('../../../assets/brand/sodakku/hsd-logo.png'),
  },
  pendingApprovals: [
    'support.phone (HSD operator helpline)',
    'api.sodakku.com DNS record and sodakku.com ownership confirmation',
    'appName "Sodakku Scanner" (same pattern as the existing app name)',
    'Android upload keystore (android/keystore-sodakku.properties)',
    'Apple team and version numbers',
  ],
};

export default sodakkuProfile;
