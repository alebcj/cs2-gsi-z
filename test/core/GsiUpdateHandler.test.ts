import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';

import { DifferManager } from '../../src/core/differs/DifferManager';
import { GsiUpdateHandler } from '../../src/core/handlers/GsiUpdateHandler';
import { PlayerMatchStatsDiffer } from '../../src/core/differs/PlayerMatchStatsDiffer';
import { PlayerDiffer } from '../../src/core/differs/PlayerDiffer';
import { RoundDiffer } from '../../src/core/differs/RoundDiffer';
import { EVENTS, type EventMap } from '../../src/constants/events';

import { loadFixture } from '../fixtures/loadFixture';

const playerKill = loadFixture<'prev' | 'curr'>('player-kill');
const roundFixture = loadFixture<'live' | 'over' | 'freezetime_next'>('round-phase-change');

const bombFixture = loadFixture<'live' | 'planted' | 'exploded' | 'freezetime_next'>('round-bomb');

function buildHandler() {
  const emitter = new EventEmitter<EventMap>();
  const differManager = new DifferManager();
  differManager.register(new PlayerDiffer());
  differManager.register(new PlayerMatchStatsDiffer());
  differManager.register(new RoundDiffer());
  const handler = new GsiUpdateHandler({ logger: null, differManager, emitter });
  return { emitter, handler };
}

describe('GsiUpdateHandler (end-to-end)', () => {
  it('routes a single payload through all registered differs and fires player:killsChanged', () => {
    const { emitter, handler } = buildHandler();
    const onKills = vi.fn();
    emitter.on(EVENTS.player.killsChanged, onKills);

    // Seed with prev so the next handle() produces the expected diff.
    handler.handle(playerKill.payloads.prev);
    onKills.mockClear();

    handler.handle(playerKill.payloads.curr);

    expect(onKills).toHaveBeenCalledOnce();
    expect(onKills).toHaveBeenCalledWith({ previous: 0, current: 1 });
  });

  it('emits round:phaseChanged when the round transitions live → over', () => {
    const { emitter, handler } = buildHandler();
    const onPhase = vi.fn();
    emitter.on(EVENTS.round.phaseChanged, onPhase);

    handler.handle(roundFixture.payloads.live);
    onPhase.mockClear();

    handler.handle(roundFixture.payloads.over);

    // Expect exactly one transition live → over. Previous call was cleared.
    expect(onPhase).toHaveBeenCalledOnce();
    expect(onPhase.mock.calls[0][0].current).toBe('over');
  });

  it('reports the whole bomb sequence of a round through round:bombChanged', () => {
    const { emitter, handler } = buildHandler();
    const seen: Array<string | null> = [];
    emitter.on(EVENTS.round.bombChanged, ({ current }) => seen.push(current));

    handler.handle(bombFixture.payloads.live);
    handler.handle(bombFixture.payloads.planted);
    handler.handle(bombFixture.payloads.exploded);
    handler.handle(bombFixture.payloads.freezetime_next);

    expect(seen).toEqual(['planted', 'exploded', null]);
  });

  it('survives an empty payload without throwing', () => {
    const { handler } = buildHandler();
    expect(() => handler.handle(null as any)).not.toThrow();
    expect(() => handler.handle(undefined as any)).not.toThrow();
  });

  it('maintains state between calls (second identical payload emits nothing)', () => {
    const { emitter, handler } = buildHandler();
    const onKills = vi.fn();
    emitter.on(EVENTS.player.killsChanged, onKills);

    handler.handle(playerKill.payloads.curr);
    onKills.mockClear();
    handler.handle(playerKill.payloads.curr);

    expect(onKills).not.toHaveBeenCalled();
  });

  it('emits stateUpdate with the fully parsed GameState after every tick', () => {
    const { emitter, handler } = buildHandler();
    const onState = vi.fn();
    emitter.on(EVENTS.stateUpdate, onState);

    handler.handle(playerKill.payloads.curr);

    expect(onState).toHaveBeenCalledOnce();
    const state = onState.mock.calls[0][0];
    // Camelcase model surfaces the fields raw GSI keeps in snake_case —
    // these are the properties a consumer loses when it reads off
    // the raw payload directly.
    expect(state.player.matchStats.kills).toBe(1);
    expect(state.player.matchStats.score).toBe(2);
    expect(state.player.team).toBe('CT');
  });

  it('keeps lastState advanced and exposes it for snapshot-on-demand callers', () => {
    const { handler } = buildHandler();
    handler.handle(playerKill.payloads.curr);

    const snapshot = handler.lastState;
    expect(snapshot.player.matchStats.kills).toBe(1);
  });
});
