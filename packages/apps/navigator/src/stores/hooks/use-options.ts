import { useRootStore } from '../context';
import type { OptionsStore } from '../types';
import { useUIEnvironmentStore } from './use-ui';

export function useOptionsStore(): OptionsStore {
  return useRootStore().options;
}

/**
 * Whether directions are on the right side of the screen. Always false when
 * they're as wide as the screen, e.g., on upright phones, where there are no
 * sides to swap. Must be called from an `observer`.
 */
export function useDirectionsOnRight(): boolean {
  const { options } = useOptionsStore();
  const { width, breakpoints, isLargePortrait } = useUIEnvironmentStore();
  return (
    options.directionsOnRight && width >= breakpoints.sm && !isLargePortrait
  );
}
