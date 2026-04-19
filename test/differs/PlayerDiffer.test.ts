import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { PlayerDiffer } from '../../src/core/differs/PlayerDiffer';
import { EVENTS, type EventMap } from '../../src/constants/events';

import { gameStateFrom, loadFixture } from '../fixtures/loadFixture';

const playerKill = loadFixture<'prev' | 'curr'>('player-kill');
const spectatorFlip = loadFixture<'prev' | 'curr'>('spectator-flip-to-teammate');

describe('PlayerDiffer', () => {
  it('does not emit player:steamidChanged when observed player is unchanged', () => {
    const differ = new PlayerDiffer();
    const emitter = new EventEmitter<EventMap>();
    const onSteamid = vi.fn();
    emitter.on(EVENTS.player.steamidChanged, onSteamid);

    differ.diff(gameStateFrom(playerKill, 'prev'), gameStateFrom(playerKill, 'curr'), emitter, {});

    expect(onSteamid).not.toHaveBeenCalled();
  });

  it('emits player:steamidChanged when the observed player flips to a teammate (spectator flip)', () => {
    // This is the raw library emission. The spectator-flip trap lives one level up:
    // consumers must filter by `provider.steamid === player.steamid` before interpreting
    // subsequent player.* diffs as local events. See O:/learnings/cs2-gsi-spectator-flip.md.
    const differ = new PlayerDiffer();
    const emitter = new EventEmitter<EventMap>();
    const onSteamid = vi.fn();
    emitter.on(EVENTS.player.steamidChanged, onSteamid);

    differ.diff(
      gameStateFrom(spectatorFlip, 'prev'),
      gameStateFrom(spectatorFlip, 'curr'),
      emitter,
      {}
    );

    expect(onSteamid).toHaveBeenCalledOnce();
    expect(onSteamid).toHaveBeenCalledWith({
      previous: '76561198000000001',
      current: '76561198999999999',
    });
  });

  it('emits player:nameChanged when the observed player name changes', () => {
    const differ = new PlayerDiffer();
    const emitter = new EventEmitter<EventMap>();
    const onName = vi.fn();
    emitter.on(EVENTS.player.nameChanged, onName);

    differ.diff(
      gameStateFrom(spectatorFlip, 'prev'),
      gameStateFrom(spectatorFlip, 'curr'),
      emitter,
      {}
    );

    expect(onName).toHaveBeenCalledOnce();
    expect(onName).toHaveBeenCalledWith({ previous: 'local', current: 'teammate' });
  });

  it('does not emit player:teamChanged when both observed players are on the same team', () => {
    const differ = new PlayerDiffer();
    const emitter = new EventEmitter<EventMap>();
    const onTeam = vi.fn();
    emitter.on(EVENTS.player.teamChanged, onTeam);

    differ.diff(
      gameStateFrom(spectatorFlip, 'prev'),
      gameStateFrom(spectatorFlip, 'curr'),
      emitter,
      {}
    );

    expect(onTeam).not.toHaveBeenCalled();
  });
});
