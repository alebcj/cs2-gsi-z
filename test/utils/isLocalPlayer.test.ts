import { describe, it, expect } from 'vitest';

import { isLocalPlayer } from '../../src/utils/isLocalPlayer';

describe('isLocalPlayer', () => {
  it('returns true when provider.steamid === player.steamid', () => {
    expect(
      isLocalPlayer({
        provider: { steamid: '76561198000000001' },
        player: { steamid: '76561198000000001' },
      })
    ).toBe(true);
  });

  it('returns false when observing a teammate (spectator flip)', () => {
    expect(
      isLocalPlayer({
        provider: { steamid: '76561198000000001' },
        player: { steamid: '76561198000000002' },
      })
    ).toBe(false);
  });

  it('returns false when either side is missing', () => {
    expect(isLocalPlayer({ provider: { steamid: '7656' } })).toBe(false);
    expect(isLocalPlayer({ player: { steamid: '7656' } })).toBe(false);
    expect(isLocalPlayer({})).toBe(false);
  });

  it('returns false when either steamid is the literal "unknown"', () => {
    expect(
      isLocalPlayer({
        provider: { steamid: 'unknown' },
        player: { steamid: 'unknown' },
      })
    ).toBe(false);
  });
});
