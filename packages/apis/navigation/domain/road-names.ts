/**
 * Returns the name of a numbered road from the name of its shield icon, e.g.,
 * "I-5" from "is5". Returns undefined for icons that don't follow the naming
 * conventions of ATS.
 */
export function toRoadName(icon: string): string | undefined {
  const match = /^([a-z]+)(?:_r)?(\d+)([a-z]*)$/.exec(icon);
  if (!match) {
    return undefined;
  }
  const [, system, number, suffix] = match;
  const route =
    number + (suffix === 'alt' ? ' Alt' : suffix.toLocaleUpperCase());
  switch (system) {
    case 'is':
      return `I-${route}`;
    case 'us':
      return `US-${route}`;
    case 'bus':
      return `Business ${route}`;
    default:
      // state roads, e.g., "ca_r99" or "az95".
      return system.length === 2
        ? `${system.toUpperCase()}-${route}`
        : undefined;
  }
}
