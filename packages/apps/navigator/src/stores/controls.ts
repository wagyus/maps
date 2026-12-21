import type { GameState, TripSummary } from '@truckermudgeon/navigation/types';
import { makeAutoObservable } from 'mobx';
import { CameraMode } from './camera';
import type {
  CameraStore,
  ControlsStore,
  NavSheetStore,
  OptionsStore,
  RouteStore,
  SessionStore,
} from './types';

const DISMISSED_TRIP_KEY = 'dismissedTrip';

// Routes are measured in map units. In-game time and distances outside of
// cities go by about this much faster.
const MAP_SCALE = 19;
// A dismissed rest warning can come back after there was this much time left.
const REST_WARNING_RESET_MINUTES = 30;

export class ControlsStoreImpl implements ControlsStore {
  bearing = 0;
  limit = 0;
  speed = 0;
  minutesUntilRest: number | undefined = undefined;
  fuel: ControlsStore['fuel'] = undefined;
  bank: ControlsStore['bank'] = undefined;
  job: ControlsStore['job'] = undefined;
  gameGps: ControlsStore['gameGps'] = undefined;
  completedTrip: TripSummary | undefined = undefined;
  private isRestWarningDismissed = false;

  constructor(
    private readonly session: SessionStore,
    private readonly camera: CameraStore,
    private readonly route: RouteStore,
    private readonly navSheet: NavSheetStore,
    private readonly optionsStore: Pick<OptionsStore, 'options'>,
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

  private get sleepMinutes(): number {
    // `sleeping_time` in each game's def/economy_data.sii
    return this.session.map === 'usa' ? 10 * 60 : 9 * 60;
  }

  /** What's left of the route, in in-game minutes and kilometers. */
  private get arrival(): { minutes: number; distanceKm: number } | undefined {
    const route = this.route.activeRouteSummary;
    if (!route) {
      return this.gameGps;
    }
    const distanceKm = (route.distanceMeters / 1000) * MAP_SCALE;
    // the game's estimate is better, but its GPS can have another destination.
    if (
      this.gameGps &&
      Math.abs(this.gameGps.distanceKm - distanceKm) < distanceKm * 0.25
    ) {
      return this.gameGps;
    }
    return {
      // the route's minutes are rounded up.
      minutes: Math.max(0, route.minutes - 0.5) * MAP_SCALE,
      distanceKm,
    };
  }

  /** In-game minutes of driving that are left when the driver has to sleep. */
  private get minutesAfterRest(): number | undefined {
    return this.arrival && this.minutesUntilRest != null
      ? this.arrival.minutes - this.minutesUntilRest
      : undefined;
  }

  get minutesToDelivery(): number | undefined {
    if (!this.job?.isLoaded || !this.gameGps) {
      return undefined;
    }
    const { minutes } = this.gameGps;
    const sleeps = Math.max(
      0,
      Math.ceil(
        (minutes - (this.minutesUntilRest ?? minutes)) / this.maxDrivingMinutes,
      ),
    );
    return minutes + sleeps * this.sleepMinutes;
  }

  get restWarning(): ControlsStore['restWarning'] {
    if (
      !this.optionsStore.options.restWarning ||
      this.isRestWarningDismissed ||
      this.minutesUntilRest == null ||
      !this.arrival ||
      this.minutesAfterRest == null ||
      this.minutesAfterRest <= 0
    ) {
      return undefined;
    }
    const { minutes, distanceKm } = this.arrival;
    return {
      minutesUntilRest: this.minutesUntilRest,
      kmBeforeArrival:
        distanceKm * Math.min(1, this.minutesAfterRest / minutes),
    };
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

  updateFrom(gameState: GameState): void {
    if (this.job && !gameState.job) {
      this.isRestWarningDismissed = false;
    }
    this.minutesUntilRest = gameState.minutesUntilRest;
    this.fuel = gameState.fuel;
    this.bank = gameState.bank;
    this.job = gameState.job;
    this.gameGps = gameState.gameGps;
    if (
      this.minutesAfterRest != null &&
      this.minutesAfterRest < -REST_WARNING_RESET_MINUTES
    ) {
      this.isRestWarningDismissed = false;
    }
  }

  dismissRestWarning(): void {
    this.isRestWarningDismissed = true;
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
