import { Stack } from '@mui/joy';
import type { ReactElement } from 'react';

const SHORT_SCREEN = '@media (max-height: 500px)';
const SMALL_UPRIGHT_SCREEN =
  '@media (min-height: 500px) and (max-height: 700px) and (orientation: portrait)';

export const HudStack = (props: {
  Direction: () => ReactElement;
  SpeedLimit: () => ReactElement;
  Panels: () => ReactElement;
  RecenterFab: () => ReactElement;
  OptionsFab: () => ReactElement;
  RouteFab: () => ReactElement;
  SearchFab: () => ReactElement;
}) => {
  console.log('render controls');
  return (
    <Stack direction={'column'} justifyContent={'space-between'}>
      <Stack
        gap={2}
        alignSelf={'end'}
        alignItems={'end'}
        sx={{
          pointerEvents: 'auto',
          // there isn't enough room for one column on sideways phones.
          [SHORT_SCREEN]: { flexDirection: 'row-reverse', alignItems: 'start' },
          // puts the compass next to the speed limit.
          [SMALL_UPRIGHT_SCREEN]: {
            flexDirection: 'row-reverse',
            flexWrap: 'wrap',
            alignItems: 'center',
          },
        }}
      >
        <props.Direction />
        <props.SpeedLimit />
        <props.Panels />
      </Stack>
      <Stack
        direction={'row'}
        alignSelf={'end'}
        alignItems={'end'}
        sx={{ pointerEvents: 'auto' }}
      >
        <props.RecenterFab />
        <props.OptionsFab />
        <Stack>
          <props.RouteFab />
          <props.SearchFab />
        </Stack>
      </Stack>
    </Stack>
  );
};
