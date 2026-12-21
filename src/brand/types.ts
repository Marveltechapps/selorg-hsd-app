import type {ImageSourcePropType} from 'react-native';

export type BrandId = 'selorg' | 'sodakku';

/** Everything in the HSD scanner app that differs between brands. */
export interface BrandProfile {
  id: BrandId;
  /** AppRegistry name; must match MainActivity / AppDelegate for this build. */
  rnComponentName: string;
  /** Company name used in sentences ("Selorg HSD"). */
  displayName: string;
  /** App name shown to operators. */
  appName: string;
  /** Prefix of dev-only console logs. */
  logTag: string;
  support: {
    /** Operator helpline. Empty: no number to dial yet. */
    phone: string;
  };
  web: {
    /** Published webapp origin for legal pages (release builds). */
    appUrl: string;
  };
  api: {
    /** Production API origin used when the env file has no production URL. */
    prodOriginFallback: string;
  };
  login: {
    /** Example address in the login email field. */
    emailPlaceholder: string;
  };
  colors: {
    /** Brand ink: text, icons, borders, active tabs (white text on it is fine). */
    primary: string;
    primaryPressed: string;
    /** Brand text on light brand tints. */
    primaryOnTint: string;
    /** Light brand backgrounds (selected rows, dashed button, scanner band). */
    primaryTint06: string;
    primaryTint10: string;
    primaryTint12: string;
    /** Border of the dashed (secondary) primary button. */
    primaryDashedBorder: string;
    /** iOS shadow under primary buttons. */
    buttonShadow: string;
    /** Corner brackets drawn over the camera image. */
    scanFrame: string;
    /** Main call-to-action fill (primary buttons). */
    primaryFill: string;
    /** Label on primaryFill. */
    onPrimaryFill: string;
    /** In-app loading screen background and spinner. */
    splashBackground: string;
    splashSpinner: string;
  };
  assets: {
    logo: ImageSourcePropType;
  };
  /** Values that are placeholders until approved. Empty for a finished brand. */
  pendingApprovals: string[];
}
