import { ItemType } from '@truckermudgeon/map/constants';
import type { Neighbor, Node, Trigger } from '@truckermudgeon/map/types';
import { describe, expect, it } from 'vitest';
import { markNoTrucks, toNoTruckGates } from '../truck-restrictions';

describe('truck restrictions', () => {
  // a gate that covers x 40..60, y -10..10
  const corners = [
    aNode(1n, 40, -10),
    aNode(2n, 60, -10),
    aNode(3n, 60, 10),
    aNode(4n, 40, 10),
  ];
  const west = aNode(10n, 0, 0);
  const inGate = aNode(11n, 50, 0);
  const east = aNode(12n, 100, 0);
  const north = aNode(13n, 0, 100);
  const nodes = new Map(
    [...corners, west, inGate, east, north].map(n => [n.uid, n]),
  );
  const cornerUids = corners.map(n => n.uid);
  const gates = toNoTruckGates([aTrigger('park_check', cornerUids)], nodes);
  const mark = (origin: Node, dest: Node) =>
    markNoTrucks(origin, 'forward', [aNeighbor(dest.uid)], gates, nodes)[0]
      .noTrucks;

  it('only makes gates out of park checks', () => {
    expect(gates).toEqual([corners]);
    expect(
      toNoTruckGates([aTrigger('park_toll', cornerUids)], nodes),
    ).toHaveLength(0);
  });

  it('marks edges that go through, into, or out of a gate', () => {
    expect(mark(west, east)).toBe(true);
    expect(mark(west, inGate)).toBe(true);
    expect(mark(inGate, east)).toBe(true);
  });

  it('leaves other edges alone', () => {
    expect(mark(west, north)).toBeUndefined();
  });

  it('marks edges on car-only roads, in the car-only direction', () => {
    const split: Node = { ...west, forwardNoTrucks: true };
    const neighbors = [aNeighbor(north.uid)];
    expect(
      markNoTrucks(split, 'forward', neighbors, gates, nodes)[0].noTrucks,
    ).toBe(true);
    expect(
      markNoTrucks(split, 'backward', neighbors, gates, nodes)[0].noTrucks,
    ).toBeUndefined();
  });
});

function aNode(uid: bigint, x: number, y: number): Node {
  return {
    uid,
    x,
    y,
    z: 0,
    rotation: 0,
    rotationQuat: [0, 0, 0, 0],
    forwardItemUid: 0n,
    backwardItemUid: 0n,
    forwardCountryId: 0,
    backwardCountryId: 0,
  };
}

function aNeighbor(nodeUid: bigint): Neighbor {
  return {
    nodeUid,
    distance: 1,
    duration: 1,
    direction: 'forward',
    dlcGuard: 0,
  };
}

function aTrigger(action: string, nodeUids: bigint[]): Trigger {
  return {
    uid: 99n,
    type: ItemType.Trigger,
    x: 0,
    y: 0,
    dlcGuard: 0,
    actions: [[action, []]],
    nodeUids,
  };
}
