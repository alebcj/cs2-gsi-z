import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { PlayerMatchStatsDiffer } from '../../src/core/differs/PlayerMatchStatsDiffer';
import { GameState } from '../../src/core/gamestate/GameState';
import { EVENTS, type EventMap } from '../../src/constants/events';

import { gameStateFrom, loadFixture } from '../fixtures/loadFixture';

const playerKill = loadFixture<'prev' | 'curr'>('player-kill');
const spectatorFlip = loadFixture<'prev' | 'curr'>('spectator-flip-to-teammate');
const allPlayersFixture = loadFixture<'baseline' | 'move_and_join' | 'bravo_leaves'>(
  'all-players-join-move-leave'
);

describe('PlayerMatchStatsDiffer', () => {
  describe('player.* events', () => {
    it('emits player:killsChanged with { previous: 0, current: 1 } when local player scores a kill', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onKillsChanged = vi.fn();
      emitter.on(EVENTS.player.killsChanged, onKillsChanged);

      differ.diff(gameStateFrom(playerKill, 'prev'), gameStateFrom(playerKill, 'curr'), emitter, {});

      expect(onKillsChanged).toHaveBeenCalledOnce();
      expect(onKillsChanged).toHaveBeenCalledWith({ previous: 0, current: 1 });
    });

    it('emits player:scoreChanged with { previous: 0, current: 2 } in the same diff', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onScoreChanged = vi.fn();
      emitter.on(EVENTS.player.scoreChanged, onScoreChanged);

      differ.diff(gameStateFrom(playerKill, 'prev'), gameStateFrom(playerKill, 'curr'), emitter, {});

      expect(onScoreChanged).toHaveBeenCalledOnce();
      expect(onScoreChanged).toHaveBeenCalledWith({ previous: 0, current: 2 });
    });

    it('does not emit player:killsChanged when kills are unchanged', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onKillsChanged = vi.fn();
      emitter.on(EVENTS.player.killsChanged, onKillsChanged);

      differ.diff(gameStateFrom(playerKill, 'prev'), gameStateFrom(playerKill, 'prev'), emitter, {});

      expect(onKillsChanged).not.toHaveBeenCalled();
    });

    it('emits assists and deaths deltas even when they move in opposite directions (observer-flip payload)', () => {
      // Note: the differ emits on the observed player unconditionally.
      // Consumers are responsible for filtering by provider.steamid === player.steamid.
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onAssists = vi.fn();
      const onDeaths = vi.fn();
      emitter.on(EVENTS.player.assistsChanged, onAssists);
      emitter.on(EVENTS.player.deathsChanged, onDeaths);

      differ.diff(
        gameStateFrom(spectatorFlip, 'prev'),
        gameStateFrom(spectatorFlip, 'curr'),
        emitter,
        {}
      );

      expect(onAssists).toHaveBeenCalledWith({ previous: 5, current: 8 });
      expect(onDeaths).toHaveBeenCalledWith({ previous: 13, current: 9 });
    });

    it('emits player:mvpsChanged when the observed mvps value differs', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onMvps = vi.fn();
      emitter.on(EVENTS.player.mvpsChanged, onMvps);

      differ.diff(
        gameStateFrom(spectatorFlip, 'prev'),
        gameStateFrom(spectatorFlip, 'curr'),
        emitter,
        {}
      );

      expect(onMvps).toHaveBeenCalledOnce();
      expect(onMvps).toHaveBeenCalledWith({ previous: 2, current: 3 });
    });
  });

  describe('allPlayers.* match-stats events', () => {
    it('does not emit allPlayers:killsChanged when neither payload includes an allplayers block with stats changes', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onAllKills = vi.fn();
      emitter.on(EVENTS.allPlayers.killsChanged, onAllKills);

      differ.diff(gameStateFrom(playerKill, 'prev'), gameStateFrom(playerKill, 'curr'), emitter, {});

      expect(onAllKills).not.toHaveBeenCalled();
    });

    it('emits allPlayers:killsChanged with (steamid, comparison) on the non-scoped channel', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onAllKills = vi.fn();
      emitter.on(EVENTS.allPlayers.killsChanged, onAllKills);

      const prev = gameStateFrom(allPlayersFixture, 'baseline');
      const currInput = structuredClone(allPlayersFixture.payloads.baseline);
      currInput.allplayers!['76561198000000001'].match_stats!.kills = 2;
      const curr = new GameState(currInput);

      differ.diff(prev, curr, emitter, {});

      expect(onAllKills).toHaveBeenCalledOnce();
      expect(onAllKills).toHaveBeenCalledWith('76561198000000001', { previous: 0, current: 2 });
    });

    it('emits allPlayers:killsChanged@<STEAMID64> on the filtered channel exactly once per stat change', () => {
      const differ = new PlayerMatchStatsDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onScoped = vi.fn();
      emitter.on(`${EVENTS.allPlayers.killsChanged}@76561198000000001` as const, onScoped);

      const prev = gameStateFrom(allPlayersFixture, 'baseline');
      const currInput = structuredClone(allPlayersFixture.payloads.baseline);
      currInput.allplayers!['76561198000000001'].match_stats!.kills = 2;
      const curr = new GameState(currInput);

      differ.diff(prev, curr, emitter, {});

      expect(onScoped).toHaveBeenCalledOnce();
      expect(onScoped).toHaveBeenCalledWith({ previous: 0, current: 2 });
    });
  });
});
