# Contributing to `cs2-gsi-z`

Thanks for taking the time to improve the library. This doc covers
everything you need to make a successful PR.

## Dev setup

```bash
git clone https://github.com/alebcj/cs2-gsi-z.git
cd cs2-gsi-z
bun install
bun run test     # one-shot
bun run test:watch   # re-runs on file changes
bun run build    # produces ESM + CJS + .d.ts in dist/
```

Node.js 18+ works for *consuming* the published package, but **building
and running the test suite locally require [Bun](https://bun.sh/)**.
Vitest runs under Bun.

## The load-bearing rule: fixture + test per event

Every GSI event the library emits, or that a downstream consumer
relies on, MUST have:

1. A fixture — either a hand-crafted JSON under `test/fixtures/synthetic/`
   or a real recording under `test/fixtures/recordings/`.
2. A `vitest` test that asserts the event fires with the expected
   payload shape.

No exceptions, including "small" events. The rule exists because GSI
is a moving target tied to CS2 updates; without tests, silent
regressions reach consumers and cost a full day of debugging (see
`O:/learnings/cs2-gsi-spectator-flip.md` for the story).

### Envelope for synthetic fixtures

```json
{
  "name": "my-fixture-name",
  "description": "what the fixture exercises",
  "local_steamid": "76561198000000001",
  "payloads": {
    "prev": { "provider": { ... }, "player": { ... } },
    "curr": { "provider": { ... }, "player": { ... } }
  }
}
```

Use `test/fixtures/loadFixture.ts` to read fixtures with types:

```ts
import { gameStateFrom, loadFixture } from '../fixtures/loadFixture';

const fx = loadFixture<'prev' | 'curr'>('my-fixture-name');
const prev = gameStateFrom(fx, 'prev');
const curr = gameStateFrom(fx, 'curr');
```

### Capturing real GSI fixtures

```bash
bun run record
```

1. The recorder listens on `http://localhost:3000` and appends every
   POST body to `test/fixtures/recordings/session-<iso-timestamp>.jsonl`.
2. Point CS2 at that URL (see "GSI configuration file" in the README).
3. Play a match (or `playdemo` a `.dem` file).
4. Stop the recorder with `Ctrl+C`.
5. Either reference the recorded session from a test, or trim it down
   to a synthetic fixture.

## Code style

- TypeScript-first. No new `.js` files.
- Keep public exports listed in `src/index.ts` in the existing order
  (constants → models → utilities → core → api).
- New modules go where similar existing ones live (`src/utils/`,
  `src/core/differs/`, etc.). Ask before introducing a new top-level
  folder.
- No default exports. Named exports only.
- JSDoc on every public export. Include at least one `@example` block
  for anything consumers will call directly.

## Commit style

Short, imperative subject. Body explains the *why*, not the *what* —
the diff already shows the what. Example:

```
Fix Vector3D double-emit in AllPlayersDiffer

The else-branch inside the Vector3D equality check emitted, then fell
through to the reference-comparison branch which emitted again. Added
a `continue` so each Vector3D change fires exactly once.
```

No Conventional Commits required.

## Release flow

Releases are tagged on `main`. Version bumps follow semver:

- **patch** (x.y.Z): bug fixes, docs, non-public tweaks.
- **minor** (x.Y.z): new events, new helpers, new JSDoc. Additive only.
- **major** (X.y.z): removed/renamed exports, changed event payload
  shapes, or any behavior change existing consumers might rely on.

For a minor or major release:

1. Update `CHANGELOG.md` at the top.
2. Bump `version` in `package.json`.
3. `bun run build && bun run test && npm pack --dry-run` — sanity check.
4. Commit, tag as `vX.Y.Z`, push.
5. `npm publish` (the `prepublishOnly` script reruns build+test).
6. Create a GitHub Release with the changelog entry.

## Questions?

Open an issue or tag a discussion on the repo. For bigger design
questions (e.g. "should this be a differ or a post-processor?"),
please start a draft PR or an issue before writing code — saves both
sides time.
