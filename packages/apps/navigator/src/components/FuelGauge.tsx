import { LocalGasStation } from '@mui/icons-material';
import { HudPanel } from './HudPanel';

export interface FuelGaugeProps {
  /** [0, 1] */
  level: number;
  rangeKm: number;
  units: 'metric' | 'imperial';
}

export const FuelGauge = ({ level, rangeKm, units }: FuelGaugeProps) => {
  const range =
    units === 'imperial'
      ? `${Math.round(rangeKm / 1.609344)} mi`
      : `${Math.round(rangeKm)} km`;
  return (
    <HudPanel
      Icon={LocalGasStation}
      label={'Fuel level'}
      value={range}
      level={level}
      status={level <= 0.05 ? 'critical' : level <= 0.15 ? 'warning' : 'normal'}
      caption={'range'}
    />
  );
};
