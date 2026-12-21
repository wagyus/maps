import { assertExists } from '@truckermudgeon/base/assert';
import type { Position } from '@truckermudgeon/base/geom';
import { distance, toSplinePoints } from '@truckermudgeon/base/geom';
import TinyQueue from 'tinyqueue';
import { calculateLaneInfo } from './prefabs';
import type { RoadAxis } from './road-axes';
import type { Node, Prefab, PrefabDescription, Road } from './types';

export type RoadHeading = 'North' | 'South' | 'East' | 'West';

export interface NumberedRoad {
  /** The name of the road's shield icon, e.g., "is5". */
  icon: string;
  /**
   * The signed direction of travel from the road's start node to its end node,
   * if it's clear.
   */
  heading?: RoadHeading;
}

interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** How far a shield can be from the center of its road, in game meters. */
const shieldRadius = 25;
/** How far to follow a road from a shield, in game meters. */
const maxFollowDistance = 12_000;
/** How far to look along a road, both ways, to tell its heading. */
const headingDistance = 3000;
/** Roads that bend more than this at a prefab don't continue through it. */
const maxStraightAngle = (35 * Math.PI) / 180;

/**
 * Returns the shield icons and headings of numbered roads, by road uid.
 *
 * Shields are only placed on some of the road items that make up a road, so
 * they're followed in both directions, straight through any junctions. Where
 * numbered roads overlap, the closest shield is used.
 */
export function calculateNumberedRoads(
  tsMapData: {
    nodes: ReadonlyMap<bigint, Node>;
    roads: ReadonlyMap<bigint, Road>;
    prefabs: ReadonlyMap<bigint, Prefab>;
    prefabDescriptions: ReadonlyMap<string, PrefabDescription>;
  },
  shields: Iterable<{ x: number; y: number; icon: string }>,
  axes: ReadonlyMap<string, RoadAxis>,
  /** Returns the roads whose bounding boxes overlap the given one. */
  searchRoads: (bbox: BBox) => Road[],
): Map<bigint, NumberedRoad> {
  const { nodes, roads } = tsMapData;

  const distanceToRoad = (road: Road, point: Position) => {
    const [start, end] = [road.startNodeUid, road.endNodeUid].map(uid => {
      const { x, y, rotation } = assertExists(nodes.get(uid));
      return { position: [x, y] as Position, rotation };
    });
    const points = toSplinePoints(start, end);
    return Math.min(
      ...points.slice(1).map((p, i) => distanceToLine(point, points[i], p)),
    );
  };

  const queue = new TinyQueue<{ road: Road; icon: string; distance: number }>(
    [],
    (a, b) => a.distance - b.distance,
  );
  for (const { x, y, icon } of shields) {
    const nearby = searchRoads({
      minX: x - shieldRadius,
      minY: y - shieldRadius,
      maxX: x + shieldRadius,
      maxY: y + shieldRadius,
    })
      .map(road => ({ road, distance: distanceToRoad(road, [x, y]) }))
      .filter(r => r.distance <= shieldRadius);
    const closest = Math.min(...nearby.map(r => r.distance));
    for (const { road, distance } of nearby) {
      // shields can be between two roads that are the halves of a divided one.
      if (distance <= closest + 6) {
        queue.push({ road, icon, distance: 0 });
      }
    }
  }

  const roadsByNode = new Map<bigint, Road[]>();
  for (const road of roads.values()) {
    for (const nodeUid of [road.startNodeUid, road.endNodeUid]) {
      const nodeRoads = roadsByNode.get(nodeUid);
      if (nodeRoads) {
        nodeRoads.push(road);
      } else {
        roadsByNode.set(nodeUid, [road]);
      }
    }
  }
  const continuations = calculateContinuations(tsMapData);

  /** Returns the roads straight ahead of a node, and their nearest node. */
  const getRoadsAt = (nodeUid: bigint) =>
    [nodeUid, ...(continuations.get(nodeUid) ?? [])].flatMap(uid =>
      (roadsByNode.get(uid) ?? []).map(road => ({ road, nodeUid: uid })),
    );

  const icons = new Map<bigint, string>();
  let next;
  while ((next = queue.pop())) {
    const { road, icon, distance } = next;
    if (icons.has(road.uid)) {
      continue;
    }
    icons.set(road.uid, icon);
    for (const nodeUid of [road.startNodeUid, road.endNodeUid]) {
      for (const { road: nextRoad } of getRoadsAt(nodeUid)) {
        const nextDistance = distance + nextRoad.length;
        if (!icons.has(nextRoad.uid) && nextDistance <= maxFollowDistance) {
          queue.push({ road: nextRoad, icon, distance: nextDistance });
        }
      }
    }
  }

  /** Follows a numbered road past one of its nodes. */
  const follow = (road: Road, nodeUid: bigint): Node => {
    const icon = icons.get(road.uid);
    const seen = new Set([road.uid]);
    let distance = 0;
    while (distance < headingDistance) {
      const next = getRoadsAt(nodeUid).find(
        r => !seen.has(r.road.uid) && icons.get(r.road.uid) === icon,
      );
      if (!next) {
        break;
      }
      seen.add(next.road.uid);
      distance += next.road.length;
      nodeUid =
        next.road.startNodeUid === next.nodeUid
          ? next.road.endNodeUid
          : next.road.startNodeUid;
    }
    return assertExists(nodes.get(nodeUid));
  };

  return new Map(
    icons.entries().map(([uid, icon]) => {
      const axis = axes.get(icon);
      const road = assertExists(roads.get(uid));
      const heading =
        axis &&
        toHeading(
          follow(road, road.startNodeUid),
          follow(road, road.endNodeUid),
          axis,
        );
      return [uid, { icon, heading }];
    }),
  );
}

