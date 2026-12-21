import { toRadians } from '@truckermudgeon/base/geom';
import { describe, expect, it } from 'vitest';
import { BranchType } from '../../../constants';
import { toLaneHint } from '../route-step-builder';

// [target node index, exit angle in degrees]
const lane = (...branches: [number, number][]) => ({
  branches: branches.map(([targetNodeIndex, degrees]) => ({
    targetNodeIndex,
    angle: toRadians(degrees),
  })),
});
const activeBranches = (...args: Parameters<typeof toLaneHint>) =>
  toLaneHint(...args)?.lanes.map(l => l.activeBranch);

describe('toLaneHint', () => {
  it('returns no hint for a single lane', () => {
    expect(
      toLaneHint([lane([1, 0], [2, 20])], 2, BranchType.SLIGHT_RIGHT),
    ).toBeUndefined();
  });

  it('marks only the exit lane of an ordinary exit', () => {
    const lanes = [lane([1, 0]), lane([1, 0], [2, 20])];
    expect(toLaneHint(lanes, 2, BranchType.SLIGHT_RIGHT)).toEqual({
      lanes: [
        { branches: [BranchType.THROUGH], activeBranch: undefined },
        {
          branches: [BranchType.THROUGH, BranchType.SLIGHT_RIGHT],
          activeBranch: BranchType.SLIGHT_RIGHT,
        },
      ],
    });
  });

  // ATS prefab ok_3a002, e.g., exit 20 near East St. Louis.
  describe('when a through lane bends the same way as the exit', () => {
    const lanes = [lane([3, 3.8]), lane([3, 0]), lane([2, 27.8], [3, -2.7])];

    it('does not mark the through lane for the exit', () => {
      expect(activeBranches(lanes, 2, BranchType.SLIGHT_RIGHT)).toEqual([
        undefined,
        undefined,
        BranchType.SLIGHT_RIGHT,
      ]);
    });

    it('marks every lane that continues through', () => {
      expect(activeBranches(lanes, 3, BranchType.SLIGHT_LEFT)).toEqual([
        BranchType.SLIGHT_RIGHT,
        BranchType.THROUGH,
        BranchType.SLIGHT_LEFT,
      ]);
    });
  });

  // ATS prefab 2o05y, e.g., exit 76B near Las Vegas.
  it('does not mark a lane that bends like the exit but goes elsewhere', () => {
    const lanes = [
      lane([3, -3]),
      lane([0, -20.8]),
      lane([0, 0]),
      lane([0, 0]),
      lane([3, -26.7]),
    ];
    expect(activeBranches(lanes, 3, BranchType.SLIGHT_LEFT)).toEqual([
      BranchType.SLIGHT_LEFT,
      undefined,
      undefined,
      undefined,
      BranchType.SLIGHT_LEFT,
    ]);
  });
});
