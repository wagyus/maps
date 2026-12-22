import searchLngLatRTree from '@truckermudgeon/navigation/infra/workers/search-worker';
import { workerData as tinypoolData } from 'node:worker_threads';

type Options = Parameters<typeof searchLngLatRTree>[0];

const [, workerData] = tinypoolData as [unknown, Pick<Options, 'rbushJSON'>];

export default (options: Omit<Options, 'rbushJSON'>) =>
  searchLngLatRTree({ ...options, rbushJSON: workerData.rbushJSON });
