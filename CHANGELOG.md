# Changelog

All notable changes to `cs2-gsi-z` are documented here. Format inspired
by [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions
follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **`round:bombChanged` event** (`EVENTS.round.bombChanged`), carrying
  `{ previous, current }` as `StableBombState | null` (`planted`,
  `exploded`, `defused`, or `null` when no bomb is down). It reads
  `round.bomb`, the bomb signal CS2 sends to a regular player. The
  existing `bomb:*` events read the top-level `bomb` block, which CS2
  only sends to observers / GOTV, so they never fired while playing
  ([#5](https://github.com/alebcj/cs2-gsi-z/issues/5)). README now
  documents both sources.

### Fixed

- **Type declarations resolve for every consumer**
  ([#4](https://github.com/alebcj/cs2-gsi-z/issues/4)). 2.0.0 declared its
  types only inside `exports`, pointing at the TypeScript source, so
  projects on `moduleResolution: node` got "could not find a declaration
  file". The package now ships one bundled declaration file per format
  (`dist/esm/index.d.ts`, `dist/cjs/index.d.cts`), wired through
  per-condition `types` entries and a top-level `types` fallback.
- **`require('cs2-gsi-z')` works again.** The CommonJS build is emitted as
  `dist/cjs/index.cjs`; as `index.js` inside a `"type": "module"` package
  Node loaded it as ESM and returned an empty object.
- `typescript` moved from `dependencies` to `devDependencies`; installing
  the library no longer pulls the compiler in.
- The source compiles under `"strict": true` (six type-only changes).

### Internal

- `bun run test:package` packs the tarball, installs it into a throwaway
  project and checks type resolution (`nodenext`, `bundler`, legacy
  `node`) plus runtime `import` / `require`. Runs in CI and in
  `prepublishOnly`.

## [2.2.0] — 2026-05-08

### Added

- **`stateUpdate` event + `GsiService.getCurrentState()` getter** —
  the missing piece for consumers that need the full parsed
  `GameState` per tick (HUDs, dashboards, overlays). Previously you
  either subscribed to per-field deltas (`player:killsChanged` etc.)
  or to the listener-level `gsiUpdate` raw JSON. The latter was a
  trap: reading camelCase property names off the raw snake_case
  payload silently zeroed out everything the parser renamed
  (`match_stats`, `team_ct`, `equip_value`, computed `activeWeapon`,
  …). The new `gsi.on('stateUpdate', state => …)` emits the parsed
  `GameState` after every tick; the getter returns the current
  `GameState` on demand for snapshot use cases (e.g. SSR'ing a HUD
  page on first paint).

### Fixed

- **Spurious `Current active weapon … missing ammo_clip` warnings in
  `WeaponDiffer`**. The `currWeapon.ammo_clip === undefined` clause was
  dead (the `Weapon` model normalises `ammo_clip` to `number | null`),
  so the warning only fired when there was simply no active weapon
  this tick — a normal transient during respawn, weapon swaps,
  partial frames, or `allplayers` slots without `state: "active"`.
  Downgraded to `verbose`, dropped the dead clause, and changed the
  `allPlayers` branch's `return` to `continue` so one player without
  an active weapon no longer aborts the diff for every subsequent
  player.

## [2.1.0] — 2026-04-19

### Added

- `isLocalPlayer(payload)` helper, exported from the package root.
  Returns `true` only when `provider.steamid === player.steamid`, i.e.
  when the HUD is observing the local player. Use this to guard every
  reaction to `player:*` events so spectator flips stop firing fake
  multikills. See README → "GSI semantics you need to know".
- `GsiService.setLogLevel(level)` method. Cascades to every child
  logger in the service (listener, update handler, all differs) in a
  single call. Previously there was no runtime-adjustable log level.
- Static GSI config file at
  [`examples/gamestate_integration_cs2-gsi-z.cfg`](./examples/gamestate_integration_cs2-gsi-z.cfg).
  Mirrors `GSIConfigWriter.generate()` so copy-paste users can skip
  running any library code for setup.
- Minimum `vitest` test suite with 31 passing tests across:
  `PlayerMatchStatsDiffer`, `PlayerDiffer`, `RoundDiffer`,
  `AllPlayersDiffer`, `GsiUpdateHandler` (end-to-end), and
  `isLocalPlayer`. Unified fixture envelope under
  `test/fixtures/synthetic/` + `loadFixture` helper.
- GitHub Actions CI (`.github/workflows/ci.yml`) that builds,
  verifies declarations ship, runs the tests, and checks the npm
  tarball on every push and PR.
- Issue and pull request templates under `.github/`.
- `CONTRIBUTING.md` at the repo root.

### Fixed

- **Vector3D double-emit in `AllPlayersDiffer`** (`B2`). The Vector3D
  equality branch fell through to the `prevVal !== currVal` reference
  check, causing every position/forward change to fire twice on both
  the non-scoped and scoped event channels. A `continue` was added
  after the Vector3D emit so each change fires exactly once.
- **Private `differManager` blocking custom differs** (`B3`). The
  README advertised `gsiService.differManager.register(...)` as the
  extension path, but the field was `private`. Made it
  `public readonly` with JSDoc + a worked example. The README example
  was also broken (called `registerDiffer`, which doesn't exist) and
  has been rewritten.
- **`RoundDiffer` `round:won` / `round:ended` dead code** (`B6`,
  discovered during the v2.1 test-writing pass). The differ read
  `round.win_team` but the `Round` model exposes the parsed value as
  `winner`; the events never fired in practice. Fixed the field path
  so round-end events now actually emit.
- **Logger tag typo in `AllPlayersDiffer`** (`B5`). Logger was
  constructed with `.child('PlayerDiffer')`, misattributing every
  log line. Fixed to `'AllPlayersDiffer'`.
- **`bun run build` silently shipped without `.d.ts` files**. The
  `--declaration` flag on `bun build` doesn't emit declarations yet;
  the separate `tsc`-based `build:declaration` script is now chained
  into the main `build` command, so a single `bun run build`
  produces a complete `dist/`.
- **`exports` map ordering** in `package.json`. The `types`
  condition was listed after `import` and `require`, making it dead
  code per Node.js's resolver. Moved `types` first; also pointed it
  at `dist/*.d.ts` instead of `src/index.ts` so consumers don't
  depend on our source tree.

### Changed

- **Log output is emoji-free.** Every log line emitted by the library
  previously started with a decorative emoji (`⚙️`, `🔄`, `🔁`, `🔀`,
  `⚠️`, `❌`, etc.) plus an extra emoji after the level label in the
  `Logger` prefix. All emojis have been removed from runtime log
  strings and from the `Logger` level prefixes, keeping only the
  ANSI/chalk colored level tags (`[CS2GSIz] [tag] [INFO]`) and
  semantic arrows (`→`) that convey state transitions. JSDoc/README
  emojis are unchanged — the cleanup is scoped to runtime logs only.
- **Logger child loggers now share mutable state.** Previously,
  `logger.child('tag')` snapshot-copied the parent's level, so later
  `setLevel()` calls on the parent didn't cascade. All loggers in a
  tree now read level/showTimestamps through a shared state object.
  Non-breaking — the public API is unchanged.
- **npm tarball slimmed.** Added a `files` array whitelist: only
  `dist/`, `README.md`, `LICENSE`, and `CHANGELOG.md` ship.
  Previously the entire `src/`, `test/`, `demo/`, `game_data_updater/`,
  and `tsconfig.json` were being published (~150 KB). New tarball:
  7 files, ~63 KB.
- **`DiffOptions.previously` / `DiffOptions.added` removed.** Declared
  but never populated by `GsiUpdateHandler`; deleting them unblocks
  future `strict` mode rollout in v3. `DiffOptions` itself remains as
  an empty placeholder so future additions don't broaden every differ
  signature.

### Documentation

- README: new "30-Second Setup" block at the top.
- README: new "GSI semantics you need to know" section covering the
  spectator-flip trap + `isLocalPlayer()`.
- README: new "Escape hatch" section promoting
  `gsi.listener.on('gsiUpdate', ...)` to first-class docs.
- README: Prerequisites rewritten with two explicit paths (static
  `.cfg` copy or runtime-generated via `GSIConfigWriter`).
- JSDoc on `EVENTS.allPlayers` describing the `@<STEAMID64>` scoped
  subscription pattern.
- `package.json`: added `homepage`, `bugs`, `engines` (`node >=18`),
  `prepublishOnly` (build + test gate), `lint`, `format` scripts.

### Not in this release (deferred)

- **First-payload behavior** (`B1`): the initial GSI payload diffs
  against an empty `GameState`, producing spurious `0 → X` events on
  connect. Fixing this changes observable behavior; deferred to v3
  where it can land alongside an opt-in `skipInitialDiff` flag.
- **Detector-unblock events** (bomb plant/defuse, `roundSurvived`,
  `headshotKillChanged`, weapon reload state, `phase_ends_in` as
  number, `defuse_kit`) — targeted for v2.2.
- **`authToken: string[]` support** (inspired by the older
  `node-csgo-gsi` library) — new feature surface, needs design, v2.2.
- **`tsconfig` `strict` family** (breaking for internal typings
  likely to surface gaps in optional `Player`/`Weapon` fields) — v3.
- **Default logger level change to `WARN`** — v3.

---

## [2.0.0] — 2026-04-17

First TypeScript + Bun release. Modern CS2 coverage (SteamID64,
`RoundWinCondition` enum, grenades). `EventEmitter`-based structured
API with per-field `comparisonData*` payloads. See the
[v2.0.0 PR](https://github.com/alebcj/cs2-gsi-z/pull/3) for the full
migration story.

**Breaking changes from 1.x:**

- Entire codebase rewritten in TypeScript; consumers using
  `require('cs2-gsi-z')` see strict types via the `exports` map.
- Every event payload moved from a loose `{ data }` shape to
  `{ previous, current }` (or `{ winner }` for `round:ended`).
- Differ registration is via `DifferManager` instead of inline class
  wiring.
- Minimum Node.js version raised to 18.

## [1.x] — pre-2026

JavaScript-era releases. Not recommended for new projects; upgrade to
2.x directly.
