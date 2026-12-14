// "Overview of surfaces": a gallery of every surface, and a page for each one
// where students change the parameters and axis, turn and slice the graph,
// and see the equation, the key facts and the traces update.
//
// Routes: #overview (the gallery) and #overview/<type> (one surface).
import { Viewer } from './viewer.js';
import { drawTrace, drawFamily } from './trace2d.js';
import { PLANE_AXES, traceFamily } from './conics.js';
import {
  QUADRICS, EXTRAS, INFO, AXES, BOX, makeSpec, standardEquation, eqTex, specCoefs, withArticle,
} from './surfaces.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const tex = (s, display = false) => katex.renderToString(s, { throwOnError: false, displayMode: display });
const renderMath = (node) =>
  globalThis.renderMathInElement(node, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
    ],
    throwOnError: false,
  });
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// What each surface's controls are, and where they start.
// Every slider moves in tenths.
const SETUP = {
  ellipsoid: { a: [3, 0.5, 4], b: [2, 0.5, 4], c: [2, 0.5, 4], axis: 'Axis' },
  cone: { a: [1, 0.5, 4], b: [1, 0.5, 4], c: [1, 0.5, 4], axis: 'Opens along the' },
  hyp1: { a: [1, 0.5, 3], b: [1, 0.5, 3], c: [2, 0.5, 4], axis: 'Opens along the' },
  hyp2: { a: [1, 0.5, 3], b: [1, 0.5, 3], c: [1, 0.5, 3], axis: 'Opens along the' },
  ellpar: { a: [2, 0.5, 4], b: [2, 0.5, 4], sign: ['Opens toward', 'positive', 'negative'], axis: 'Opens along the' },
  hyppar: { a: [2, 0.5, 4], b: [2, 0.5, 4], sign: ['Positive squared term', 'first', 'second'], axis: 'First-power variable:' },
  ellcyl: { a: [2, 0.5, 4], b: [1, 0.5, 4], axis: 'Parallel to the' },
  hypcyl: { a: [1, 0.5, 3], b: [1, 0.5, 3], sign: ['Positive squared term', 'first', 'second'], axis: 'Parallel to the' },
  parcyl: { a: [2, 0.5, 4], sign: ['Opens toward', 'positive', 'negative'], swap: true, axis: 'Parallel to the' },
  plane: { plane: true },
};

// The standard form with letters, for the chosen axis.
function letterForm(spec) {
  const { type, u, v, w, s } = spec;
  const U = `\\frac{${u}^2}{a^2}`, V = `\\frac{${v}^2}{b^2}`, W = `\\frac{${w}^2}{c^2}`;
  switch (type) {
    case 'ellipsoid': return `${U} + ${V} + ${W} = 1`;
    case 'cone': return `${U} + ${V} = ${W}`;
    case 'hyp1': return `${U} + ${V} - ${W} = 1`;
    case 'hyp2': return `${W} - ${U} - ${V} = 1`;
    case 'ellpar': return s > 0 ? `${w} = ${U} + ${V}` : `${w} = -${U} - ${V}`;
    case 'hyppar': return s > 0 ? `${w} = ${U} - ${V}` : `${w} = ${V} - ${U}`;
    case 'ellcyl': return `${U} + ${V} = 1`;
    case 'hypcyl': return s > 0 ? `${U} - ${V} = 1` : `${V} - ${U} = 1`;
    case 'parcyl': return `${v} = ${s > 0 ? '' : '-'}${U}`;
    case 'plane': return 'Ax + By + Cz = D';
  }
}

// A number with at most two decimals, without trailing zeros.
const num = (t) => String(Math.round(t * 100) / 100);

