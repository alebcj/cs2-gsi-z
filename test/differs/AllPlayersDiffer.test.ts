import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { AllPlayersDiffer } from '../../src/core/differs/AllPlayersDiffer';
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
    // TODO(B2): fix in Phase 2. Currently the Vector3D branch falls through to the
    // `prevVal !== currVal` check (different Vector3D instances never compare equal by
    // reference), so positionChanged fires twice per change. Assertion below is .skip'd
    // until the fix lands.
    it.skip('emits allPlayers:positionChanged exactly once per moved player (B2 regression)', () => {
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onPosition = vi.fn();
      emitter.on(EVENTS.allPlayers.positionChanged, onPosition);

      differ.diff(
        gameStateFrom(fx, 'baseline'),
        gameStateFrom(fx, 'move_and_join'),
        emitter,
        {}
      );

      // alpha moved (10,20,30) → (50,60,70); bravo stayed put. charlie joined (no prev).
      // Expected: one emission for alpha only.
      expect(onPosition).toHaveBeenCalledOnce();
      expect(onPosition.mock.calls[0][0]).toBe('76561198000000001');
    });

    it.skip('emits allPlayers:positionChanged@<STEAMID64> exactly once on the scoped channel (B2 regression)', () => {
      const differ = new AllPlayersDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onScoped = vi.fn();
      emitter.on(`${EVENTS.allPlayers.positionChanged}@76561198000000001` as const, onScoped);

      differ.diff(
        gameStateFrom(fx, 'baseline'),
        gameStateFrom(fx, 'move_and_join'),
        emitter,
        {}
      );

      expect(onScoped).toHaveBeenCalledOnce();
    });
  });
});
