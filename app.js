// Eye to Eye: an endless zoom. frames.js defines FRAMES, a ring of images where each
// one holds the next at `child: [cx, cy, scale]` (fractions of its own width).
{
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const F = FRAMES, N = F.length, mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), ramp = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));

// ---- depth: the log of the zoom, measured from the first portrait
let D = 0;
F.forEach(f => { f.at = D; f.len = -Math.log(f.child[2]); D += f.len; });
// the point every nested image closes in on, seen from each frame; the camera glides relative to it
F.forEach((f, i) => {
  let p = [.5, .5];
  for (let j = i + N * 2 - 1; j >= i; j--) { const [x, y, s] = F[j % N].child; p = [x + (p[0] - .5) * s, y + (p[1] - .5) * s]; }
  f.focus = p;
  // apparent size at which this image is first drawn, two levels ahead
  f.born = F[(i + N - 2) % N].child[2] * F[(i + N - 1) % N].child[2];
});
const seg = d => { d = mod(d, D); let i = N - 1; while (i > 0 && F[i].at > d) i--; return [i, (d - F[i].at) / F[i].len]; };
const key = (name, d) => { const [i, t] = seg(d), a = F[i][name] || 0, b = F[(i + 1) % N][name] || 0; return mix(a, b, ease(t)); };

// ---- WebGL
const cv = $('view'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
if (!gl) { $('msg').textContent = 'This page needs WebGL 2, which this browser does not offer.'; throw new Error('no webgl2'); }
const program = fs => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
};
const scene = program(SCENE), film = program(FILM);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
const fboTex = gl.createTexture(), fbo = gl.createFramebuffer();
let W = 0, H = 0, quality = 1;
const resize = () => {
  const r = Math.min(devicePixelRatio || 1, 2) * quality, max = 2200;
  let w = Math.max(2, innerWidth * r), h = Math.max(2, innerHeight * r); const k = Math.min(1, max / Math.max(w, h));
  W = cv.width = Math.round(w * k); H = cv.height = Math.round(h * k);
  gl.bindTexture(gl.TEXTURE_2D, fboTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
};
addEventListener('resize', () => { stale = true; }); resize();

// ---- images: decode all, keep only the neighbours on the GPU
let got = 0;
const progress = () => { got++; $('bar').style.width = 100 * got / N + '%'; };
const fetchImage = async f => {
  const im = new Image(); im.src = f.src; await im.decode(); f.im = im; progress();
};
const upload = f => {
  if (f.tex || !f.im) return;
  f.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, f.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.im); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
};
const near = (i, j) => { const k = mod(i - j, N); return Math.min(k, N - k); };

