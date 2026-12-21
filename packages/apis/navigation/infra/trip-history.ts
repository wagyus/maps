import fs from 'node:fs';
import type { TripRecord } from '../types';

export interface TripHistory {
  /** Whether trips are remembered. */
  readonly isEnabled: boolean;
  add(trip: TripRecord): void;
  /** Returns trips, newest first. */
  list(): TripRecord[];
}

/**
 * Remembers trips in `file`, with one line of JSON for each trip. There is one
 * history per server, so this is for servers with a single driver. Without a
 * `file`, nothing is remembered.
 */
export function createTripHistory(file: string | undefined): TripHistory {
  return {
    isEnabled: file != null,
    add(trip) {
      if (file != null) {
        fs.appendFileSync(file, JSON.stringify(trip) + '\n');
      }
    },
    list() {
      if (file == null || !fs.existsSync(file)) {
        return [];
      }
      return fs
        .readFileSync(file, 'utf-8')
        .split('\n')
        .flatMap(line => {
          try {
            return [JSON.parse(line) as TripRecord];
          } catch {
            // the last line is empty, and a crash can leave a partial line.
            return [];
          }
        })
        .reverse();
    },
  };
}
