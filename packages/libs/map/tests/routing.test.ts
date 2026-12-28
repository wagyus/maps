import { describe, expect, it } from 'vitest';
import type { Context } from '../routing';
import { findRoute, isRouteKey, routingModes } from '../routing';
import type { Neighbor } from '../types';

describe('isRouteKey', () => {
  it('returns true for valid route keys', () => {
    expect(
      isRouteKey('57457ae23e11a7f4-5f76e2647d050b31-forward-fastest-usa'),
    ).toBe(true);
  });

  it('returns false for invalid route keys', () => {
    expect(isRouteKey('')).toBe(false);
    expect(
      isRouteKey('57457ae23e11a7f4-5f76e2647d050b31-forward-fastest'),
    ).toBe(false);
    expect(isRouteKey('5f76e2647d050b31-forward-fastest-usa-blah')).toBe(false);
  });
});

describe('findRoute', () => {
  const to = (
    nodeUid: bigint,
    distance: number,
    noTrucks?: true,
  ): Neighbor => ({
    nodeUid,
    distance,
    duration: distance,
    direction: 'forward',
    dlcGuard: 0,
    noTrucks,
  });
  // 1 -> 4 is short through the park (2), and long around it (3).
  const context: Context = {
    map: 'usa',
    enabledDlcGuards: new Set([0]),
    nodeLUT: new Map([1n, 2n, 3n, 4n].map(uid => [uid, { x: 0, y: 0 }])),
    graph: new Map([
      [1n, { forward: [to(2n, 10, true), to(3n, 5000)], backward: [] }],
      [2n, { forward: [to(4n, 10, true)], backward: [] }],
      [3n, { forward: [to(4n, 5000)], backward: [] }],
      [4n, { forward: [], backward: [] }],
    ]),
  };

  it.each([...routingModes])('avoids no-truck edges (%s)', mode => {
    const route = findRoute(1n, 4n, 'forward', mode, context);
    expect(route.success && route.route.map(n => n.nodeUid)).toEqual([
      1n,
      3n,
      4n,
    ]);
  });

  it('uses no-truck edges when there is no other way', () => {
    const route = findRoute(1n, 2n, 'forward', 'fastest', context);
    expect(route.success && route.route.map(n => n.nodeUid)).toEqual([1n, 2n]);
  });
});
