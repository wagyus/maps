import { describe, expect, it } from 'vitest';
import { ItemType } from '../constants';
import type { RoadAxis } from '../road-axes';
import { calculateNumberedRoads, calculateStraightPairs } from '../road-icons';
import type { Node, Prefab, PrefabDescription, Road } from '../types';

const curve = (
  [startX, startY]: [number, number],
  [endX, endY]: [number, number],
  endRotation = 0,
) => ({
  start: { x: startX, y: startY, rotation: 0 },
  end: { x: endX, y: endY, rotation: endRotation },
  nextLines: [],
  prevLines: [],
});

// a two-lane highway going right, with an exit ramp.
//   node 0: highway in, node 1: highway out, node 2: ramp out
const exitDesc = {
  nodes: [
    { x: 0, y: 0, inputLanes: [0, 1, 2], outputLanes: [] },
    { x: 50, y: 0, inputLanes: [], outputLanes: [0, 1] },
    { x: 50, y: 15, inputLanes: [], outputLanes: [2] },
  ],
  navCurves: [
    curve([0, 0], [50, 0]),
    curve([0, 4], [50, 4]),
    curve([0, 4], [50, 15], 0.4),
  ],
} as unknown as PrefabDescription;

describe('calculateStraightPairs', () => {
  it('follows the highway instead of the ramp', () => {
    expect(calculateStraightPairs(exitDesc)).toEqual([[0, 1]]);
  });
});

describe('calculateNumberedRoads', () => {
  const nodes = new Map(
    [
      [1n, 0, 0],
      [2n, 100, 0],
      [3n, 150, 0],
      [4n, 250, 0],
      [5n, 150, 15],
      [6n, 250, 60],
    ].map(([uid, x, y]) => [
      uid as bigint,
      { uid, x, y, rotation: 0 } as unknown as Node,
    ]),
  );
  const road = (uid: bigint, startNodeUid: bigint, endNodeUid: bigint) =>
    ({
      uid,
      type: ItemType.Road,
      startNodeUid,
      endNodeUid,
      length: 100,
    }) as Road;
  const roads = new Map(
    [road(10n, 1n, 2n), road(11n, 3n, 4n), road(12n, 5n, 6n)].map(r => [
      r.uid,
      r,
    ]),
  );
  const tsMapData = {
    nodes,
    roads,
    prefabs: new Map([
      [
        20n,
        {
          uid: 20n,
          token: 'exit',
          nodeUids: [2n, 3n, 5n],
          originNodeIndex: 0,
        } as unknown as Prefab,
      ],
    ]),
    prefabDescriptions: new Map([['exit', exitDesc]]),
  };
  const calculate = (
    shield: { x: number; y: number },
    axis: RoadAxis = 'east-west',
  ) =>
    calculateNumberedRoads(
      tsMapData,
      [{ ...shield, icon: 'us20' }],
      new Map([['us20', axis]]),
      () => [...roads.values()],
    );

  it('follows a road in both directions, but not onto ramps', () => {
    const highway = new Map([
      [10n, { icon: 'us20', heading: 'East' }],
      [11n, { icon: 'us20', heading: 'East' }],
    ]);
    expect(calculate({ x: 50, y: 5 })).toEqual(highway);
    expect(calculate({ x: 240, y: -5 })).toEqual(highway);
  });

  it('leaves out headings when traveling across the axis', () => {
    expect(calculate({ x: 50, y: 5 }, 'north-south').get(10n)).toEqual({
      icon: 'us20',
    });
  });

  it('ignores shields that are far from any road', () => {
    expect(calculate({ x: 50, y: 40 })).toEqual(new Map());
  });
});
