{
// =====================================================================
// Engine: guided step player, in-browser ML, drawing helpers
// =====================================================================
const FG = window.FG;
const { esc, md } = FG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------------- drawing helpers ----------------
const probe = document.createElement("span"); probe.style.display = "none"; document.documentElement.appendChild(probe);
const col = (v) => { probe.style.color = "var(" + v + ")"; return getComputedStyle(probe).color; };
FG.pal = () => ({ navy: col("--navy2"), gold: "#c9a227", golddk: col("--golddk"), steel: col("--steel"), ink: col("--ink"), muted: col("--muted"), line: col("--line"), bg: col("--bg"), surface: col("--surface"), red: col("--red"), green: col("--green"), ice: col("--ice") });
FG.rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
FG.gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// SVG that redraws at real pixel size: draw(svg, W, H) returns markup
FG.svgIn = (box, draw) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("class", "full"); box.appendChild(s);
  const go = () => { const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return; s.setAttribute("viewBox", "0 0 " + W + " " + H); s.innerHTML = draw(W, H, FG.pal()); };
  const ro = new ResizeObserver(go); ro.observe(box);
  return { svg: s, redraw: go };
};
FG.canvasIn = (box, draw) => {
  const cv = document.createElement("canvas"); box.appendChild(cv);
  const st = { cv, ctx: cv.getContext("2d"), W: 0, H: 0 };
  const fit = () => { const r = box.getBoundingClientRect(); const d = window.devicePixelRatio || 1; st.W = r.width; st.H = r.height; cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); st.ctx.setTransform(d, 0, 0, d, 0, 0); draw(st, FG.pal()); };
  const ro = new ResizeObserver(fit); ro.observe(box);
  st.redraw = () => draw(st, FG.pal());
  return st;
};
FG.slider = (id, label, min, max, step, val, fmt = (v) => v) => '<label class="sl" for="' + id + '"><span class="lh"><span>' + label + '</span><span class="v" id="' + id + '-v">' + fmt(val) + '</span></span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></label>';
FG.bindSlider = (root, id, fmt, fn) => { const el = $("#" + id, root); const out = $("#" + id + "-v", root); const h = () => { out.textContent = fmt(+el.value); fn(+el.value); }; el.addEventListener("input", h); return el; };
FG.tableMini = (cols, rows, opts = {}) => '<div class="tw"><table class="mini' + (opts.cls ? " " + opts.cls : "") + '"><thead><tr>' + cols.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" + rows.map((r, i) => '<tr class="' + (opts.rowCls ? opts.rowCls(r, i) : "") + '">' + r.map((v) => (v === null || v === undefined ? '<td class="null">NULL</td>' : "<td>" + esc(v) + "</td>")).join("") + "</tr>").join("") + "</tbody></table></div>";
FG.fmt = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v) ? "–" : typeof v === "number" ? (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : +v.toFixed(d) + "") : v);

