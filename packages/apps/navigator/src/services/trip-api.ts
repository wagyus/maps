import type { TripRecord } from '@truckermudgeon/navigation/types';
import type { AppClient } from '../controllers/types';

/**
 * Trip-related tRPC procedures.
 */
export interface TripApi {
  /** Returns delivered jobs, newest first. */
  getHistory(): Promise<TripRecord[]>;
}

export class TripApiImpl implements TripApi {
  constructor(private readonly client: AppClient) {}

  getHistory() {
    return this.client.tripHistory.query();
  }
}
