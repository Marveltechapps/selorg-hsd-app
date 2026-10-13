/**
 * Runs the real scripts/select-brand.js against a throwaway copy of the project layout.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SCRIPTS = path.join(__dirname, '..', 'scripts');
const roots = [];
afterAll(() => roots.forEach(r => fs.rmSync(r, { recursive: true, force: true })));

function project(sodakkuEnv) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-origin-'));
  roots.push(root);
  fs.mkdirSync(path.join(root, 'scripts'));
  for (const f of ['select-brand.js', 'brand-origin.js']) fs.copyFileSync(path.join(SCRIPTS, f), path.join(root, 'scripts', f));
  for (const b of ['selorg', 'sodakku']) fs.mkdirSync(path.join(root, 'src', 'brands', b), { recursive: true });
  fs.writeFileSync(path.join(root, '.env'), 'SELORG_ONLY=1\n');
  if (sodakkuEnv !== null) {
    fs.mkdirSync(path.join(root, 'env', 'sodakku'), { recursive: true });
    fs.writeFileSync(path.join(root, 'env', 'sodakku', '.env'), sodakkuEnv);
  }
  return root;
}
const run = (root, brand) =>
  spawnSync(process.execPath, [path.join(root, 'scripts', 'select-brand.js'), brand], { cwd: root, encoding: 'utf8' });
const generated = root => path.join(root, 'src', 'brands', 'active.generated.ts');

describe('select-brand API origin', () => {
  it('writes the partner origin and never touches .env', () => {
    const root = project('BRAND_KEY=sodakku\nPROD_API_ORIGIN=https://api.sodakku.example/\n');
    expect(run(root, 'sodakku').status).toBe(0);
    const text = fs.readFileSync(generated(root), 'utf8');
    expect(text).toContain("ACTIVE_BRAND_KEY = 'sodakku'");
    expect(text).toContain("ACTIVE_BRAND_API_ORIGIN = 'https://api.sodakku.example'");
    expect(fs.readFileSync(path.join(root, '.env'), 'utf8')).toBe('SELORG_ONLY=1\n');
  });

  it('Selorg gets an empty partner origin (its own origin stays in env.ts)', () => {
    const root = project(null);
    expect(run(root, 'selorg').status).toBe(0);
    expect(fs.readFileSync(generated(root), 'utf8')).toContain("ACTIVE_BRAND_API_ORIGIN = ''");
  });

  it.each([
    [null, 'nothing is inherited from Selorg'],
    ['BRAND_KEY=sodakku\nPROD_API_ORIGIN=\n', 'PROD_API_ORIGIN is required'],
    ['BRAND_KEY=selorg\nPROD_API_ORIGIN=https://api.sodakku.example\n', 'BRAND_KEY must be "sodakku"'],
    ['BRAND_KEY=sodakku\nPROD_API_ORIGIN=https://api.selorg.com\n', 'points at a Selorg host'],
    ['BRAND_KEY=sodakku\nPROD_API_ORIGIN=http://api.sodakku.example\n', 'must use https'],
    ['BRAND_KEY=sodakku\nPROD_API_ORIGIN=https://localhost:3333\n', 'must be a public host'],
    ['BRAND_KEY=sodakku\nPROD_API_ORIGIN=https://api.sodakku.example/api/v1\n', 'origin only'],
  ])('refuses %p and leaves the active brand unchanged', (env, message) => {
    const root = project(env);
    const res = run(root, 'sodakku');
    expect(res.status).toBe(1);
    expect(res.stderr).toContain(message);
    expect(fs.existsSync(generated(root))).toBe(false);
  });
});

describe('partnerOriginOrThrow (runtime guard)', () => {
  const { partnerOriginOrThrow, PROD_API_ORIGIN } = require('../src/config/env');

  it('Selorg keeps its production origin', () => {
    expect(PROD_API_ORIGIN).toBe('https://api.selorg.com');
    expect(partnerOriginOrThrow('selorg', '')).toBe('https://api.selorg.com');
  });

  it('a partner needs its own https origin and never a Selorg host', () => {
    expect(() => partnerOriginOrThrow('sodakku', undefined)).toThrow(/No valid API origin/);
    expect(() => partnerOriginOrThrow('sodakku', '')).toThrow();
    expect(() => partnerOriginOrThrow('sodakku', 'https://api.selorg.com')).toThrow();
    expect(() => partnerOriginOrThrow('sodakku', 'http://api.sodakku.example')).toThrow();
    expect(partnerOriginOrThrow('sodakku', 'https://api.sodakku.example')).toBe('https://api.sodakku.example');
  });
});