// ---------------- in-browser ML ----------------
const ML = (FG.ml = {});
ML.split = (n, frac, seed) => { const r = FG.rng(seed); const idx = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; } const k = Math.round(n * frac); return { train: idx.slice(k), test: idx.slice(0, k) }; };
// encode rows -> numeric matrix; schema[name] = 'num' | 'cat' | 'bool'
ML.encoder = (rows, feats, schema) => {
  const spec = feats.map((f) => {
    if (schema[f] === "cat") { const cats = [...new Set(rows.map((r) => r[f] ?? "(missing)"))].sort(); return { f, kind: "cat", cats: cats.slice(1), base: cats[0] }; }
    const vals = rows.filter((r) => r[f] !== null && r[f] !== undefined).map((r) => +r[f]).filter((v) => Number.isFinite(v)); const mu = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mu) ** 2, 0) / (vals.length || 1)) || 1;
    return { f, kind: "num", mu, sd };
  });
  const names = spec.flatMap((s) => (s.kind === "cat" ? s.cats.map((c) => s.f + " = " + c) : [s.f]));
  const row = (r) => spec.flatMap((s) => (s.kind === "cat" ? s.cats.map((c) => ((r[s.f] ?? "(missing)") === c ? 1 : 0)) : [Number.isFinite(+r[s.f]) && r[s.f] !== null ? (+r[s.f] - s.mu) / s.sd : 0]));
  return { names, spec, row, X: (rs) => rs.map(row) };
};
ML.solve = (A, b) => {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i] || 1e-12; for (let k = i + 1; k < n; k++) { const f = M[k][i] / d; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / (M[i][i] || 1e-12); } return x;
};
ML.linreg = (X, y, l2 = 1e-6) => {
  const Z = X.map((r) => [1, ...r]), p = Z[0].length;
  const A = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) + (i === j && i > 0 ? l2 * Z.length : 0)));
  const bb = Array.from({ length: p }, (_, i) => Z.reduce((s, r, k) => s + r[i] * y[k], 0));
  const w = ML.solve(A, bb);
  return { b: w[0], w: w.slice(1), predict: (x) => w[0] + x.reduce((s, v, i) => s + v * w[i + 1], 0) };
};
ML.logreg = (X, y, opt = {}) => {
  const n = X.length, p = X[0] ? X[0].length : 0, l2 = opt.l2 ?? 1e-3, pw = opt.posWeight ?? 1, it = opt.iters ?? 300;
  let w = Array(p).fill(0), b = 0; const m = Array(p + 1).fill(0), v = Array(p + 1).fill(0); const lr = 0.08;
  for (let t = 1; t <= it; t++) {
    const g = Array(p + 1).fill(0); let ws = 0;
    for (let i = 0; i < n; i++) { const xi = X[i]; let z = b; for (let j = 0; j < p; j++) z += w[j] * xi[j]; const pr = 1 / (1 + Math.exp(-z)); const wt = y[i] ? pw : 1; ws += wt; const e = (pr - y[i]) * wt; for (let j = 0; j < p; j++) g[j] += e * xi[j]; g[p] += e; }
    for (let j = 0; j <= p; j++) { let gj = g[j] / ws + (j < p ? l2 * w[j] : 0); m[j] = 0.9 * m[j] + 0.1 * gj; v[j] = 0.999 * v[j] + 0.001 * gj * gj; const st = (lr * (m[j] / (1 - 0.9 ** t))) / (Math.sqrt(v[j] / (1 - 0.999 ** t)) + 1e-8); if (j < p) w[j] -= st; else b -= st; }
  }
  return { w, b, predict: (x) => 1 / (1 + Math.exp(-(b + x.reduce((s, xv, j) => s + xv * w[j], 0)))) };
};
ML.auc = (s, y) => { const idx = s.map((v, i) => i).sort((a, b) => s[a] - s[b]); let rank = 0, pos = 0, sumR = 0; const n = s.length; let i = 0; while (i < n) { let j = i; while (j + 1 < n && s[idx[j + 1]] === s[idx[i]]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) if (y[idx[k]]) { sumR += avg; pos++; } i = j + 1; } rank = sumR; const neg = n - pos; return pos && neg ? (rank - (pos * (pos + 1)) / 2) / (pos * neg) : 0.5; };
ML.ap = (s, y) => { const idx = s.map((v, i) => i).sort((a, b) => s[b] - s[a]); const P = y.reduce((a, b) => a + b, 0); let tp = 0, ap = 0; idx.forEach((i, k) => { if (y[i]) { tp++; ap += tp / (k + 1); } }); return P ? ap / P : 0; };
ML.confusion = (s, y, t) => { let TP = 0, FP = 0, FN = 0, TN = 0; s.forEach((v, i) => { const p = v >= t; if (p && y[i]) TP++; else if (p) FP++; else if (y[i]) FN++; else TN++; }); return { TP, FP, FN, TN, precision: TP / (TP + FP || 1), recall: TP / (TP + FN || 1), accuracy: (TP + TN) / s.length }; };
ML.lift = (s, y, bins = 10) => { const idx = s.map((v, i) => i).sort((a, b) => s[b] - s[a]); const base = y.reduce((a, b) => a + b, 0) / y.length; const out = []; for (let b = 0; b < bins; b++) { const sl = idx.slice(Math.floor((b * idx.length) / bins), Math.floor(((b + 1) * idx.length) / bins)); const rate = sl.reduce((a, i) => a + y[i], 0) / (sl.length || 1); out.push({ decile: b + 1, rate, lift: base ? rate / base : 0 }); } return out; };
ML.rmse = (p, y) => Math.sqrt(p.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / p.length);
ML.mae = (p, y) => p.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) / p.length;
ML.r2 = (p, y) => { const mu = y.reduce((a, b) => a + b, 0) / y.length; const ss = y.reduce((s, v) => s + (v - mu) ** 2, 0); return 1 - p.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / ss; };
ML.quantile = (a, q) => { const s = [...a].sort((x, z) => x - z); const pos = (s.length - 1) * q; const lo = Math.floor(pos); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (pos - lo); };
ML.kmeans = (X, k, seed = 1, iters = 50) => {
  const r = FG.rng(seed); const C = [X[Math.floor(r() * X.length)].slice()];
  while (C.length < k) { const d = X.map((x) => Math.min(...C.map((c) => c.reduce((s, cv, j) => s + (cv - x[j]) ** 2, 0)))); const tot = d.reduce((a, b) => a + b, 0); let t = r() * tot, i = 0; while (t > d[i] && i < d.length - 1) { t -= d[i]; i++; } C.push(X[i].slice()); }
  let lab = Array(X.length).fill(0);
  for (let it = 0; it < iters; it++) {
    let ch = 0; X.forEach((x, i) => { let b = 0, bd = Infinity; C.forEach((c, j) => { const d = c.reduce((s, cv, q) => s + (cv - x[q]) ** 2, 0); if (d < bd) { bd = d; b = j; } }); if (lab[i] !== b) ch++; lab[i] = b; });
    C.forEach((c, j) => { const m = X.filter((_, i) => lab[i] === j); if (m.length) for (let q = 0; q < c.length; q++) c[q] = m.reduce((s, x) => s + x[q], 0) / m.length; });
    if (!ch && it) break;
  }
  const inertia = X.reduce((s, x, i) => s + C[lab[i]].reduce((a, cv, q) => a + (cv - x[q]) ** 2, 0), 0);
  return { labels: lab, centers: C, inertia };
};
ML.tokens = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !ML.STOP.has(w));
ML.STOP = new Set("the and for with this that have has are was were you your our from but not can cant get got its it's just all any been into out about what when will would there they them then than too very also one".split(" "));
ML.nbTrain = (docs, labels) => {
  const classes = [...new Set(labels)]; const cnt = {}, tot = {}, prior = {}; const vocab = new Set();
  classes.forEach((c) => { cnt[c] = {}; tot[c] = 0; prior[c] = 0; });
  docs.forEach((d, i) => { const c = labels[i]; prior[c]++; ML.tokens(d).forEach((w) => { cnt[c][w] = (cnt[c][w] || 0) + 1; tot[c]++; vocab.add(w); }); });
  const V = vocab.size;
  const scores = (d) => { const t = ML.tokens(d); return classes.map((c) => ({ c, s: Math.log(prior[c] / docs.length) + t.reduce((a, w) => a + Math.log(((cnt[c][w] || 0) + 1) / (tot[c] + V)), 0) })); };
  const predict = (d) => scores(d).sort((a, b) => b.s - a.s)[0].c;
  const top = (c, n = 8) => Object.keys(cnt[c]).map((w) => ({ w, r: Math.log(((cnt[c][w] || 0) + 1) / (tot[c] + V)) - Math.log(classes.filter((o) => o !== c).reduce((a, o) => a + (cnt[o][w] || 0), 0) + 1) + Math.log(classes.filter((o) => o !== c).reduce((a, o) => a + tot[o], 0) + V) })).sort((a, b) => b.r - a.r).slice(0, n).map((x) => x.w);
  return { classes, predict, scores, top };
};
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp((-z * z) / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
ML.Phi = Phi;
ML.twoProp = (x1, n1, x2, n2) => { const p1 = x1 / n1, p2 = x2 / n2, pp = (x1 + x2) / (n1 + n2); const se0 = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2)); const z = (p2 - p1) / se0; const se = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2); return { p1, p2, diff: p2 - p1, z, p: 2 * (1 - Phi(Math.abs(z))), lo: p2 - p1 - 1.96 * se, hi: p2 - p1 + 1.96 * se }; };

