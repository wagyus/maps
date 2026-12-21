import type { Position } from '@truckermudgeon/base/geom';
import { distance } from '@truckermudgeon/base/geom';

interface StepGeometry {
  geometry: Position[];
  arrowPoints?: number;
}

/** How strongly to smooth: the standard deviation of the blur, in meters. */
const SIGMA = 8;
/** The distance between the points that get averaged, in meters. */
const SPACING = 2;
/** How far a simplified line can be from the smoothed line, in meters. */
const TOLERANCE = 0.1;

const RADIUS = Math.ceil((3 * SIGMA) / SPACING);
const WEIGHTS = Array.from({ length: 2 * RADIUS + 1 }, (_, i) =>
  Math.exp(-(((i - RADIUS) * SPACING) ** 2) / (2 * SIGMA ** 2)),
);
const TOTAL_WEIGHT = WEIGHTS.reduce((a, b) => a + b);

/**
 * Smooths the line formed by consecutive steps, in game coordinates.
 *
 * Roads are drawn along their center, but prefabs are drawn along one of their
 * lanes, so the line jumps sideways wherever they meet. The line is smoothed as
 * a whole, so that steps still start where the previous ones end. The first and
 * last points don't move.
 */
export function smoothStepGeometries(steps: StepGeometry[]): void {
  const points = steps.flatMap(step => step.geometry);
  if (points.length < 3) {
    return;
  }

  // the distance along the line of every point.
  const along: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + distance(points[i - 1], points[i]));
  }
  const length = along.at(-1)!;
  if (length === 0) {
    return;
  }

  const count = Math.max(1, Math.round(length / SPACING));
  const spacing = length / count;
  const samples: Position[] = [];
  for (let i = 0, segment = 0; i <= count; i++) {
    const target = i === count ? length : i * spacing;
    while (segment < points.length - 2 && along[segment + 1] < target) {
      segment++;
    }
    const segmentLength = along[segment + 1] - along[segment];
    samples.push(
      interpolate(
        points[segment],
        points[segment + 1],
        segmentLength === 0 ? 0 : (target - along[segment]) / segmentLength,
      ),
    );
  }

  // past an end, mirror the line through that end, so that the end stays put.
  const sampleAt = (i: number): Position => {
    if (i >= 0 && i <= count) {
      return samples[i];
    }
    const end = i < 0 ? samples[0] : samples[count];
    const mirrored =
      samples[Math.min(count, Math.max(0, i < 0 ? -i : 2 * count - i))];
    return [2 * end[0] - mirrored[0], 2 * end[1] - mirrored[1]];
  };
  const smoothed = samples.map((_, i): Position => {
    let x = 0;
    let y = 0;
    for (let j = 0; j < WEIGHTS.length; j++) {
      const sample = sampleAt(i + j - RADIUS);
      x += sample[0] * WEIGHTS[j];
      y += sample[1] * WEIGHTS[j];
    }
    return [x / TOTAL_WEIGHT, y / TOTAL_WEIGHT];
  });

  const smoothedAt = (target: number): Position => {
    const i = Math.min(count - 1, Math.floor(target / spacing));
    return interpolate(smoothed[i], smoothed[i + 1], target / spacing - i);
  };
  const smoothedBetween = (from: number, to: number): Position[] => {
    const line = [smoothedAt(from)];
    for (let i = Math.floor(from / spacing) + 1; i * spacing < to; i++) {
      line.push(smoothed[i]);
    }
    line.push(smoothedAt(to));
    return simplify(line);
  };

  let start = 0;
  for (const step of steps) {
    const end = start + step.geometry.length - 1;
    if (end > start) {
      // keep a point at the end of the arrow.
      const arrowPoints = Math.min(step.arrowPoints ?? 0, step.geometry.length);
      const arrowEnd = start + arrowPoints - 1;
      if (arrowPoints < 2 || arrowEnd === end) {
        step.geometry = smoothedBetween(along[start], along[end]);
        if (arrowPoints >= 2) {
          step.arrowPoints = step.geometry.length;
        }
      } else {
        const arrow = smoothedBetween(along[start], along[arrowEnd]);
        step.arrowPoints = arrow.length;
        step.geometry = [
          ...arrow,
          ...smoothedBetween(along[arrowEnd], along[end]).slice(1),
        ];
      }
    } else if (end === start) {
      step.geometry = [smoothedAt(along[start])];
    }
    start = end + 1;
  }
}

function interpolate(a: Position, b: Position, t: number): Position {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Ramer-Douglas-Peucker. Always keeps the first and last points. */
function simplify(line: Position[]): Position[] {
  const keep = new Set([0, line.length - 1]);
  const ranges: [number, number][] = [[0, line.length - 1]];
  while (ranges.length) {
    const [from, to] = ranges.pop()!;
    let farthest = -1;
    let farthestDistance = TOLERANCE;
    for (let i = from + 1; i < to; i++) {
      const d = distanceToSegment(line[i], line[from], line[to]);
      if (d > farthestDistance) {
        farthest = i;
        farthestDistance = d;
      }
    }
    if (farthest !== -1) {
      keep.add(farthest);
      ranges.push([from, farthest], [farthest, to]);
    }
  }
  return line.filter((_, i) => keep.has(i));
}

function distanceToSegment(p: Position, a: Position, b: Position): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared;
  return distance(p, interpolate(a, b, Math.min(1, Math.max(0, t))));
}
