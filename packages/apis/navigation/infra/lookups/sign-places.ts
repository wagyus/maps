import type { MileageTarget } from '@truckermudgeon/map/types';
import type { Place } from '../../domain/actor/headed-cities';

/**
 * Returns a function that finds the place that a sign's text is about. If there
 * are several with that name, it's the one closest to the sign.
 */
export function createPlaceFinder(
  places: Iterable<Place & { aliases?: readonly string[] }>,
): (text: string, sign: { x: number; y: number }) => Place | undefined {
  const placesByName = new Map<string, Place[]>();
  for (const { name, aliases = [], x, y } of places) {
    for (const key of new Set([name, ...aliases].map(toKey))) {
      placesByName.set(key, [...(placesByName.get(key) ?? []), { name, x, y }]);
    }
  }
  return (text, { x, y }) =>
    placesByName
      .get(toKey(text))
      ?.toSorted(
        (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
      )[0];
}

/** Signs can be in upper case, and abbreviate names. */
function toKey(name: string): string {
  return name
    .toLowerCase()
    .replaceAll('.', '')
    .replace(/^ft /, 'fort ')
    .replace(/^saint /, 'st ')
    .replace(/^mount /, 'mt ')
    .trim();
}

/** Returns the towns among the targets of mileage signs. */
export function toTowns(
  targets: Iterable<MileageTarget>,
): (Place & { aliases: readonly string[] })[] {
  return [...targets].flatMap(({ defaultName, nameVariants, x, y }) =>
    x == null || y == null || !isTown(defaultName)
      ? []
      : [{ name: defaultName, aliases: nameVariants.filter(isTown), x, y }],
  );
}

function isTown(name: string): boolean {
  return !/\d|^(exit|jct|junction)\b|\b(state line|border)\b/i.test(name);
}

/** Returns the numbered roads on a sign, e.g., "is5", or "5" if unclear. */
export function toSignRoads(textItems: readonly string[]): string[] {
  return textItems.flatMap(text => {
    // e.g., "/def/sign/atlas/ca_99_guide.sii"
    const shield = /\/([a-z]+)_(\d+)(?:_\w+)?\.sii$/.exec(text);
    if (shield) {
      return [shield[1] + shield[2]];
    }
    return /^\d+$/.test(text) ? [text] : [];
  });
}
