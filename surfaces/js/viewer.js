// A rotatable 3D graph of one quadric surface (Three.js), with axes, an
// optional slicing plane, and the trace where the plane meets the surface.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { patches, gradientFn, specCoefs, inDrawn, BOX, REACH } from './surfaces.js';
import { slice, classify, traceSegments, pointOf, PLANE_AXES } from './conics.js';


const FRONT = 0x4a83d4; // the two sides of the surface: two shades of blue
const BACK = 0x8db4ea;
const INK = 0x334155;
const TRACE = 0xd61f69;
const VIEW = new THREE.Vector3(1, 0.42, 0.52).normalize();

// Every live viewer, so that all of them can sleep and wake together.
const ALL = new Set();

export class Viewer {
  // A browser allows only about 16 WebGL contexts on a page. When the app is
  // embedded several times in one page (e.g. in course notes), each copy lets
  // its graphs sleep (giving up their contexts) while it is scrolled out of
  // view. Viewers made while asleep start out asleep.
  static asleep = false;

  static sleepAll() {
    Viewer.asleep = true;
    ALL.forEach((v) => v.sleep());
  }

  static wakeAll() {
    Viewer.asleep = false;
    ALL.forEach((v) => v.wake());
  }

  constructor(host, { distance = 27 } = {}) {
    this.host = host;
    this.L = BOX;
    this.distance = distance;
    this.lineMats = new Set();
    this.seeThrough = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
    this.camera.up.set(0, 0, 1);
    this.scene.add(this.camera);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const head = new THREE.DirectionalLight(0xffffff, 2.2);
    head.position.set(-4, 6, 10); // a headlight, up and to the left of the eye
    this.camera.add(head);

    const L = this.L;
    this.clip = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ].map(([x, y, z]) => new THREE.Plane(new THREE.Vector3(x, y, z), REACH)); // a safety net only

    this.camera.position.copy(VIEW).multiplyScalar(this.distance);
    if (!Viewer.asleep) this.makeRenderer();

