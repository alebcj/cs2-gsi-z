import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { AllPlayersDiffer } from '../../src/core/differs/AllPlayersDiffer';
import { GameState } from '../../src/core/gamestate/GameState';
import { EVENTS, type EventMap } from '../../src/constants/events';

import { gameStateFrom, loadFixture } from '../fixtures/loadFixture';

const fx = loadFixture<'baseline' | 'move_and_join' | 'bravo_leaves'>(
  'all-players-join-move-leave'
);

describe('AllPlayersDiffer', () => {
  describe('membership (joined / left)', () => {
    it('emits allPlayers:joined with (steamid, payload) when a new player appears', () => {
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onJoined = vi.fn();
      emitter.on(EVENTS.allPlayers.joined, onJoined);

      differ.diff(
        gameStateFrom(fx, 'baseline'),
        gameStateFrom(fx, 'move_and_join'),
        emitter,
        {}
      );

      expect(onJoined).toHaveBeenCalledOnce();
      expect(onJoined.mock.calls[0][0]).toBe('76561198000000003');
      expect(onJoined.mock.calls[0][1].current?.name).toBe('charlie');
    });

    it('emits allPlayers:joined@<STEAMID64> on the scoped channel for the new player only', () => {
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onScopedCharlie = vi.fn();
      const onScopedAlpha = vi.fn();
      emitter.on(`${EVENTS.allPlayers.joined}@76561198000000003` as const, onScopedCharlie);
      emitter.on(`${EVENTS.allPlayers.joined}@76561198000000001` as const, onScopedAlpha);

      differ.diff(
        gameStateFrom(fx, 'baseline'),
        gameStateFrom(fx, 'move_and_join'),
        emitter,
        {}
      );

      expect(onScopedCharlie).toHaveBeenCalledOnce();
      expect(onScopedAlpha).not.toHaveBeenCalled();
    });

    it('emits allPlayers:left when a previously-present player disappears', () => {
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onLeft = vi.fn();
      emitter.on(EVENTS.allPlayers.left, onLeft);

      differ.diff(
        gameStateFrom(fx, 'move_and_join'),
        gameStateFrom(fx, 'bravo_leaves'),
        emitter,
        {}
      );

      expect(onLeft).toHaveBeenCalledOnce();
      expect(onLeft.mock.calls[0][0]).toBe('76561198000000002');
    });
  });

  describe('position changes (Vector3D)', () => {
    it('emits allPlayers:positionChanged exactly once per moved player on the scoped channel (B2 regression)', () => {
      // Before the B2 fix, an alpha move from (10,20,30) → (50,60,70) would fire
      // positionChanged@<alpha> twice: once inside the Vector3D branch and once again
      // through the fall-through `prevVal !== currVal` check. After the fix, the
      // Vector3D branch `continue`s and the scoped channel receives exactly one emit.
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onScopedAlpha = vi.fn();
      emitter.on(`${EVENTS.allPlayers.positionChanged}@76561198000000001` as const, onScopedAlpha);

      differ.diff(
        gameStateFrom(fx, 'baseline'),
        gameStateFrom(fx, 'move_and_join'),
        emitter,
        {}
      );

      expect(onScopedAlpha).toHaveBeenCalledOnce();
    });

    it('emits allPlayers:positionChanged exactly once on the non-scoped channel when only one player moves between two identical rosters (B2 regression)', () => {
      // Diff baseline against a mutated copy where only alpha moved. Both rosters have
      // the same 2 players, so the `joined`/`left` paths don't run — isolates the
      // Vector3D pair diff.
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onPosition = vi.fn();
      emitter.on(EVENTS.allPlayers.positionChanged, onPosition);

      const prev = gameStateFrom(fx, 'baseline');
      const currInput = structuredClone(fx.payloads.baseline);
      currInput.allplayers!['76561198000000001'].position = '99, 88, 77';
      const curr = new GameState(currInput);

      differ.diff(prev, curr, emitter, {});

      expect(onPosition).toHaveBeenCalledOnce();
      expect(onPosition.mock.calls[0][0]).toBe('76561198000000001');
    });
  });
});
