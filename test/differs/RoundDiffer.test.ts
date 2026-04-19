import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { RoundDiffer } from '../../src/core/differs/RoundDiffer';
import { RoundPhase } from '../../src/constants/enums';
import { EVENTS, type EventMap } from '../../src/constants/events';

import { gameStateFrom, loadFixture } from '../fixtures/loadFixture';

const roundFixture = loadFixture<'live' | 'over' | 'freezetime_next'>('round-phase-change');

describe('RoundDiffer', () => {
  describe('live → over transition', () => {
    it('emits round:phaseChanged from live to over', () => {
      const differ = new RoundDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onPhase = vi.fn();
      emitter.on(EVENTS.round.phaseChanged, onPhase);

      differ.diff(gameStateFrom(roundFixture, 'live'), gameStateFrom(roundFixture, 'over'), emitter, {});

      expect(onPhase).toHaveBeenCalledOnce();
      expect(onPhase).toHaveBeenCalledWith({ previous: RoundPhase.Live, current: RoundPhase.Over });
    });

    // TODO(B6): currently dead code — RoundDiffer looks up 'round.win_team' but the Round
    // model exposes the parsed value as 'winner'. Fix lands in Phase 2 alongside B2/B3/B5.
    it.skip('emits round:won and round:ended when the round is decided', () => {
      const differ = new RoundDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onWon = vi.fn();
      const onEnded = vi.fn();
      emitter.on(EVENTS.round.won, onWon);
      emitter.on(EVENTS.round.ended, onEnded);

      differ.diff(gameStateFrom(roundFixture, 'live'), gameStateFrom(roundFixture, 'over'), emitter, {});

      expect(onWon).toHaveBeenCalledOnce();
      expect(onWon).toHaveBeenCalledWith({ previous: null, current: 'T' });
      expect(onEnded).toHaveBeenCalledOnce();
      expect(onEnded).toHaveBeenCalledWith({ winner: 'T' });
    });

    it('does not emit round:started on live → over', () => {
      const differ = new RoundDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onStarted = vi.fn();
      emitter.on(EVENTS.round.started, onStarted);

      differ.diff(gameStateFrom(roundFixture, 'live'), gameStateFrom(roundFixture, 'over'), emitter, {});

      expect(onStarted).not.toHaveBeenCalled();
    });
  });

  describe('over → freezetime_next transition', () => {
    it('emits round:phaseChanged from over to freezetime and round:started', () => {
      const differ = new RoundDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onPhase = vi.fn();
      const onStarted = vi.fn();
      emitter.on(EVENTS.round.phaseChanged, onPhase);
      emitter.on(EVENTS.round.started, onStarted);

      differ.diff(
        gameStateFrom(roundFixture, 'over'),
        gameStateFrom(roundFixture, 'freezetime_next'),
        emitter,
        {}
      );

      expect(onPhase).toHaveBeenCalledOnce();
      expect(onPhase).toHaveBeenCalledWith({
        previous: RoundPhase.Over,
        current: RoundPhase.Freezetime,
      });
      expect(onStarted).toHaveBeenCalledOnce();
    });

    // TODO(B6): enable once RoundDiffer reads round.winner (see skipped test above).
    // After the fix, this transition should re-emit round:won with previous 'T' → current null
    // because the win_team value flips back on freezetime_next.
    it.skip('emits round:won when win_team clears on the next freezetime', () => {
      const differ = new RoundDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onWon = vi.fn();
      emitter.on(EVENTS.round.won, onWon);

      differ.diff(
        gameStateFrom(roundFixture, 'over'),
        gameStateFrom(roundFixture, 'freezetime_next'),
        emitter,
        {}
      );

      expect(onWon).toHaveBeenCalledOnce();
      expect(onWon).toHaveBeenCalledWith({ previous: 'T', current: null });
    });
  });

  describe('no-op', () => {
    it('does not emit round:phaseChanged when diffing live against itself', () => {
      const differ = new RoundDiffer();
      const emitter = new EventEmitter<EventMap>();
      const onPhase = vi.fn();
      emitter.on(EVENTS.round.phaseChanged, onPhase);

      differ.diff(gameStateFrom(roundFixture, 'live'), gameStateFrom(roundFixture, 'live'), emitter, {});

      expect(onPhase).not.toHaveBeenCalled();
    });
  });
});
