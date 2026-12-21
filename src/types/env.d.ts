declare module '@env' {
  /** Build brand; .env.sodakku must say sodakku. Selorg's .env may omit it. */
  export const APP_BRAND: string | undefined;
  export const APP_MODE: string | undefined;
  export const API_BASE_URL: string | undefined;
  export const DEV_API_BASE_URL: string | undefined;
  export const PROD_API_BASE_URL: string | undefined;
  /** Optional local webapp origin for legal pages in Metro/debug builds. */
  export const WEB_APP_URL: string | undefined;
}