    this.scene.add(this.buildAxes());
    this.resetView();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    ALL.add(this);
  }

  // The canvas, its WebGL context and the mouse/touch controls. The scene and
  // the camera stay, so a viewer that sleeps and wakes looks the same.
  makeRenderer() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.localClippingEnabled = true;
    r.domElement.className = 'gl';
    // if the browser takes the context away anyway, make a new one next time we wake
    r.domElement.addEventListener('webglcontextlost', () => (this.lost = true));
    this.host.appendChild(r.domElement);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enablePan = false;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 70;
    this.controls.addEventListener('change', () => this.render());
  }

  dropRenderer() {
    if (!this.renderer) return;
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.renderer = null;
    this.controls = null;
  }

  sleep() {
    this.dropRenderer();
  }

  wake() {
    if (this.renderer && !this.lost) return;
    this.dropRenderer();
    this.lost = false;
    this.makeRenderer();
    this.w = 0;
    this.resize();
  }

  lineMat(opts) {
    const m = new LineMaterial(opts);
    m.resolution.set(this.w || 1, this.h || 1);
    this.lineMats.add(m);
    return m;
  }

  // Materials are made once and reused. Making new ones on every redraw would
  // make the GPU recompile its shaders each time a slider moves, which is slow.
  materials() {
    if (this.mats) return this.mats;
    const common = {
      shininess: 40,
      specular: 0x262626,
      clippingPlanes: this.clip,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    };
    this.mats = {
      front: new THREE.MeshPhongMaterial({ ...common, color: FRONT, side: THREE.FrontSide }),
      back: new THREE.MeshPhongMaterial({ ...common, color: BACK, side: THREE.BackSide }),
      mesh: new THREE.LineBasicMaterial({
        color: 0x0f172a, transparent: true, opacity: 0.2, clippingPlanes: this.clip,
      }),
      sliceFill: new THREE.MeshBasicMaterial({
        color: 0x64748b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
      }),
      sliceEdge: this.lineMat({ color: 0x64748b, linewidth: 1.2, transparent: true, opacity: 0.7 }),
      trace: this.lineMat({ color: TRACE, linewidth: 3.5 }),
      traceGhost: this.lineMat({ color: TRACE, linewidth: 2, transparent: true, opacity: 0.35, depthTest: false }),
      dot: new THREE.MeshBasicMaterial({ color: TRACE, depthTest: false }),
    };
    this.front = this.mats.front;
    this.back = this.mats.back;
    return this.mats;
  }

  buildAxes() {
    const E = this.L * 1.3;
    const g = new THREE.Group();
    const pos = [-E, 0, 0, E, 0, 0, 0, -E, 0, 0, E, 0, 0, 0, -E, 0, 0, E];
    const geo = new LineSegmentsGeometry().setPositions(pos);
    g.add(new LineSegments2(geo, this.lineMat({ color: INK, linewidth: 1.6 })));
    // the parts hidden behind or inside the surface, faintly
    const ghost = new LineSegments2(
      geo,
      this.lineMat({ color: INK, linewidth: 1.2, transparent: true, opacity: 0.3, depthTest: false }),
    );
    ghost.renderOrder = 10;
    g.add(ghost);

    const tip = new THREE.ConeGeometry(0.13, 0.5, 20);
    const tipMat = new THREE.MeshBasicMaterial({ color: INK });
    const dirs = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    for (const [name, d] of Object.entries(dirs)) {
      const cone = new THREE.Mesh(tip, tipMat);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d));
      cone.position.set(...d.map((t) => t * (E + 0.2)));
      g.add(cone);
      const label = makeLabel(name);
      label.position.set(...d.map((t) => t * (E + 0.85)));
      g.add(label);
    }
    return g;
  }

  setSurface(spec) {
    this.spec = spec;
    this.coefs = spec ? specCoefs(spec) : null;
    this.clearGroup('surfaceGroup');
    if (spec) {
      const g = new THREE.Group();
      const grad = gradientFn(spec);
      const { mesh } = this.materials();
      for (const p of patches(spec, this.L)) {
        const geo = gridGeometry(p, grad);
        g.add(new THREE.Mesh(geo, this.front), new THREE.Mesh(geo, this.back));
        g.add(new THREE.LineSegments(meshLines(p), mesh));
      }
      this.surfaceGroup = g;
      this.scene.add(g);
      this.setSeeThrough(this.seeThrough);
    }
    this.updateSlice();
    this.render();
  }

  setSeeThrough(on) {
    this.seeThrough = on;
    for (const m of [this.front, this.back]) {
      if (!m || m.transparent === on) continue;
      m.transparent = on;
      m.opacity = on ? 0.55 : 1;
      m.depthWrite = !on;
      m.needsUpdate = true;
    }
    this.render();
  }

  // slice: { axis: 'x' | 'y' | 'z', k } or null
  setSlice(s) {
    this.slice = s;
    this.updateSlice();
    this.render();
  }

  updateSlice() {
    this.clearGroup('sliceGroup');
    const s = this.slice;
    if (!s || !this.spec) return;
    const L = REACH;
    const g = new THREE.Group();
    const M = this.materials();
    const at = (h, v) => {
      const p = { [s.axis]: s.k, [PLANE_AXES[s.axis][0]]: h, [PLANE_AXES[s.axis][1]]: v };
      return [p.x, p.y, p.z];
    };

    // the plane, and its edge
    const corners = [[-L, -L], [L, -L], [L, L], [-L, L]].map(([h, v]) => at(h, v));
    const plane = new THREE.BufferGeometry();
    plane.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
    plane.setIndex([0, 1, 2, 0, 2, 3]);
    const fill = new THREE.Mesh(plane, M.sliceFill);
    fill.renderOrder = 2;
    g.add(fill);
    const edge = [0, 1, 1, 2, 2, 3, 3, 0].flatMap((i) => corners[i]);
    g.add(new LineSegments2(new LineSegmentsGeometry().setPositions(edge), M.sliceEdge));

    // the trace
    const con = slice(this.coefs, s.axis, s.k);
    const cls = classify(con);
    if (cls === 'point' && inDrawn(this.spec, L, ...at(...pointOf(con)))) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12), M.dot);
      dot.position.set(...at(...pointOf(con)));
      dot.renderOrder = 12;
      g.add(dot);
    } else {
      const inside = (h, v) => inDrawn(this.spec, L, ...at(h, v));
      const segs = traceSegments(con, L, 241).filter(([h0, v0, h1, v1]) => inside(h0, v0) && inside(h1, v1));
      if (segs.length) {
        const pos = segs.flatMap(([h0, v0, h1, v1]) => [...at(h0, v0), ...at(h1, v1)]);
        const geo = new LineSegmentsGeometry().setPositions(pos);
        g.add(new LineSegments2(geo, M.trace));
        const ghost = new LineSegments2(geo, M.traceGhost);
        ghost.renderOrder = 11;
        g.add(ghost);
      }
    }
    this.sliceGroup = g;
    this.scene.add(g);
  }

  clearGroup(key) {
    const g = this[key];
    if (!g) return;
    this.scene.remove(g);
    // only the geometry: the materials are shared and kept (see materials())
    const geos = new Set();
    g.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
    });
    geos.forEach((x) => x.dispose());
    this[key] = null;
  }

  resetView() {
    this.camera.position.copy(VIEW).multiplyScalar(this.distance);
    this.camera.lookAt(0, 0, 0);
    if (this.controls) {
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    }
    this.render();
  }

  resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.renderer?.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the whole picture in view in a tall, narrow box too
    this.camera.zoom = Math.min(1, w / h);
    this.camera.updateProjectionMatrix();
    this.lineMats.forEach((m) => m.resolution.set(w, h));
    this.render();
  }

  render() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.w && this.renderer) this.renderer.render(this.scene, this.camera);
    });
  }

  // A picture of the current view (for thumbnails), as a data URL.
  snapshot() {
    if (!this.renderer) {
      this.makeRenderer();
      this.w = 0;
      this.resize();
    }
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose() {
    ALL.delete(this);
    this.ro.disconnect();
    this.clearGroup('surfaceGroup');
    this.clearGroup('sliceGroup');
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
    this.dropRenderer();
  }
}