// The standard form with the numbers filled in: a = 1.5 gives x^2/2.25.
function numberForm(spec) {
  const { type, u, v, w, a, b, c, s } = spec;
  const q = (x, t) => (num(t * t) === '1' ? `${x}^2` : `\\frac{${x}^2}{${num(t * t)}}`);
  const U = q(u, a), V = q(v, b), W = q(w, c);
  switch (type) {
    case 'ellipsoid': return `${U} + ${V} + ${W} = 1`;
    case 'cone': return `${U} + ${V} = ${W}`;
    case 'hyp1': return `${U} + ${V} - ${W} = 1`;
    case 'hyp2': return `${W} - ${U} - ${V} = 1`;
    case 'ellpar': return s > 0 ? `${w} = ${U} + ${V}` : `${w} = -${U} - ${V}`;
    case 'hyppar': return s > 0 ? `${w} = ${U} - ${V}` : `${w} = ${V} - ${U}`;
    case 'ellcyl': return `${U} + ${V} = 1`;
    case 'hypcyl': return s > 0 ? `${U} - ${V} = 1` : `${V} - ${U} = 1`;
    case 'parcyl': return `${v} = ${s > 0 ? '' : '-'}${U}`;
    case 'plane': {
      // decimals, not fractions: 1.5x - y + 0.3z = 6
      const terms = AXES.filter((x) => spec.n[x]).map((x, i) => {
        const t = spec.n[x];
        const mag = Math.abs(t) === 1 ? '' : num(Math.abs(t));
        const sign = t < 0 ? (i ? ' - ' : '-') : (i ? ' + ' : '');
        return `${sign}${mag}${x}`;
      });
      return `${terms.join('')} = ${num(spec.d)}`;
    }
  }
}

const pt = (spec, U, V, W) => {
  const p = { [spec.u]: U, [spec.v]: V, [spec.w]: W };
  return `$(${p.x}, ${p.y}, ${p.z})$`;
};

// Key facts about the surface with the current parameters.
function facts(spec) {
  const { type, u, v, w, a, b, c, s } = spec;
  const ax = (x) => `the $${x}$-axis`;
  switch (type) {
    case 'ellipsoid':
      return [
        `It crosses the axes at ${pt(spec, a, 0, 0).replace(`${a}`, `\\pm ${a}`)}, ${pt(spec, 0, b, 0).replace(`${b}`, `\\pm ${b}`)} and ${pt(spec, 0, 0, c).replace(`${c}`, `\\pm ${c}`)}.`,
        a === b && b === c
          ? `Since $a = b = c = ${a}$, it is a sphere of radius ${a}.`
          : 'When $a = b = c$, it is a sphere. Try it!',
        `Every trace is an ellipse, a single point (where a plane just touches it), or nothing.`,
      ];
    case 'cone':
      return [
        `Its vertex is at the origin, where the two halves meet.`,
        `It opens along ${ax(w)}: $${w}^2$ is the squared term alone on one side.`,
        `The traces $${w} = k$ are ellipses that grow as $|k|$ grows; $${w} = 0$ gives just the vertex.`,
        a === b
          ? `Since $a = b$, the traces $${w} = k$ are circles: it is a circular cone.`
          : `When $a = b$, the traces $${w} = k$ are circles and it is a circular cone. Try it!`,
        `Its sides are made of straight lines through the vertex: the traces $${u} = 0$ and $${v} = 0$ are pairs of crossing lines.`,
      ];
    case 'hyp1':
      return [
        `It opens along ${ax(w)}, the axis of the variable with the minus sign.`,
        `Its narrowest ellipse, the “waist,” is the trace $${w} = 0$: $${numberForm({ ...spec, type: 'ellcyl' })}$.`,
        `It is one connected piece. Although it is curved, it contains straight lines: the traces $${u} = \\pm ${a}$ are pairs of crossing lines.`,
      ];
    case 'hyp2':
      return [
        `It opens along ${ax(w)}, the axis of the variable whose term is positive.`,
        `Its two vertices are ${pt(spec, 0, 0, c)} and ${pt(spec, 0, 0, -c)}. There are no points with $|${w}| < ${c}$, so the traces $${w} = k$ are empty there.`,
        `The traces $${u} = k$ and $${v} = k$ are hyperbolas.`,
      ];
    case 'ellpar':
      return [
        `Its vertex is the origin, and it opens in the ${s > 0 ? 'positive' : 'negative'} $${w}$ direction: $${w}$ is the variable to the first power.`,
        `The traces $${w} = k$ are ellipses for $k ${s > 0 ? '>' : '<'} 0$, a point for $k = 0$, and nothing for $k ${s > 0 ? '<' : '>'} 0$.`,
        `The traces $${u} = k$ and $${v} = k$ are parabolas, all opening the same way.`,
        a === b
          ? `Since $a = b$, the traces $${w} = k$ are circles: it is a circular paraboloid.`
          : `When $a = b$, the traces $${w} = k$ are circles and it is a circular paraboloid. Try it!`,
      ];
    case 'hyppar': {
      const [up, down] = s > 0 ? [u, v] : [v, u];
      return [
        'The origin is a saddle point.',
        `Along the $${up}$ direction it curves up, and along the $${down}$ direction it curves down: the traces $${down} = k$ are parabolas opening up, and the traces $${up} = k$ open down.`,
        `The traces $${w} = k$ are hyperbolas; $${w} = 0$ gives a pair of crossing lines.`,
      ];
    }
    case 'ellcyl':
      return [
        `$${w}$ is missing from the equation, so $${w}$ can be anything: the cylinder runs parallel to ${ax(w)}.`,
        `Every trace $${w} = k$ is the same ellipse.`,
        a === b
          ? `Since $a = b$, that ellipse is a circle of radius ${a}: it is a circular cylinder.`
          : 'When $a = b$, the cross-sections are circles and it is a circular cylinder. Try it!',
        `The traces $${u} = k$ are pairs of parallel lines (the rulings), a single line where the plane just touches it, or nothing.`,
      ];
    case 'hypcyl':
      return [
        `$${w}$ is missing from the equation, so the cylinder runs parallel to ${ax(w)}.`,
        `Every trace $${w} = k$ is the same hyperbola; the cylinder is two separate walls.`,
        'The traces in the other two directions are pairs of parallel lines (or a single line, or nothing).',
      ];
    case 'parcyl':
      return [
        `$${w}$ is missing from the equation, so the cylinder runs parallel to ${ax(w)}.`,
        `Every trace $${w} = k$ is the same parabola, opening in the ${s > 0 ? 'positive' : 'negative'} $${v}$ direction.`,
        `The traces $${u} = k$ are single lines, and the traces $${v} = k$ are pairs of parallel lines, a line, or nothing.`,
      ];
    case 'plane': {
      const { n, d } = spec;
      const missing = AXES.filter((x) => !n[x]);
      const out = [`A normal vector is $\\langle ${num(n.x)}, ${num(n.y)}, ${num(n.z)} \\rangle$.`];
      const ints = AXES.filter((x) => n[x]).map((x) => {
        const p = { x: 0, y: 0, z: 0 };
        p[x] = d / n[x];
        const f = (t) => (Number.isInteger(t) ? t : t.toFixed(2).replace(/\.?0+$/, ''));
        return `$(${f(p.x)}, ${f(p.y)}, ${f(p.z)})$`;
      });
      if (d) out.push(`It crosses the axes at ${ints.join(', ')}.`);
      else out.push('It passes through the origin.');
      if (missing.length === 2) out.push(`Only $${AXES.find((x) => n[x])}$ appears, so the plane is parallel to the $${missing.join('')}$-plane.`);
      else if (missing.length === 1) out.push(`$${missing[0]}$ is missing, so the plane is parallel to the $${missing[0]}$-axis.`);
      out.push('Every trace is a line, nothing (a parallel plane), or the whole plane.');
      return out;
    }
  }
}

