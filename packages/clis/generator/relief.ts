import type { Extent, Position } from '@truckermudgeon/base/geom';

export interface Grid {
  width: number;
  height: number;
  values: Float32Array;
}

/** How much steeper to make slopes look. */
const exaggeration = 6;
/** How far to smooth heights, in cells. Hides embankments along roads. */
const heightBlur = 1.5;
/** How far from known heights to fade out, in cells. */
const fadeBlur = 11;

const fromMercatorY = (y: number) =>
  (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;

/** The average real-world meters per game meter. */
const gameScale = 19.5;
const earthCircumference = 40_075_017;

const toMercatorY = (lat: number) =>
  (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;

export interface HeightMap extends Grid {
  /** How well known the values are. [0, 1] */
  certainty: Float32Array;
  /** Converts a position in the grid to degrees. */
  toLonLat: (p: Position) => Position;
  /** Returns the game meters that a cell in the given row covers. */
  toCellMeters: (row: number) => number;
}

/** Calculates smooth heights in the Web Mercator projection. */
export function calculateHeightMap(
  points: Iterable<readonly [number, number, number]>,
  options: {
    toLonLat: (p: Position) => Position;
    extent: Extent;
    width: number;
  },
): HeightMap {
  const { toLonLat, extent, width } = options;
  const [minLon, minLat, maxLon, maxLat] = extent;
  const cellsPerDegree = width / (maxLon - minLon);
  const top = toMercatorY(maxLat);
  const height = Math.round((top - toMercatorY(minLat)) * cellsPerDegree);

  const sums = new Float32Array(width * height);
  const counts = new Float32Array(width * height);
  for (const [x, y, z] of points) {
    const [lon, lat] = toLonLat([x, y]);
    const column = Math.floor((lon - minLon) * cellsPerDegree);
    const row = Math.floor((top - toMercatorY(lat)) * cellsPerDegree);
    if (column < 0 || column >= width || row < 0 || row >= height) {
      continue;
    }
    sums[row * width + column] += z;
    counts[row * width + column]++;
  }
  const known = counts.map(count => (count > 0 ? 1 : 0));
  const values = sums.map((sum, i) => (counts[i] ? sum / counts[i] : 0));
  return {
    width,
    height,
    values: blur(
      { width, height, values: fillGaps({ width, height, values }, known) },
      heightBlur,
    ),
    certainty: blur({ width, height, values: known }, fadeBlur).map(n =>
      Math.min(1, n * 12),
    ),
    toLonLat: ([x, y]) => [
      minLon + x / cellsPerDegree,
      fromMercatorY(top - y / cellsPerDegree),
    ],
    // the distance that a cell covers shrinks toward the poles.
    toCellMeters: row =>
      earthCircumference /
      360 /
      cellsPerDegree /
      Math.cosh(((top - row / cellsPerDegree) * Math.PI) / 180) /
      gameScale,
  };
}

/**
 * Draws shaded relief as shadows and highlights on a transparent background.
 * It's transparent where the land is flat, and far away from known heights.
 */
export function drawRelief(heightMap: HeightMap): Uint8Array {
  const { width, height, values: heights, certainty } = heightMap;
  const data = new Uint8Array(width * height * 4);
  const flatShade = Math.SQRT1_2;
  for (let row = 0; row < height; row++) {
    const toSlope = exaggeration / (2 * heightMap.toCellMeters(row));
    const up = Math.max(0, row - 1) * width;
    const down = Math.min(height - 1, row + 1) * width;
    for (let column = 0; column < width; column++) {
      const i = row * width + column;
      const left = row * width + Math.max(0, column - 1);
      const right = row * width + Math.min(width - 1, column + 1);
      const dx = (heights[right] - heights[left]) * toSlope;
      const dy = (heights[down + column] - heights[up + column]) * toSlope;
      // lit from the top left, halfway up the sky.
      const shade =
        (dx / 2 + dy / 2 + Math.SQRT1_2) / Math.hypot(dx, dy, 1) - flatShade;
      // use few levels, since that makes for much smaller files.
      const alpha =
        Math.round(Math.min(1, Math.abs(shade) * certainty[i]) * 63) * 4;
      data.fill(shade > 0 ? 255 : 0, i * 4, i * 4 + 3);
      data[i * 4 + 3] = alpha;
    }
  }
  return data;
}

/**
 * Returns the lines along which the land is `level` high, as grid positions.
 * Leaves out places that are far away from known heights.
 */
export function traceContours(
  heightMap: Pick<HeightMap, 'width' | 'height' | 'values' | 'certainty'>,
  level: number,
): Position[][] {
  const { width, height, values, certainty } = heightMap;
  // lines cross the edges between neighboring cells. an edge is identified by
  // its first cell, and by whether it goes right (0) or down (1).
  const neighbors = new Map<number, number[]>();
  const connect = (a: number, b: number) => {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const existing = neighbors.get(from);
      if (existing) {
        existing.push(to);
      } else {
        neighbors.set(from, [to]);
      }
    }
  };
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      if (certainty[i] < 0.5) {
        continue;
      }
      const [a, b, c, d] = [i, i + 1, i + width + 1, i + width].map(
        cell => values[cell] >= level,
      );
      // clockwise from the top edge.
      const crossings = [
        ...(a !== b ? [i * 2] : []),
        ...(b !== c ? [(i + 1) * 2 + 1] : []),
        ...(c !== d ? [(i + width) * 2] : []),
        ...(d !== a ? [i * 2 + 1] : []),
      ];
      for (let k = 0; k < crossings.length; k += 2) {
        connect(crossings[k], crossings[k + 1]);
      }
    }
  }

  const toPosition = (edge: number): Position => {
    const cell = edge >> 1;
    const isDown = edge % 2 === 1;
    const next = values[cell + (isDown ? width : 1)];
    const t = (level - values[cell]) / (next - values[cell]);
    // values are at the centers of cells.
    const x = (cell % width) + 0.5;
    const y = Math.floor(cell / width) + 0.5;
    return isDown ? [x, y + t] : [x + t, y];
  };

  const lines: Position[][] = [];
  const seen = new Set<number>();
  const follow = (start: number) => {
    const line: Position[] = [];
    let edge: number | undefined = start;
    let last = start;
    while (edge != null) {
      seen.add(edge);
      line.push(toPosition(edge));
      last = edge;
      edge = neighbors.get(edge)!.find(n => !seen.has(n));
    }
    if (line.length > 2 && neighbors.get(last)!.includes(start)) {
      line.push(line[0]);
    }
    if (line.length > 1) {
      lines.push(line);
    }
  };
  // start with the lines that have ends; the rest are loops.
  for (const [edge, { length }] of neighbors) {
    if (length === 1 && !seen.has(edge)) {
      follow(edge);
    }
  }
  for (const edge of neighbors.keys()) {
    if (!seen.has(edge)) {
      follow(edge);
    }
  }
  return lines;
}

