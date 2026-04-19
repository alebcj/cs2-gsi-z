import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { GameState, type GameStateInput } from '../../src/core/gamestate/GameState';

export interface FixtureEnvelope<Stages extends string = string> {
  name: string;
  description?: string;
  local_steamid?: string;
  payloads: Record<Stages, GameStateInput>;
}

const SYNTHETIC_DIR = join(import.meta.dirname, 'synthetic');

export function loadFixture<Stages extends string = string>(
  name: string
): FixtureEnvelope<Stages> {
  const filename = name.endsWith('.json') ? name : `${name}.json`;
  const raw = readFileSync(join(SYNTHETIC_DIR, filename), 'utf-8');
  const parsed = JSON.parse(raw) as FixtureEnvelope<Stages>;

  if (!parsed.name || !parsed.payloads) {
    throw new Error(
      `Fixture "${filename}" is missing required fields: "name" and/or "payloads".`
    );
  }

  return parsed;
}

export function gameStateFrom<Stages extends string>(
  fx: FixtureEnvelope<Stages>,
  stage: Stages
): GameState {
  const payload = fx.payloads[stage];

  if (!payload) {
    throw new Error(
      `Fixture "${fx.name}" has no stage named "${String(stage)}". ` +
        `Available stages: ${Object.keys(fx.payloads).join(', ')}`
    );
  }

  return new GameState(structuredClone(payload));
}
