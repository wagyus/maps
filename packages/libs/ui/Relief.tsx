import { reliefExtents } from '@truckermudgeon/map/relief';
import { Layer, Source } from 'react-map-gl/maplibre';
import type { Mode } from './colors';
import { addPmTilesProtocol } from './pmtiles';

interface ReliefStyleProps {
  game: 'ats' | 'ets2';
  /**
   * URL where relief images and .pmtiles are stored, without the trailing `/`, e.g.,
   * `https://truckermudgeon.github.io`
   */
  tileRootUrl: string;
  mode?: Mode;
  showRelief: boolean;
}

/**
 * Shades hills and mountains, and draws contour lines instead up close. Should
 * be placed below roads.
 */
export const ReliefStyle = (props: ReliefStyleProps) => {
  const { game, tileRootUrl, mode = 'light', showRelief } = props;
  addPmTilesProtocol();
  // hidden instead of removed, so that these stay below other layers.
  const visibility = showRelief ? 'visible' : 'none';
  const [west, south, east, north] = reliefExtents[game];
  return (
    <>
      <Source
        id={game + 'relief'}
        type={'image'}
        url={`${tileRootUrl}/${game}-relief.png`}
        coordinates={[
          [west, north],
          [east, north],
          [east, south],
          [west, south],
        ]}
      >
        <Layer
          id={game + 'relief'}
          type={'raster'}
          maxzoom={11}
          layout={{ visibility }}
          paint={{
            // up close, this would just be a blur.
            'raster-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              8.5,
              mode === 'light' ? 0.55 : 0.7,
              11,
              0,
            ],
            'raster-fade-duration': 0,
          }}
        />
      </Source>
      <Source
        id={game + 'contour-lines'}
        type={'vector'}
        url={`pmtiles://${tileRootUrl}/${game}-relief.pmtiles`}
      >
        <Layer
          id={game + 'contour-lines'}
          source-layer={'relief'}
          type={'line'}
          minzoom={9}
          layout={{ visibility, 'line-join': 'round' }}
          paint={{
            'line-color': mode === 'light' ? '#a08058' : '#b89a70',
            'line-width': ['case', ['get', 'major'], 1.75, 0.75],
            'line-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              9,
              0,
              11,
              0.5,
            ],
          }}
        />
      </Source>
    </>
  );
};
