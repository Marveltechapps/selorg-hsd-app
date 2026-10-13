/**
 * Activates one brand for the next Metro run.
 *
 *   node scripts/select-brand.js selorg
 *   node scripts/select-brand.js sodakku
 *
 * Writes src/brands/active.generated.ts. A partner brand also needs env/<brand>/.env with
 * BRAND_KEY and PROD_API_ORIGIN (see env/sodakku/.env.example); without a valid origin the
 * selection is refused and the active brand is left unchanged.
 * Restart Metro with --reset-cache afterwards; build Android with -Pbrand=<brand>.
 */
const fs = require('fs');
const path = require('path');
const {partnerApiOrigin} = require('./brand-origin');

const ROOT = path.join(__dirname, '..');
const BRANDS_DIR = path.join(ROOT, 'src', 'brands');
const GENERATED = path.join(BRANDS_DIR, 'active.generated.ts');
const DEFAULT_BRAND = 'selorg';

const brand = process.argv[2] || DEFAULT_BRAND;
const known = fs
  .readdirSync(BRANDS_DIR, {withFileTypes: true})
  .filter(d => d.isDirectory())
  .map(d => d.name);
if (!known.includes(brand)) {
  console.error(`[brand] Unknown brand "${brand}". Known: ${known.join(', ')}`);
  process.exit(1);
}

let origin = '';
if (brand !== DEFAULT_BRAND) {
  const result = partnerApiOrigin(ROOT, brand);
  if (result.errors.length) {
    console.error(`[brand] ${brand} is not usable; active brand unchanged:`);
    result.errors.forEach(e => console.error(`  - ${e}`));
    process.exit(1);
  }
  origin = result.origin;
}

fs.writeFileSync(
  GENERATED,
  '// Written by scripts/select-brand.js. Commit only with selorg active.\n' +
    `export const ACTIVE_BRAND_KEY = '${brand}';\n` +
    `export const ACTIVE_BRAND_API_ORIGIN = '${origin}';\n` +
    `export {default as ACTIVE_BRAND_MODULE} from './${brand}';\n`,
);

console.log(`[brand] brand=${brand}`);
console.log('[brand] restart Metro with: npx react-native start --reset-cache');
