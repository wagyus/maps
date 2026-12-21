import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import type { TripHistoryDialogProps } from '../components/TripHistoryDialog';
import { TripHistoryDialog } from '../components/TripHistoryDialog';
import { useTripApi } from '../services/context';
import { useControlsStore } from '../stores/hooks/use-controls';

export const TripHistory = observer(
  (props: { open: boolean; onClose: () => void }) => {
    const { units } = useControlsStore();
    const tripApi = useTripApi();
    const [trips, setTrips] =
      useState<TripHistoryDialogProps['trips']>('loading');

    useEffect(() => {
      if (!props.open) {
        return;
      }
      let isCurrent = true;
      setTrips('loading');
      tripApi.getHistory().then(
        history => isCurrent && setTrips(history),
        err => {
          console.error('could not load trips', err);
          if (isCurrent) {
            setTrips('error');
          }
        },
      );
      return () => {
        isCurrent = false;
      };
    }, [props.open, tripApi]);

    return (
      <TripHistoryDialog
        open={props.open}
        trips={trips}
        units={units}
        onClose={props.onClose}
      />
    );
  },
);
