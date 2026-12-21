import type { Position } from '@truckermudgeon/base/geom';
import { distance } from '@truckermudgeon/base/geom';
import type { RoadHeading } from '@truckermudgeon/map/road-icons';
import type { NonTerminalStepManeuver } from '../../types';

export interface Place {
  name: string;
  x: number;
  y: number;
}

/** A place named on a sign. */
export interface SignPlace extends Place {
  /** The numbered roads on the sign, e.g., "is5", or just "5". */
  roads: readonly string[];
}

export interface CityStep {
  maneuver: Pick<NonTerminalStepManeuver, 'banner'>;
  /** In game coordinates. */
  geometry: readonly Position[];
  numberedRoad?: { icon: string; heading?: RoadHeading };
}

/** How far a sign can be from a maneuver, or from the end of its ramp. */
const signRadius = 300;
/** A route that comes this close to a city's center passes through it. */
const cityRadius = 2500;
/** How far to look ahead for a road's direction, if it isn't known. */
const lookahead = 3000;
/** How much a city can be to the side of the direction of travel. */
const minAlignment = Math.cos((50 * Math.PI) / 180);

const headings: Record<RoadHeading, Position> = {
  North: [0, -1],
  South: [0, 1],
  East: [1, 0],
  West: [-1, 0],
};

/**
 * Adds the cities that numbered roads lead to, to the banners of maneuvers onto
 * those roads. Prefers cities named on nearby signs, as long as they're ahead,
 * and either on the route or on a sign that's about the road: signs can also be
 * about other roads. Otherwise, uses the next city that the route goes through
 * before it changes to another numbered road.
 */
export function addCities(
  steps: readonly CityStep[],
  cities: Iterable<Place>,
  /** Returns the places named on signs. */
  findSignPlaces: (point: Position, radius: number) => SignPlace[],
): void {
  const allCities = [...cities];
  /** The last city from a sign. Used until it's reached. */
  let last: { road: string; city: Place } | undefined;
  for (const [i, { maneuver, geometry }] of steps.entries()) {
    const { banner } = maneuver;
    if (!banner?.icon) {
      continue;
    }
    // the road can start after a ramp.
    const joinIndex = steps.findIndex(
      (s, j) => j >= i && s.numberedRoad?.icon === banner.icon,
    );
    if (joinIndex === -1) {
      continue;
    }
    const { heading } = steps[joinIndex].numberedRoad!;
    const start = geometry[0];
    const end = steps[joinIndex].geometry[0];

    const changeIndex = steps.findIndex(
      (s, j) =>
        j > joinIndex &&
        s.maneuver.banner?.icon != null &&
        s.maneuver.banner.icon !== banner.icon,
    );
    const ahead = steps
      .slice(joinIndex, changeIndex === -1 ? undefined : changeIndex)
      .flatMap(s => s.geometry);
    const direction = heading ? headings[heading] : toDirection(ahead);
    const isPassed = (place: Place) =>
      ahead.some(p => distance(p, place) <= cityRadius);
    const isAhead = (place: Place) =>
      direction != null && toAlignment(end, place, direction) >= minAlignment;
    const isAway = (place: Place) => distance(end, place) > cityRadius;

    const signPlaces = [start, end].flatMap(p => findSignPlaces(p, signRadius));
    if (banner.toward) {
      // exits can lead to both directions of a road, or to several roads.
      const place = signPlaces.find(
        p => toPlainName(p.name) === toPlainName(banner.toward!),
      );
      const isBehind =
        place && direction && toAlignment(end, place, direction) < 0;
      if (!isBehind) {
        continue;
      }
      delete banner.toward;
    }

    const [onSign] = signPlaces
      .filter(place => isAway(place) && isAhead(place))
      .map(place => ({ place, isPassed: isPassed(place) }))
      .filter(
        ({ place, isPassed }) => isPassed || isAbout(place.roads, banner.icon!),
      )
      .sort(
        (a, b) =>
          Number(b.isPassed) - Number(a.isPassed) ||
          distance(end, a.place) - distance(end, b.place),
      );
    const road = `${banner.icon} ${heading}`;
    if (last?.road !== road || !isAway(last.city) || !isAhead(last.city)) {
      last = onSign && { road, city: onSign.place };
    }
    const city = last?.city ?? findNextCity(ahead, allCities.filter(isAway));
    if (city) {
      banner.toward = city.name;
    }
  }
}

function toPlainName(name: string): string {
  return name.toLowerCase().replaceAll('.', '');
}

function isAbout(signRoads: readonly string[], icon: string): boolean {
  // e.g., "ca_r99" to "ca99"
  const road = icon.replace(/_r?/, '');
  const number = /\d+/.exec(road)?.[0];
  return signRoads.some(r => r === road || r === number);
}

function findNextCity(
  points: readonly Position[],
  cities: readonly Place[],
): Place | undefined {
  for (const point of points) {
    const city = cities.find(c => distance(point, c) <= cityRadius);
    if (city) {
      return city;
    }
  }
  return undefined;
}

function toDirection(points: readonly Position[]): Position | undefined {
  const start = points[0];
  const end =
    points.find(p => distance(start, p) >= lookahead) ?? points.at(-1)!;
  const length = distance(start, end);
  return length === 0
    ? undefined
    : [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
}

/** Returns the cosine of the angle between `direction` and a place. */
function toAlignment(from: Position, to: Place, direction: Position): number {
  return (
    ((to.x - from[0]) * direction[0] + (to.y - from[1]) * direction[1]) /
    distance(from, to)
  );
}