// ---------- state ----------

const state = { type: null, axis: 'z', a: 1, b: 1, c: 1, s: 1, swap: false, n: { x: 1, y: 2, z: 3 }, d: 6 };
let viewer = null;
let thumbs = null;
let bigThumbs = null;

const spec = () =>
  makeSpec(state.type, state.axis, {
    a: state.a, b: state.b, c: state.c, s: state.s, swap: state.swap, n: state.n, d: state.d,
  });

// ---------- gallery ----------

function gallerySpec(type) {
  if (type === 'plane') return makeSpec('plane', 'z', { n: { x: 1, y: 2, z: 3 }, d: 6 });
  const st = SETUP[type];
  return makeSpec(type, 'z', { a: st.a?.[0] ?? 1, b: st.b?.[0] ?? 1, c: st.c?.[0] ?? 1, s: 1 });
}

// Pictures of every surface: for the gallery cards, or (square, closer up)
// for the summary sheet.
function makeThumbs({ w = 220, h = 200, distance = 25 } = {}) {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-2000px;top:0;width:${w}px;height:${h}px;`;
  document.body.appendChild(host);
  const v = new Viewer(host, { distance });
  v.resize();
  const out = {};
  for (const t of [...QUADRICS, ...EXTRAS]) {
    v.setSurface(gallerySpec(t));
    out[t] = v.snapshot();
  }
  v.dispose();
  host.remove();
  return out;
}

function showGallery() {
  $('ov-gallery').hidden = false;
  $('ov-detail').hidden = true;
  $('ov-summary').hidden = true;
  if (!thumbs) thumbs = makeThumbs();
  const card = (t) => {
    const s = gallerySpec(t);
    return `<a class="ov-card" href="#overview/${t}">
      <img src="${thumbs[t]}" alt="${INFO[t].name}">
      <span class="ov-card-name">${INFO[t].name}</span>
      <span class="ov-card-eq">${tex(letterForm(s))}</span>
    </a>`;
  };
  $('ov-gallery').innerHTML =
    '<div class="ov-intro-row"><p class="ov-intro">Click a surface to explore it: change its shape and axis, turn it, and slice it to see its traces.</p>' +
    '<a class="btn" href="#overview/summary">Summary sheet (printable)</a></div>' +
    '<h2 class="ov-heading">Quadric surfaces</h2>' +
    `<div class="ov-grid">${QUADRICS.map(card).join('')}</div>` +
    '<h2 class="ov-heading">Cylinders and planes</h2>' +
    `<div class="ov-grid">${EXTRAS.map(card).join('')}</div>` +
    '<p class="ov-note">The roles of <i>x</i>, <i>y</i> and <i>z</i> can be interchanged. A quadric surface opens along the axis of the “odd one out”: the variable with the different sign, the squared term alone on one side of a cone, or the variable to the first power. A cylinder’s equation is missing one variable, and the cylinder runs parallel to that variable’s axis.</p>';
}

// ---------- summary sheet ----------

// Every surface on two printed pages (quadric surfaces, then cylinders and
// planes): its picture, standard form, how to recognize the equation, and
// small pictures of its traces, each surface opening along the z-axis.
function showSummary() {
  $('ov-gallery').hidden = true;
  $('ov-detail').hidden = true;
  $('ov-summary').hidden = false;
  if (!bigThumbs) bigThumbs = makeThumbs({ w: 300, h: 300, distance: 23 });
  const row = (t) => {
    const s = gallerySpec(t);
    const co = specCoefs(s);
    const figs = ['z', 'x', 'y']
      .map((axis) => `<figure class="sum-fam" data-axis="${axis}">
        <svg class="trace-plot" role="img" aria-label="Traces in the planes ${axis} = k"></svg>
        <figcaption>${tex(`${axis} = k`)}: ${traceFamily(co, axis).text}</figcaption>
      </figure>`)
      .join('');
    return `<tr data-type="${t}">
      <th scope="row"><figure class="sum-pic"><img src="${bigThumbs[t]}" alt=""><figcaption>${INFO[t].name}</figcaption></figure></th>
      <td class="sum-eq">${tex(`\\displaystyle ${letterForm(s)}`)}</td>
      <td data-label="How to recognize the equation">${cap(INFO[t].algebra)}.</td>
      <td class="sum-traces" data-label="Traces"><div class="sum-fams">${figs}</div></td>
    </tr>`;
  };
  const table = (title, types, cls) =>
    `<section class="sum-part ${cls}"><h3 class="sum-heading">${title}</h3>` +
    '<table class="sum-table"><colgroup><col class="c-name"><col class="c-eq"><col class="c-alg"><col class="c-tr"></colgroup>' +
    '<thead><tr><th>Surface</th><th>Standard form</th><th>How to recognize the equation</th><th>Traces</th></tr></thead>' +
    `<tbody>${types.map(row).join('')}</tbody></table></section>`;
  $('ov-summary').innerHTML =
    '<div class="sum-bar"><a class="ov-back" href="#overview">← All surfaces</a>' +
    '<button class="btn primary" type="button" id="sum-print">Print</button></div>' +
    '<h2 class="sum-title">Surfaces in 3-Dimensional Space: Summary</h2>' +
    table('Quadric surfaces', QUADRICS, 'sum-quadrics') +
    table('Cylinders and planes', EXTRAS, 'sum-extras') +
    '<p class="sum-note">Each surface is shown opening along (or, for a cylinder, running parallel to) the $z$-axis; the roles of $x$, $y$ and $z$ can be interchanged. A quadric surface opens along the axis of the “odd one out”: the variable with the different sign, the squared term alone on one side of a cone, or the variable to the first power. A cylinder’s equation is missing one variable, and it runs parallel to that variable’s axis. When $a = b$, the cross-sections are circles: a circular cone, paraboloid or cylinder.</p>' +
    '<p class="sum-note">In the trace pictures, the curves get darker as $k$ (or $|k|$) gets larger, and a dot is a single point. For a cylinder, the traces in the direction it runs are the same for every $k$.</p>';
  for (const tr of $('ov-summary').querySelectorAll('tr[data-type]')) {
    const co = specCoefs(gallerySpec(tr.dataset.type));
    for (const fig of tr.querySelectorAll('.sum-fam')) drawFamily(fig.querySelector('svg'), co, fig.dataset.axis, BOX);
  }
  renderMath($('ov-summary'));
  $('sum-print').addEventListener('click', () => window.print());
}

// ---------- one surface ----------

function openSurface(type) {
  $('ov-gallery').hidden = true;
  $('ov-detail').hidden = false;
  $('ov-summary').hidden = true;
  if (state.type !== type) {
    const st = SETUP[type];
    Object.assign(state, {
      type, axis: 'z', s: 1, swap: false,
      a: st.a?.[0] ?? 1, b: st.b?.[0] ?? 1, c: st.c?.[0] ?? 1,
      n: { x: 1, y: 2, z: 3 }, d: 6,
    });
    $('ov-slice').querySelector('input[value=""]').checked = true;
    buildControls();
  }
  document.querySelectorAll('.ov-chip').forEach((c) => c.classList.toggle('active', c.dataset.type === type));
  if (!viewer) viewer = new Viewer($('ov-graph'));
  viewer.setSeeThrough($('ov-see-through').checked);
  viewer.resetView();
  update();
}

function slider(key, label, [, lo, hi], value, step = 0.1) {
  return `<label class="ov-slider"><span class="ov-slider-name">${label}</span>
    <input type="range" min="${lo}" max="${hi}" step="${step}" value="${value}" data-key="${key}">
    <output>${value}</output></label>`;
}

function buildControls() {
  const st = SETUP[state.type];
  const box = $('ov-controls');
  let html = '';
  if (st.plane) {
    html +=
      slider('nx', '$A$', [0, -3, 3], state.n.x) +
      slider('ny', '$B$', [0, -3, 3], state.n.y) +
      slider('nz', '$C$', [0, -3, 3], state.n.z) +
      slider('d', '$D$', [0, -6, 6], state.d);
  } else {
    if (state.type !== 'ellipsoid') {
      html += `<div class="ov-row"><span class="ov-row-name">${st.axis}</span>${AXES.map(
        (x) => `<label><input type="radio" name="ov-axis" value="${x}"${x === state.axis ? ' checked' : ''}> $${x}$-axis</label>`,
      ).join('')}</div>`;
    }
    for (const k of ['a', 'b', 'c']) if (st[k]) html += slider(k, `$${k}$`, st[k], state[k]);
    if (st.sign) {
      html += `<div class="ov-row"><span class="ov-row-name">${st.sign[0]}</span>
        <label><input type="radio" name="ov-sign" value="1"${state.s > 0 ? ' checked' : ''}> <span data-sign="1">${st.sign[1]}</span></label>
        <label><input type="radio" name="ov-sign" value="-1"${state.s < 0 ? ' checked' : ''}> <span data-sign="-1">${st.sign[2]}</span></label></div>`;
    }
    if (st.swap) {
      html += `<div class="ov-row"><span class="ov-row-name">Squared variable</span>
        <label><input type="radio" name="ov-swap" value="0"${!state.swap ? ' checked' : ''}> <span data-swap="0"></span></label>
        <label><input type="radio" name="ov-swap" value="1"${state.swap ? ' checked' : ''}> <span data-swap="1"></span></label></div>`;
    }
  }
  box.innerHTML = html;
  renderMath(box);
  box.querySelectorAll('input[type=range]').forEach((inp) =>
    inp.addEventListener('input', () => {
      const k = inp.dataset.key;
      const val = +inp.value;
      inp.nextElementSibling.textContent = val;
      if (k === 'd') state.d = val;
      else if (k.startsWith('n')) state.n = { ...state.n, [k[1]]: val };
      else state[k] = val;
      scheduleUpdate();
    }),
  );
  box.querySelectorAll('input[name=ov-axis]').forEach((r) =>
    r.addEventListener('change', () => {
      state.axis = r.value;
      update();
    }),
  );
  box.querySelectorAll('input[name=ov-sign]').forEach((r) =>
    r.addEventListener('change', () => {
      state.s = +r.value;
      update();
    }),
  );
  box.querySelectorAll('input[name=ov-swap]').forEach((r) =>
    r.addEventListener('change', () => {
      state.swap = r.value === '1';
      update();
    }),
  );
}

// Labels that depend on the axis (e.g. "first" means the y^2 term).
function relabel(sp) {
  const box = $('ov-controls');
  const [p, q] = [...PLANE_AXES[sp.w]];
  if (state.type === 'hyppar' || state.type === 'hypcyl') {
    box.querySelector('[data-sign="1"]').innerHTML = tex(`${p}^2`);
    box.querySelector('[data-sign="-1"]').innerHTML = tex(`${q}^2`);
  }
  if (state.type === 'ellpar' || state.type === 'parcyl') {
    const dir = state.type === 'ellpar' ? sp.w : sp.v;
    box.querySelector('[data-sign="1"]').innerHTML = `positive ${tex(dir)}`;
    box.querySelector('[data-sign="-1"]').innerHTML = `negative ${tex(dir)}`;
  }
  if (state.type === 'parcyl') {
    box.querySelector('[data-swap="0"]').innerHTML = tex(p);
    box.querySelector('[data-swap="1"]').innerHTML = tex(q);
  }
}

// Dragging a slider fires many input events; redraw at most once per frame.
let pending = false;
function scheduleUpdate() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    update();
  });
}

function update() {
  const t = state.type;
  if (t === 'plane' && !state.n.x && !state.n.y && !state.n.z) {
    $('ov-equation').innerHTML = '<p class="ov-warn">At least one of <i>A</i>, <i>B</i>, <i>C</i> must be nonzero for this to be a plane.</p>';
    viewer.setSurface(null);
    return;
  }
  const sp = spec();
  relabel(sp);
  $('ov-name').textContent = INFO[t].name;
  $('ov-equation').innerHTML =
    `<div class="ov-eq-row"><span class="ov-eq-label">Standard form</span>${tex(letterForm(sp), true)}</div>` +
    `<div class="ov-eq-row"><span class="ov-eq-label">This one</span>${tex(numberForm(sp), true)}</div>`;
  $('ov-about').innerHTML =
    `<p>${cap(withArticle(t))} ${INFO[t].looks}</p>` +
    `<p><b>How to recognize the equation:</b> ${INFO[t].algebra}.</p>` +
    `<ul>${facts(sp).map((f) => `<li>${f}</li>`).join('')}</ul>`;
  renderMath($('ov-about'));

  viewer.setSurface(sp);
  const coefs = specCoefs(sp);
  const fams = $('ov-families');
  fams.innerHTML = '';
  for (const axis of AXES) {
    const [h, v] = PLANE_AXES[axis];
    const fig = document.createElement('figure');
    fig.className = 'family';
    fig.innerHTML =
      `<figcaption>Planes $${axis} = k$<span class="sub">drawn in the $${h}${v}$-plane: ${traceFamily(coefs, axis).text}</span></figcaption>` +
      '<svg class="trace-plot" role="img"></svg><div class="legend"></div>';
    fams.appendChild(fig);
    fig.querySelector('.legend').innerHTML = drawFamily(fig.querySelector('svg'), coefs, axis, BOX);
  }
  renderMath(fams);
  updateSlice();
}

function updateSlice() {
  if (!viewer) return;
  const axis = $('ov-slice').querySelector('input:checked').value;
  const k = +$('ov-k').value / 10;
  const s = axis ? { axis, k } : null;
  $('ov-slice-controls').hidden = !s;
  $('ov-trace').hidden = !s;
  viewer.setSlice(s);
  if (!s || !viewer.spec) return;
  const plane = tex(`${axis} = ${k}`);
  $('ov-k-label').innerHTML = plane;
  drawTrace($('ov-trace-svg'), specCoefs(viewer.spec), axis, k, BOX);
  $('ov-trace-caption').innerHTML = `The trace in the plane ${plane}`;
}

// ---------- setup and routing ----------

export function initOverview() {
  const chips = $('ov-chips');
  chips.innerHTML =
    '<a class="ov-back" href="#overview">← All surfaces</a>' +
    [...QUADRICS, ...EXTRAS]
      .map((t) => `<a class="ov-chip" data-type="${t}" href="#overview/${t}">${INFO[t].name}</a>`)
      .join('');
  $('ov-slice').querySelectorAll('input').forEach((r) => r.addEventListener('change', updateSlice));
  $('ov-k').addEventListener('input', updateSlice);
  $('ov-reset').addEventListener('click', () => viewer?.resetView());
  $('ov-see-through').addEventListener('change', (e) => viewer?.setSeeThrough(e.target.checked));
}

// Show the overview for a hash like "#overview" or "#overview/cone".
export function showOverview(hash) {
  const type = hash.split('/')[1];
  if (type === 'summary') showSummary();
  else if (type && INFO[type]) openSurface(type);
  else showGallery();
  window.scrollTo(0, 0);
}
