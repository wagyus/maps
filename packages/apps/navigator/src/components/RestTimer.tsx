import { Hotel } from '@mui/icons-material';
import { Box, Stack, Typography } from '@mui/joy';

export interface RestTimerProps {
  /** In-game minutes until the driver has to sleep. Negative when overdue. */
  minutesLeft: number;
  /** How long the driver can drive between sleeps, in in-game minutes. */
  maxMinutes: number;
}

const WARNING_MINUTES = 120;

export const RestTimer = ({ minutesLeft, maxMinutes }: RestTimerProps) => {
  const isOverdue = minutesLeft <= 0;
  const color = isOverdue
    ? '#ff5252'
    : minutesLeft <= WARNING_MINUTES
      ? 'orange'
      : 'white';
  const level = Math.max(0, Math.min(1, minutesLeft / maxMinutes));
  // round up, so that 0% means that the driver has to sleep.
  const percent = Math.ceil(level * 100);

  return (
    <Stack
      gap={0.5}
      width={'7.25em'}
      paddingInline={1}
      paddingBlock={0.75}
      borderRadius={'0.5em'}
      sx={{ backgroundColor: '#000', color }}
    >
      <Stack
        direction={'row'}
        alignItems={'center'}
        justifyContent={'space-between'}
      >
        <Hotel sx={{ fontSize: '1.25em' }} />
        <Typography
          level={'title-lg'}
          lineHeight={1}
          fontWeight={'bold'}
          sx={{ color }}
        >
          {formatHoursAndMinutes(Math.abs(minutesLeft))}
        </Typography>
      </Stack>
      <Box
        role={'meter'}
        aria-label={'Rest level'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        height={6}
        borderRadius={3}
        overflow={'hidden'}
        sx={{ backgroundColor: isOverdue ? '#ff525266' : '#fff4' }}
      >
        <Box
          height={'100%'}
          width={`${percent}%`}
          sx={{ backgroundColor: color }}
        />
      </Box>
      <Stack direction={'row'} justifyContent={'space-between'}>
        <Typography level={'body-xs'} lineHeight={1} sx={{ color }}>
          {percent}%
        </Typography>
        <Typography level={'body-xs'} lineHeight={1} sx={{ color }}>
          {isOverdue ? 'overdue' : 'until rest'}
        </Typography>
      </Stack>
    </Stack>
  );
};

function formatHoursAndMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
