/** Every brand is complete; nothing is inherited from another brand. */
export type BrandColors = {
  /** Fills, borders, focus rings, spinners and scanner corners. */
  primary: string;
  primaryPressed: string;
  /** Brand colour for text and icons on white; must stay readable there. */
  primaryText: string;
  /** Text and icons drawn on a `primary` fill. */
  onPrimary: string;
};

/** `require()` results — Metro resolves these statically, never build a path. */
export type BrandAssets = {
  logo: number;
  /** Full-screen launch artwork; when absent the spinner splash is used. */
  splash?: number;
  /** Fills the screen around `splash`; match the artwork's own background. */
  splashBackground?: string;
  /** Keeps `splash` up at least this long so it is not a flash. */
  splashMinMs?: number;
};

export type Brand = {
  key: string;
  colors: BrandColors;
  assets: BrandAssets;
};
