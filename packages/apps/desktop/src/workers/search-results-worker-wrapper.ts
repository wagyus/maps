import reduceToOrderedList from '@truckermudgeon/navigation/infra/workers/search-results-worker';

export default (options: Parameters<typeof reduceToOrderedList>[0]) =>
  reduceToOrderedList(options);
