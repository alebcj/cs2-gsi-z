# cs2-gsi-z

![npm version](https://img.shields.io/npm/v/cs2-gsi-z)
![npm downloads](https://img.shields.io/npm/dm/cs2-gsi-z)
![License](https://img.shields.io/badge/license-MIT-green)
![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen)

An event-driven Game State Integration (GSI) library for Counter-Strike 2, written in TypeScript. It receives the JSON payloads CS2 posts to a local HTTP endpoint, keeps a parsed model of the game state, and emits a typed event for each field that changes.

It is meant for HUDs, stream overlays, dashboards, match tooling and anything else that reacts to a live CS2 match. It runs on Node.js and Bun.

> **Upgrading from 1.x?** 2.0 was a full TypeScript rewrite with new event payload shapes and a `DifferManager`-based extension model. See [`CHANGELOG.md`](./CHANGELOG.md).

## Contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [GSI configuration file](#gsi-configuration-file)
- [How it works](#how-it-works)
- [Events](#events)
- [Things to know about GSI data](#things-to-know-about-gsi-data)
- [Custom differs](#custom-differs)
- [Logging](#logging)
- [Requirements](#requirements)
- [Contributing](#contributing)
- [License](#license)

## Installation

```bash
npm install cs2-gsi-z
# or
bun add cs2-gsi-z
```

Both ESM (`import`) and CommonJS (`require`) are supported. TypeScript declarations ship in the package; there is no separate `@types` install.

## Quick start

```ts
import { GsiService, EVENTS } from 'cs2-gsi-z';

const gsi = new GsiService({ httpPort: 3000 });

gsi.on(EVENTS.player.killsChanged, ({ previous, current }) => {
  console.log(`kills: ${previous} → ${current}`);
});

gsi.start();
```

Then copy [`examples/gamestate_integration_cs2-gsi-z.cfg`](./examples/gamestate_integration_cs2-gsi-z.cfg) into your CS2 `cfg/` folder and start the game. CS2 begins posting game state to `http://localhost:3000`.

## GSI configuration file

CS2 only sends data to endpoints listed in a Game State Integration config file, placed in:

```
Steam/steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg/
```

The filename must start with `gamestate_integration_` and end with `.cfg`. CS2 reads the folder at launch, so restart the game after adding or changing a file. Reference: [Valve Developer Wiki, Game State Integration](https://developer.valvesoftware.com/wiki/Counter-Strike:_Global_Offensive_Game_State_Integration).

There are two ways to get one:

**Copy the static file.** [`examples/gamestate_integration_cs2-gsi-z.cfg`](./examples/gamestate_integration_cs2-gsi-z.cfg) enables every data block and points at `http://localhost:3000`.

**Generate it.** `GSIConfigWriter.generate()` returns the same content as a string, with the name and URI you pass:

```ts
import { writeFileSync } from 'node:fs';
import { GSIConfigWriter } from 'cs2-gsi-z';

const cfg = GSIConfigWriter.generate({
  name: 'cs2-gsi-z',
  uri: 'http://localhost:3000',
});

writeFileSync('gamestate_integration_cs2-gsi-z.cfg', cfg);
// Move the file into the CS2 cfg directory.
```

## How it works

For each payload CS2 sends, the library:

1. Parses it into a `GameState` model (camelCase properties, enums, typed IDs).
2. Runs a set of differs, one per domain (map, round, player, bomb, grenades and so on), comparing the new state with the previous one.
3. Emits one event for each field that changed.

Change events carry the old and the new value:

```ts
{ previous: <previous value>, current: <current value> }
```

`GsiService` is a typed `EventEmitter`: event names and payloads are checked by TypeScript, whether you use the `EVENTS` constants or the string names (`'player:hpChanged'`).

## Events

Event names follow `<domain>:<event>`. The `EVENTS` constant mirrors the list below, e.g. `EVENTS.round.phaseChanged` is `'round:phaseChanged'`.

| Domain | Events |
|---|---|
| Service | `stateUpdate` (the full parsed `GameState` after every tick, see [Full state on every tick](#full-state-on-every-tick)) |
| `provider` | `nameChanged`, `timestampChanged` |
| `map` | `nameChanged`, `phaseChanged`, `roundChanged`, `teamCTScoreChanged`, `teamTScoreChanged`, `currentSpectatorsChanged`, `souvenirsTotalChanged`, `roundWinsChanged` |
| `round` | `phaseChanged`, `started`, `ended`, `won`, `bombChanged` |
| `player` | `nameChanged`, `clanChanged`, `xpOverloadLevelChanged`, `steamidChanged`, `teamChanged`, `activityChanged`, `observerSlotChanged`, `spectargetChanged`, `positionChanged`, `forwardDirectionChanged`, `hpChanged`, `armorChanged`, `helmetChanged`, `flashedChanged`, `smokedChanged`, `burningChanged`, `moneyChanged`, `equipmentValueChanged`, `weaponChanged`, `ammoClipChanged`, `ammoReserveChanged`, `killsChanged`, `deathsChanged`, `assistsChanged`, `scoreChanged`, `mvpsChanged` |
| `phaseCountdowns` | `phaseChanged`, `phaseEndsInChanged` |
| `allPlayers` | `joined`, `left`, `teamChanged`, `observerSlotChanged`, `positionChanged`, `forwardDirectionChanged`, `hpChanged`, `armorChanged`, `helmetChanged`, `flashedChanged`, `smokedChanged`, `burningChanged`, `moneyChanged`, `equipmentValueChanged`, `weaponChanged`, `ammoClipChanged`, `ammoReserveChanged`, `killsChanged`, `deathsChanged`, `assistsChanged`, `scoreChanged`, `mvpsChanged` |
| `bomb` | `stateChanged`, `positionChanged`, `playerChanged` (observer / GOTV only, see [Bomb events](#bomb-events)) |
| `grenades` | `existenceChanged`, `positionChanged`, `velocityChanged`, `lifetimeChanged`, `effectTimeChanged`, `flamesChanged` |

```ts
gsi.on('player:hpChanged', ({ previous, current }) => {
  console.log(`HP: ${previous} → ${current}`);
});

gsi.on('map:nameChanged', ({ previous, current }) => {
  console.log(`Map: ${previous} → ${current}`);
});
```

### Per-player and per-grenade subscriptions

`allPlayers` and `grenades` events can be scoped to one entity by appending `@` and the player's SteamID64 or the grenade ID:

```ts
// Any player's kill count.
gsi.on(EVENTS.allPlayers.killsChanged, (steamid, { previous, current }) => {
  console.log(`${steamid}: ${previous} → ${current}`);
});

// One specific player's kill count.
gsi.on(`${EVENTS.allPlayers.killsChanged}@76561198000000001`, ({ previous, current }) => {
  console.log(`tracked player: ${previous} → ${current}`);
});
```

## Things to know about GSI data

GSI has a few behaviours that are easy to get wrong. These are the ones that matter most.

### `player` is the observed player, not always you

When you die, spectate, or sit in freezetime, the CS2 HUD cycles through teammates, and every camera switch replaces the whole `player` block with someone else's data. Code that treats `player:killsChanged` as "I got a kill" fires on every switch and records kill streaks that never happened.

Use `isLocalPlayer()` to guard anything that assumes `player` is the local player:

```ts
import { GsiService, EVENTS, isLocalPlayer } from 'cs2-gsi-z';

const gsi = new GsiService();
let lastLocal = true;

gsi.listener.on('gsiUpdate', (raw) => {
  lastLocal = isLocalPlayer(raw);
});

gsi.on(EVENTS.player.killsChanged, ({ previous, current }) => {
  if (!lastLocal) return; // camera switch, not our kill
  handleLocalKill(previous, current);
});

gsi.start();
```

### Bomb events

CS2 reports the bomb in two places, and which one you receive depends on how you are connected:

| Event | Source | Who receives it | Values |
|---|---|---|---|
| `round:bombChanged` | `round.bomb` | everyone, including a regular player | `planted`, `exploded`, `defused`, `null` |
| `bomb:stateChanged`, `bomb:positionChanged`, `bomb:playerChanged` | top-level `bomb` block | observers / GOTV only | `carried`, `dropped`, `planting`, `planted`, `defusing`, `defused`, `exploded` |

If you are playing (not spectating) and `bomb:stateChanged` never fires, this is why. Use `round:bombChanged`:

```ts
import { StableBombState } from 'cs2-gsi-z';

gsi.on('round:bombChanged', ({ previous, current }) => {
  if (current === StableBombState.Planted) console.log('Bomb planted');
  if (current === StableBombState.Exploded) console.log('Bomb exploded');
  if (current === StableBombState.Defused) console.log('Bomb defused');
  if (current === null) console.log('No bomb down (new round)');
});
```

As an observer you also get the finer states, the position and the carrier:

```ts
import { BombState } from 'cs2-gsi-z';

gsi.on('bomb:stateChanged', ({ previous, current }) => {
  if (current === BombState.Planting) console.log('Bomb is being planted');
  if (current === BombState.Defusing) console.log('Bomb is being defused');
  if (current === BombState.Carried) console.log('Bomb picked up');
});
```

### Full state on every tick

The `<domain>:<field>Changed` events tell you what changed. When you need the whole picture instead (a HUD, a dashboard, an overlay), subscribe to `stateUpdate` or read the current snapshot on demand:

```ts
import { GsiService, EVENTS, type GameState } from 'cs2-gsi-z';

const gsi = new GsiService();

gsi.on(EVENTS.stateUpdate, (state: GameState) => {
  // Parsed model, camelCase, fired after every GSI tick.
  console.log(state.player.matchStats.kills, state.player.team);
});

gsi.start();

// Anywhere else, e.g. to render a page on first paint:
const snapshot = gsi.getCurrentState();
```

`getCurrentState()` never returns `null`: before the first payload arrives it returns an empty, default-initialized state.

Prefer this over the raw payload described next. The raw JSON keeps Valve's snake_case names (`match_stats`, `team_ct`, `equip_value`), so reading camelCase properties off it silently gives you `undefined`.

### Raw payload access

When you need a field the library does not model yet, or the exact JSON Valve sent, the HTTP listener is available as `gsi.listener`:

```ts
gsi.listener.on('gsiUpdate', (raw) => {
  // The payload exactly as CS2 posted it.
  console.log(raw.phase_countdowns?.phase_ends_in);
});
```

If you keep reaching for the same field, consider [a custom differ](#custom-differs), which turns it into a regular event.

## Custom differs

Each differ handles one domain and is called on every update by the service's `DifferManager`. You can add your own by extending `DifferBase` and registering it before `start()`:

```ts
import { GsiService, DifferBase, type GameState, type EmitterContext } from 'cs2-gsi-z';

class MyCustomDiffer extends DifferBase<any> {
  protected logger = console;

  diff(prev: GameState, curr: GameState, emitter: EmitterContext) {
    const p = prev?.map?.teamT?.score;
    const c = curr?.map?.teamT?.score;
    if (p !== c) {
      emitter.emit('map:teamTScoreChanged', { previous: p, current: c });
    }
  }
}

const gsi = new GsiService();
gsi.differManager.register(new MyCustomDiffer());
gsi.start();
```

## Logging

The library logs at `INFO` by default, which includes a line per detected change. Change the level at runtime with one call; it applies to the listener, the update handler and every differ:

```ts
import { GsiService, LEVELS } from 'cs2-gsi-z';

const gsi = new GsiService();
gsi.setLogLevel(LEVELS.WARN); // ERROR, WARN, INFO or VERBOSE
```

## Requirements

- Node.js 18 or later, or Bun 1.0 or later.
- Counter-Strike 2 with a GSI configuration file installed (see above).

## Contributing

Issues and pull requests are welcome. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the development setup and the test requirements for new events.

## Acknowledgments

- Valve, for the Game State Integration API.
- Everyone who has reported issues and contributed fixes.

## License

MIT. See [`LICENSE`](./LICENSE).

---

_Made with ❤️ for the CS2 community_