function makeLabel(text) {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.font = `italic ${size * 0.72}px "Times New Roman", Times, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.1;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeText(text, size / 2, size * 0.45);
  ctx.fillStyle = '#1e293b';
  ctx.fillText(text, size / 2, size * 0.45);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.set(0.85, 0.85, 1);
  sprite.renderOrder = 20;
  return sprite;
}

// Triangles over the parameter grid, wound so their fronts face the
// direction of the gradient, with the gradient as the (smooth) normal.
function gridGeometry(p, grad) {
  const { ns, nt, s0, s1, t0, t1, fn } = p;
  const M = nt + 1;
  const pos = new Float32Array((ns + 1) * M * 3);
  const nor = new Float32Array((ns + 1) * M * 3);
  for (let i = 0; i <= ns; i++) {
    const s = s0 + ((s1 - s0) * i) / ns;
    for (let j = 0; j <= nt; j++) {
      const t = t0 + ((t1 - t0) * j) / nt;
      const q = fn(s, t);
      const n = grad(...q);
      const len = Math.hypot(...n) || 1;
      pos.set(q, (i * M + j) * 3);
      nor.set(n.map((x) => x / len), (i * M + j) * 3);
    }
  }
  const idx = [];
  const P = (k) => [pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]];
  const N = (k) => [nor[3 * k], nor[3 * k + 1], nor[3 * k + 2]];
  const tri = (a, b, c) => {
    const A = P(a), B = P(b), C = P(c);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...f) < 1e-12) return;
    const n = [0, 1, 2].map((d) => N(a)[d] + N(b)[d] + N(c)[d]);
    if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nt; j++) {
      const a = i * M + j, b = (i + 1) * M + j, c = (i + 1) * M + j + 1, d = i * M + j + 1;
      tri(a, b, c);
      tri(a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

// The mesh lines: curves of constant s and of constant t.
function meshLines(p) {
  const { s0, s1, t0, t1, fn, ls, lt, closed } = p;
  const out = [];
  const curve = (f, n) => {
    let prev = f(0);
    for (let i = 1; i <= n; i++) {
      const q = f(i / n);
      out.push(...prev, ...q);
      prev = q;
    }
  };
  for (let m = 0; m <= ls; m++) {
    const s = s0 + ((s1 - s0) * m) / ls;
    curve((x) => fn(s, t0 + (t1 - t0) * x), 160);
  }
  const lines = closed ? lt : lt + 1;
  for (let m = 0; m < lines; m++) {
    const t = t0 + ((t1 - t0) * m) / lt;
    curve((x) => fn(s0 + (s1 - s0) * x, t), 120);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return geo;
}
