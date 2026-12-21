import type { Sign } from './types';

export type RoadAxis = 'north-south' | 'east-west';

/** Signs can be wrong, or belong to a same-numbered road in another state. */
const minSigns = 3;
const minAgreement = 0.7;

/**
 * Returns which directions are used on signs of numbered roads, by road icon
 * (e.g. "is5"). Roads that it can't be determined for are left out.
 */
export function calculateRoadAxes(
  icons: ReadonlySet<string>,
  signs: Iterable<Pick<Sign, 'textItems'>>,
): Map<string, RoadAxis> {
  const counts = new Map<string, Record<RoadAxis, number>>();
  for (const { textItems } of signs) {
    const signIcons = textItems
      .map(item => toRoadIcon(item, icons))
      .filter(icon => icon != null);
    const directions = textItems
      .map(item => item.replaceAll(/<[^>]*>/g, '').trim())
      .filter(item => /^(NORTH|SOUTH|EAST|WEST)$/i.test(item));
    // with more than one of either, it's unclear which belong together.
    if (signIcons.length !== 1 || directions.length !== 1) {
      continue;
    }
    const count = counts.get(signIcons[0]) ?? {
      'north-south': 0,
      'east-west': 0,
    };
    count[
      /^(NORTH|SOUTH)$/i.test(directions[0]) ? 'north-south' : 'east-west'
    ]++;
    counts.set(signIcons[0], count);
  }

  const axes = new Map<string, RoadAxis>();
  for (const icon of icons) {
    const count = counts.get(icon);
    const axis = (count && toMajority(count)) ?? toConventionalAxis(icon);
    if (axis) {
      axes.set(icon, axis);
    }
  }
  return axes;
}

function toMajority(count: Record<RoadAxis, number>): RoadAxis | undefined {
  const total = count['north-south'] + count['east-west'];
  if (total < minSigns) {
    return undefined;
  }
  return (['north-south', 'east-west'] as const).find(
    axis => count[axis] / total >= minAgreement,
  );
}

/**
 * Odd Interstates and US routes go north-south, and even ones east-west. That
 * isn't the case for three-digit Interstates, which are loops and spurs.
 */
function toConventionalAxis(icon: string): RoadAxis | undefined {
  const number = /^(?:is(\d{1,2})|us(\d+))(?!\d)/.exec(icon);
  if (!number) {
    return undefined;
  }
  return Number(number[1] ?? number[2]) % 2 === 1 ? 'north-south' : 'east-west';
}

/** Returns "is55" for, e.g., "/def/sign/atlas/is_55_2.sii". */
function toRoadIcon(
  textItem: string,
  icons: ReadonlySet<string>,
): string | undefined {
  const match = /\/atlas\/([a-z]+)_0?(\d+)([a-z]*)[_.]/.exec(textItem);
  if (!match) {
    return undefined;
  }
  const [, system, number, suffix] = match;
  return [`${system}${number}${suffix}`, `${system}_r${number}`].find(icon =>
    icons.has(icon),
  );
}
