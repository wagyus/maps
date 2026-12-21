import { EventEmitter } from 'events';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TripSummary, TruckSimTelemetry } from '../../../types';
import type { TelemetryEventEmitter } from '../../session-actor';
import { detectTripEvents, toFuelScore } from '../detect-trip-events';
import { aTelemetryWith, aTruckWith } from './builders';

describe('detectTripEvents', () => {
  let emitter: TelemetryEventEmitter;
  let trips: TripSummary[];
  let state: {
    odometer: number;
    fuel: number;
    isLoaded: boolean;
    jobEnd: NonNullable<TruckSimTelemetry['jobEnd']>;
  };

  const push = (change: Partial<typeof state> = {}) => {
    state = { ...state, ...change };
    const base = aTelemetryWith({});
    emitter.emit(
      'telemetry',
      aTelemetryWith({
        job: {
          ...base.job,
          cargo: {
            name: state.isLoaded ? 'Lumber' : '',
            mass: state.isLoaded ? 20_000 : 0,
            isLoaded: state.isLoaded,
          },
        },
        truck: aTruckWith({
          odometer: state.odometer,
          fuel: { value: state.fuel, capacity: 500, range: 0 },
        }),
        jobEnd: state.jobEnd,
      }),
    );
  };
  const drive = (km: number, litersPerKm = 0.34) => {
    for (let i = 0; i < km; i++) {
      push({
        odometer: state.odometer + 1,
        fuel: state.fuel - litersPerKm,
      });
    }
  };
  const deliver = () =>
    push({
      isLoaded: false,
      jobEnd: {
        time: 200,
        delivered: !state.jobEnd.delivered,
        cancelled: false,
        distanceKm: 100,
      },
    });

  beforeEach(() => {
    emitter = new EventEmitter();
    trips = [];
    detectTripEvents({ telemetryEventEmitter: emitter }).tripEventEmitter.on(
      'complete',
      trip => trips.push(trip),
    );
    state = {
      odometer: 5000,
      fuel: 400,
      isLoaded: false,
      jobEnd: { time: 100, delivered: true, cancelled: false, distanceKm: 0 },
    };
    push();
  });

  it('scores a delivery, without the drive to the pickup', () => {
    drive(50, 1);
    push({ isLoaded: true });
    drive(100);
    deliver();
    push();
    expect(trips).toHaveLength(1);
    expect(trips[0]).toMatchObject({ id: 200, cargoName: 'Lumber', score: 75 });
    expect(trips[0].distanceKm).toBeCloseTo(100);
    expect(trips[0].fuelLiters).toBeCloseTo(34);
  });

  it('ignores refueling and jumps', () => {
    push({ isLoaded: true });
    drive(50);
    push({ fuel: 500 });
    drive(50);
    push({ odometer: 90_000, fuel: 100 });
    deliver();
    expect(trips[0].distanceKm).toBeCloseTo(100);
    expect(trips[0].fuelLiters).toBeCloseTo(34);
  });

  it('ignores trips without cargo, and cancelled jobs', () => {
    drive(20);
    deliver();
    push({ isLoaded: true });
    drive(20);
    push({
      isLoaded: false,
      jobEnd: { ...state.jobEnd, time: 300, cancelled: true },
    });
    expect(trips).toHaveLength(0);
  });
});

describe('toFuelScore', () => {
  it.each([
    { cargoMassKg: 20_000, fuelLiters: 34, score: 75 },
    { cargoMassKg: 20_000, fuelLiters: 27, score: 100 },
    { cargoMassKg: 20_000, fuelLiters: 45, score: 51 },
    { cargoMassKg: 5_000, fuelLiters: 34, score: 53 },
  ])(
    'scores $fuelLiters liters with $cargoMassKg kg',
    ({ cargoMassKg, fuelLiters, score }) => {
      const trip = { cargoMassKg, fuelLiters, distanceKm: 100 };
      expect(toFuelScore(trip).score).toBe(score);
    },
  );
});
