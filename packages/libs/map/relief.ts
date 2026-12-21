import type { Extent } from '@truckermudgeon/base/geom';

/** The areas covered by relief images, in degrees. */
export const reliefExtents: Record<'ats' | 'ets2', Extent> = {
  ats: [-125, 25, -88, 50],
  ets2: [-11, 34, 34, 72],
};
