import { describe, expect, it } from 'vitest';
import { BranchType } from '../../../constants';
import { isStraightAhead } from '../route-step-builder';

/** A lane to take. */
const go = (...others: BranchType[]) => ({
  branches: [BranchType.THROUGH, ...others],
  activeBranch: BranchType.THROUGH,
});
/** A lane that goes elsewhere. */
const off = (...branches: BranchType[]) => ({ branches });

describe('isStraightAhead', () => {
  it.each([
    ['past a left turn lane', [off(BranchType.LEFT), go(), go()]],
    ['in the rightmost lane', [off(BranchType.LEFT), go(BranchType.RIGHT)]],
    ['in the middle lane', [off(BranchType.LEFT), go(), off(BranchType.RIGHT)]],
    ['past an exit lane', [go(), go(), off(BranchType.SLIGHT_RIGHT)]],
  ])('is true %s', (_, lanes) => {
    expect(
      isStraightAhead({ direction: BranchType.THROUGH, laneHint: { lanes } }),
    ).toBe(true);
  });

  it.each([
    ['only the leftmost lane continues', [go(), off(BranchType.RIGHT)]],
    [
      'several lanes veer right',
      [go(), go(), off(BranchType.SLIGHT_RIGHT), off(BranchType.SLIGHT_RIGHT)],
    ],
    [
      'several lanes veer left',
      [off(BranchType.SLIGHT_LEFT), off(BranchType.SLIGHT_LEFT), go(), go()],
    ],
    ['other lanes also go straight', [off(BranchType.THROUGH), go(), go()]],
  ])('is false when %s', (_, lanes) => {
    expect(
      isStraightAhead({ direction: BranchType.THROUGH, laneHint: { lanes } }),
    ).toBe(false);
  });

  it('is false for turns', () => {
    const lanes = [
      off(BranchType.THROUGH),
      { branches: [BranchType.RIGHT], activeBranch: BranchType.RIGHT },
    ];
    expect(
      isStraightAhead({ direction: BranchType.RIGHT, laneHint: { lanes } }),
    ).toBe(false);
  });
});
