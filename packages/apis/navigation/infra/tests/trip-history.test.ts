import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TripRecord } from '../../types';
import { createTripHistory } from '../trip-history';

const trip = (deliveredAt: number) => ({ deliveredAt }) as TripRecord;

describe('createTripHistory', () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trip-history-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true }));

  it('remembers trips, newest first, and skips broken lines', () => {
    const file = path.join(dir, 'trips.jsonl');
    expect(createTripHistory(file).list()).toEqual([]);
    createTripHistory(file).add(trip(1));
    fs.appendFileSync(file, '{"deliveredAt":\n');
    createTripHistory(file).add(trip(2));
    expect(createTripHistory(file).list()).toEqual([trip(2), trip(1)]);
  });

  it('remembers nothing without a file', () => {
    const history = createTripHistory(undefined);
    history.add(trip(1));
    expect(history.isEnabled).toBe(false);
    expect(history.list()).toEqual([]);
  });
});
