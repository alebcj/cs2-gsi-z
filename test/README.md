# Tests

Unit and integration tests for `cs2-gsi-z`. Driven by [vitest](https://vitest.dev/).

## Running

```sh
bun run test          # one-shot
bun run test:watch    # watch mode
```

## Layout

```
test/
├── differs/          per-differ unit tests (diff + emit contract)
├── fixtures/
│   ├── recorder.ts   live GSI capture tool (dumps to JSONL)
│   ├── recordings/   gitignored — real captures land here
│   └── synthetic/    hand-crafted minimal payloads for deterministic tests
└── README.md
```

## The rule

Every GSI event that a downstream consumer relies on MUST have:

1. A fixture — either synthetic (hand-crafted JSON) or recorded (real session capture).
2. A vitest test that asserts the event fires with the expected payload shape.

No exceptions, including "small" events.

## Capturing real GSI fixtures

```sh
bun run record
```

1. The recorder listens on `http://localhost:3000` and appends every POST body to `test/fixtures/recordings/session-<iso-timestamp>.jsonl`.
2. Point CS2's Game State Integration at that URL. Easiest way: use `GSIConfigWriter` to generate a `gamestate_integration_*.cfg` and drop it into `Counter-Strike Global Offensive/game/csgo/cfg/`.
3. Play a match (or `playdemo` on a `.dem` file).
4. Stop the recorder with Ctrl+C.
5. Either reference the recorded session directly from a test, or trim it to a minimal synthetic fixture under `test/fixtures/synthetic/`.

## Adding a test for a new event

1. Pick (or create) a differ.
2. Add a `.test.ts` under `test/differs/`.
3. Either:
   - construct two `GameState` instances from minimal synthetic payloads and call `differ.diff(prev, curr, emitter)` directly, or
   - drive the payloads through `GsiUpdateHandler` for a more end-to-end assertion.
4. Assert the expected event(s) fired with the expected payload shape.
5. Keep synthetic fixtures minimal — only fields the diff path actually reads.