// ---------------- guided step player (lessons and cases) ----------------
// spec: { id, store: 'lessons'|'cases', kicker, title, steps, back, backLabel }
FG.playSteps = (el, spec) => {
  const experiments = spec.store === "lessons" ? FG.studio.labs.filter(l => l.lesson === spec.id) : [];
  const visual = spec.store === "lessons" && FG.visuals?.find(item => item.lesson === spec.id);
  const labLinks = (visual ? '<a class="btn sm" href="#visual-' + visual.id + '">Visual ML · ' + esc(visual.title) + '</a>' : '') + experiments.map(l => '<a class="btn sm" href="#lab-' + l.id + '">Lab · ' + esc(l.title) + '</a>').join("");
  const st = FG.S(); st[spec.store] = st[spec.store] || {};
  const rec = st[spec.store][spec.id] || { step: 0, first: {} };
  let i = Math.min(rec.step || 0, spec.steps.length - 1);
  const ctx = { shared: {} };
  const save = (extra) => { st[spec.store][spec.id] = Object.assign(rec, { step: i }, extra || {}); FG.save(); };
  const GR = ["mc", "num", "order", "triage", "sql", "fill", "explain"];
  const gradable = spec.steps.filter((s) => GR.includes(s.t)).length;
  const show = () => {
    const s = spec.steps[i]; let resolved = ![...GR, "task"].includes(s.t) || !!rec.first[i + "r"];
    const vizFn = Array.isArray(s.viz) ? FG.V[s.viz[0]](s.viz[1] || {}) : s.viz;
    el.innerHTML = '<div class="player"><div class="ptop"><a class="pback" href="' + spec.back + '">' + esc(spec.backLabel || "Back") + '</a><span class="pkick">' + esc(spec.kicker) + '</span></div>' + (labLinks ? '<div class="row">' + labLinks + '</div>' : '') + '<h1 class="ptitle">' + esc(spec.title) + '</h1><div class="segs">' + spec.steps.map((_, k) => '<i class="' + (k < i ? "done" : k === i ? "cur" : "") + '"></i>').join("") + '</div><div class="pstep">' + (s.h ? "<h2>" + md(s.h) + "</h2>" : "") + '<div class="pbody">' + [].concat(s.body || []).map((t) => "<p>" + md(t) + "</p>").join("") + "</div>" + (s.viz ? '<div class="pviz' + (s.vizTall ? " tall" : "") + (s.vizFree ? " free" : "") + '" id="pviz"></div>' : "") + (s.html ? '<div class="phtml">' + (typeof s.html === "function" ? s.html() : s.html) + "</div>" : "") + (s.q ? '<p class="pq">' + md(s.q) + "</p>" : "") + '<div id="pint"></div><div id="pfb"></div></div><div class="pnav"><button class="btn" id="pprev"' + (i === 0 ? " disabled" : "") + '>Back</button><button class="btn sm ai-only" id="pask">Ask Claude</button><button class="btn pri" id="pnext"' + (resolved ? "" : " disabled") + ">" + (i === spec.steps.length - 1 ? "Finish" : "Continue") + "</button></div></div>";
    const fb = $("#pfb", el), it = $("#pint", el), nextB = $("#pnext", el);
    const resolve = (ok, why, first) => {
      if (!(i + "r" in rec.first)) { rec.first[i + "r"] = 1; rec.first[i] = (first ?? ok) ? 1 : 0; if (spec.store === "lessons" && !rec.first[i] && GR.includes(s.t)) FG.reviewAdd(spec.id, i); if (spec.onResult) spec.onResult(i, !!rec.first[i]); }
      resolved = true; nextB.disabled = false;
      fb.innerHTML = '<div class="pfb ' + (ok ? "ok" : "bad") + '"><b>' + (ok ? (s.yes || "Right.") : (s.no || "Not quite.")) + "</b> " + md(why || "") + "</div>";
      save(); nextB.focus({ preventScroll: true }); const rb = nextB.getBoundingClientRect(); if (rb.bottom > window.innerHeight - 80) nextB.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    if (vizFn) { try { vizFn($("#pviz", el), { ctx, done: (msg) => { if (!resolved || s.t === "task") resolve(true, msg || s.why); }, note: (m) => (fb.innerHTML = m ? '<div class="pfb info">' + md(m) + "</div>" : "") }); } catch (e) { console.error(e); $("#pviz", el).innerHTML = '<div class="msg bad">Visual failed: ' + esc(e.message) + "</div>"; } }
    if (s.t === "mc") {
      // Optional: whyNot (one explanation per choice) and hints (a two-step ladder that also allows a second try).
      let tries = 0, hi = 0;
      it.innerHTML = '<div class="opts">' + s.choices.map((c, k) => '<button class="opt" data-k="' + k + '"><span class="ol">' + "ABCDEF"[k] + "</span><span>" + md(c) + "</span></button>").join("") + "</div>" + (s.hints ? '<div class="row"><button class="btn sm" type="button" id="phint">Hint</button></div>' : "");
      const hintBtn = $("#phint", el);
      const nextHint = () => { if (!s.hints || hi >= s.hints.length) return ""; const h = s.hints[hi++]; if (hintBtn && hi >= s.hints.length) hintBtn.disabled = true; return '<span class="phint"><b>Hint ' + hi + ".</b> " + md(h) + "</span>"; };
      if (hintBtn) hintBtn.addEventListener("click", () => { const h = nextHint(); if (h) fb.innerHTML = '<div class="pfb info">' + h + "</div>"; });
      it.addEventListener("click", (e) => {
        const b = e.target.closest(".opt"); if (!b || b.disabled || resolved) return; const k = +b.dataset.k; tries++;
        const wn = s.whyNot && s.whyNot[k] ? "**Why not that one:** " + s.whyNot[k] + " " : "";
        if (k !== s.a && s.hints && tries < 2) { b.disabled = true; b.classList.add("wrong"); if (!(i + "r" in rec.first)) rec.first[i] = 0; fb.innerHTML = '<div class="pfb bad"><b>Not quite.</b> ' + md(wn) + nextHint() + " Try once more.</div>"; return; }
        $$(".opt", it).forEach((o) => { o.disabled = true; if (+o.dataset.k === s.a) o.classList.add("right"); }); if (k !== s.a) b.classList.add("wrong"); resolve(k === s.a, (k === s.a ? "" : wn) + (s.why || ""), k === s.a && tries === 1);
      });
    } else if (s.t === "num") {
      it.innerHTML = '<form class="numq" id="nf"><input type="text" inputmode="decimal" id="na" placeholder="Your answer" autocomplete="off">' + (s.suffix ? '<span class="muted">' + esc(s.suffix) + "</span>" : "") + '<button class="btn pri sm" type="submit">Check</button><button class="btn sm" type="button" id="nshow">Show answer</button></form>';
      let tries = 0;
      $("#nf", el).addEventListener("submit", (e) => { e.preventDefault(); const v = parseFloat($("#na", el).value.replace(/[,%$\s]/g, "").replace(/[\u2212\u2013]/g, "-")); if (!Number.isFinite(v)) return; tries++; const ok = Math.abs(v - s.ans) <= (s.tol ?? 0.01 * Math.abs(s.ans || 1)); if (ok || tries >= 3) resolve(ok, (ok ? "" : "The answer is " + FG.fmt(s.ans, 3) + (s.suffix ? " " + s.suffix : "") + ". ") + s.why, ok && tries === 1); else { if (!(i + "r" in rec.first)) rec.first[i] = 0; fb.innerHTML = '<div class="pfb bad">Not yet. Try again (' + (3 - tries) + " left)." + (s.hints && s.hints[tries - 1] ? ' <span class="phint"><b>Hint ' + tries + ".</b> " + md(s.hints[tries - 1]) + "</span>" : s.hint ? " Hint: " + md(s.hint) : "") + "</div>"; } });
      $("#nshow", el).addEventListener("click", () => { $("#na", el).value = s.ans; resolve(false, "The answer is " + FG.fmt(s.ans, 3) + (s.suffix ? " " + s.suffix : "") + ". " + s.why); });
    } else if (s.t === "order") {
      const pool = s.items.map((_, k) => k).sort(() => Math.random() - 0.5); const placed = [];
      const draw = (checked) => { it.innerHTML = '<div class="chips" style="margin-bottom:10px">' + pool.filter((k) => !placed.includes(k)).map((k) => '<button class="chip" data-k="' + k + '">' + md(s.items[k]) + "</button>").join("") + '</div><div class="slots">' + s.items.map((_, k) => { const v = placed[k]; return '<div class="slot ' + (checked ? (v === k ? "ok" : "bad") : "") + '"><span class="sn">' + (k + 1) + "</span><span>" + (v !== undefined ? md(s.items[v]) : '<span class="muted small">tap an item above</span>') + "</span><span></span></div>"; }).join("") + '</div><div class="row" style="margin-top:10px"><button class="btn sm" id="oclr">Clear</button></div>'; };
      it.addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c && !resolved) { placed.push(+c.dataset.k); draw(); if (placed.length === s.items.length) { draw(true); resolve(placed.every((v, k) => v === k), s.why); } } if (e.target.closest("#oclr") && !resolved) { placed.length = 0; draw(); } });
      draw();
    } else if (s.t === "triage") {
      const O = s.opts || [["feature", "Feature"], ["target", "Target"], ["id", "ID / not a feature"], ["leak", "Leakage"]];
      const pick = {};
      it.innerHTML = '<div class="triage">' + s.cols.map((c, k) => '<div class="tri" data-k="' + k + '"><div><b class="mono">' + esc(c.name) + '</b><div class="small muted">' + md(c.desc || "") + '</div></div><div class="seg">' + O.map(([v, l]) => '<button type="button" data-v="' + v + '">' + l + "</button>").join("") + '</div><div class="trw small"></div></div>').join("") + '</div><button class="btn pri sm" id="tchk" style="margin-top:12px" disabled>Check all</button>';
      it.addEventListener("click", (e) => { const b = e.target.closest(".tri .seg button"); if (!b || resolved) return; const row = b.closest(".tri"); $$("button", row).forEach((x) => x.classList.toggle("on", x === b)); pick[row.dataset.k] = b.dataset.v; $("#tchk", el).disabled = Object.keys(pick).length < s.cols.length; });
      $("#tchk", el).addEventListener("click", () => { let right = 0; s.cols.forEach((c, k) => { const row = $('.tri[data-k="' + k + '"]', it); const ok = pick[k] === c.ans; if (ok) right++; row.classList.add(ok ? "ok" : "bad"); $(".trw", row).innerHTML = (ok ? "" : "<b>" + esc(O.find((o) => o[0] === c.ans)[1]) + ".</b> ") + md(c.why || ""); }); resolve(right === s.cols.length, right + " of " + s.cols.length + " right. " + (s.why || "")); $("#tchk", el).disabled = true; });
    } else if (s.t === "sql") {
      const key = spec.id + ":" + i; FG.sqlDrafts = FG.sqlDrafts || {};
      it.innerHTML = '<div class="lsql"><textarea class="editor sqled" id="lsq" spellcheck="false" autocapitalize="off" autocomplete="off">' + esc(FG.sqlDrafts[key] ?? s.starter ?? "SELECT ") + '</textarea><div class="row"><button class="btn sm" id="lsrun">Run <span class="muted small">Ctrl+Enter</span></button><button class="btn pri sm" id="lschk">Check</button>' + (s.hint ? '<button class="btn sm" id="lshint">Hint</button>' : "") + '<button class="btn sm" id="lssol">Show solution</button>' + (s.tables ? '<span class="small muted">Peek: ' + s.tables.map((t) => '<button type="button" class="tblp" data-t="' + esc(t) + '">' + esc(t) + "</button>").join(" ") + "</span>" : "") + '</div><div id="lsout" class="lsout"></div></div>';
      const ta = $("#lsq", el), out = $("#lsout", el); let tries = 0;
      ta.addEventListener("input", () => (FG.sqlDrafts[key] = ta.value));
      const db = async () => { const d = await FG.sql.getDB(); if (s.setup && !FG.sql.done[s.setup]) { d.exec(s.setup); FG.sql.done[s.setup] = 1; } return d; };
      const run = async () => { out.innerHTML = '<div class="msg info">Running…</div>'; try { const d = await db(); const r = FG.sql.run(d, ta.value); out.innerHTML = FG.sql.table(r, 60); return r; } catch (er) { out.innerHTML = '<div class="msg bad">' + esc(er.message) + "</div>"; return null; } };
      $("#lsrun", el).addEventListener("click", run);
      $$(".tblp", el).forEach((bt) => bt.addEventListener("click", async () => { try { const d = await db(); const r = FG.sql.run(d, "SELECT * FROM " + bt.dataset.t + " LIMIT 5"); out.innerHTML = '<div class="small muted" style="margin-bottom:4px">First 5 rows of <b>' + esc(bt.dataset.t) + "</b> (" + r.cols.length + " columns)</div>" + FG.sql.table(r, 5); } catch (er) { out.innerHTML = '<div class="msg bad">' + esc(er.message) + "</div>"; } }));
      ta.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); $("#lschk", el).click(); } else if (ev.key === "Tab" && !ev.shiftKey) { ev.preventDefault(); const p = ta.selectionStart; ta.setRangeText("  ", p, ta.selectionEnd, "end"); } });
      $("#lschk", el).addEventListener("click", async () => {
        const r = await run(); if (!r) { tries++; return; }
        const d = await db(); const exp = FG.sql.run(d, s.sol); const c = FG.sql.same(r, exp, !!s.ordered);
        if (c.ok) { resolve(true, s.why || "Your query returns exactly the expected result.", tries === 0); }
        else { tries++; if (!(i + "r" in rec.first)) rec.first[i] = 0; fb.innerHTML = '<div class="pfb bad"><b>Not yet.</b> ' + esc(c.why) + (s.hint && tries >= 2 ? " Hint: " + md(s.hint) : "") + "</div>"; }
      });
      if (s.hint) $("#lshint", el).addEventListener("click", () => (fb.innerHTML = '<div class="pfb info"><b>Hint.</b> ' + md(s.hint) + "</div>"));
      $("#lssol", el).addEventListener("click", () => { ta.value = s.sol; FG.sqlDrafts[key] = s.sol; run(); if (!resolved) resolve(false, "Here is one correct query. Read it line by line, then run it. " + (s.why || "")); });
      if (resolved) fb.innerHTML = '<div class="pfb ok"><b>Solved.</b> ' + md(s.why || "") + "</div>";
    } else if (s.t === "fill") {
      const blanks = []; const RX = s.code.includes("\u27e6") ? /\u27e6(.+?)\u27e7/g : /\[\[(.+?)\]\]/g; const html = esc(s.code).replace(RX, (_, g) => { const opts = g.split("|"); const a = opts.findIndex((o) => o.startsWith("*")); const k = blanks.length; blanks.push(a); return '<select class="fsel" data-k="' + k + '"><option value="">  ?  </option>' + opts.map((o, j) => '<option value="' + j + '">' + o.replace(/^\*/, "") + "</option>").join("") + "</select>"; });
      it.innerHTML = '<pre class="fillcode">' + html + '</pre><div class="row"><button class="btn pri sm" id="fchk">Check</button><button class="btn sm" id="fshow">Show answer</button></div>';
      let tries = 0; const sels = $$(".fsel", it);
      const reveal = () => sels.forEach((x) => { x.value = blanks[+x.dataset.k]; x.classList.remove("bad"); x.classList.add("ok"); x.disabled = true; });
      $("#fchk", el).addEventListener("click", () => { if (sels.some((x) => x.value === "")) { fb.innerHTML = '<div class="pfb info">Fill every blank first.</div>'; return; } tries++; let all = true; sels.forEach((x) => { const ok = +x.value === blanks[+x.dataset.k]; x.classList.toggle("ok", ok); x.classList.toggle("bad", !ok); if (!ok) all = false; }); if (all || tries >= 3) { reveal(); resolve(all, (all ? "" : "Correct answer filled in. ") + (s.why || ""), all && tries === 1); } else { if (!(i + "r" in rec.first)) rec.first[i] = 0; fb.innerHTML = '<div class="pfb bad">Red blanks are wrong. ' + (3 - tries) + " tries left." + (s.hint ? " Hint: " + md(s.hint) : "") + "</div>"; } });
      $("#fshow", el).addEventListener("click", () => { reveal(); if (!resolved) resolve(false, s.why || ""); });
      if (resolved) reveal();
    } else if (s.t === "explain") {
      // Free-text answer. With Claude available it is graded against s.rubric and s.traps; otherwise the learner checks it against the rubric.
      const key = spec.id + ":" + i; FG.explainDrafts = FG.explainDrafts || {};
      let tries = 0, hi = 0;
      it.innerHTML = '<div class="explain"><textarea class="ivans exans" id="exa" aria-label="Your answer" placeholder="Write your answer in your own words. A few sentences is enough.">' + esc(FG.explainDrafts[key] || "") + '</textarea><div class="row"><button class="btn pri sm" type="button" id="exchk">' + (FG.sample ? "Check my answer" : "Compare with the checklist") + "</button>" + (s.hints ? '<button class="btn sm" type="button" id="exhint">Hint</button>' : "") + '<button class="btn sm" type="button" id="exshow">Show model answer</button></div><div id="exout"></div></div>';
      const ta = $("#exa", el), out = $("#exout", el);
      ta.addEventListener("input", () => (FG.explainDrafts[key] = ta.value));
      const modelHTML = () => '<div class="why exmodel"><b>Model answer.</b> ' + md(s.model) + "</div>";
      const finish = (rating) => {
        const stx = FG.S(); stx.explain = stx.explain || {}; stx.explain[key] = { r: rating, ts: Date.now() }; FG.save();
        $("#exchk", el).disabled = true; ta.readOnly = true;
        out.insertAdjacentHTML("beforeend", modelHTML());
        resolve(rating === 2, rating === 2 ? s.why || "You covered every point." : (rating === 1 ? "Partly there. " : "") + "Compare your answer with the model answer below, then read it once more in your own words. " + (s.why || ""), rating === 2 && tries === 1);
      };
      const checklist = () => {
        out.innerHTML = '<div class="why"><b>Check your answer against each point.</b><ul class="exlist">' + s.rubric.map((r, k) => '<li><label><input type="checkbox" data-k="' + k + '"> ' + md(r) + "</label></li>").join("") + "</ul>" + (s.traps && s.traps.length ? '<p class="small"><b>Common mistakes:</b> ' + s.traps.map(md).join(" · ") + "</p>" : "") + '<p class="small muted">How did you do?</p><div class="grade"><button class="g0" type="button" data-r="0">Missed</button><button class="g1" type="button" data-r="1">Partial</button><button class="g2" type="button" data-r="2">Nailed it</button></div></div>';
        $(".grade", out).addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b || resolved) return; $$(".grade button", out).forEach((x) => (x.disabled = true)); finish(+b.dataset.r); });
      };
      const grade = async (ans) => {
        out.innerHTML = '<div class="why" id="exg">Checking your answer…</div>';
        const prompt = "You are a patient tutor checking a beginner's written answer in a data science course. Be warm, direct and specific. Use plain language and short sentences. Do not use em dashes. No hollow praise. Stay under 150 words.\n\nQuestion: " + s.q + "\nA complete answer covers these points:\n- " + s.rubric.join("\n- ") + (s.traps && s.traps.length ? "\nCommon misconceptions to watch for:\n- " + s.traps.join("\n- ") : "") + "\n\n" + (tries < 2 ? "This is the learner's first try. Do NOT give away the full answer or the missing points directly. Point toward them." : "This is the learner's second try. You may now explain any point they still miss.") + "\n\nLearner's answer:\n<<<\n" + ans.slice(0, 3000) + "\n>>>\n\nReply in exactly this format:\nVerdict: nailed, partial or missed (one word)\nWhat you got right: (one or two short bullets, or 'Not yet')\nWhat's missing: (one or two short bullets, or 'Nothing')\nWatch out: (only if they hold one of the misconceptions; name it kindly)\nThink about this: (one question that points toward the gap)";
        try {
          const r = await FG.sample(prompt, { cache: false, onText: ({ text }) => { const g = $("#exg", el); if (g) g.innerHTML = FG.aiFormat(text.replace(/^\s*verdict:.*$/im, "")); } });
          const m = /verdict:\s*\**\s*(nailed|partial|missed)/i.exec(r.text || ""); const rating = m ? { missed: 0, partial: 1, nailed: 2 }[m[1].toLowerCase()] : 1;
          out.innerHTML = '<div class="why"><span class="pill exv exv' + rating + '">' + ["Missed", "Partial", "Nailed it"][rating] + "</span>" + FG.aiFormat(String(r.text || "").replace(/^\s*verdict:.*$/im, "")) + "</div>";
          if (rating === 2 || tries >= 2) finish(rating);
          else { if (!(i + "r" in rec.first)) rec.first[i] = 0; out.insertAdjacentHTML("beforeend", '<div class="pfb info">Revise your answer above, then check it again. After a second try you will see the model answer.</div>'); }
        } catch (err) { out.innerHTML = '<div class="msg info">Claude could not check this right now, so use the checklist instead.</div>'; checklist(); }
      };
      $("#exchk", el).addEventListener("click", () => { const ans = ta.value.trim(); if (resolved) return; if (ans.length < 15) { fb.innerHTML = '<div class="pfb info">Write a sentence or two first. Saying it in your own words is how you find out what you know.</div>'; return; } fb.innerHTML = ""; tries++; if (FG.sample) grade(ans); else checklist(); });
      if (s.hints) $("#exhint", el).addEventListener("click", () => { if (hi >= s.hints.length) return; fb.innerHTML = '<div class="pfb info"><span class="phint"><b>Hint ' + (hi + 1) + ".</b> " + md(s.hints[hi]) + "</span></div>"; hi++; if (hi >= s.hints.length) $("#exhint", el).disabled = true; });
      $("#exshow", el).addEventListener("click", () => { if (resolved) return; tries = Math.max(tries, 1); $("#exshow", el).disabled = true; finish(0); });
      if (resolved) { ta.readOnly = true; $("#exchk", el).disabled = true; $("#exshow", el).disabled = true; out.innerHTML = modelHTML(); }
    } else if (s.t === "task" && rec.first[i + "r"]) { fb.innerHTML = '<div class="pfb ok"><b>Done.</b> ' + md(s.why || "") + "</div>"; }
    $("#pprev", el).addEventListener("click", () => { i--; save(); show(); window.scrollTo(0, 0); });
    nextB.addEventListener("click", () => {
      if (i < spec.steps.length - 1) { i++; save(); show(); window.scrollTo(0, 0); return; }
      const right = spec.steps.filter((st2, k) => GR.includes(st2.t) && rec.first[k]).length;
      save({ done: Date.now(), score: gradable ? right / gradable : 1 });
      el.innerHTML = '<div class="player"><div class="ptop"><a class="pback" href="' + spec.back + '">' + esc(spec.backLabel || "Back") + '</a></div><div class="pdone"><div class="score">' + (gradable ? right + "/" + gradable : "Done") + '</div><h1 class="ptitle">' + esc(spec.title) + '</h1><p class="lead">' + (gradable ? "Correct on the first try. " : "") + esc(spec.doneText || "Finished.") + '</p><div class="row"><button class="btn" id="again">Restart</button>' + labLinks + (spec.next ? '<a class="btn pri" href="' + spec.next.href + '">Next: ' + esc(spec.next.title) + "</a>" : "") + '<a class="btn" href="' + spec.back + '">' + esc(spec.backLabel || "Back") + "</a></div></div></div>";
      $("#again", el).addEventListener("click", () => { rec.first = {}; i = 0; save({ done: rec.done }); show(); });
      window.scrollTo(0, 0);
    });
    $("#pask", el).addEventListener("click", () => FG.ask({ title: spec.title, context: "Guided " + spec.store.slice(0, -1) + ": " + spec.title + "\nCurrent step: " + (s.h || "") + (s.code ? "\nCode: " + s.code : "") + (s.t === "sql" ? "\nSQL task. Tables: " + (s.tables || []).join(", ") : "") + "\n" + [].concat(s.body || []).join("\n") + "\n" + (s.q || "") + (s.choices ? "\nChoices: " + s.choices.join(" | ") : "") + (s.why ? "\nExplanation: " + s.why : "") + (spec.context ? "\n\n" + spec.context : ""), starter: "Explain this step another way, with a concrete example." }));
    document.onkeydown = (e) => { if (e.key === "Enter" && nextB.isConnected && !nextB.disabled && !/INPUT|TEXTAREA|BUTTON|SELECT|A/.test(document.activeElement.tagName)) nextB.click(); };
  };
  show();
};

