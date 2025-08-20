// field.js
import { valueNoise2D, deg2rad } from "./utils.js";

export function createGrid(frame, nx = 320, ny = 200) {
  // Regular grid over the frame (screen-space px)
  const xs = Float32Array.from({ length: nx }, (_, i) => frame.x + (i / (nx - 1)) * frame.width);
  const ys = Float32Array.from({ length: ny }, (_, j) => frame.y + (j / (ny - 1)) * frame.height);
  return { xs, ys, nx, ny };
}

export function computeBaseField(frame, grid, params) {
  const { xs, ys, nx, ny } = grid;
  const { beta = 25, noiseAmp = 1.5, seed = 1337 } = params;

  const T0 = 60;      // baseline mean temperature (°F)
  const gamma = 8;    // gentle E–W undulation
  const noise = valueNoise2D(Math.round(frame.width), Math.round(frame.height), 100, 1.0, seed);

  const values = new Float32Array(nx * ny);
  let k = 0;
  for (let j = 0; j < ny; j++) {
    const v = (ys[j] - frame.y) / frame.height; // 0 (top) → 1 (bottom)
    for (let i = 0; i < nx; i++, k++) {
      const u = (xs[i] - frame.x) / frame.width; // 0 (left) → 1 (right)
      const n = noise[((ys[j] | 0) - frame.y | 0) * Math.round(frame.width) + ((xs[i] | 0) - frame.x | 0)] || 0;
      values[k] = T0 + beta * (1 - v) + gamma * Math.sin(Math.PI * (u - 0.5)) + noiseAmp * n;
    }
  }
  return values;
}

export function applyInfluencers(values, grid, influencers) {
  const { xs, ys, nx, ny } = grid;
  let k = 0;

  // Precompute rotation terms for each influencer
  const infs = influencers.map(d => {
    const th = deg2rad(d.theta || 0);
    const c = Math.cos(th), s = Math.sin(th);
    return { ...d, c, s, sigx2: (d.sigx || 1) ** 2, sigy2: (d.sigy || 1) ** 2 };
  });

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++, k++) {
      const x = xs[i], y = ys[j];
      let dt = 0;
      for (const f of infs) {
        const dx = x - f.x, dy = y - f.y;
        // rotate by -theta (align with influencer axes)
        const xr =  f.c * dx + f.s * dy;
        const yr = -f.s * dx + f.c * dy;
        const q = (xr * xr) / (2 * f.sigx2) + (yr * yr) / (2 * f.sigy2);
        dt += f.amp * Math.exp(-q);
      }
      values[k] += dt;
    }
  }
  return values;
}
