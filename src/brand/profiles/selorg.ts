/**
 * Selorg HSD scanner: the values the app used before white-labelling,
 * unchanged. selorg-baseline.test.js pins them.
 */
import type {BrandProfile} from '../types';

export const selorgProfile: BrandProfile = {
  id: 'selorg',
  // app.json name, unchanged. Native code starts this component for Selorg.
  rnComponentName: 'SelorgHSDScanner',
  displayName: 'Selorg',
  appName: 'Selorg Scanner',
  logTag: 'SelorgHSD',
  support: {
    phone: '+91 9444183378',
  },
  web: {
    appUrl: 'https://www.selorg.com',
  },
  api: {
    prodOriginFallback: 'https://api.selorg.com',
  },
  login: {
    emailPlaceholder: 'you@selorg.in',
  },
  colors: {
    primary: '#2E7D32',
    primaryPressed: '#1B5E20',
    primaryOnTint: '#166534',
    primaryTint06: 'rgba(46,125,50,0.06)',
    primaryTint10: 'rgba(46,125,50,0.10)',
    primaryTint12: 'rgba(46,125,50,0.12)',
    primaryDashedBorder: '#A7D3A9',
    buttonShadow: '#2E7D32',
    scanFrame: '#2E7D32',
    // Same green with white text: Selorg buttons look exactly as before.
    primaryFill: '#2E7D32',
    onPrimaryFill: '#FFFFFF',
    // In-app loading screen: old palette.screen background, green spinner.
    splashBackground: '#F8FAFC',
    splashSpinner: '#2E7D32',
  },
  assets: {
    logo: require('../../assets/images/selorg-logo.png'),
  },
  pendingApprovals: [],
};

export default selorgProfile;