// ---------------- review queue for missed lesson questions ----------------
// A gradable lesson step missed on the first try (or rated partial) is queued and comes back on a spaced schedule.
const REVIEW_DAYS = [1, 3, 7, 16, 35];
const DAY_MS = 86400000;
FG.reviewAdd = (lesson, step) => {
  const st = FG.S(); st.lreview = st.lreview || {};
  const key = lesson + ":" + step;
  st.lreview[key] = { l: lesson, s: step, box: 1, due: Date.now() + DAY_MS, added: (st.lreview[key] || {}).added || Date.now() };
  FG.save();
};
FG.reviewItems = (all) => {
  const st = FG.S(); const now = Date.now();
  return Object.entries(st.lreview || {}).filter(([, r]) => {
    const l = (FG.lessons || []).find((x) => x.id === r.l);
    return l && l.steps[r.s] && (all || r.due <= now);
  }).sort((a, b) => a[1].due - b[1].due);
};
FG.renderReview = (el) => {
  const all = /[?&]all=1/.test(location.hash) || FG.reviewAll;
  FG.reviewAll = false;
  const items = FG.reviewItems(all).slice(0, 12);
  const waiting = FG.reviewItems(true).length;
  if (!items.length) {
    el.innerHTML = '<div class="wrap"><div class="crumb"><a href="#practice">Practice</a></div><h1>Missed lesson questions</h1><p class="lead">' + (waiting ? waiting + (waiting === 1 ? " question is" : " questions are") + " waiting, but none is due yet. Questions come back 1, 3, 7, 16 and 35 days apart as you get them right." : "Nothing to review. When you miss a lesson question on the first try, it lands here and comes back the next day.") + '</p><div class="row">' + (waiting ? '<button class="btn pri" id="revall">Review them now anyway</button>' : "") + '<a class="btn" href="#lessons">Go to lessons</a></div></div>';
    const b = $("#revall", el); if (b) b.addEventListener("click", () => { FG.reviewAll = true; FG.renderReview(el); });
    return;
  }
  const steps = items.map(([, r]) => { const l = FG.lessons.find((x) => x.id === r.l); const s = l.steps[r.s]; return Object.assign({}, s, { h: s.h || "From: " + l.title }); });
  const st = FG.S(); st.reviewRuns = {};
  FG.playSteps(el, {
    id: "run", store: "reviewRuns", kicker: "Review · " + items.length + (items.length === 1 ? " question" : " questions"), title: "Missed lesson questions", steps, back: "#practice", backLabel: "Practice",
    doneText: "Questions you got right move further out. Missed ones come back tomorrow.",
    onResult: (k, ok) => {
      const s2 = FG.S(); const [key, r] = items[k]; if (!s2.lreview || !s2.lreview[key]) return;
      if (ok) { r.box += 1; if (r.box > REVIEW_DAYS.length) delete s2.lreview[key]; else s2.lreview[key] = Object.assign(r, { due: Date.now() + REVIEW_DAYS[r.box - 1] * DAY_MS }); }
      else s2.lreview[key] = Object.assign(r, { box: 1, due: Date.now() + DAY_MS });
      FG.save();
    },
  });
};
(FG.routes = FG.routes || {})["review-missed"] = FG.renderReview;
}
