import { Box, Button, Modal, ModalDialog, Stack, Typography } from '@mui/joy';
import type { TripSummary } from '@truckermudgeon/navigation/types';

export interface TripScoreCardProps {
  trip: TripSummary;
  units: 'metric' | 'imperial';
  onClose: () => void;
}

const KM_PER_MILE = 1.609344;
const LITERS_PER_GALLON = 3.785412;

export const TripScoreCard = ({ trip, units, onClose }: TripScoreCardProps) => {
  const litersPer100Km = (trip.fuelLiters / trip.distanceKm) * 100;
  const { color, verdict } = rate(trip.score);
  const measuredAll = trip.distanceKm >= trip.jobDistanceKm * 0.9;

  return (
    <Modal open={true} onClose={onClose}>
      <ModalDialog
        aria-labelledby={'trip-score-title'}
        sx={{ width: 'min(24em, calc(100vw - 32px))', overflow: 'auto' }}
      >
        <Typography id={'trip-score-title'} level={'h3'}>
          Delivered
        </Typography>
        <Typography level={'body-md'}>
          {trip.cargoName}, {formatMass(trip.cargoMassKg, units)}
        </Typography>
        <Stack direction={'row'} alignItems={'center'} gap={2} marginBlock={1}>
          <Box
            display={'flex'}
            alignItems={'center'}
            justifyContent={'center'}
            flexShrink={0}
            width={'5.5em'}
            height={'5.5em'}
            borderRadius={'50%'}
            border={'6px solid'}
            borderColor={color}
          >
            <Typography level={'h1'} aria-label={`Score: ${trip.score}`}>
              {trip.score}
            </Typography>
          </Box>
          <div>
            <Typography level={'title-lg'}>{verdict}</Typography>
            <Typography level={'h3'}>
              {formatEconomy(litersPer100Km, units)}
            </Typography>
            <Typography level={'body-sm'}>
              {formatEconomy(trip.expectedLitersPer100Km, units)} expected for
              this load
            </Typography>
          </div>
        </Stack>
        <Typography level={'body-md'}>
          {formatFuel(trip.fuelLiters, units)} over{' '}
          {formatDistance(trip.distanceKm, units)}
        </Typography>
        {!measuredAll && (
          <Typography level={'body-sm'}>
            Only part of this {formatDistance(trip.jobDistanceKm, units)} trip
            was measured.
          </Typography>
        )}
        <Button size={'lg'} onClick={onClose} sx={{ mt: 1 }}>
          Done
        </Button>
      </ModalDialog>
    </Modal>
  );
};

function rate(score: number): { color: string; verdict: string } {
  if (score >= 90) {
    return { color: 'success.500', verdict: 'Excellent' };
  } else if (score >= 75) {
    return { color: 'success.400', verdict: 'Good' };
  } else if (score >= 50) {
    return { color: 'warning.400', verdict: 'Fair' };
  }
  return { color: 'danger.500', verdict: 'Thirsty' };
}

function formatEconomy(litersPer100Km: number, units: string): string {
  return units === 'imperial'
    ? `${((100 / KM_PER_MILE / litersPer100Km) * LITERS_PER_GALLON).toFixed(1)} mpg`
    : `${litersPer100Km.toFixed(1)} L/100 km`;
}

function formatDistance(km: number, units: string): string {
  return units === 'imperial'
    ? `${Math.round(km / KM_PER_MILE)} mi`
    : `${Math.round(km)} km`;
}

function formatFuel(liters: number, units: string): string {
  return units === 'imperial'
    ? `${(liters / LITERS_PER_GALLON).toFixed(1)} gal`
    : `${liters.toFixed(1)} L`;
}

function formatMass(kg: number, units: string): string {
  return units === 'imperial'
    ? `${Math.round(kg * 2.204623).toLocaleString('en-US')} lb`
    : `${(kg / 1000).toFixed(1)} t`;
}
