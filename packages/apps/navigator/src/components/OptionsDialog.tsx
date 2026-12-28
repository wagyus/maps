import {
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  Link,
  Modal,
  ModalClose,
  ModalDialog,
  Stack,
  Switch,
  Typography,
} from '@mui/joy';
import type { Options } from '../stores/types';

export interface OptionsDialogProps {
  open: boolean;
  /** The side of the screen that the dialog is on. */
  side: 'left' | 'right';
  options: Readonly<Options>;
  onChange: (option: keyof Options, isEnabled: boolean) => void;
  /** Where to open the page so that it can keep the screen on. */
  keepScreenOnUrl?: string;
  onTripHistoryClick: () => void;
  onClose: () => void;
}

const descriptions: Record<keyof Options, { label: string; help: string }> = {
  directionsOnRight: {
    label: 'Directions on the right',
    help: 'Swaps sides with the buttons, on wide screens',
  },
  restTimer: {
    label: 'Rest timer',
    help: 'Rest level, and time until mandatory rest',
  },
  restWarning: {
    label: 'Rest warning',
    help: "When you'll need sleep before arrival",
  },
  deliveryTimer: {
    label: 'Delivery countdown',
    help: 'Time left, counting the sleep you need, and pay',
  },
  fuelGauge: {
    label: 'Fuel gauge',
    help: 'Fuel level and estimated range',
  },
  bankBalance: {
    label: 'Money balance',
    help: 'From the latest autosave, so it can lag a few minutes',
  },
  tripScore: {
    label: 'Fuel economy score',
    help: 'Shown after delivering cargo',
  },
  relief: {
    label: 'Terrain relief',
    help: 'Shades hills and mountains on the map',
  },
};

export const OptionsDialog = (props: OptionsDialogProps) => (
  <Modal open={props.open} onClose={props.onClose}>
    <ModalDialog
      aria-labelledby={'options-title'}
      sx={{
        top: 'auto',
        bottom: 16,
        // next to the button that opens it.
        ...(props.side === 'left'
          ? { left: 16, right: 'auto' }
          : { left: 'auto', right: 16 }),
        transform: 'none',
        width: 'min(24em, calc(100vw - 32px))',
        maxHeight: 'calc(100dvh - 32px)',
        overflow: 'auto',
      }}
    >
      <ModalClose />
      <Typography id={'options-title'} level={'h4'}>
        Options
      </Typography>
      <Stack gap={2}>
        {(Object.keys(descriptions) as (keyof Options)[]).map(option => (
          <FormControl
            key={option}
            orientation={'horizontal'}
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <div>
              <FormLabel>{descriptions[option].label}</FormLabel>
              <FormHelperText sx={{ mt: 0 }}>
                {descriptions[option].help}
              </FormHelperText>
            </div>
            <Switch
              size={'lg'}
              checked={props.options[option]}
              onChange={event => props.onChange(option, event.target.checked)}
            />
          </FormControl>
        ))}
        {props.keepScreenOnUrl != null && (
          <Typography level={'body-sm'}>
            This device&apos;s screen can turn off. To keep it on, open{' '}
            <Link href={props.keepScreenOnUrl}>the secure page</Link>. Your
            browser warns about it once, and you need a new pairing code.
          </Typography>
        )}
        <Button
          size={'lg'}
          variant={'outlined'}
          color={'neutral'}
          onClick={props.onTripHistoryClick}
        >
          Trip history
        </Button>
      </Stack>
    </ModalDialog>
  </Modal>
);
