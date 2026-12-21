import type { Position } from '@truckermudgeon/base/geom';
import { describe, expect, it } from 'vitest';
import {
  calculateHeightMap,
  drawRelief,
  fillGaps,
  roundCorners,
  traceContours,
} from '../relief';

describe('fillGaps', () => {
  it('keeps known values and estimates the rest from them', () => {
    const values = new Float32Array(64);
    const weights = new Float32Array(64);
    [values[0], weights[0]] = [10, 1];
    [values[7], weights[7]] = [20, 1];
    const filled = fillGaps({ width: 8, height: 8, values }, weights);
    expect(filled[0]).toBe(10);
    expect(filled[7]).toBe(20);
    expect(Math.min(...filled)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...filled)).toBeLessThanOrEqual(20);
    expect(filled[1]).toBeLessThan(filled[6]);
  });
});

describe('drawRelief', () => {
  const size = 101;
  // points every 0.1 degrees, with the height given by `toHeight`.
  const draw = (toHeight: (x: number, y: number) => number) => {
    const points: [number, number, number][] = [];
    for (let x = 0; x < 100; x++) {
      for (let y = 0; y < 100; y++) {
        points.push([x, y, toHeight(x, y)]);
      }
    }
    const heightMap = calculateHeightMap(points, {
      toLonLat: ([x, y]): Position => [x / 10 + 0.05, 5 - y / 10 - 0.05],
      extent: [0, -5, 10, 5],
      width: size,
    });
    const { width, height } = heightMap;
    const data = drawRelief(heightMap);
    /** [gray, alpha] */
    return (x: number, y: number) => {
      const i = (Math.round(y * height) * width + Math.round(x * width)) * 4;
      return [data[i], data[i + 3]];
    };
  };

  it('is transparent where the land is flat', () => {
    expect(draw(() => 50)(0.5, 0.5)[1]).toBe(0);
  });

  it('lights slopes that face the top left, and darkens the others', () => {
    // a ridge from top to bottom, down the middle.
    const at = draw(x => 5000 - Math.abs(x - 50) * 100);
    expect(at(0.25, 0.5)[0]).toBe(255);
    expect(at(0.25, 0.5)[1]).toBeGreaterThan(0);
    expect(at(0.75, 0.5)[0]).toBe(0);
    expect(at(0.75, 0.5)[1]).toBeGreaterThan(0);
  });
});

describe('traceContours', () => {
  const trace = (toHeight: (x: number, y: number) => number, level: number) =>
    traceContours(
      {
        width: 20,
        height: 20,
        values: Float32Array.from({ length: 400 }, (_, i) =>
          toHeight(i % 20, Math.floor(i / 20)),
        ),
        certainty: new Float32Array(400).fill(1),
      },
      level,
    );

  it('draws a line across a slope', () => {
    const [line, ...others] = trace(x => x, 4.5);
    expect(others).toEqual([]);
    expect(line).toHaveLength(20);
    // half a cell further, since heights are at the centers of cells.
    expect(new Set(line.map(p => p[0]))).toEqual(new Set([5]));
  });

  it('draws a closed loop around a hill', () => {
    const [line, ...others] = trace(
      (x, y) => 10 - Math.hypot(x - 10, y - 10),
      5,
    );
    expect(others).toEqual([]);
    expect(line[0]).toEqual(line.at(-1));
    for (const [x, y] of line) {
      expect(Math.hypot(x - 10.5, y - 10.5)).toBeCloseTo(5, 0);
    }
  });

  it('draws nothing where the land is flat', () => {
    expect(trace(() => 5, 7)).toEqual([]);
  });
});

describe('roundCorners', () => {
  it('cuts corners off, and keeps the ends', () => {
    expect(
      roundCorners([
        [0, 0],
        [4, 0],
        [4, 4],
      ]),
    ).toEqual([
      [0, 0],
      [1, 0],
      [3, 0],
      [4, 1],
      [4, 3],
      [4, 4],
    ]);
  });
});
