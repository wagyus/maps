import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PoiType } from '@truckermudgeon/navigation/constants';
import type { GameState, TripRecord } from '@truckermudgeon/navigation/types';
import type { NavSheetController } from '../../controllers/types';
import { NavPageKey } from '../../stores/nav-sheet';
import { Controls } from '../Controls';
import { RestWarning } from '../RestWarning';
import { renderWithApp } from './render-with-app';

const gameState = (state: Partial<GameState>) => state as GameState;
const aTrip = (trip: Partial<TripRecord>): TripRecord => ({
  deliveredAt: 0,
  game: 'ats',
  cargoName: 'Lumber',
  cargoMassKg: 20_000,
  source: {
    city: { id: 'a', name: 'Seattle' },
    company: { id: 'a', name: 'A' },
  },
  destination: {
    city: { id: 'b', name: 'Tacoma' },
    company: { id: 'b', name: 'B' },
  },
  distanceKm: 160.9344,
  revenue: 5_000,
  earnedXp: 100,
  cargoDamage: 0,
  isLate: false,
  fines: { count: 0, amount: 0 },
  ...trip,
});

beforeEach(() => localStorage.clear());

describe('RestWarning', () => {
  const gameGps = { minutes: 400, distanceKm: 643.7376 };

  it('shows where the driver has to sleep, and finds rest stops', async () => {
    const onDestinationTypeClick = vi.fn();
    const { rootStore } = renderWithApp(<RestWarning />, {
      services: {
        navSheetController: {
          onDestinationTypeClick,
        } as unknown as NavSheetController,
      },
    });
    const update = (state: Partial<GameState>) =>
      act(() => rootStore.controls.updateFrom(gameState(state)));

    update({ minutesUntilRest: 500, gameGps });
    expect(screen.queryByRole('alert')).toBeNull();
    update({ minutesUntilRest: 300, gameGps });
    expect(
      screen.getByText('Sleep needed 100 mi before arrival'),
    ).toBeVisible();
    expect(screen.getByText('Must rest in 5h 0m')).toBeVisible();
    update({ minutesUntilRest: -5, gameGps });
    expect(screen.getByText('You need to sleep now')).toBeVisible();

    await userEvent.click(
      screen.getByRole('button', { name: 'Find a rest stop' }),
    );
    expect(rootStore.navSheet.currentPageKey).toBe(NavPageKey.SEARCH_ALONG);
    expect(onDestinationTypeClick).toBeCalledWith(PoiType.REST, 'Rest Stops');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('stays dismissed until the driver has slept', async () => {
    const { rootStore } = renderWithApp(<RestWarning />);
    const update = (minutesUntilRest: number) =>
      act(() =>
        rootStore.controls.updateFrom(gameState({ minutesUntilRest, gameGps })),
      );
    update(390);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    update(410);
    update(380);
    expect(screen.queryByRole('alert')).toBeNull();
    update(840);
    update(380);
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('shows nothing when turned off', () => {
    const { rootStore } = renderWithApp(<RestWarning />);
    act(() => {
      rootStore.options.setOption('restWarning', false);
      rootStore.controls.updateFrom(
        gameState({ minutesUntilRest: 10, gameGps }),
      );
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('delivery countdown', () => {
  it.each([
    { minutesLeft: 500, minutes: 200, rest: 800, caption: '5h 0m to spare' },
    { minutesLeft: 100, minutes: 200, rest: 800, caption: 'late by 1h 40m' },
    // 10 hours of sleep are needed on the way.
    { minutesLeft: 500, minutes: 200, rest: 100, caption: 'late by 5h 0m' },
    { minutesLeft: -20, minutes: 200, rest: 800, caption: 'overdue' },
    { minutesLeft: 500, minutes: 200, isLoaded: false, caption: 'to deliver' },
  ])('shows $caption', ({ minutesLeft, minutes, rest, isLoaded, caption }) => {
    const { rootStore } = renderWithApp(<Controls />);
    act(() =>
      rootStore.controls.updateFrom(
        gameState({
          minutesUntilRest: rest,
          gameGps: { minutes, distanceKm: 300 },
          job: { minutesLeft, income: 12_345, isLoaded: isLoaded ?? true },
        }),
      ),
    );
    const panel = within(
      screen.getByRole('group', { name: 'Delivery deadline' }),
    );
    expect(panel.getByText(caption)).toBeVisible();
    expect(panel.getByText('pays $12,345')).toBeVisible();
  });
});

describe('trip history', () => {
  const open = async (getHistory: () => Promise<TripRecord[]>) => {
    renderWithApp(<Controls />, { services: { tripApi: { getHistory } } });
    await userEvent.click(screen.getByRole('button', { name: 'Options' }));
    await userEvent.click(screen.getByRole('button', { name: 'Trip history' }));
  };

  it('shows totals, and marks the best trips', async () => {
    const fuel = { distanceKm: 160.9344, expectedLitersPer100Km: 34 };
    await open(() =>
      Promise.resolve([
        aTrip({
          deliveredAt: 2,
          isLate: true,
          fines: { count: 2, amount: 300 },
          fuel: { ...fuel, fuelLiters: 75.70824, score: 40 },
        }),
        aTrip({
          deliveredAt: 1,
          revenue: 4_000,
          cargoDamage: 0.03,
          fuel: { ...fuel, fuelLiters: 37.85412, score: 100 },
        }),
      ]),
    );
    expect(await screen.findByText('$9,000')).toBeVisible();
    expect(screen.getByText('200 mi')).toBeVisible();
    expect(screen.getByText('6.7 mpg')).toBeVisible();
    const [newest, oldest] = screen.getAllByRole('listitem');
    expect(newest).toHaveTextContent('5.0 mpg, score 40');
    expect(newest).toHaveTextContent('Best pay');
    expect(newest).toHaveTextContent('Late');
    expect(newest).toHaveTextContent('2 fines, $300');
    expect(oldest).toHaveTextContent('Best score');
    expect(oldest).toHaveTextContent('3% damage');
  });

  it('explains when there are no trips', async () => {
    await open(() => Promise.resolve([]));
    expect(await screen.findByText(/No trips yet/)).toBeVisible();
  });

  it('explains when trips fail to load', async () => {
    await open(() => Promise.reject(new Error('offline')));
    expect(await screen.findByText(/Could not load/)).toBeVisible();
  });
});
