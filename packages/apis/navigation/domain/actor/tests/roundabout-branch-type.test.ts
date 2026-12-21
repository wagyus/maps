import { describe, expect, it } from 'vitest';
import { BranchType } from '../../../constants';
import { toRoundaboutBranchType } from '../route-step-builder';

describe('toRoundaboutBranchType', () => {
  it.each([
    [79, BranchType.ROUND_R],
    [-8, BranchType.ROUND_T],
    [-101, BranchType.ROUND_L],
    [-180, BranchType.ROUND_B],
    // turning around, with the exit past the entrance
    [-192, BranchType.ROUND_B],
    [-217, BranchType.ROUND_B],
  ])('converts %d degrees', (degrees, expected) => {
    expect(toRoundaboutBranchType((degrees * Math.PI) / 180)).toBe(expected);
  });
});
