import type { JobState, TruckSimTelemetry } from '../../types';
import type { TelemetryEventEmitter } from '../session-actor';
import type { RouteWithLookup } from './generate-routes';

const retryDelayMs = 10_000;

/**
 * Routes to a job's destination once its trailer is attached, and clears that
 * route when the job ends. Routes chosen by the user during a job are left
 * alone.
 *
 * Must be called after `detectJobEvents`, so that `readJobState` is up to date
 * by the time this handles the same telemetry.
 */
export function routeToJob(opts: {
  telemetryEventEmitter: TelemetryEventEmitter;
  readJobState: () => JobState | undefined;
  readActiveRoute: () => RouteWithLookup | undefined;
  setActiveRoute: (route: RouteWithLookup | undefined) => void;
  generateRoute: (
    toNodeUid: bigint,
    telemetry: TruckSimTelemetry,
  ) => Promise<RouteWithLookup | undefined>;
  onError: (err: unknown) => void;
}) {
  const {
    telemetryEventEmitter,
    readJobState,
    readActiveRoute,
    setActiveRoute,
    generateRoute,
    onError,
  } = opts;

  // The job destination that's been routed to, or is being routed to.
  let handledNodeUid: string | undefined;
  // The last node of the route set by this function.
  let jobRouteEnd: bigint | undefined;
  let retryAt = 0;

  telemetryEventEmitter.on('telemetry', function routeToJob(telemetry) {
    if (telemetry.game.paused) {
      return;
    }

    const toNodeUid = readJobState()?.toNodeUid;
    if (toNodeUid == null) {
      handledNodeUid = undefined;
      retryAt = 0;
      if (jobRouteEnd != null && routeEnd(readActiveRoute()) === jobRouteEnd) {
        setActiveRoute(undefined);
      }
      jobRouteEnd = undefined;
      return;
    }

    if (
      toNodeUid === handledNodeUid ||
      !telemetry.trailer.attached ||
      Date.now() < retryAt
    ) {
      return;
    }

    handledNodeUid = toNodeUid;
    generateRoute(BigInt('0x' + toNodeUid), telemetry)
      .then(route => {
        if (handledNodeUid !== toNodeUid) {
          // the job ended or changed while its route was being generated.
          return;
        }
        if (!route) {
          throw new Error(`no route to job destination ${toNodeUid}`);
        }
        jobRouteEnd = routeEnd(route);
        setActiveRoute(route);
      })
      .catch(err => {
        if (handledNodeUid === toNodeUid) {
          handledNodeUid = undefined;
          retryAt = Date.now() + retryDelayMs;
        }
        onError(err);
      });
  });
}

function routeEnd(route: RouteWithLookup | undefined): bigint | undefined {
  return route?.lookup.nodeUidsFlat.at(-1);
}
