// Installs the packed tarball into a throwaway project and checks it the way a
// consumer would: type resolution under the three common moduleResolution
// modes, plus a runtime `import` and `require`. Run after `bun run build`.
//
// Exists because 2.0.0 shipped without resolvable types under `node` resolution
// (GitHub #4), and an unreleased build shipped a declaration file that was not
// a module at all while `require()` returned an empty object. Neither showed up
// in the unit tests, which import the source.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
const work = mkdtempSync(join(tmpdir(), 'cs2-gsi-z-pack-'));
// Nested npm calls must not inherit the caller's npm settings: under
// `npm publish --dry-run` the inherited dry-run flag makes `npm pack` write
// no tarball at all.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_/i.test(key)));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, env, stdio: 'pipe', encoding: 'utf8' });

let failed = false;
const check = (label, fn) => {
  try {
    fn();
    console.log(`ok    ${label}`);
  } catch (err) {
    failed = true;
    console.log(`FAIL  ${label}\n${String(err.stdout || err.message).trim()}`);
  }
};

try {
  run('npm', ['pack', '--silent', '--pack-destination', work], root);
  const tarball = join(work, readdirSync(work).find((f) => f.endsWith('.tgz')));

  const app = join(work, 'app');
  mkdirSync(app);
  const typeRoots = join(root, 'node_modules', '@types');
  const consumer = `
import { GsiService, EVENTS, BombState, StableBombState, type GameState } from 'cs2-gsi-z';

const service = new GsiService({ httpPort: 3000 });
service.on(EVENTS.player.hpChanged, ({ previous, current }) => {
  const hp: number | null = current;
  void hp; void previous;
});
service.on('round:bombChanged', ({ current }) => {
  const bomb: StableBombState | null = current;
  void bomb;
});
service.on(EVENTS.stateUpdate, (state: GameState) => void state);
const planted: BombState = BombState.Planted;
void planted;
`;

  for (const [kind, ext, type] of [['esm', 'mts', 'module'], ['cjs', 'cts', 'commonjs']]) {
    const dir = join(app, kind);
    mkdirSync(dir);
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: `consumer-${kind}`, private: true, type }));
    writeFileSync(join(dir, `use.${ext}`), consumer);
    writeFileSync(join(dir, 'use.ts'), consumer);
    run('npm', ['install', '--silent', '--no-audit', '--no-fund', '--no-package-lock', tarball], dir);

    const base = ['--noEmit', '--strict', '--target', 'es2022', '--typeRoots', typeRoots, '--types', 'node'];
    check(`types  ${kind}  moduleResolution=nodenext`, () =>
      run('node', [tsc, ...base, '--module', 'nodenext', '--moduleResolution', 'nodenext', `use.${ext}`], dir));
    check(`types  ${kind}  moduleResolution=bundler`, () =>
      run('node', [tsc, ...base, '--module', 'esnext', '--moduleResolution', 'bundler', 'use.ts'], dir));
    check(`types  ${kind}  moduleResolution=node (legacy)`, () =>
      run('node', [tsc, ...base, '--module', 'commonjs', '--moduleResolution', 'node10', '--ignoreDeprecations', '5.0', 'use.ts'], dir));
  }

  const probe = "if (typeof m.GsiService !== 'function' || typeof m.EVENTS !== 'object') { console.log('missing exports: ' + Object.keys(m)); process.exit(1); }";
  check('runtime import', () =>
    run('node', ['--input-type=module', '-e', `const m = await import('cs2-gsi-z'); ${probe}`], join(app, 'esm')));
  check('runtime require', () =>
    run('node', ['--input-type=commonjs', '-e', `const m = require('cs2-gsi-z'); ${probe}`], join(app, 'cjs')));
} finally {
  rmSync(work, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