/** Rounds a line's corners, by cutting them off. Keeps both ends in place. */
export function roundCorners(line: readonly Position[]): Position[] {
  const between = (a: Position, b: Position, t: number): Position => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  return [
    line[0],
    ...line
      .slice(1)
      .flatMap((p, i) => [
        between(line[i], p, 0.25),
        between(line[i], p, 0.75),
      ]),
    line.at(-1)!,
  ];
}

/**
 * Estimates unknown values from the known ones around them, by averaging them
 * at ever lower resolutions.
 */
export function fillGaps(
  { width, height, values }: Grid,
  weights: Float32Array,
): Float32Array {
  if (width <= 1 && height <= 1) {
    return values;
  }
  const halfWidth = Math.ceil(width / 2);
  const halfHeight = Math.ceil(height / 2);
  const sums = new Float32Array(halfWidth * halfHeight);
  const halfWeights = new Float32Array(halfWidth * halfHeight);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const half = (y >> 1) * halfWidth + (x >> 1);
      sums[half] += values[i] * weights[i];
      halfWeights[half] += weights[i];
    }
  }
  const coarse = fillGaps(
    {
      width: halfWidth,
      height: halfHeight,
      values: sums.map((sum, i) => (halfWeights[i] ? sum / halfWeights[i] : 0)),
    },
    halfWeights.map(w => Math.min(1, w)),
  );

  const filled = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const cy = Math.min(halfHeight - 1, Math.max(0, y / 2 - 0.25));
    const y0 = Math.floor(cy);
    const y1 = Math.min(halfHeight - 1, y0 + 1);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const cx = Math.min(halfWidth - 1, Math.max(0, x / 2 - 0.25));
      const x0 = Math.floor(cx);
      const x1 = Math.min(halfWidth - 1, x0 + 1);
      const mix = (row: number) =>
        coarse[row * halfWidth + x0] * (1 - (cx - x0)) +
        coarse[row * halfWidth + x1] * (cx - x0);
      const estimate = mix(y0) * (1 - (cy - y0)) + mix(y1) * (cy - y0);
      filled[i] = values[i] * weights[i] + estimate * (1 - weights[i]);
    }
  }
  return filled;
}

function blur({ width, height, values }: Grid, radius: number): Float32Array {
  const reach = Math.ceil(radius * 3);
  const kernel = Array.from({ length: 2 * reach + 1 }, (_, i) =>
    Math.exp(-((i - reach) ** 2) / (2 * radius ** 2)),
  );
  const total = kernel.reduce((a, b) => a + b);
  const pass = (source: Float32Array, isHorizontal: boolean) => {
    const target = new Float32Array(source.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++) {
          const i = isHorizontal
            ? y * width + Math.min(width - 1, Math.max(0, x + k))
            : Math.min(height - 1, Math.max(0, y + k)) * width + x;
          sum += source[i] * kernel[k + reach];
        }
        target[y * width + x] = sum / total;
      }
    }
    return target;
  };
  return pass(pass(values, true), false);
}