/** Returns undefined if traveling mostly across the axis. */
function toHeading(
  start: { x: number; y: number },
  end: { x: number; y: number },
  axis: RoadAxis,
): RoadHeading | undefined {
  const [dx, dy] = [end.x - start.x, end.y - start.y];
  // game coordinates increase toward the south and east.
  const along = axis === 'north-south' ? dy : dx;
  if (Math.abs(along) <= 0.25 * Math.hypot(dx, dy)) {
    return undefined;
  }
  return axis === 'north-south'
    ? along > 0
      ? 'South'
      : 'North'
    : along > 0
      ? 'East'
      : 'West';
}

export function toOppositeHeading(heading: RoadHeading): RoadHeading {
  return (
    { North: 'South', South: 'North', East: 'West', West: 'East' } as const
  )[heading];
}

/** Returns the prefab nodes that are straight ahead of each other. */
function calculateContinuations({
  prefabs,
  prefabDescriptions,
}: {
  prefabs: ReadonlyMap<bigint, Prefab>;
  prefabDescriptions: ReadonlyMap<string, PrefabDescription>;
}): Map<bigint, Set<bigint>> {
  const continuations = new Map<bigint, Set<bigint>>();
  const add = (from: bigint, to: bigint) => {
    const uids = continuations.get(from);
    if (uids) {
      uids.add(to);
    } else {
      continuations.set(from, new Set([to]));
    }
  };

  const pairsByToken = new Map<string, [number, number][]>();
  for (const prefab of prefabs.values()) {
    let pairs = pairsByToken.get(prefab.token);
    if (!pairs) {
      pairs = calculateStraightPairs(
        assertExists(prefabDescriptions.get(prefab.token)),
      );
      pairsByToken.set(prefab.token, pairs);
    }
    const { nodeUids, originNodeIndex } = prefab;
    const toUid = (index: number) =>
      nodeUids[(index - originNodeIndex + nodeUids.length) % nodeUids.length];
    for (const [a, b] of pairs) {
      add(toUid(a), toUid(b));
      add(toUid(b), toUid(a));
    }
  }
  return continuations;
}

/**
 * Returns the pairs of node indices that a road goes straight through. Of the
 * ways out of a node, the main road is the one with the most lanes, then the
 * straightest one; the same goes for the ways into a node. That way, ramps
 * aren't mistaken for the highway they leave or join.
 */
export function calculateStraightPairs(
  prefabDesc: PrefabDescription,
): [number, number][] {
  interface Path {
    from: number;
    to: number;
    lanes: number;
    angle: number;
  }
  const isBetter = (a: Path, b: Path | undefined) =>
    b == null ||
    a.lanes > b.lanes ||
    (a.lanes === b.lanes && a.angle < b.angle);

  const bestFrom = new Map<number, Path>();
  for (const [from, lanes] of calculateLaneInfo(prefabDesc)) {
    const paths = new Map<number, Path>();
    for (const { targetNodeIndex: to, angle } of lanes.flatMap(
      l => l.branches,
    )) {
      const path = paths.get(to) ?? { from, to, lanes: 0, angle: Infinity };
      path.lanes++;
      path.angle = Math.min(path.angle, Math.abs(angle));
      paths.set(to, path);
    }
    for (const path of paths.values()) {
      if (path.angle < maxStraightAngle && isBetter(path, bestFrom.get(from))) {
        bestFrom.set(from, path);
      }
    }
  }

  const bestTo = new Map<number, Path>();
  for (const path of bestFrom.values()) {
    if (isBetter(path, bestTo.get(path.to))) {
      bestTo.set(path.to, path);
    }
  }
  return [...bestTo.values()].map(({ from, to }) => [from, to]);
}

function distanceToLine(p: Position, a: Position, b: Position): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared;
  const clamped = Math.max(0, Math.min(1, t));
  return distance(p, [a[0] + clamped * dx, a[1] + clamped * dy]);
}
