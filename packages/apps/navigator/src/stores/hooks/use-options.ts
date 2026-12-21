import { useRootStore } from '../context';
import type { OptionsStore } from '../types';

export function useOptionsStore(): OptionsStore {
  return useRootStore().options;
}
