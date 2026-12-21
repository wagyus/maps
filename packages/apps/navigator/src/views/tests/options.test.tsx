import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TripSummary } from '@truckermudgeon/navigation/types';
import { runInAction } from 'mobx';
import { Controls } from '../Controls';
import { TripScore } from '../TripScore';
import { renderWithApp } from './render-with-app';

const trip: TripSummary = {
  id: 19782,
  cargoName: 'Lumber',
  cargoMassKg: 20_000,
  distanceKm: 160.9344,
  jobDistanceKm: 160.9344,
  fuelLiters: 37.85412,
  expectedLitersPer100Km: 34,
  score: 100,
};

describe('options', () => {
  beforeEach(() => localStorage.clear());

  it('shows panels, hides them when turned off, and remembers that', async () => {
    const { rootStore, unmount } = renderWithApp(<Controls />);
    act(() =>
      runInAction(() => {
        rootStore.controls.minutesUntilRest = 630;
        rootStore.controls.fuel = { level: 0.52, rangeKm: 701 };
        rootStore.controls.bank = { balance: 53_868, minutesOld: 3 };
      }),
    );
    expect(screen.getByText('10h 30m')).toBeVisible();
    expect(screen.getByText('436 mi')).toBeVisible();
    expect(screen.getByText('$53,868')).toBeVisible();
    expect(screen.getByText('3 min ago')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    const bankSwitch = screen.getByLabelText('Money balance');
    expect(bankSwitch).toBeChecked();
    await userEvent.click(bankSwitch);
    expect(bankSwitch).not.toBeChecked();
    expect(screen.queryByText('$53,868')).toBeNull();
    expect(screen.getByText('436 mi')).toBeInTheDocument();

    unmount();
    expect(renderWithApp(<></>).rootStore.options.options).toEqual({
      restTimer: true,
      restWarning: true,
      deliveryTimer: true,
      fuelGauge: true,
      bankBalance: false,
      tripScore: true,
      relief: true,
    });
  });
});

describe('TripScore', () => {
  beforeEach(() => localStorage.clear());

  it('shows a delivered trip once', async () => {
    const { rootStore } = renderWithApp(<TripScore />);
    act(() => rootStore.controls.showTrip(trip));
    expect(screen.getByText('Lumber, 44,092 lb')).toBeVisible();
    expect(screen.getByText('10.0 mpg')).toBeVisible();
    expect(screen.queryByText(/Only part/)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(rootStore.controls.completedTrip).toBeUndefined();
    act(() => rootStore.controls.showTrip(trip));
    expect(rootStore.controls.completedTrip).toBeUndefined();
  });

  it('shows nothing when turned off', () => {
    const { rootStore } = renderWithApp(<TripScore />);
    act(() => {
      rootStore.options.setOption('tripScore', false);
      rootStore.controls.showTrip(trip);
    });
    expect(screen.queryByText('Delivered')).toBeNull();
  });
});
