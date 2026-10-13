import type {Brand} from './types';
import {ACTIVE_BRAND_MODULE} from './active.generated';

// Only the active brand is imported, so a build never carries another brand's artwork.
export const brand: Brand = ACTIVE_BRAND_MODULE;
export const BRAND_KEY = brand.key;
export const brandColors = brand.colors;
export const brandAssets = brand.assets;
export type {Brand, BrandColors, BrandAssets} from './types';
