import { makeAutoObservable } from 'mobx';
import type { Options, OptionsStore } from './types';

const STORAGE_KEY = 'options';

const defaultOptions: Options = {
  directionsOnRight: false,
  restTimer: true,
  restWarning: true,
  deliveryTimer: true,
  fuelGauge: true,
  bankBalance: true,
  tripScore: true,
  relief: true,
};

export class OptionsStoreImpl implements OptionsStore {
  options: Options = { ...defaultOptions, ...readStoredOptions() };

  constructor() {
    makeAutoObservable(this);
  }

  setOption(option: keyof Options, isEnabled: boolean): void {
    this.options[option] = isEnabled;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.options));
  }
}

function readStoredOptions(): Partial<Options> {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? '{}',
    ) as Partial<Options>;
  } catch {
    return {};
  }
}
