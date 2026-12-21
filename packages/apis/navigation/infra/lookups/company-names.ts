import type { FileSource } from '@truckermudgeon/io';
import type { GraphData, ServiceArea } from '@truckermudgeon/map/types';
import type { GraphMappedData } from '../../domain/lookup-data';

/** Company names used by mods, by company token. */
export type CompanyNames = ReadonlyMap<string, string>;

/** Reads the optional output of `parser`'s `mod-names` script. */
export function readCompanyNames(
  source: FileSource,
  map: 'usa' | 'europe',
): CompanyNames {
  const filename = `${map}-company-names.json`;
  if (!source.has(filename)) {
    return new Map();
  }
  return new Map(
    Object.entries(
      JSON.parse(source.readUtf8(filename)) as Record<string, string>,
    ),
  );
}

export function renameCompanyDefs(
  companyDefs: GraphMappedData['companyDefs'],
  names: CompanyNames,
): GraphMappedData['companyDefs'] {
  return new Map(
    companyDefs
      .entries()
      .map(([token, def]) => [
        token,
        { ...def, name: names.get(token) ?? def.name },
      ]),
  );
}

/** Company tokens of the gas brands used in `ServiceArea` descriptions. */
const gasBrandTokens: ReadonlyMap<string, string> = new Map([
  ['Gallon Oil', 'gal_oil_gst'],
  ['Phoenix', 'pho_oil_gst'],
  ['Aron', 'aro_oil_gst'],
  ['Vortex', 'vor_oil_gst'],
  ['WP', 'wp_oil_gst'],
  ['NAF', 'naf_oil_gst'],
  ['Fusion', 'fus_oil_gst'],
  ['Driverse', 'dri_oil_gst'],
  ['GreenPetrol', 'grp_oil_gst'],
  ['Haulett', 'hau_oil_gst'],
]);

/** Returns a service area's description, using a gas brand's new name if any. */
export function toServiceAreaDescription(
  { description }: Pick<ServiceArea, 'description'>,
  names: CompanyNames,
): string {
  const token = gasBrandTokens.get(description);
  return (token && names.get(token)) ?? description;
}

export function renameServiceAreas(
  serviceAreas: GraphData['serviceAreas'],
  names: CompanyNames,
): GraphData['serviceAreas'] {
  return new Map(
    serviceAreas
      .entries()
      .map(([nodeUid, area]) => [
        nodeUid,
        { ...area, description: toServiceAreaDescription(area, names) },
      ]),
  );
}

/**
 * Applies a company's new name to its search result. The original name is kept
 * as a tag, so that searching for either name works.
 */
export function renameCompanyResult<
  T extends { label: string; tags: string[] },
>(result: T, originalName: string, newName: string | undefined): T {
  if (newName == null || newName === originalName) {
    return result;
  }
  return {
    ...result,
    // labels can have a suffix, e.g., "Foo (North)".
    label: result.label.startsWith(originalName)
      ? newName + result.label.slice(originalName.length)
      : newName,
    tags: [...result.tags, originalName],
  };
}
