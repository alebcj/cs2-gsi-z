# Changelog

All notable changes to `cs2-gsi-z` are documented here. Format inspired
by [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions
follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.0] — 2026-12-13

First release since 2.0.0. Additive: no breaking changes to the public API.

### Added

- **`round:bombChanged` event** (`EVENTS.round.bombChanged`), carrying
  `{ previous, current }` as `StableBombState | null` (`planted`,
  `exploded`, `defused`, or `null` when no bomb is down). It reads
  `round.bomb`, the bomb signal CS2 sends to a regular player. The
  existing `bomb:*` events read the top-level `bomb` block, which CS2
  only sends to observers / GOTV, so they never fired while playing
  ([#5](https://github.com/alebcj/cs2-gsi-z/issues/5)). README documents
  both sources.
- **`stateUpdate` event + `GsiService.getCurrentState()` getter** for
  consumers that need the full parsed `GameState` per tick (HUDs,
  dashboards, overlays). Previously you either subscribed to per-field
  deltas (`player:killsChanged` etc.) or to the listener-level
  `gsiUpdate` raw JSON. The latter was a trap: reading camelCase
  property names off the raw snake_case payload silently zeroed out
  everything the parser renamed (`match_stats`, `team_ct`,
  `equip_value`, computed `activeWeapon`, …). `gsi.on('stateUpdate',
  state => …)` emits the parsed `GameState` after every tick; the getter
  returns the current one on demand (e.g. SSR'ing a HUD page on first
  paint).
- `isLocalPlayer(payload)` helper, exported from the package root.
  Returns `true` only when `provider.steamid === player.steamid`, i.e.
  when the HUD is observing the local player. Use this to guard every
  reaction to `player:*` events so spectator flips stop firing fake
  multikills. See README → "Things to know about GSI data".
- `GsiService.setLogLevel(level)` method. Cascades to every child
  logger in the service (listener, update handler, all differs) in a
  single call. Previously there was no runtime-adjustable log level.
- Static GSI config file at
  [`examples/gamestate_integration_cs2-gsi-z.cfg`](./examples/gamestate_integration_cs2-gsi-z.cfg).
  Mirrors `GSIConfigWriter.generate()` so copy-paste users can skip
  running any library code for setup.

### Fixed

- **Type declarations resolve for every consumer**
  ([#4](https://github.com/alebcj/cs2-gsi-z/issues/4)). 2.0.0 declared its
  types only inside `exports`, pointing at the TypeScript source, so
  projects on `moduleResolution: node` got "could not find a declaration
  file". The package now ships one bundled declaration file per format
  (`dist/esm/index.d.ts`, `dist/cjs/index.d.cts`), wired through
  per-condition `types` entries and a top-level `types` fallback.
- **CommonJS entry.** The CommonJS build is emitted as
  `dist/cjs/index.cjs` and resolved through the `require` condition, so
  `require('cs2-gsi-z')` no longer depends on a nested `package.json`.
- **`round:won` / `round:ended` never fired.** `RoundDiffer` read
  `round.win_team` but the `Round` model exposes the parsed value as
  `winner`. Fixed the field path so round-end events actually emit.
- **Vector3D double-emit in `AllPlayersDiffer`.** The Vector3D equality
  branch fell through to the reference check, so every position/forward
  change fired twice on both the non-scoped and scoped channels. Each
  change now fires exactly once.
- **Custom differs could not be registered.** The README advertised
  `gsiService.differManager.register(...)`, but the field was `private`
  (and the README example called a method that does not exist). The
  field is now `public readonly`, with JSDoc and a corrected example,
  and the `EmitterContext` and `DiffOptions` types a differ needs are
  exported from the package root.
- **Spurious `Current active weapon … missing ammo_clip` warnings in
  `WeaponDiffer`.** The warning fired whenever there was simply no
  active weapon this tick (respawn, weapon swaps, partial frames,
  `allplayers` slots without `state: "active"`). Downgraded to
  `verbose`; and one player without an active weapon no longer aborts
  the diff for every subsequent player.
- **Logger tag typo in `AllPlayersDiffer`**: log lines were attributed
  to `PlayerDiffer`.
- The source compiles under `"strict": true` (type-only changes).

### Changed

- **Log output is emoji-free.** Runtime log lines and `Logger` level
  prefixes no longer carry decorative emojis; the ANSI/chalk colored
  level tags (`[CS2GSIz] [tag] [INFO]`) and the `→` transition arrows
  remain.
- **Logger child loggers share mutable state.** Previously,
  `logger.child('tag')` snapshot-copied the parent's level, so later
  `setLevel()` calls on the parent didn't cascade. Non-breaking.
- **npm tarball slimmed.** A `files` whitelist ships only `dist/`,
  `README.md`, `LICENSE` and `CHANGELOG.md`; 2.0.0 also published
  `src/`, `test/`, `demo/` and `game_data_updater/`.
- `typescript` moved from `dependencies` to `devDependencies`;
  installing the library no longer pulls the compiler in.
- **`DiffOptions.previously` / `DiffOptions.added` removed.** They were
  declared but never populated. `DiffOptions` remains as an empty
  placeholder for future additions.

### Documentation

- README rewritten: plainer structure and tone, a table of contents,
  and every code example type-checked against the source.
- README: "Things to know about GSI data" section covering the
  observed-player trap + `isLocalPlayer()`, which bomb events fire while
  playing and which only for observers, `stateUpdate` /
  `getCurrentState()`, and raw payload access through
  `gsi.listener.on('gsiUpdate', ...)`.
- README: "Logging" section (`setLogLevel`).
- README: GSI configuration explained as two explicit paths (static
  `.cfg` copy or generated via `GSIConfigWriter`).
- JSDoc on `EVENTS.allPlayers` describing the `@<STEAMID64>` scoped
  subscription pattern.
- `CONTRIBUTING.md`, issue and pull request templates.

### Internal

- `vitest` suite (38 tests) over synthetic fixtures: the main differs,
  `GsiUpdateHandler` end to end, and `isLocalPlayer`.
- GitHub Actions CI: build, tests, and `bun run test:package`, which
  packs the tarball, installs it into a throwaway project and checks
  type resolution (`nodenext`, `bundler`, legacy `node`) plus runtime
  `import` / `require`. The same check runs in `prepublishOnly`.

### Not in this release (deferred)

- **First-payload behavior**: the initial GSI payload diffs against an
  empty `GameState`, producing spurious `0 → X` events on connect.
  Fixing this changes observable behavior; deferred to v3 where it can
  land alongside an opt-in `skipInitialDiff` flag.
- **More events** (`roundSurvived`, `headshotKillChanged`, weapon
  reload state, `phase_ends_in` as number, `defuse_kit`): a later 2.x.
- **`authToken: string[]` support** (inspired by the older
  `node-csgo-gsi` library): new feature surface, needs design.
- **Default logger level change to `WARN`**: v3.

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
