import { EventEmitter } from 'events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobState, TruckSimTelemetry } from '../../../types';
import type { TelemetryEventEmitter } from '../../session-actor';
import type { RouteWithLookup } from '../generate-routes';
import { routeToJob } from '../route-to-job';

const routeTo = (nodeUid: bigint) =>
  ({ lookup: { nodeUidsFlat: [1n, nodeUid] } }) as unknown as RouteWithLookup;

describe('routeToJob', () => {
  let job: JobState | undefined;
  let activeRoute: RouteWithLookup | undefined;
  let telemetryEventEmitter: TelemetryEventEmitter;
  const setActiveRoute = vi.fn((route: RouteWithLookup | undefined) => {
    activeRoute = route;
  });
  const generateRoute =
    vi.fn<(toNodeUid: bigint) => Promise<RouteWithLookup | undefined>>();
  const onError = vi.fn();

  const setJob = (toNodeUid: string | undefined, fromNodeUid?: string) => {
    job =
      toNodeUid == null ? undefined : ({ toNodeUid, fromNodeUid } as JobState);
  };
  const tick = async (opts: {
    attached: boolean;
    paused?: boolean;
    isLoaded?: boolean;
  }) => {
    telemetryEventEmitter.emit('telemetry', {
      game: { paused: opts.paused ?? false },
      trailer: { attached: opts.attached },
      job: { cargo: { isLoaded: opts.isLoaded ?? true } },
    } as TruckSimTelemetry);
    // let the generated route settle.
    await vi.advanceTimersByTimeAsync(0);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    generateRoute.mockImplementation(uid => Promise.resolve(routeTo(uid)));
    job = undefined;
    activeRoute = undefined;
    telemetryEventEmitter = new EventEmitter();
    routeToJob({
      telemetryEventEmitter,
      readJobState: () => job,
      readActiveRoute: () => activeRoute,
      setActiveRoute,
      generateRoute,
      onError,
    });
  });
  afterEach(() => vi.useRealTimers());

  it('waits for the trailer, then routes to the job once', async () => {
    setJob('ab');
    await tick({ attached: false });
    await tick({ attached: true, paused: true });
    expect(generateRoute).not.toHaveBeenCalled();

    await tick({ attached: true });
    await tick({ attached: true });
    expect(generateRoute).toHaveBeenCalledOnce();
    expect(activeRoute).toEqual(routeTo(0xabn));
  });

  it('routes to the pickup first', async () => {
    setJob('ab', 'cd');
    await tick({ attached: false });
    expect(activeRoute).toEqual(routeTo(0xcdn));

    // the driver's own trailer, before it's loaded.
    await tick({ attached: true, isLoaded: false });
    expect(generateRoute).toHaveBeenCalledOnce();

    await tick({ attached: true });
    expect(activeRoute).toEqual(routeTo(0xabn));

    // stays on the way to the destination.
    await tick({ attached: false });
    expect(activeRoute).toEqual(routeTo(0xabn));
    expect(generateRoute).toHaveBeenCalledTimes(2);

    setJob(undefined);
    await tick({ attached: false });
    expect(activeRoute).toBeUndefined();
  });

  it('clears the route when the job ends, and routes to the next job', async () => {
    setJob('ab');
    await tick({ attached: true });
    setJob(undefined);
    await tick({ attached: false });
    expect(activeRoute).toBeUndefined();

    setJob('ab');
    await tick({ attached: true });
    expect(activeRoute).toEqual(routeTo(0xabn));
  });

  it("does not touch a route that isn't for the job", async () => {
    setJob('ab');
    await tick({ attached: true });
    const userRoute = routeTo(0xcdn);
    activeRoute = userRoute;
    await tick({ attached: true });
    setJob(undefined);
    await tick({ attached: false });
    expect(activeRoute).toBe(userRoute);
  });

  it('ignores a route that arrives after the job ended', async () => {
    let resolve: (route: RouteWithLookup) => void = () => void 0;
    generateRoute.mockReturnValueOnce(new Promise(r => (resolve = r)));
    setJob('ab');
    await tick({ attached: true });
    setJob(undefined);
    await tick({ attached: false });
    resolve(routeTo(0xabn));
    await vi.advanceTimersByTimeAsync(0);
    expect(setActiveRoute).not.toHaveBeenCalled();
  });

  it('retries after a delay when no route is found', async () => {
    generateRoute.mockResolvedValueOnce(undefined);
    setJob('ab');
    await tick({ attached: true });
    expect(onError).toHaveBeenCalledOnce();

    await tick({ attached: true });
    expect(generateRoute).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(10_000);
    await tick({ attached: true });
    expect(activeRoute).toEqual(routeTo(0xabn));
  });
});
