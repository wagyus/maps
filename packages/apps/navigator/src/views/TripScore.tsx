import { observer } from 'mobx-react-lite';
import { TripScoreCard } from '../components/TripScoreCard';
import { useControlsStore } from '../stores/hooks/use-controls';
import { useOptionsStore } from '../stores/hooks/use-options';

export const TripScore = observer(() => {
  const controls = useControlsStore();
  const { options } = useOptionsStore();
  if (!options.tripScore || !controls.completedTrip) {
    return <></>;
  }
  return (
    <TripScoreCard
      trip={controls.completedTrip}
      units={controls.units}
      onClose={() => controls.dismissTrip()}
    />
  );
});
