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

  it("converts what's left of the route in the game's GPS", () => {
    const gameGpsOf = (distance: number, time: number) =>
      toGameState(
        aTelemetryWith({ navigation: { speedLimit, distance, time } }),
      ).gameGps;
    expect(gameGpsOf(160_000, 7_200_000)).toEqual({
      minutes: 120,
      distanceKm: 160,
    });
    expect(gameGpsOf(0, 0)).toBeUndefined();
  });

  it.each([
    { deliverBy: 1500, expected: 500 },
    { deliverBy: 900, expected: -100 },
    { deliverBy: 0, expected: undefined },
    { deliverBy: 0xffffffff, expected: undefined },
    { deliverBy: 1500, cityId: '', expected: undefined },
  ])(
    'converts a job for "$cityId" due by $deliverBy',
    ({ deliverBy, cityId = 'tacoma', expected }) => {
      const { game, job } = aTelemetryWith({});
      const telemetry = aTelemetryWith({
        game: { ...game, time: { value: 1000 } },
        job: {
          ...job,
          destination: {
            ...job.destination,
            city: { id: cityId, name: cityId },
          },
          deliverBy,
          income: 7000,
        },
      });
      expect(toGameState(telemetry).job).toEqual(
        expected == null
          ? undefined
          : { minutesLeft: expected, income: 7000, isLoaded: false },
      );
    },
  );
});
