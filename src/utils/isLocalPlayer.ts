/**
 * Minimal structural shape that covers both a parsed {@link GameState} and a
 * raw GSI payload. Both expose `provider.steamid` and `player.steamid`.
 */
export interface HasSteamIds {
  provider?: { steamid?: string | null } | null;
  player?: { steamid?: string | null } | null;
}

/**
 * Returns `true` when the observed player (the one the GSI HUD is currently
 * showing in `player.*`) is the local player (the owner of the GSI config
 * file, reported in `provider.steamid`).
 *
 * ## Why this exists
 *
 * The GSI `player` node is **not** always the local player. While alive it
 * is, but during freezetime, death, or spectating the HUD cycles through
 * teammates, and every camera flip mutates the entire `player.*` block to
 * reflect that teammate's state. A naive consumer that reacts to
 * `player:killsChanged` as "local player got a kill" will fire on every
 * observer flip — producing impossible kill streaks of 17, 20+.
 *
 * Use this helper to guard every reaction that assumes `player` is local.
 *
 * ```ts
 * import { GsiService, EVENTS, isLocalPlayer } from 'cs2-gsi-z';
 *
 * const gsi = new GsiService();
 * let lastLocal = true;
 * gsi.listener.on('gsiUpdate', (raw) => {
 *   lastLocal = isLocalPlayer(raw);
 * });
 *
 * gsi.on(EVENTS.player.killsChanged, ({ previous, current }) => {
 *   if (!lastLocal) return; // observer flip, not our kill
 *   handleLocalKill(previous, current);
 * });
 * ```
 *
 * Read more: `O:/learnings/cs2-gsi-spectator-flip.md`.
 */
export function isLocalPlayer(input: HasSteamIds): boolean {
  const providerId = input.provider?.steamid;
  const playerId = input.player?.steamid;

  if (!providerId || !playerId) return false;
  if (providerId === 'unknown' || playerId === 'unknown') return false;

  return providerId === playerId;
}
