import type { Position } from '@truckermudgeon/base/geom';
import { distance } from '@truckermudgeon/base/geom';
import { describe, expect, it } from 'vitest';
import { smoothStepGeometries } from '../smooth-geometry';

const sharpestTurn = (line: Position[]) => {
  let sharpest = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const [a, b, c] = line.slice(i - 1, i + 2);
    const turn =
      Math.atan2(c[1] - b[1], c[0] - b[0]) -
      Math.atan2(b[1] - a[1], b[0] - a[0]);
    sharpest = Math.max(sharpest, Math.abs(turn) * (180 / Math.PI));
  }
  return sharpest;
};

describe('smoothStepGeometries', () => {
  it('smooths sideways jumps across steps', () => {
    const steps = [
      {
        geometry: [
          [0, 0],
          [50, 0],
          [53, 2],
        ] as Position[],
      },
      {
        geometry: [
          [53, 2],
          [90, 2],
          [93, 0],
          [150, 0],
        ] as Position[],
      },
    ];
    smoothStepGeometries(steps);

    expect(distance(steps[0].geometry[0], [0, 0])).toBeLessThan(0.01);
    expect(steps[1].geometry.at(-1)![0]).toBeCloseTo(150);
    expect(steps[1].geometry.at(-1)![1]).toBeCloseTo(0);
    expect(steps[0].geometry.at(-1)).toEqual(steps[1].geometry[0]);
    expect(
      sharpestTurn(steps.flatMap(s => s.geometry.slice(0, -1))),
    ).toBeLessThan(12);
  });

  it('keeps straight lines and the end of arrows', () => {
    const step = {
      geometry: [
        [0, 0],
        [20, 0],
        [40, 0],
        [200, 0],
      ] as Position[],
      arrowPoints: 3,
    };
    smoothStepGeometries([step]);

    expect(step.arrowPoints).toBe(2);
    expect(step.geometry).toHaveLength(3);
    expect(distance(step.geometry[1], [40, 0])).toBeLessThan(0.01);
  });

  it('ignores steps without a length', () => {
    const step = {
      geometry: [
        [5, 5],
        [5, 5],
        [5, 5],
      ] as Position[],
    };
    smoothStepGeometries([step]);
    expect(step.geometry).toHaveLength(3);
  });
});
