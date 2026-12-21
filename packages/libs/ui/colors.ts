import type { SymbolLayerSpecification } from 'maplibre-gl';

const lightPrimaryTextPaint: SymbolLayerSpecification['paint'] = {
  'text-color': 'hsl(42, 10%, 14%)',
  'text-halo-width': 2,
  'text-halo-color': 'hsl(42, 10%, 100%)',
};

const lightSecondaryTextPaint: SymbolLayerSpecification['paint'] = {
  'text-color': 'hsl(42, 10%, 24%)',
  'text-halo-width': 2,
  'text-halo-color': 'hsl(42, 10%, 100%)',
};

const darkPrimaryTextPaint: SymbolLayerSpecification['paint'] = {
  'text-color': 'hsl(42, 10%, 86%)',
  'text-halo-width': 2,
  'text-halo-color': 'hsl(42, 10%, 0%)',
};

const darkSecondaryTextPaint: SymbolLayerSpecification['paint'] = {
  'text-color': 'hsl(42, 10%, 76%)',
  'text-halo-width': 2,
  'text-halo-color': 'hsl(42, 10%, 0%)',
};

export type Mode = 'light' | 'dark';

export const modeColors = {
  ['light']: {
    // base
    water: '#a8c7fa',
    land: '#eceef1',
    stateBorder: '#aaa',
    countryBorder: '#ccc',
    // game
    primaryTextPaint: lightPrimaryTextPaint,
    secondaryTextPaint: lightSecondaryTextPaint,
    hiddenRoad: '#dde0e4',
    footprint: '#dfe2e7',
    ferryLine: '#6c90ff88',
    ferryLabel: '#6c80ff',
    ferryHalo: '#eeeeffcc',
    trainLine: '#aaa',
    trainLabel: '#555c',
    trainHalo: '#eefc',
    mapAreaOutline: '#c4c8ce',
  },
  ['dark']: {
    // base
    water: '#2b3a55',
    land: '#1d2024',
    stateBorder: '#555',
    countryBorder: '#333',
    // game
    primaryTextPaint: darkPrimaryTextPaint,
    secondaryTextPaint: darkSecondaryTextPaint,
    hiddenRoad: '#33373d',
    footprint: '#2a2e3488',
    ferryLine: '#6c90ff88',
    ferryLabel: '#6c80ff',
    ferryHalo: '#303028cc',
    trainLine: '#888',
    trainLabel: '#eeec',
    trainHalo: '#303028cc',
    mapAreaOutline: '#2a2d31',
  },
};
