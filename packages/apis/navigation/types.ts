import type { Mode, RouteKey } from '@truckermudgeon/map/routing';
import type { SearchProperties } from '@truckermudgeon/map/types';
import type { z } from 'zod';
import type {
  BranchType,
  NonRoundaboutBranchType,
  NonTerminalBranchType,
  RoundaboutBranchType,
} from './constants';
import type {
  JobLocationSchema,
  SpeedSchema,
  TruckSimTelemetrySchema,
} from './domain/schemas';
import type { appRouter } from './trpc/router';

export type AppRouter = typeof appRouter;

interface BaseStepManeuver {
  /**
   * The coordinates at which the maneuver takes place. E.g., a right turn's
   * `lonLat` could be at the center of an intersection.; a roundabout maneuver
   * could be at the entry point of the roundabout.
   */
  lonLat: [number, number];
  // for 'depart':
  // - show a straight line arrow, with a dashed stem
  // - show "Head west [toward Main St]"
  // - show a thenHint for the next RouteDirection's maneuver
  //
  // for 'arrive':
  // - show a map marker icon to indicate destination point
  // - show name of destination (company name, facility type)
  banner?: {
    icon?: string;
    text?: string;
    /** Streets or places that an exit leads to. */
    toward?: string;
  };
  thenHint?: ThenHint;
}

export type StepManeuver = BaseStepManeuver &
  (
    | {
        direction: NonRoundaboutBranchType;
        laneHint?: LaneHint;
        /** Only for ROUND_EXIT: the number of the exit being taken. */
        roundaboutExitNumber?: number;
      }
    | {
        direction: RoundaboutBranchType;
        laneHint?: undefined;
        roundaboutExitNumber: number;
      }
  );

export type NonTerminalStepManeuver = StepManeuver & {
  direction: NonTerminalBranchType;
};

interface LaneHint {
  lanes: {
    branches: BranchType[];
    activeBranch?: BranchType;
  }[];
}

interface ThenHint {
  direction: BranchType;
}

export type SearchResult = SearchProperties & {
  id: number;
  nodeUid: string;
  lonLat: [number, number];
  facilityUrls: string[];
  /** For places that sell fuel: the state's price, which pumps vary a bit. */
  fuelPrice?: FuelPrice;
};

export interface FuelPrice {
  perLiter: number;
  currency: 'USD' | 'EUR';
}

export type SearchResultWithRelativeTruckInfo = SearchResult & {
  distance: number;
  bearing: number;
};

/**
 * A step along a route. Includes a step maneuver and information about travel
 * to the following route step.
 */
export interface RouteStep {
  maneuver: StepManeuver;
  // the full route geometry, in polyline lonlats, in map space, from this route
  // step to the next route step. examples in game terms:
  //   - if starting a route from a road: the geometry of the road, up to
  //     the point it connects to an intersection prefab
  //   - if starting a route from an intersection prefab: the geometry of
  //     the nav curve from start node to end node, plus the geometry of the
  //     following road, up to the point the road connects to the next
  //     intersection prefab.
  geometry: string;
  /** The distance traveled from the maneuver to the next route step. */
  distanceMeters: number;
  /** The estimated time, in seconds, to travel to the next route step. */
  duration: number;
  /**
   * The number of nodes traveled, excluding the starting node of the next
   * route step.
   */
  nodesTraveled: number;
  /**
   * The number of points in `geometry` to use to draw an arrow for the step.
   */
  arrowPoints?: number;
  trafficIcons: {
    type: 'stop' | 'trafficLight';
    // in map space
    lonLat: [number, number];
  }[];
}

export interface RouteSegment {
  key: RouteKey;
  steps: RouteStep[]; // must have length > 0
  strategy: Mode;
  /** Sum of steps' distances */
  distanceMeters: number;
  /** Sum of steps' durations, in seconds. */
  duration: number;
  score: number;
}

export interface Route {
  id: string;
  segments: RouteSegment[];
  /** Sum of segments' distances */
  distanceMeters: number;
  /** Sum of segments' durations, in seconds. */
  duration: number;
  detour?: {
    /** Additional distance this route has over a base Route */
    distanceMeters: number;
    /** Additional duration this route has over a base Route */
    duration: number;
    /** Position of detour */
    lngLat: [number, number];
  };
}

export interface RouteGrade {
  flatIndexStart: number;
  flatIndexEnd: number;
  /** [0, 100] */
  percentage: number;
  range: number;
  distance: number;
}

export interface RouteSummary {
  grades: RouteGrade[];
  roads: string[];
  hasTolls: boolean;
}

export type RouteWithSummary = Route & { summary: RouteSummary };

