import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TripSummary } from '@truckermudgeon/navigation/types';
import { runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import { useDirectionsOnRight } from '../../stores/hooks/use-options';
import { MapPaddingStoreImpl } from '../../stores/map-padding';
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
      directionsOnRight: false,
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

describe('directions side', () => {
  beforeEach(() => localStorage.clear());

  it.each([
    { width: 1200, height: 800, isLargePortrait: false, expected: 'right' },
    { width: 800, height: 375, isLargePortrait: false, expected: 'right' },
    { width: 412, height: 800, isLargePortrait: false, expected: 'left' },
    { width: 800, height: 1200, isLargePortrait: true, expected: 'left' },
  ])(
    'is $expected on a $width x $height screen when turned on',
    ({ width, height, isLargePortrait, expected }) => {
      const Side = observer(() => (
        <>{useDirectionsOnRight() ? 'right' : 'left'}</>
      ));
      const { rootStore, container } = renderWithApp(<Side />, {
        stores: {
          uiEnv: {
            breakpoints: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536 },
            width,
            height,
            orientation: width > height ? 'landscape' : 'portrait',
            isLargePortrait,
          },
        },
      });
      expect(container).toHaveTextContent('left');
      act(() => rootStore.options.setOption('directionsOnRight', true));
      expect(container).toHaveTextContent(expected);
    },
  );

  it('moves the space kept for directions to the right, and remembers that', async () => {
    const { rootStore, unmount } = renderWithApp(<Controls />);
    const { route, camera, navSheet, options } = rootStore;
    const uiEnv = {
      breakpoints: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536 },
      width: 1200,
      height: 800,
      orientation: 'landscape' as const,
      isLargePortrait: false,
    };
    const mapPadding = new MapPaddingStoreImpl(
      uiEnv,
      route,
      camera,
      navSheet,
      options,
    );
    act(() => navSheet.startChooseDestinationFlow());
    expect(mapPadding.padding).toMatchObject({ left: 500, right: 0 });

    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    await userEvent.click(screen.getByLabelText('Directions on the right'));
    expect(mapPadding.padding).toMatchObject({ left: 0, right: 500 });

    unmount();
    expect(
      renderWithApp(<></>).rootStore.options.options.directionsOnRight,
    ).toBe(true);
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
