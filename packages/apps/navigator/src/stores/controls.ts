import type { TripSummary } from '@truckermudgeon/navigation/types';
import { makeAutoObservable } from 'mobx';
import { CameraMode } from './camera';
import type {
  CameraStore,
  ControlsStore,
  NavSheetStore,
  RouteStore,
  SessionStore,
} from './types';

const DISMISSED_TRIP_KEY = 'dismissedTrip';

export class ControlsStoreImpl implements ControlsStore {
  bearing = 0;
  limit = 0;
  speed = 0;
  minutesUntilRest: number | undefined = undefined;
  fuel: ControlsStore['fuel'] = undefined;
  bank: ControlsStore['bank'] = undefined;
  completedTrip: TripSummary | undefined = undefined;

  constructor(
    private readonly session: SessionStore,
    private readonly camera: CameraStore,
    private readonly route: RouteStore,
    private readonly navSheet: NavSheetStore,
  ) {
    makeAutoObservable(this);
  }

  get units(): 'imperial' | 'metric' {
    return this.session.map === 'usa' ? 'imperial' : 'metric';
  }

  get maxDrivingMinutes(): number {
    // `maximum_driving_time` in each game's def/economy_data.sii
    return this.session.map === 'usa' ? 14 * 60 : 11 * 60;
  }

  get showRecenterFab(): boolean {
    return this.camera.cameraMode === CameraMode.FREE;
  }

  get showRouteFab(): boolean {
    return !this.route.activeRoute && !this.navSheet.showNavSheet;
  }

  get showSearchFab(): boolean {
    return !!this.route.activeRoute && !this.navSheet.showNavSheet;
  }

  get showOptionsFab(): boolean {
    return !this.navSheet.showNavSheet;
  }

  showTrip(trip: TripSummary): void {
    // the server repeats the last trip whenever this device reconnects.
    if (localStorage.getItem(DISMISSED_TRIP_KEY) !== String(trip.id)) {
      this.completedTrip = trip;
    }
  }

  dismissTrip(): void {
    if (this.completedTrip) {
      localStorage.setItem(DISMISSED_TRIP_KEY, String(this.completedTrip.id));
      this.completedTrip = undefined;
    }
  }
}
