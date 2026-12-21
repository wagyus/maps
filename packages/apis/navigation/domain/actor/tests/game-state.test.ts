import { describe, expect, it } from 'vitest';
import { toGameState } from '../game-state';
import { aTelemetryWith } from './builders';

describe('toGameState', () => {
  const speedLimit = { value: 0, kph: 0, mph: 0 };

  it.each([
    [37_800_000, 630],
    [-600_000, -10],
    [undefined, undefined],
  ])('converts a next rest stop of %s', (nextRestStop, expected) => {
    const telemetry = aTelemetryWith({
      navigation: { speedLimit, nextRestStop },
    });
    expect(toGameState(telemetry).minutesUntilRest).toBe(expected);
  });
});
