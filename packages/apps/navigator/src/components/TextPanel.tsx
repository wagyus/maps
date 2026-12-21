import { Stack, Typography } from '@mui/joy';

export interface TextPanelProps {
  /** What `value` is about, for screen readers. */
  label: string;
  value: string;
  status: 'normal' | 'warning' | 'critical';
  captions: string[];
}

export const panelColors = {
  normal: 'white',
  warning: 'orange',
  critical: '#ff5252',
};

/** A small panel with a value, and a few words about it. */
export const TextPanel = (props: TextPanelProps) => (
  <Stack
    role={'group'}
    aria-label={props.label}
    gap={0.5}
    width={'7.25em'}
    paddingInline={1}
    paddingBlock={0.75}
    borderRadius={'0.5em'}
    alignItems={'end'}
    sx={{ backgroundColor: '#000' }}
  >
    <Typography
      level={'title-lg'}
      lineHeight={1}
      fontWeight={'bold'}
      noWrap={true}
      sx={{ color: panelColors[props.status] }}
    >
      {props.value}
    </Typography>
    {props.captions.map(caption => (
      <Typography
        key={caption}
        level={'body-xs'}
        lineHeight={1}
        noWrap={true}
        sx={{ color: 'white' }}
      >
        {caption}
      </Typography>
    ))}
  </Stack>
);
