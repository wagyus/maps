import { EventEmitter } from 'events';
import type { TripSummary, TruckSimTelemetry } from '../../types';
import type { TelemetryEventEmitter } from '../session-actor';

export type TripEventEmitter = EventEmitter<{
  /** Emitted when a job with cargo is delivered. */
  complete: [TripSummary];
}>;

interface Trip {
  key: string;
  cargoName: string;
  cargoMassKg: number;
  distanceKm: number;
  fuelLiters: number;
}

const MIN_TRIP_KM = 1;
// More than the truck can travel or burn between two updates. Bigger changes
// are from loading a save, switching trucks, or an interrupted connection.
const MAX_UPDATE_KM = 2;
const MAX_UPDATE_LITERS = 5;

export function detectTripEvents(opts: {
  telemetryEventEmitter: TelemetryEventEmitter;
}): {
  readCompletedTrip: () => TripSummary | undefined;
  tripEventEmitter: TripEventEmitter;
} {
  const tripEventEmitter: TripEventEmitter = new EventEmitter();
  let trip: Trip | undefined;
  let completedTrip: TripSummary | undefined;
  let prev: TruckSimTelemetry | undefined;

  opts.telemetryEventEmitter.on(
    'telemetry',
    function detectTripEvents(telemetry) {
      const last = prev;
      prev = telemetry;

      const key = toTripKey(telemetry);
      if (key != null && key !== trip?.key) {
        const { name, mass } = telemetry.job.cargo!;
        trip = {
          key,
          cargoName: name,
          cargoMassKg: mass,
          distanceKm: 0,
          fuelLiters: 0,
        };
      } else if (key != null && trip && last) {
        accumulate(trip, last, telemetry);
      }

      const jobEnd = telemetry.jobEnd;
      if (
        !last?.jobEnd ||
        !jobEnd?.time ||
        jobEnd.time === last.jobEnd.time ||
        !trip
      ) {
        return;
      }
      const isCancelled =
        jobEnd.cancelled !== last.jobEnd.cancelled &&
        jobEnd.delivered === last.jobEnd.delivered;
      if (!isCancelled && trip.distanceKm >= MIN_TRIP_KM && trip.fuelLiters) {
        completedTrip = {
          id: jobEnd.time,
          cargoName: trip.cargoName,
          cargoMassKg: trip.cargoMassKg,
          distanceKm: trip.distanceKm,
          jobDistanceKm: jobEnd.distanceKm,
          fuelLiters: trip.fuelLiters,
          ...toFuelScore(trip),
        };
        tripEventEmitter.emit('complete', completedTrip);
      }
      trip = undefined;
    },
  );

  return {
    readCompletedTrip: () => completedTrip,
    tripEventEmitter,
  };
}

/** Returns a key for the job whose cargo is being hauled, if there is any. */
function toTripKey({ job }: TruckSimTelemetry): string | undefined {
  const { cargo, source, destination } = job;
  if (!cargo?.isLoaded || cargo.mass <= 0) {
    return undefined;
  }
  return [
    cargo.name,
    cargo.mass,
    ...[source, destination].flatMap(l => [l.city.id, l.company.id]),
  ].join('|');
}

function accumulate(
  trip: Trip,
  { truck: from }: TruckSimTelemetry,
  { truck: to }: TruckSimTelemetry,
): void {
  if (!from.fuel || !to.fuel || from.odometer == null || to.odometer == null) {
    return;
  }
  const distance = to.odometer - from.odometer;
  const fuel = from.fuel.value - to.fuel.value;
  if (distance < 0 || distance > MAX_UPDATE_KM || fuel > MAX_UPDATE_LITERS) {
    return;
  }
  trip.distanceKm += distance;
  // it's negative while refueling.
  trip.fuelLiters += Math.max(0, fuel);
}

/**
 * Scores the fuel economy of a trip. The heavier the cargo, the more fuel a
 * trip is expected to need. Trips that need as much as expected score 75.
 */
export function toFuelScore(
  trip: Pick<Trip, 'cargoMassKg' | 'distanceKm' | 'fuelLiters'>,
): { score: number; expectedLitersPer100Km: number } {
  const litersPer100Km = (trip.fuelLiters / trip.distanceKm) * 100;
  // about 10 mpg when empty, and 7 mpg with 20 metric tons of cargo.
  const expectedLitersPer100Km = 24 + 0.5 * (trip.cargoMassKg / 1000);
  const score = 75 + 100 * (expectedLitersPer100Km / litersPer100Km - 1);
  return {
    score: Math.round(Math.max(0, Math.min(100, score))),
    expectedLitersPer100Km,
  };
}
