import {
  Chip,
  CircularProgress,
  List,
  ListDivider,
  ListItem,
  Modal,
  ModalClose,
  ModalDialog,
  Stack,
  Typography,
} from '@mui/joy';
import type { TripRecord } from '@truckermudgeon/navigation/types';
import { Fragment } from 'react';
import type { Currency, Units } from './format';
import {
  formatDistance,
  formatEconomy,
  formatMass,
  formatMoney,
} from './format';

export interface TripHistoryDialogProps {
  open: boolean;
  /** Newest first. */
  trips: readonly TripRecord[] | 'loading' | 'error';
  units: Units;
  onClose: () => void;
}

const RECENT_TRIPS = 5;

export const TripHistoryDialog = (props: TripHistoryDialogProps) => {
  const { trips, units } = props;
  return (
    <Modal open={props.open} onClose={props.onClose}>
      <ModalDialog
        aria-labelledby={'trip-history-title'}
        sx={{
          width: 'min(34em, calc(100vw - 32px))',
          maxHeight: 'calc(100dvh - 32px)',
          overflow: 'auto',
        }}
      >
        <ModalClose />
        <Typography id={'trip-history-title'} level={'h4'}>
          Trip history
        </Typography>
        {trips === 'loading' ? (
          <CircularProgress sx={{ alignSelf: 'center' }} />
        ) : trips === 'error' ? (
          <Typography>Could not load your trips. Try again later.</Typography>
        ) : trips.length === 0 ? (
          <Typography>
            No trips yet. Every job you deliver from now on shows up here.
          </Typography>
        ) : (
          <>
            <Totals trips={trips} units={units} />
            <Trips trips={trips} units={units} />
          </>
        )}
      </ModalDialog>
    </Modal>
  );
};

const Totals = (props: { trips: readonly TripRecord[]; units: Units }) => {
  const { trips, units } = props;
  const sum = (toValue: (trip: TripRecord) => number) =>
    trips.reduce((total, trip) => total + toValue(trip), 0);
  const measured = trips.filter(trip => trip.fuel);
  const economy = averageEconomy(measured);
  const recentEconomy =
    measured.length > RECENT_TRIPS
      ? averageEconomy(measured.slice(0, RECENT_TRIPS))
      : undefined;
  const earned = sum(trip => trip.revenue);
  const fines = sum(trip => trip.fines.amount);
  const driven = sum(trip => trip.distanceKm);
  const currency = toCurrency(trips[0]);

  return (
    <Stack direction={'row'} flexWrap={'wrap'} columnGap={3} rowGap={1}>
      <Total
        label={trips.length === 1 ? 'delivery' : 'deliveries'}
        value={String(trips.length)}
      />
      <Total label={'earned'} value={formatMoney(earned, currency)} />
      {fines > 0 && (
        <Total label={'fines'} value={formatMoney(fines, currency)} />
      )}
      <Total label={'driven'} value={formatDistance(driven, units)} />
      {economy != null && (
        <Total label={'average'} value={formatEconomy(economy, units)} />
      )}
      {recentEconomy != null && (
        <Total
          label={`last ${RECENT_TRIPS} trips`}
          value={formatEconomy(recentEconomy, units)}
        />
      )}
    </Stack>
  );
};

const Total = (props: { label: string; value: string }) => (
  <div>
    <Typography level={'title-lg'}>{props.value}</Typography>
    <Typography level={'body-xs'}>{props.label}</Typography>
  </div>
);

const Trips = (props: { trips: readonly TripRecord[]; units: Units }) => {
  const { trips, units } = props;
  const bestPay = findBest(trips, trip => trip.revenue);
  const bestScore = findBest(trips, trip => trip.fuel?.score);
  return (
    <List sx={{ '--ListItem-paddingX': 0 }}>
      {trips.map((trip, index) => (
        <Fragment key={trip.deliveredAt}>
          {index > 0 && <ListDivider />}
          <ListItem sx={{ display: 'block' }}>
            <Stack
              direction={'row'}
              justifyContent={'space-between'}
              alignItems={'baseline'}
              gap={2}
            >
              <Typography level={'title-md'}>
                {trip.source.city.name} → {trip.destination.city.name}
              </Typography>
              <Typography level={'title-md'}>
                {formatMoney(trip.revenue, toCurrency(trip))}
              </Typography>
            </Stack>
            <Typography level={'body-sm'}>
              {[
                formatDate(trip.deliveredAt),
                `${trip.cargoName}, ${formatMass(trip.cargoMassKg, units)}`,
                formatDistance(trip.distanceKm, units),
              ].join(' · ')}
            </Typography>
            <Stack direction={'row'} flexWrap={'wrap'} gap={0.5} mt={0.5}>
              {trip.fuel && (
                <Chip size={'sm'}>
                  {`${formatEconomy(toLitersPer100Km(trip.fuel), units)}, score ${trip.fuel.score}`}
                </Chip>
              )}
              {trip === bestScore && (
                <Chip size={'sm'} color={'success'}>
                  Best score
                </Chip>
              )}
              {trip === bestPay && (
                <Chip size={'sm'} color={'success'}>
                  Best pay
                </Chip>
              )}
              {trip.isLate && (
                <Chip size={'sm'} color={'danger'}>
                  Late
                </Chip>
              )}
              {trip.fines.count > 0 && (
                <Chip size={'sm'} color={'danger'}>
                  {`${trip.fines.count} ${trip.fines.count === 1 ? 'fine' : 'fines'}, ${formatMoney(trip.fines.amount, toCurrency(trip))}`}
                </Chip>
              )}
              {trip.cargoDamage >= 0.005 && (
                <Chip size={'sm'} color={'warning'}>
                  {`${Math.round(trip.cargoDamage * 100)}% damage`}
                </Chip>
              )}
            </Stack>
          </ListItem>
        </Fragment>
      ))}
    </List>
  );
};

/** Returns the trip with the highest value, if there are trips to compare. */
function findBest(
  trips: readonly TripRecord[],
  toValue: (trip: TripRecord) => number | undefined,
): TripRecord | undefined {
  const candidates = trips.filter(trip => toValue(trip) != null);
  return candidates.length > 1
    ? candidates.reduce((best, trip) =>
        toValue(trip)! > toValue(best)! ? trip : best,
      )
    : undefined;
}

function averageEconomy(trips: readonly TripRecord[]): number | undefined {
  const total = { distanceKm: 0, fuelLiters: 0 };
  for (const { fuel } of trips) {
    total.distanceKm += fuel?.distanceKm ?? 0;
    total.fuelLiters += fuel?.fuelLiters ?? 0;
  }
  return total.distanceKm > 0 ? toLitersPer100Km(total) : undefined;
}

function toLitersPer100Km(fuel: {
  distanceKm: number;
  fuelLiters: number;
}): number {
  return (fuel.fuelLiters / fuel.distanceKm) * 100;
}

function toCurrency(trip: TripRecord): Currency {
  return trip.game === 'ats' ? 'USD' : 'EUR';
}

function formatDate(ms: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(ms);
}
