import type { RoadHeading } from '@truckermudgeon/map/road-icons';
import { describe, expect, it } from 'vitest';
import { BranchType } from '../../../constants';
import type { NonTerminalStepManeuver } from '../../../types';
import { addExitStreets, addNumberedRoads } from '../route-step-builder';

const step = (
  direction: BranchType,
  distanceMeters: number,
  road?: [icon: string, distanceMeters: number, heading?: RoadHeading],
  text?: string,
) => ({
  maneuver: {
    direction,
    lonLat: [0, 0],
    banner: text ? { text } : undefined,
  } as NonTerminalStepManeuver,
  distanceMeters,
  numberedRoad: road && {
    icon: road[0],
    distanceMeters: road[1],
    heading: road[2],
  },
});

const bannersFor = (...steps: ReturnType<typeof step>[]) => {
  addNumberedRoads(steps);
  return steps.map(s => s.maneuver.banner);
};

const i5 = { icon: 'is5', text: 'I-5' };

describe('addNumberedRoads', () => {
  it('labels ramps with the road they merge onto', () => {
    expect(
      bannersFor(
        step(BranchType.RIGHT, 300),
        step(BranchType.MERGE, 5000, ['is5', 20]),
      ),
    ).toEqual([i5, i5]);
  });

  it('labels turns onto numbered roads', () => {
    expect(bannersFor(step(BranchType.LEFT, 5000, ['is5', 10]))).toEqual([i5]);
  });

  it('includes headings', () => {
    expect(
      bannersFor(
        step(BranchType.SLIGHT_RIGHT, 300, undefined, 'Exit 86'),
        step(BranchType.MERGE, 5000, ['is5', 20, 'North']),
      ),
    ).toEqual([
      { icon: 'is5', text: 'Exit 86 to I-5 North' },
      { icon: 'is5', text: 'I-5 North' },
    ]);
  });

  it('keeps exit numbers and street names', () => {
    expect(
      bannersFor(
        step(BranchType.SLIGHT_RIGHT, 300, undefined, 'Exit 136A'),
        step(BranchType.MERGE, 5000, ['is5', 20]),
      ),
    ).toEqual([{ icon: 'is5', text: 'Exit 136A to I-5' }, i5]);
    expect(
      bannersFor(
        step(BranchType.RIGHT, 300, undefined, 'Portland Ave'),
        step(BranchType.SLIGHT_RIGHT, 5000, ['is5', 20]),
      ),
    ).toEqual([{ text: 'Portland Ave' }, i5]);
  });

  it('ignores roads that are after another turn, or far away', () => {
    expect(
      bannersFor(
        step(BranchType.RIGHT, 300),
        step(BranchType.LEFT, 5000, ['is5', 20]),
      ),
    ).toEqual([undefined, i5]);
    expect(bannersFor(step(BranchType.RIGHT, 9000, ['is5', 4000]))).toEqual([
      undefined,
    ]);
  });
});

describe('addExitStreets', () => {
  const towardFor = (...steps: ReturnType<typeof step>[]) => {
    addExitStreets(steps);
    return steps[0].maneuver.banner?.toward;
  };
  const exit = () => step(BranchType.SLIGHT_RIGHT, 300, undefined, 'Exit 7');

  it('uses the street at the end of the ramp', () => {
    expect(
      towardFor(
        exit(),
        step(BranchType.SLIGHT_LEFT, 50),
        step(BranchType.LEFT, 500, undefined, 'Portland Ave'),
      ),
    ).toBe('Portland Ave');
  });

  it('ignores streets after an unnamed turn, and names from signs', () => {
    const street = () => step(BranchType.LEFT, 500, undefined, 'Portland Ave');
    expect(
      towardFor(exit(), step(BranchType.LEFT, 50), street()),
    ).toBeUndefined();
    const named = exit();
    named.maneuver.banner!.toward = 'Tacoma';
    expect(towardFor(named, street())).toBe('Tacoma');
  });
});