// ---- camera
let depth = START_DEPTH(F), target = depth, vel = 0, auto = false, idle = 0, moved = false;
const draw = (time, dt) => {
  const [i, t] = seg(depth), f = F[i], w = Math.exp(-t * f.len), after = F[(i + 1) % N];
  // each image is framed exactly at its own depth, and the drift between them starts and ends gently
  const g = ease(Math.pow(t, 1.5)), [cx, cy] = [0, 1].map(a => f.focus[a] - w * mix(f.focus[a] - .5, after.focus[a] - .5, g));
  const prev = F[mod(i - 1, N)], n1 = F[(i + 1) % N], n2 = F[(i + 2) % N];
  const cur = [cx, cy, w];
  const up = (m, c) => [c[0] + (m[0] - .5) * c[2], c[1] + (m[1] - .5) * c[2], m[2] * c[2]];
  const down = (m, c) => [(m[0] - c[0]) / c[2] + .5, (m[1] - c[1]) / c[2] + .5, m[2] / c[2]];
  const m0 = prev.cut ? cur : up(cur, prev.child), m2 = down(cur, f.child), m3 = down(m2, n1.child);
  // a "cut" frame hands over behind solid cloud, so its child is never shown nested inside it
  const L = [[prev.cut ? f : prev, m0, 1], [f, cur, 1], [n1, m2, f.cut ? 0 : 1], [n2, m3, f.cut || n1.cut ? 0 : 1]];
  for (let j = -2; j <= 3; j++) upload(F[mod(i + j, N)]);
  F.forEach((g, j) => { if (g.tex && near(i, j) > 5) { gl.deleteTexture(g.tex); g.tex = null; } });
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.useProgram(scene.p);
  const u = scene.u;
  L.forEach(([g, m, a], q) => {
    gl.activeTexture(gl.TEXTURE0 + q); gl.bindTexture(gl.TEXTURE_2D, g.tex || null);
    gl.uniform1i(u['t' + q], q); gl.uniform3f(u['m' + q], ...m); L[q][3] = g.tex ? a : 0;
  });
  // scenes marked `glow` begin as pure light inside their parent, and turn solid as they fill the view
  const size = m => 1 / m[2], lit = L.map(([g, m]) => g.glow ? 1 - ramp(.75, 1.9, size(m)) : 0);
  for (let q = 1; q < 4; q++) lit[q] = Math.max(lit[q], lit[q - 1] * (q > 1 ? 1 : 0));   // what is inside a glowing scene glows too
  // every scene fades up from nothing as it approaches, so none can pop in
  L.forEach((l, q) => { if (q) l[3] *= ramp(l[0].born, l[0].reveal || .30, size(l[1])); });
  gl.uniform4f(u.seed, ...L.map(([g]) => F.indexOf(g) + 1));
  gl.uniform4f(u.solid, ...L.map(([, m]) => ramp(1.3, 2.4, size(m))));
  gl.uniform4f(u.lit, ...lit);
  gl.uniform4f(u.dim, ...L.map(([g, m], q) => q && g.glow ? .96 * ramp(.22, 1.05, size(m)) : 0));
  gl.uniform4f(u.on, L[0][3], L[1][3], L[2][3], L[3][3]);
  gl.uniform2f(u.res, W, H); gl.uniform1f(u.time, calm ? 0 : time % 4000); gl.uniform1f(u.zoom, depth + 40);
  gl.uniform1f(u.live, calm ? 0 : key('live', depth)); gl.uniform1f(u.starAmt, key('stars', depth)); gl.uniform1f(u.dustAmt, key('dust', depth));
  const warm = [1, .8, .55], d0 = f.dustCol || warm, d1 = n1.dustCol || warm; gl.uniform3f(u.dustCol, ...d0.map((x, a) => mix(x, d1[a], ease(t))));
  // clouds rise toward the cut and part after it
  const c = F.findIndex(g => g.cut), at = F[c].at + F[c].len; let dd = mod(depth - at + D / 2, D) - D / 2;
  const cl = dd < 0 ? ramp(-1.0, -.12, dd) : 1 - mix(clamp((dd - .02) / .66, 0, 1), ramp(.02, .68, dd), .4);
  gl.uniform1f(u.cloudAmt, cl * 1.15); gl.uniform1f(u.cover, dd < 0 ? ramp(-.22, -.03, dd) : 1 - ramp(.02, .22, dd));
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(film.p); gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, fboTex); gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(film.u.s, 0); gl.uniform2f(film.u.res, W, H); gl.uniform1f(film.u.speed, calm ? 0 : vel);
  gl.uniform1f(film.u.time, calm ? 0 : time % 97); gl.uniform1f(film.u.fade, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

// ---- captions: which place, and how wide the view is
const ly = 9.4607e15, num = x => x >= 100 ? (+x.toPrecision(2)).toLocaleString('en') : x >= 10 ? Math.round(x) + '' : (+x.toPrecision(2)) + '';
const say = m => {
  const table = [[ly * 1e9, 'billion light-years'], [ly * 1e6, 'million light-years'], [ly, 'light-years'], [2.9e11, 'times the Earth–Sun distance', 1.496e11], [1e9, 'million kilometres'], [1e3, 'kilometres'], [1, 'metres'], [1e-2, 'centimetres'], [1e-3, 'millimetres'], [1e-6, 'micrometres'], [1e-9, 'nanometres']];
  for (const [k, n, unit] of table) if (m >= k * .95) { const v = m / (unit || k); return num(v) + ' ' + (num(v) === '1' ? n.replace(/s$/, '') : n) + ' across'; }
  return num(m / 1e-9) + ' nanometres across';
};
let shown = '';
const caption = () => {
  const [i, t] = seg(depth), f = F[i], b = F[(i + 1) % N], g = t > .62 ? b : f;
  if (g.name !== shown) { shown = g.name; $('name').style.opacity = 0; setTimeout(() => { $('name').textContent = shown; $('name').style.opacity = 1; }, 220); }
  $('size').textContent = f.id === 'dna' && t > .12 && t < .9 ? 'Where the smallest scale meets the largest' : f.cut && t > .8 ? 'Through the clouds' : say(Math.exp(mix(Math.log(f.width), Math.log(f.cut ? f.width * f.child[2] : b.width), t)));
};

// ---- the ring: where in the loop, and how many times round
const ring = $('ring'), pt = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r].map(x => x.toFixed(2)).join(' ');
const base = depth;
$('ticks').innerHTML = F.filter(f => f.tick).map(f => { const a = 2 * Math.PI * (f.at - base) / D; const [x, y] = pt(a, 26).split(' '), [X, Y] = pt(a, 34).split(' '); return `<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`; }).join('');
const dial = () => {
  const q = mod(depth - base, D) / D, a = q * 2 * Math.PI;
  $('arc').setAttribute('d', q < .002 ? '' : `M0 -30A30 30 0 ${q > .5 ? 1 : 0} 1 ${pt(a, 30)}`);
  const [x, y] = pt(a, 30).split(' '); $('dot').setAttribute('cx', x); $('dot').setAttribute('cy', y);
  $('lap').textContent = Math.floor((depth - base) / D + 1e-6) + 1; ring.setAttribute('aria-valuenow', Math.round(q * 100)); ring.setAttribute('aria-valuetext', shown);
};

