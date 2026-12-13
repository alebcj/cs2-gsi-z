import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { RoundDiffer } from '../../src/core/differs/RoundDiffer';
import { RoundPhase, StableBombState } from '../../src/constants/enums';
import { EVENTS, type EventMap } from '../../src/constants/events';

import { gameStateFrom, loadFixture } from '../fixtures/loadFixture';

const roundFixture = loadFixture<'live' | 'over' | 'freezetime_next'>('round-phase-change');

const bombFixture = loadFixture<'live' | 'planted' | 'exploded' | 'defused' | 'freezetime_next'>('round-bomb');

function bombChanges(from: Parameters<typeof gameStateFrom<'live' | 'planted' | 'exploded' | 'defused' | 'freezetime_next'>>[1], to: typeof from) {
  const emitter = new EventEmitter<EventMap>();
  const onBomb = vi.fn();
  emitter.on(EVENTS.round.bombChanged, onBomb);
  new RoundDiffer().diff(gameStateFrom(bombFixture, from), gameStateFrom(bombFixture, to), emitter, {});
  return onBomb;
}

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

    it('emits round:won and round:ended when the round is decided', () => {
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

    it('emits round:won when win_team clears on the next freezetime', () => {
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

  describe('round.bomb (regular player, no top-level bomb block)', () => {
    it('emits round:bombChanged when the bomb is planted', () => {
      const onBomb = bombChanges('live', 'planted');
      expect(onBomb).toHaveBeenCalledOnce();
      expect(onBomb).toHaveBeenCalledWith({ previous: null, current: StableBombState.Planted });
    });

    it('emits planted → exploded and planted → defused', () => {
      expect(bombChanges('planted', 'exploded')).toHaveBeenCalledWith({
        previous: StableBombState.Planted,
        current: StableBombState.Exploded,
      });
      expect(bombChanges('planted', 'defused')).toHaveBeenCalledWith({
        previous: StableBombState.Planted,
        current: StableBombState.Defused,
      });
    });

    it('emits a transition back to null when the next round drops the key', () => {
      const onBomb = bombChanges('exploded', 'freezetime_next');
      expect(onBomb).toHaveBeenCalledOnce();
      expect(onBomb).toHaveBeenCalledWith({ previous: StableBombState.Exploded, current: null });
    });

    it('stays silent while the bomb state does not change', () => {
      expect(bombChanges('planted', 'planted')).not.toHaveBeenCalled();
      expect(bombChanges('live', 'live')).not.toHaveBeenCalled();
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
