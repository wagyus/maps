import { Close, Hotel } from '@mui/icons-material';
import { Button, Card, IconButton, Stack, Typography } from '@mui/joy';
import type { Units } from './format';
import { formatDistance, formatHoursAndMinutes } from './format';

export interface RestWarningProps {
  /** In-game minutes until the driver has to sleep. Negative when overdue. */
  minutesUntilRest: number;
  /** How far from the end of the route the driver has to sleep. */
  kmBeforeArrival: number;
  units: Units;
  onFindRestStopClick: () => void;
  onDismissClick: () => void;
}

export const RestWarning = (props: RestWarningProps) => {
  const { minutesUntilRest, kmBeforeArrival, units } = props;
  const isOverdue = minutesUntilRest <= 0;
  return (
    <Card
      role={'alert'}
      variant={'solid'}
      color={isOverdue ? 'danger' : 'warning'}
      size={'sm'}
      sx={{ borderRadius: 12 }}
    >
      <Stack direction={'row'} alignItems={'center'} gap={1}>
        <Hotel sx={{ color: 'inherit' }} />
        <div style={{ flexGrow: 1 }}>
          <Typography level={'title-md'} textColor={'inherit'}>
            {isOverdue
              ? 'You need to sleep now'
              : `Sleep needed ${formatDistance(kmBeforeArrival, units)} before arrival`}
          </Typography>
          <Typography level={'body-sm'} textColor={'inherit'}>
            {isOverdue
              ? 'Driving on can get you fined'
              : `Must rest in ${formatHoursAndMinutes(minutesUntilRest)}`}
          </Typography>
        </div>
        <Button
          aria-label={'Find a rest stop'}
          color={'neutral'}
          variant={'soft'}
          onClick={props.onFindRestStopClick}
          sx={{ flexShrink: 0, minHeight: 44 }}
        >
          Find stop
        </Button>
        <IconButton
          aria-label={'Dismiss'}
          variant={'plain'}
          sx={{ color: 'inherit' }}
          onClick={props.onDismissClick}
        >
          <Close sx={{ color: 'inherit' }} />
        </IconButton>
      </Stack>
    </Card>
  );
};