// ---- input
const push = x => { target += x; idle = 0; if (!moved) { moved = true; document.body.classList.add('moved'); } };
addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1; push(clamp(e.deltaY * k, -260, 260) * (e.ctrlKey ? -.012 : .0021)); }, { passive: false });
const ptr = new Map(); let pinch = 0, fling = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, e.clientY); fling = 0; pinch = 0; ptr.set(e.pointerId, [e.clientX, e.clientY]); });
cv.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) return; const o = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 1) { const x = (o[1] - e.clientY) * .0075; push(x); fling = mix(fling, x, .4); }
  else { const [a, b] = [...ptr.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) push(Math.log(q / pinch) * 1.3); pinch = q; }
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (ptr.delete(e.pointerId) && !ptr.size) push(fling * 14); fling = 0; pinch = 0; });
addEventListener('keydown', e => {
  const s = { ArrowDown: .5, ArrowRight: .5, ArrowUp: -.5, ArrowLeft: -.5, PageDown: 2, PageUp: -2 }[e.key] ?? (e.key === ' ' && !/BUTTON/.test(e.target.tagName) ? (e.shiftKey ? -2 : 2) : 0);
  if (s) { e.preventDefault(); push(s); }
});
const spin = e => {
  const r = ring.getBoundingClientRect(), a = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)), q = mod(a / 2 / Math.PI, 1);
  let d = q * D - mod(target - base, D); d = mod(d + D / 2, D) - D / 2; push(d);
};
ring.addEventListener('pointerdown', e => { ring.setPointerCapture(e.pointerId); spin(e); });
ring.addEventListener('pointermove', e => { if (ring.hasPointerCapture(e.pointerId)) spin(e); });
$('auto').onclick = () => { auto = !auto; $('auto').setAttribute('aria-pressed', auto); push(0); };
$('sound').onclick = async () => { const on = await Sound.toggle(); $('sound').setAttribute('aria-pressed', on); };

// ---- loop
let last = 0, slow = 0, frames = 0, stale = false;
const tick = now => {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; idle += dt;
  if (stale) { stale = false; resize(); }                     // resizing clears the canvas, so do it just before drawing
  if (auto) target += dt * .42;
  const [i] = seg(target);                                    // wait politely for images still arriving
  const before = depth; depth += (target - depth) * (1 - Math.exp(-dt * (calm ? 14 : 3.6)));
  const [k] = seg(depth); if (!F[(k + 1) % N].im || !F[k].im) { depth = before; }
  vel = mix(vel, (depth - before) / dt, .25);
  draw(now / 1000, dt); caption(); dial(); Sound.update(mod(depth, D), vel, key);
  // drop the resolution a step if the device cannot keep up
  if (++frames > 40 && frames < 1500) { slow = mix(slow, dt, .05); if (slow > .034 && quality > .5) { quality *= .8; slow = .016; frames = 0; stale = true; } }
};
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });

(async () => {
  const first = seg(depth)[0], order = F.map((f, i) => [mod(i - first + 2, N), f]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  try { await Promise.all(order.slice(0, 7).map(fetchImage)); } catch (e) { $('msg').textContent = 'Some images did not load. Reload to try again.'; return; }
  requestAnimationFrame(tick); $('load').classList.add('done'); window.ready = true;
  for (const f of order.slice(7)) { try { await fetchImage(f); } catch (e) { setTimeout(() => fetchImage(f).catch(() => {}), 3000); } }
  window.allReady = true;
})();
window.eye = { go: d => { depth = target = d; vel = 0; document.body.classList.add('moved'); }, D, seg, F };   // for testing from the console
}