export type ActorEvent =
  // state updates
  | {
      type: 'positionUpdate';
      data: GameState;
    }
  | {
      type: 'mapUpdate';
      data: 'usa' | 'europe';
    }
  | {
      type: 'routeUpdate';
      data: Route | undefined;
    }
  | {
      type: 'themeModeUpdate';
      data: 'light' | 'dark';
    }
  | {
      type: 'trailerUpdate';
      data: TrailerState | undefined;
    }
  | {
      type: 'jobUpdate';
      data: JobState | undefined;
    }
  // events
  | {
      type: 'routeProgress';
      data: RouteIndex | undefined;
    }
  | {
      type: 'segmentComplete';
      data: SegmentInfo;
    }
  | {
      type: 'tripComplete';
      data: TripSummary;
    }
  // signals to the webapp that its viewer<->telemetry binding is dead and it
  // should clear local credentials and re-pair. Emitted by subscribeToDevice
  // when no positionUpdate arrives within a timeout.
  | {
      type: 'staleBinding';
    };

export interface TrailerState {
  attached: false;
  position: [lon: number, lat: number];
}

/** A delivered job. */
export interface TripRecord {
  /** When the job was delivered, in ms since the Unix epoch. */
  deliveredAt: number;
  game: 'ats' | 'ets2';
  cargoName: string;
  cargoMassKg: number;
  source: JobLocation;
  destination: JobLocation;
  /** The length of the job according to the game. */
  distanceKm: number;
  revenue: number;
  earnedXp: number;
  /** [0, 1] */
  cargoDamage: number;
  isLate: boolean;
  /** Fines during the job. */
  fines: { count: number; amount: number };
  /** Missing when too little of the job was measured. */
  fuel?: Pick<
    TripSummary,
    'distanceKm' | 'fuelLiters' | 'expectedLitersPer100Km' | 'score'
  >;
}

/** The fuel economy of a job, from picking up its cargo to delivering it. */
export interface TripSummary {
  id: number;
  cargoName: string;
  cargoMassKg: number;
  /** How much of the job was measured. */
  distanceKm: number;
  /** The length of the job according to the game. */
  jobDistanceKm: number;
  fuelLiters: number;
  expectedLitersPer100Km: number;
  /** [0, 100] */
  score: number;
}

export interface JobState {
  source: JobLocation;
  destination: JobLocation;
  toNodeUid: string;
  /** Where to pick up the cargo, if it's a known company. */
  fromNodeUid?: string;
  countryCode: string;
  countryName: string;
}

// --- Telemetry sample ---

export interface TelemetrySample {
  t: number; // telemetry time (milliseconds), monotonic non-decreasing
  paused: boolean;
  position: { x: number; y: number; z: number }; // ESU meters
  heading: number; // radians, 0 = north, CCW
  speed: number; // m/s
  linearAccel: { x: number; y: number; z: number };
  angularVelocity: { x: number; y: number; z: number }; // no idea
  angularAccel: { x: number; y: number; z: number };
}

export interface GameState extends TelemetrySample {
  // world stuff
  game: 'ats' | 'ets2';
  speedLimit: { mph: number; kph: number };
  /** In-game minutes until the driver has to sleep. Negative when overdue. */
  minutesUntilRest?: number;
  fuel?: {
    /** [0, 1] */
    level: number;
    rangeKm: number;
  };
  /** From the latest save file, so it can be a few minutes old. */
  bank?: {
    balance: number;
    minutesOld: number;
  };
  /** What's left of the route in the game's own GPS, if it has one. */
  gameGps?: {
    /** In-game minutes until arrival. */
    minutes: number;
    distanceKm: number;
  };
  job?: {
    /** In-game minutes until the job is late. Negative when late. */
    minutesLeft: number;
    income: number;
    /** Whether the cargo has been picked up. */
    isLoaded: boolean;
  };
  scale: number;
}

export interface SegmentInfo {
  place: string;
  placeInfo: string;
  isFinal: boolean;
}

export type Speed = z.infer<typeof SpeedSchema>;

export type JobLocation = z.infer<typeof JobLocationSchema>;

export type TruckSimTelemetry = z.infer<typeof TruckSimTelemetrySchema>;
/** An index to a node within a `Route`. */
export interface RouteIndex {
  /** index into `Route.segments` */
  segmentIndex: number;
  /** index into `RouteSegment.steps` */
  stepIndex: number;
  /**
   * The index of a node within `RouteStep`.
   * Range is [0, `RouteStep.nodesTraveled`).
   */
  nodeIndex: number;
  ///**
  // * The number of meters traveled within `RouteStep`.
  // * Range is [0, `RouteStep.distanceMeters].
  // */
  //distanceMeters: number;
}
