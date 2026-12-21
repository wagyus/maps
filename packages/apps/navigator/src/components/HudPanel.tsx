import type { SvgIconComponent } from '@mui/icons-material';
import { Box, Stack, Typography } from '@mui/joy';

export interface HudPanelProps {
  Icon: SvgIconComponent;
  /** What `level` is about, for screen readers. */
  label: string;
  value: string;
  /** [0, 1] */
  level: number;
  status: 'normal' | 'warning' | 'critical';
  caption: string;
}

const colors = {
  normal: 'white',
  warning: 'orange',
  critical: '#ff5252',
};

/** A small panel with a value, and a bar that shows how much of it is left. */
export const HudPanel = (props: HudPanelProps) => {
  const { Icon, label, value, level, status, caption } = props;
  const color = colors[status];
  // round up, so that 0% means that there's nothing left.
  const percent = Math.ceil(Math.max(0, Math.min(1, level)) * 100);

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
        <Icon sx={{ fontSize: '1.25em' }} />
        <Typography
          level={'title-lg'}
          lineHeight={1}
          fontWeight={'bold'}
          sx={{ color }}
        >
          {value}
        </Typography>
      </Stack>
      <Box
        role={'meter'}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        height={6}
        borderRadius={3}
        overflow={'hidden'}
        sx={{ backgroundColor: status === 'critical' ? '#ff525266' : '#fff4' }}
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
          {caption}
        </Typography>
      </Stack>
    </Stack>
  );
};
