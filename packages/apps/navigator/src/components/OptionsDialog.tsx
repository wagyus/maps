import {
  FormControl,
  FormHelperText,
  FormLabel,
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
  options: Readonly<Options>;
  onChange: (option: keyof Options, isEnabled: boolean) => void;
  onClose: () => void;
}

const descriptions: Record<keyof Options, { label: string; help: string }> = {
  restTimer: {
    label: 'Rest timer',
    help: 'Rest level, and time until mandatory rest',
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
};

export const OptionsDialog = (props: OptionsDialogProps) => (
  <Modal open={props.open} onClose={props.onClose}>
    <ModalDialog
      aria-labelledby={'options-title'}
      sx={{
        top: 'auto',
        left: 'auto',
        bottom: 16,
        right: 16,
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
      </Stack>
    </ModalDialog>
  </Modal>
);
