import type { Node } from '@truckermudgeon/map/types';
import { describe, expect, it } from 'vitest';
import type { AdjacencyList } from '../graph';
import { computeDegrees, normalizeGraph } from '../graph';
import { calculateLaneInfo } from '../lane-info';

describe('calculateLaneInfo', () => {
  it('numbers exits, ignoring shortcuts inside of the cycle', () => {
    // a square counterclockwise loop, 1 -> 2 -> 3 -> 4, with a shortcut from 1
    // to 3. 5 enters at 1; 6 and 7 exit from 2 and 4.
    const key = (n: number) => `${n}-forward`;
    const edges: [number, number][] = [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
      [1, 3],
      [5, 1],
      [2, 6],
      [4, 7],
    ];
    const adjacencyList: AdjacencyList = new Map();
    for (const [from, to] of edges) {
      const dests = adjacencyList.get(key(from)) ?? new Set();
      adjacencyList.set(key(from), dests.add(key(to)));
    }
    normalizeGraph(adjacencyList);

    const positions: [number, number][] = [
      [0, 10],
      [10, 0],
      [0, -10],
      [-10, 0],
      [0, 30],
      [30, 0],
      [-30, 0],
    ];
    const nodes = new Map(
      positions.map(([x, y], i) => {
        const uid = BigInt(i + 1);
        return [uid, { uid, x, y } as Node];
      }),
    );

    const { paths } = calculateLaneInfo([1, 2, 3, 4, 1].map(key), {
      tsMapData: { nodes } as never,
      adjacencyList,
      degrees: computeDegrees(adjacencyList),
    });

    expect([...paths.keys()]).toEqual([5n]);
    expect(
      [...paths.get(5n)!].map(([uid, { exitIndex }]) => [uid, exitIndex]),
    ).toEqual([
      [6n, 0],
      [7n, 1],
    ]);
  });
});
