// Vectors in the plane, as [x, y] in the picture's units (y up, as in math).
export const add = (u, v) => [u[0] + v[0], u[1] + v[1]];
export const sub = (u, v) => [u[0] - v[0], u[1] - v[1]];
export const scale = (u, k) => [k * u[0], k * u[1]];
export const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
export const len = (u) => Math.hypot(u[0], u[1]);
export const dist = (u, v) => len(sub(u, v));
export const unit = (u) => scale(u, 1 / len(u));
export const perp = (u) => [-u[1], u[0]];
// the angle between two vectors, in degrees (0 to 180)
export const angle = (u, v) => (Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (len(u) * len(v))))) * 180) / Math.PI;

// comp_b a, proj_b a and orth_b a = a − proj_b a
export const comp = (b, a) => dot(a, b) / len(b);
export const proj = (b, a) => scale(b, dot(a, b) / dot(b, b));
export const orth = (b, a) => sub(a, proj(b, a));
