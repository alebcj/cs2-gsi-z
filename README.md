# 🎯 CS2-GSI-Z

![npm version](https://img.shields.io/npm/v/cs2-gsi-z)
![npm downloads](https://img.shields.io/npm/dm/cs2-gsi-z)
![GitHub stars](https://img.shields.io/github/stars/alebcj/cs2-gsi-z)
![License](https://img.shields.io/badge/license-MIT-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)
![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen)


> A modern, modular, and event-driven Game State Integration (GSI) handler for **Counter-Strike 2**, built with bun.sh and intercompatible with Node.js.

---

> ⚠️ **Upgrading from 1.x?** The 2.0 release was a full TypeScript rewrite with
> new event payload shapes and a `DifferManager`-based extension model. See
> [`CHANGELOG.md`](./CHANGELOG.md) for the migration checklist.

---

## ⚡ 30-Second Setup

```bash
bun add cs2-gsi-z   # or: npm install cs2-gsi-z
```

```ts
import { GsiService, EVENTS } from 'cs2-gsi-z';

const gsi = new GsiService({ httpPort: 3000 });
gsi.on(EVENTS.player.killsChanged, ({ previous, current }) => {
  console.log(`kills: ${previous} → ${current}`);
});
gsi.start();
```

Then drop [`examples/gamestate_integration_cs2-gsi-z.cfg`](./examples/gamestate_integration_cs2-gsi-z.cfg) into your CS2 `cfg/` folder and launch the game. That's it.

See [Quick Start](#-quick-start) below for a generated-vs-static `.cfg` choice and more context, or jump to [Supported Events](#-supported-events) for the full event surface.

---

## 📖 Project Overview

`cs2-gsi-z` is an advanced event processing library for Counter-Strike 2 Game State Integration (GSI) data.
It transforms raw GSI JSON updates into high-level, context-aware events, enabling developers to easily build real-time HUDs, dashboards, analytics systems, bots, or esports tools.

Unlike traditional GSI listeners that emit low-level or noisy data, `cs2-gsi-z` structures and simplifies information, significantly reducing end-developer complexity.

---

## ✨ Why CS2-GSI-Z?

> “There are other GSI tools... why use this one?”

| Feature                          | CS2-GSI-Z | Traditional GSI Handlers |
|----------------------------------|:---------:|:-----------------------:|
| Built for CS2 from scratch       | ✅        | ❌ (often CS:GO ports)  |
| Modular differ-based architecture| ✅        | ❌ (monolithic parsing) |
| Delta (`previously`/`added`) support| ✅      | ❌                   |
| Granular, high-level events       | ✅        | ❌ (raw dumps)         |
| Dynamic differ extension         | ✅        | ❌                   |


Whether you're building a companion HUD, tournament backend, stream overlay, or an esports analytics dashboard — **this is the toolkit designed for you**.

---

## 🚀 Key Features

- **🌟 Structured, Context-Aware Events**  
  > **Problem Solved:** No need to manually parse complex GSI dumps.
  > **Benefit:** Focus immediately on meaningful gameplay changes.

- **🧩 Modular Differ System**  
  > **Problem Solved:** Avoids tangled monolithic update handlers.
  > **Benefit:** Easier maintenance, faster extension, safer upgrades.

- **✨ Delta-Aware Processing**  
  > **Problem Solved:** Deep-cloning and manual patching are error-prone.
  > **Benefit:** Fast, reliable diff calculation with minimal memory footprint.

- **🔀 Dynamic Diff Manager**  
  > **Problem Solved:** Hardcoding all diffs upfront limits flexibility.
  > **Benefit:** Extend or replace behaviors easily at runtime.

- **🎯 Flexible Event Subscription**  
  > **Problem Solved:** Handling noisy events on the client.
  > **Benefit:** Listen only to what matters, improving performance.

- **💪 Optimized for Real-Time Systems**  
  > **Problem Solved:** Raw GSI processing can cause lags or instability.
  > **Benefit:** Low-latency, high-frequency event handling.


---

## 🚀 Quick Start

### Prerequisites

To receive data from CS2 you need a Game State Integration (GSI) configuration file in:

```
Steam/steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg/
```

The filename must start with `gamestate_integration_` and end with `.cfg`.

*Reference: [Valve Developer Wiki — Game State Integration](https://developer.valvesoftware.com/wiki/Counter-Strike:_Global_Offensive_Game_State_Integration)*

**Option 1 — Static copy-paste (fastest):**

Copy [`examples/gamestate_integration_cs2-gsi-z.cfg`](./examples/gamestate_integration_cs2-gsi-z.cfg) from this repo into your CS2 `cfg/` folder. Done — next CS2 launch starts posting GSI data to `http://localhost:3000`.

**Option 2 — Generate at runtime:**

```ts
import { GSIConfigWriter } from 'cs2-gsi-z';

const cfg = GSIConfigWriter.generate({
  name: 'cs2-gsi-z',
  uri: 'http://localhost:3000',
});

// GSIConfigWriter returns the .cfg content as a string — write it to disk
// at a location of your choice, then move it into the CS2 cfg directory.
```

### Installation

```bash
# Using bun
bun add cs2-gsi-z

# Using npm
npm install cs2-gsi-z
```

Both ESM (`import`) and CommonJS (`require`) are supported. TypeScript declarations ship in the package; there is no separate `@types` install.

### Basic Usage

```ts
import { GsiService, EVENTS } from 'cs2-gsi-z';

const gsiService = new GsiService({
  httpPort: 3000
});

gsiService.start();

gsiService.on(EVENTS.player.weaponChanged, (payload) => {
  console.log(`weapon changed:`, payload);
});
```

---

## 📈 Event Model

When a new GSI payload is received, `cs2-gsi-z`:

1. 🔄 Applies delta changes efficiently.
2. 🔀 Detects relevant modifications via differs.
3. 💪 Emits structured, context-aware events.

Each emitted event includes:

```ts
{
  previous: <previous value>,
  current: <current value>
}
```

---

## 🔖 Supported Events

**Service:** `stateUpdate` (the full parsed `GameState` after every tick, see [Full state on every tick](#full-state-on-every-tick))

**Provider:** `nameChanged`, `timestampChanged`

**Map:** `nameChanged`, `phaseChanged`, `roundChanged`, `teamCTScoreChanged`, `teamTScoreChanged`, `currentSpectatorsChanged`, `souvenirsTotalChanged`, `roundWinsChanged`

**Round:** `phaseChanged`, `started`, `ended`, `won`, `bombChanged`

**Player:** `nameChanged`, `clanChanged`, `xpOverloadLevelChanged`, `steamidChanged`, `teamChanged`, `activityChanged`, `observerSlotChanged`, `spectargetChanged`, `positionChanged`, `forwardDirectionChanged`, `hpChanged`, `armorChanged`, `helmetChanged`, `flashedChanged`, `smokedChanged`, `burningChanged`, `moneyChanged`, `equipmentValueChanged`, `weaponChanged`, `ammoClipChanged`, `ammoReserveChanged`, `killsChanged`, `deathsChanged`, `assistsChanged`, `scoreChanged`, `mvpsChanged`

**PhaseCountdowns:** `phaseChanged`, `phaseEndsInChanged`

**AllPlayers:** `joined`, `left`, `teamChanged`, `observerSlotChanged`, `positionChanged`, `forwardDirectionChanged`, `hpChanged`, `armorChanged`, `helmetChanged`, `flashedChanged`, `smokedChanged`, `burningChanged`, `moneyChanged`, `equipmentValueChanged`, `weaponChanged`, `ammoClipChanged`, `ammoReserveChanged`, `killsChanged`, `deathsChanged`, `assistsChanged`, `scoreChanged`, `mvpsChanged`

**Bomb** (observer / GOTV only, see [Bomb events](#bomb-events)): `stateChanged`, `positionChanged`, `playerChanged`

**Grenades:** `existenceChanged`, `positionChanged`, `velocityChanged`, `lifetimeChanged`, `effectTimeChanged`, `flamesChanged`

You can further implement your own differs using the `DifferBase` class shown in the [Extending with Custom Differs](#-extending-with-custom-differs) section.

You can also subscribe to specific players or grenades by appending `@` followed by the player's SteamID64 or grenade ID:

```ts
// Fires for any player's kill count changing.
gsi.on(EVENTS.allPlayers.killsChanged, (steamid, { previous, current }) => {
  console.log(`${steamid}: ${previous} → ${current}`);
});

// Fires only when this specific player's kill count changes.
gsi.on(`${EVENTS.allPlayers.killsChanged}@76561198000000001`, ({ previous, current }) => {
  console.log(`tracked player: ${previous} → ${current}`);
});
```

---

## 🔐 GSI semantics you need to know

### The `player.*` events report the *observed* player, not the local one

When you die, spectate, or enter freezetime, the CS2 HUD cycles through teammates — and every camera flip mutates the entire `player.*` block. A naive consumer that reacts to `player:killsChanged` as "local player got a kill" will fire on every flip and record impossible 17+ kill streaks.

Use the exported `isLocalPlayer()` helper to guard every reaction that assumes `player` is local:

```ts
import { GsiService, EVENTS, isLocalPlayer } from 'cs2-gsi-z';

const gsi = new GsiService();
let lastLocal = true;

// The raw-payload escape hatch (see next section) is the easiest way to
// keep a current "is the HUD showing me?" signal.
gsi.listener.on('gsiUpdate', (raw) => {
  lastLocal = isLocalPlayer(raw);
});

gsi.on(EVENTS.player.killsChanged, ({ previous, current }) => {
  if (!lastLocal) return; // observer flip, not our kill
  handleLocalKill(previous, current);
});

gsi.start();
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

Prefer this over the raw payload below. The raw JSON keeps Valve's snake_case names (`match_stats`, `team_ct`, `equip_value`), so reading camelCase properties off it silently gives you `undefined`.

### Escape hatch: raw GSI payload access

Sometimes you need to read a field the library doesn't surface yet, or you need the exact JSON Valve sent. The HTTP listener is exposed as `gsi.listener`:

```ts
import { GsiService } from 'cs2-gsi-z';

const gsi = new GsiService();

gsi.listener.on('gsiUpdate', (raw) => {
  // raw is the full parsed GSI payload Valve just POSTed.
  // Good for: debugging, logging sessions, reading fields the differs
  // haven't been taught about yet, or implementing your own detector.
  console.log(raw.phase_countdowns?.phase_ends_in);
});

gsi.start();
```

If you find yourself reaching for this often for a specific field, consider [writing a custom differ](#-extending-with-custom-differs) — it makes the value a first-class event.

---

## 🔢 Differs and Diff Manager

Each differ handles one domain: map, round, player, etc.

The `DifferManager`:
- Manages active differs
- Calls them on each GSI update
- Emits clean events when changes are detected

> Extend or replace differs without touching core functionality.

---

## 🎯 Extending with Custom Differs

Register your own differ easily. `differManager` is `public readonly` on the service — you can call `.register(...)` at any time before `.start()`:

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

---

## 🔹 Examples

### Log Health Changes
```ts
gsiService.on('player:hpChanged', ({ previous, current }) => {
  console.log(`HP: ${previous} → ${current}`);
});
```

### Log Map Changes
```ts
gsiService.on('map:nameChanged', ({ previous, current }) => {
  console.log(`Map: ${previous} → ${current}`);
});
```

### Bomb events

CS2 reports the bomb in two places, and which one you get depends on who is running the game:

| Event | Source | Who receives it | Values |
|---|---|---|---|
| `round:bombChanged` | `round.bomb` | everyone, including a regular player | `planted`, `exploded`, `defused`, `null` |
| `bomb:stateChanged`, `bomb:positionChanged`, `bomb:playerChanged` | top-level `bomb` block | observers / GOTV only | `carried`, `dropped`, `planting`, `planted`, `defusing`, `defused`, `exploded` |

If you are playing (not spectating) and `bomb:stateChanged` never fires, that is why: use `round:bombChanged`.

```ts
import { StableBombState } from 'cs2-gsi-z';

// Works while playing.
gsiService.on('round:bombChanged', ({ previous, current }) => {
  if (current === StableBombState.Planted) console.log('Bomb has been planted!');
  if (current === StableBombState.Exploded) console.log('Bomb has exploded!');
  if (current === StableBombState.Defused) console.log('Bomb has been defused!');
  if (current === null) console.log('No bomb down (new round).');
});
```

```ts
import { BombState } from 'cs2-gsi-z';

// Observer / GOTV only: finer states plus position and carrier.
gsiService.on('bomb:stateChanged', ({ previous, current }) => {
  if (current === BombState.Planting) console.log('Bomb is being planted!');
  if (current === BombState.Defusing) console.log('Bomb is being defused!');
  if (current === BombState.Carried) console.log('Bomb is being carried by a player!');
});
```

---

## 🌐 Use Cases

- 🏋️ Live HUDs for players and spectators
- 🌍 Stream overlays with real-time updates
- 📊 Tournament backends and dashboards
- 👾 Automated bots reacting to events
- 📘 Esports analytics and match reviews
- 💪 Coaching and training tools


---

## 🔈 Logging

The library logs at `INFO` by default, which includes a line per detected change. Change the level at runtime with one call; it applies to the listener, the update handler and every differ:

```ts
import { GsiService, LEVELS } from 'cs2-gsi-z';

const gsi = new GsiService();
gsi.setLogLevel(LEVELS.WARN); // ERROR, WARN, INFO or VERBOSE
```

---

## 🔹 Requirements

- **Node.js** v18+ / **bun.sh** v1.0.0+
- Support for `async/await`, optional chaining (`?.`), and ES Modules.

---

## 🧳 Contributing

Pull requests, ideas, and feedback are welcome!
If you are using `cs2-gsi-z` for your tools, streams, or projects, feel free to share and contribute back.

---

## 🙏 Acknowledgments

• Valve Corporation for the CS Game State Integration API

• CS community for inspiration and feedback

---

## 🔒 License

Distributed under the **MIT License**. See [LICENSE](./LICENSE) for full text.





_*Made with ❤️ for the CS2 community*_
