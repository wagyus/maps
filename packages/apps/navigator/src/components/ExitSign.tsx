import { Stack, Typography } from '@mui/joy';

/** An exit number in a box, with an arrow that points at the exit's side. */
export const ExitSign = (props: { exit: string; side: 'left' | 'right' }) => (
  <Stack
    direction={'row'}
    alignItems={'center'}
    gap={0.25}
    flexShrink={0}
    border={'2px solid #fff'}
    borderRadius={'0.25rem'}
    paddingInline={0.5}
    role={'img'}
    aria-label={`Exit ${props.exit}`}
  >
    <Typography
      level={'h3'}
      lineHeight={1.3}
      fontWeight={'bold'}
      textColor={'#fff'}
      noWrap={true}
    >
      {props.exit}
    </Typography>
    <svg
      viewBox={'0 0 10 10'}
      width={'0.8rem'}
      height={'0.8rem'}
      style={{ transform: props.side === 'left' ? 'scaleX(-1)' : undefined }}
    >
      <path d={'M1.5 8.5 L6 4'} stroke={'#fff'} strokeWidth={2} />
      <path d={'M3 1 H9 V7 Z'} fill={'#fff'} />
    </svg>
  </Stack>
);
