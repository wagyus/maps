import { fromDir, fromZip } from '@truckermudgeon/io';
import {
  AtsSelectableDlcs,
  Ets2SelectableDlcs,
  toAtsDlcGuards,
  toEts2DlcGuards,
} from '@truckermudgeon/map/constants';
import fs from 'node:fs';
import path from 'node:path';
import type { LookupData } from '../../domain/lookup-data';
import {
  readCompanyNames,
  renameCompanyDefs,
  renameServiceAreas,
} from './company-names';
import { readGraphAndMapData } from './graph-and-map';
import { readAndProcessSearchData } from './search';

/** Returns undefined if there is no data for `map` in `dataDir`. */
export function loadLookupData(
  dataDir: string,
  map: 'usa' | 'europe',
): LookupData | undefined {
  const zipPath = path.join(dataDir, `${map}-navigation.zip`);
  if (!fs.existsSync(zipPath)) {
    console.warn(`no ${map} map data: ${zipPath} not found`);
    return undefined;
  }
  const source = fromZip(zipPath);
  const graphAndMapData = readGraphAndMapData(source, map);
  const companyNames = readCompanyNames(fromDir(dataDir), map);
  const searchData = readAndProcessSearchData(
    source,
    graphAndMapData,
    companyNames,
  );
  graphAndMapData.tsMapData = {
    ...graphAndMapData.tsMapData,
    companyDefs: renameCompanyDefs(
      graphAndMapData.tsMapData.companyDefs,
      companyNames,
    ),
  };
  graphAndMapData.graphData = {
    ...graphAndMapData.graphData,
    serviceAreas: renameServiceAreas(
      graphAndMapData.graphData.serviceAreas,
      companyNames,
    ),
  };
  return {
    graphAndMapData,
    searchData,
    allDlcGuards:
      map === 'usa'
        ? toAtsDlcGuards(AtsSelectableDlcs)
        : toEts2DlcGuards(Ets2SelectableDlcs),
  };
}
