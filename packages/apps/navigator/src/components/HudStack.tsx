import { Stack } from '@mui/joy';
import type { ReactElement } from 'react';

const SHORT_SCREEN = '@media (max-height: 500px)';
const SMALL_UPRIGHT_SCREEN =
  '@media (min-height: 500px) and (max-height: 700px) and (orientation: portrait)';

export const HudStack = (props: {
  /** The side of the screen that the stack is on. Defaults to 'right'. */
  side?: 'left' | 'right';
  Direction: () => ReactElement;
  SpeedLimit: () => ReactElement;
  Panels: () => ReactElement;
  RecenterFab: () => ReactElement;
  OptionsFab: () => ReactElement;
  RouteFab: () => ReactElement;
  SearchFab: () => ReactElement;
}) => {
  console.log('render controls');
  const isLeft = props.side === 'left';
  const align = isLeft ? 'start' : 'end';
  // keeps the first item closest to the edge of the screen.
  const fromEdge = isLeft ? 'row' : 'row-reverse';
  return (
    <Stack direction={'column'} justifyContent={'space-between'}>
      <Stack
        gap={2}
        alignSelf={align}
        alignItems={align}
        sx={{
          pointerEvents: 'auto',
          // there isn't enough room for one column on sideways phones.
          [SHORT_SCREEN]: { flexDirection: fromEdge, alignItems: 'start' },
          // puts the compass next to the speed limit.
          [SMALL_UPRIGHT_SCREEN]: {
            flexDirection: fromEdge,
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
        direction={isLeft ? 'row-reverse' : 'row'}
        alignSelf={align}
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
