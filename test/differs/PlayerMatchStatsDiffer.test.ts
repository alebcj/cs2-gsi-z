import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { PlayerMatchStatsDiffer } from '../../src/core/differs/PlayerMatchStatsDiffer';
import { GameState, type GameStateInput } from '../../src/core/gamestate/GameState';
import { EVENTS, type EventMap } from '../../src/constants/events';

import fixture from '../fixtures/synthetic/player-kill.json';

const prevInput = fixture.prev as GameStateInput;
const currInput = fixture.curr as GameStateInput;

describe('PlayerMatchStatsDiffer', () => {
  it('emits player:killsChanged with { previous: 0, current: 1 } when local player scores a kill', () => {
    const differ = new PlayerMatchStatsDiffer();
    const emitter = new EventEmitter<EventMap>();

    const onKillsChanged = vi.fn();
    emitter.on(EVENTS.player.killsChanged, onKillsChanged);

    const prev = new GameState(structuredClone(prevInput));
    const curr = new GameState(structuredClone(currInput));

    differ.diff(prev, curr, emitter, {});

    expect(onKillsChanged).toHaveBeenCalledOnce();
    expect(onKillsChanged).toHaveBeenCalledWith({ previous: 0, current: 1 });
  });

  it('emits player:scoreChanged with { previous: 0, current: 2 } in the same diff', () => {
    const differ = new PlayerMatchStatsDiffer();
    const emitter = new EventEmitter<EventMap>();

    const onScoreChanged = vi.fn();
    emitter.on(EVENTS.player.scoreChanged, onScoreChanged);

    const prev = new GameState(structuredClone(prevInput));
    const curr = new GameState(structuredClone(currInput));

    differ.diff(prev, curr, emitter, {});

    expect(onScoreChanged).toHaveBeenCalledOnce();
    expect(onScoreChanged).toHaveBeenCalledWith({ previous: 0, current: 2 });
  });

  it('does not emit player:killsChanged when kills are unchanged', () => {
    const differ = new PlayerMatchStatsDiffer();
    const emitter = new EventEmitter<EventMap>();

    const onKillsChanged = vi.fn();
    emitter.on(EVENTS.player.killsChanged, onKillsChanged);

    const prev = new GameState(structuredClone(prevInput));
    const curr = new GameState(structuredClone(prevInput));

    differ.diff(prev, curr, emitter, {});

    expect(onKillsChanged).not.toHaveBeenCalled();
  });
});
