import {
  Directions,
  NavigationOutlined,
  Search,
  SettingsOutlined,
} from '@mui/icons-material';
import { Box } from '@mui/joy';
import { UnreachableError } from '@truckermudgeon/base/precon';
import { action } from 'mobx';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { BankBalance } from '../components/BankBalance';
import { Compass } from '../components/Compass';
import { DeliveryTimer } from '../components/DeliveryTimer';
import { Fab } from '../components/Fab';
import { FuelGauge } from '../components/FuelGauge';
import { HudStack } from '../components/HudStack';
import { OptionsDialog } from '../components/OptionsDialog';
import { RestTimer } from '../components/RestTimer';
import { SpeedLimit } from '../components/SpeedLimit';
import { BearingMode } from '../stores/camera';
import { useCameraStore } from '../stores/hooks/use-camera';
import { useControlsStore } from '../stores/hooks/use-controls';
import { useNavSheetStore } from '../stores/hooks/use-nav-sheet';
import {
  useDirectionsOnRight,
  useOptionsStore,
} from '../stores/hooks/use-options';
import { useSessionStore } from '../stores/hooks/use-session';
import { toKeepScreenOnUrl } from '../util/browser';
import { TripHistory } from './TripHistory';

export const Controls = observer(() => (
  <HudStack
    side={useDirectionsOnRight() ? 'left' : 'right'}
    Direction={CompassControl}
    SpeedLimit={SpeedLimitControl}
    Panels={Panels}
    RecenterFab={RecenterFab}
    OptionsFab={OptionsFab}
    RouteFab={RouteFab}
    SearchFab={SearchFab}
  />
));

const CompassControl = observer(() => {
  const session = useSessionStore();
  const camera = useCameraStore();
  const controls = useControlsStore();
  return (
    <Compass
      mode={session.themeMode}
      bearing={controls.bearing}
      onClick={action(() => {
        switch (camera.bearingMode) {
          case BearingMode.MATCH_MAP:
            camera.setNorthLock();
            break;
          case BearingMode.NORTH_LOCK:
            camera.setNorthUnlock();
            break;
          default:
            throw new UnreachableError(camera.bearingMode);
        }
      })}
    />
  );
});

const SpeedLimitControl = observer(() => {
  const controls = useControlsStore();
  return (
    <SpeedLimit
      units={controls.units}
      limit={controls.limit}
      speed={controls.speed}
    />
  );
});

const Panels = observer(() => {
  const {
    minutesUntilRest,
    maxDrivingMinutes,
    minutesToDelivery,
    restWarning,
    job,
    fuel,
    bank,
    units,
  } = useControlsStore();
  const currency = units === 'imperial' ? 'USD' : 'EUR';
  const { options } = useOptionsStore();
  const directionsOnRight = useDirectionsOnRight();
  return (
    <Box
      display={'grid'}
      gap={1}
      sx={{
        // there isn't enough room for one column on small upright phones, or on
        // very short sideways screens. sideways tablets have enough.
        [`@media (min-height: 500px) and (max-height: ${restWarning ? 880 : 780}px) and (orientation: portrait), (min-height: 500px) and (max-height: 600px)`]:
          {
            gridTemplateColumns: 'auto auto',
            // fills from the edge of the screen.
            direction: directionsOnRight ? 'ltr' : 'rtl',
          },
        '& > *': { direction: 'ltr' },
      }}
    >
      {/* the warning already shows how much time is left */}
      {options.restTimer && minutesUntilRest != null && !restWarning && (
        <RestTimer
          minutesLeft={minutesUntilRest}
          maxMinutes={maxDrivingMinutes}
        />
      )}
      {options.deliveryTimer && job && (
        <DeliveryTimer
          minutesLeft={job.minutesLeft}
          minutesToArrival={minutesToDelivery}
          income={job.income}
          currency={currency}
        />
      )}
      {options.fuelGauge && fuel && (
        <FuelGauge level={fuel.level} rangeKm={fuel.rangeKm} units={units} />
      )}
      {options.bankBalance && bank && (
        <BankBalance
          balance={bank.balance}
          minutesOld={bank.minutesOld}
          currency={currency}
        />
      )}
    </Box>
  );
});

const OptionsFab = observer(() => {
  const controls = useControlsStore();
  const optionsStore = useOptionsStore();
  const directionsOnRight = useDirectionsOnRight();
  const [isOpen, setIsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  return (
    <>
      <Fab
        show={controls.showOptionsFab}
        variant={'plain'}
        backgroundColor={'background.body'}
        label={'Options'}
        Icon={() => <SettingsOutlined sx={{ transform: 'scale(1.25)' }} />}
        onClick={() => {
          setIsOpen(true);
        }}
      />
      <OptionsDialog
        open={isOpen}
        side={directionsOnRight ? 'left' : 'right'}
        // a copy, so that this is rendered again when an option changes.
        options={{ ...optionsStore.options }}
        onChange={(option, isEnabled) =>
          optionsStore.setOption(option, isEnabled)
        }
        keepScreenOnUrl={toKeepScreenOnUrl()}
        onTripHistoryClick={() => {
          setIsOpen(false);
          setIsHistoryOpen(true);
        }}
        onClose={() => setIsOpen(false)}
      />
      <TripHistory
        open={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
      />
    </>
  );
});

const RecenterFab = observer(() => {
  const camera = useCameraStore();
  const controls = useControlsStore();
  return (
    <Fab
      show={controls.showRecenterFab}
      variant={'plain'}
      backgroundColor={'background.body'}
      Icon={() => (
        <NavigationOutlined sx={{ transform: 'scale(1.25) rotate(30deg)' }} />
      )}
      onClick={action(() => {
        camera.setFollow();
      })}
    />
  );
});

const RouteFab = observer(() => {
  const controls = useControlsStore();
  const navSheet = useNavSheetStore();
  return (
    <Fab
      show={controls.showRouteFab}
      Icon={() => <Directions sx={{ transform: 'scale(1.25)' }} />}
      onClick={action(() => {
        navSheet.startChooseDestinationFlow();
      })}
    />
  );
});

const SearchFab = observer(() => {
  const controls = useControlsStore();
  const navSheet = useNavSheetStore();
  return (
    <Fab
      show={controls.showSearchFab}
      Icon={() => <Search sx={{ transform: 'scale(1.25)' }} />}
      onClick={action(() => {
        navSheet.startSearchAlongFlow();
      })}
    />
  );
});
