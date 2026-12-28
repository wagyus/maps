import type { Direction } from '@truckermudgeon/map/routing';
import type { Neighbor, Node, Trigger } from '@truckermudgeon/map/types';

/**
 * The action of the triggers at the entrances of national parks that tell truck
 * drivers to turn around ("Commercial trucking is prohibited in this area...").
 */
const parkCheckAction = 'park_check';

type Point = Pick<Node, 'x' | 'y'>;
export type Gate = readonly Point[];

/** Returns the outlines of the places that trucks get turned around at. */
export function toNoTruckGates(
  triggers: Iterable<Trigger>,
  nodes: ReadonlyMap<bigint, Node>,
): Gate[] {
  const gates: Gate[] = [];
  for (const trigger of triggers) {
    if (!trigger.actions.some(([action]) => action === parkCheckAction)) {
      continue;
    }
    const outline = trigger.nodeUids
      .map(uid => nodes.get(uid))
      .filter(node => node != null);
    if (outline.length >= 3) {
      gates.push(outline);
    }
  }
  return gates;
}

/**
 * Marks the `neighbors` that trucks aren't allowed to travel to, when leaving
 * `origin` in the given direction.
 */
export function markNoTrucks(
  origin: Node,
  direction: Direction,
  neighbors: Neighbor[],
  gates: readonly Gate[],
  nodes: ReadonlyMap<bigint, Node>,
): Neighbor[] {
  const isCarOnly =
    direction === 'forward' ? origin.forwardNoTrucks : origin.backwardNoTrucks;
  return neighbors.map(neighbor => {
    const dest = nodes.get(neighbor.nodeUid);
    const noTrucks =
      isCarOnly ??
      (dest != null && gates.some(gate => crosses(origin, dest, gate)));
    return noTrucks ? { ...neighbor, noTrucks: true } : neighbor;
  });
}

/** Returns true if any part of the line from `a` to `b` is within `polygon`. */
function crosses(a: Point, b: Point, polygon: Gate): boolean {
  return (
    isInside(a, polygon) ||
    polygon.some((p, i) =>
      segmentsIntersect(a, b, p, polygon[(i + 1) % polygon.length]),
    )
  );
}

function isInside(point: Point, polygon: Gate): boolean {
  const { x, y } = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const { x: xi, y: yi } = polygon[i];
    const { x: xj, y: yj } = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

/** Returns which side of the line from `a` to `b` the point `p` is on. */
function side(a: Point, b: Point, p: Point): number {
  return Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
}
