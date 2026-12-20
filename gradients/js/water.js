// The lakes on a topographic map, as in the map generator: each hollow fills with water up to the lowest gap
// in its rim. (There are no rivers: the generator's rule for which shallow hollows to keep is still used.)
import { W, H } from './field.js';
import { gridOf, sampleField, trace } from './contours.js';
import { computeLakes, lakeShoreField } from './lakes.js';
import { lakeOrPond } from './rivers.js';

const G = gridOf(2.5);
const THRESHOLD = 1900; // (the generator's: the number of the grid's squares that a river drains, where it starts)

// { lakes: [{ level, share (of the map), maxDepth }], shore: { rings, lines }, lakeAt, gap }
//   lakeAt(x, y): the level of the lake there, or NaN on land
//   gap(x, y): the distance to the nearest shore
// coarse: only the lakes, on a grid of half as many squares each way, to turn down a map quickly.
export function findWater(F, coarse = false) {
  const grid = coarse ? gridOf(5) : G;
  const v = Float32Array.from(sampleField(F, grid)); // (lakes.js compares with values in this precision)
  const { nx, ny, S } = grid;
  const hydro = computeLakes(v, nx, ny, { minDepth: F.step, keep: lakeOrPond(F.step, (THRESHOLD * nx * ny) / (G.nx * G.ny), v, nx, ny) });
  const lakes = hydro.lakes.map((l) => ({ level: l.level, maxDepth: l.maxDepth, share: l.cells.length / (nx * ny) }));
  if (coarse) return { lakes };
  const shore = trace(lakeShoreField(v, nx, ny, hydro.levelAt), 0, G);
  const wet = shore.lines.map((l) => l.pts);
  return {
    lakes,
    shore,
    lakeAt: (x, y) => hydro.levelAt[Math.min(ny - 1, Math.max(0, Math.round(y / S))) * nx + Math.min(nx - 1, Math.max(0, Math.round(x / S)))],
    gap(x, y) {
      let best = Infinity;
      for (const pts of wet) for (const [a, b] of pts) best = Math.min(best, Math.hypot(a - x, b - y));
      return best;
    },
  };
}

// Whether the lakes are easy to read: at least one large one, not too much water, and no shoreline that nearly
// runs along one of the contours.
export function goodWater(F, { lakes }) {
  const total = lakes.reduce((a, l) => a + l.share, 0);
  const off = (l) => Math.abs(l.level - Math.round(l.level / F.step) * F.step);
  return lakes.length <= 4 && lakes.some((l) => l.share > 0.035 && l.maxDepth > 2.5 * F.step) && total < 0.4 && lakes.every((l) => off(l) > 0.14 * F.step);
}
