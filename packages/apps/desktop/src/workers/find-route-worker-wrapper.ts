// Bundled copies of the navigation server's worker wrappers, which load their
// workers with tsx instead.
import findRoutes from '@truckermudgeon/navigation/infra/workers/find-route-worker';
import { workerData as tinypoolData } from 'node:worker_threads';

type Options = Parameters<typeof findRoutes>[0];

// tinypool's workerData is a tuple of its own data and the pool's workerData.
const [, workerData] = tinypoolData as [unknown, Pick<Options, 'routeContext'>];

export default (options: Omit<Options, 'routeContext'>) =>
  findRoutes({ ...options, routeContext: workerData.routeContext });
