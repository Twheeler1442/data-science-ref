{
// =====================================================================
// Statistics curriculum with simulators
// =====================================================================
const FG = window.FG;
const { V, stage, ctrls, T, segH, bindSeg, $, $$ } = FG.LX;
const { esc, md } = FG;
FG.CURRICULUM.stats = [["st-describe", 1], ["st-spread", 1], ["st-dists", 1], ["bayes", 1], ["st-clt", 2], ["st-ci", 2], ["st-tests", 2], ["abtest", 2], ["st-corr", 2], ["st-power", 3], ["st-multi", 3], ["st-regress", 3], ["st-boot", 3], ["st-simpson", 4], ["st-causal", 4], ["st-cuped", 4]];

const Phi = FG.ml.Phi;
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
// histogram + axis in SVG
const hist = (W, H, P, vals, lo, hi, opt = {}) => {
  const nb = opt.bins || 40, bw = (hi - lo) / nb, c = new Array(nb).fill(0);
  vals.forEach((v) => { const k = Math.floor((v - lo) / bw); if (k >= 0 && k < nb) c[k]++; });
  const mx = Math.max(...c, 1), L = 30, R = W - 14, B = H - 30, Tp = 16;
  const X = (v) => L + ((v - lo) / (hi - lo)) * (R - L), Y = (n) => B - (n / mx) * (B - Tp);
  let s = '<line x1="' + L + '" y1="' + B + '" x2="' + R + '" y2="' + B + '" stroke="' + P.line + '"/>';
  c.forEach((n, k) => { const x0 = X(lo + k * bw); s += '<rect x="' + x0 + '" y="' + Y(n) + '" width="' + Math.max(1, X(lo + (k + 1) * bw) - x0 - 1) + '" height="' + (B - Y(n)) + '" fill="' + (opt.color ? opt.color(lo + (k + 0.5) * bw) : P.steel) + '" opacity=".85"/>'; });
  for (let i = 0; i <= 4; i++) { const v = lo + ((hi - lo) * i) / 4; s += T(X(v), B + 16, FG.fmt(v, opt.dp ?? 1), { a: "middle", fs: 11, fill: P.muted }); }
  return { s, X, Y, B, Tp, L, R, mx, bw };
};
const vline = (x, y1, y2, c, lab, P, dy = 0) => '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="2.5"/>' + (lab ? T(x + 5, y1 + 12 + dy, lab, { fs: 12, fill: c, w: 600 }) : "");

// ---------- skew: mean vs median ----------
V.skew = () => (box) => {
  let sg = 0.2; const r = FG.rng(11); const z = Array.from({ length: 3000 }, () => FG.gauss(r));
  const st = stage(box, 230); const c = ctrls(box, FG.slider("sk", "Right skew", 0, 1.2, 0.05, sg, (v) => v.toFixed(2)) + '<div id="skt" class="small"></div>');
  const vals = () => z.map((x) => 20 * Math.exp(sg * x));
  const pic = FG.svgIn(st, (W, H, P) => { const v = vals(); const hi = quant(v, 0.99); const h = hist(W, H, P, v, 0, hi); const m = mean(v), md2 = quant(v, 0.5); $("#skt", c).innerHTML = "Mean <b>" + m.toFixed(1) + "</b> · median <b>" + md2.toFixed(1) + "</b> · gap " + (m - md2).toFixed(1); return h.s + vline(h.X(md2), h.Tp, h.B, P.navy, "median", P) + vline(h.X(m), h.Tp, h.B, "#c9a227", "mean", P, 16); });
  FG.bindSlider(c, "sk", (v) => v.toFixed(2), (v) => { sg = v; pic.redraw(); });
};
// ---------- normal area ----------
V.zarea = () => (box) => {
  let z = 1.96; const st = stage(box, 210); const c = ctrls(box, FG.slider("zz", "z", -3.5, 3.5, 0.01, z, (v) => v.toFixed(2)) + '<div id="zt" class="small"></div>');
  const pic = FG.svgIn(st, (W, H, P) => { const L = 20, R = W - 20, B = H - 28, X = (v) => L + ((v + 4) / 8) * (R - L), Y = (d) => B - d * (B - 14) / 0.4; const pdf = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI); let a = "M" + X(-4) + " " + B, l = ""; for (let i = 0; i <= 200; i++) { const x = -4 + i * 8 / 200; l += (i ? "L" : "M") + X(x) + " " + Y(pdf(x)); if (x <= z) a += "L" + X(x) + " " + Y(pdf(x)); } a += "L" + X(z) + " " + B + "Z"; let s = '<path d="' + a + '" fill="#c9a227" opacity=".35"/><path d="' + l + '" fill="none" stroke="' + P.navy + '" stroke-width="2.5"/><line x1="' + L + '" y1="' + B + '" x2="' + R + '" y2="' + B + '" stroke="' + P.line + '"/>'; for (let k = -3; k <= 3; k++) s += T(X(k), B + 16, String(k), { a: "middle", fs: 11, fill: P.muted }); $("#zt", c).innerHTML = "P(Z < z) = <b>" + Phi(z).toFixed(4) + "</b> · two-sided tail beyond ±|z| = <b>" + (2 * (1 - Phi(Math.abs(z)))).toFixed(4) + "</b>"; return s + vline(X(z), 14, B, P.red, "", P); });
  FG.bindSlider(c, "zz", (v) => v.toFixed(2), (v) => { z = v; pic.redraw(); });
};
// ---------- CLT ----------
V.clt = () => (box) => {
  let n = 1, pop = "exp"; const st = stage(box, 240);
  const c = ctrls(box, segH("cpop", [["exp", "Skewed (exponential)"], ["uni", "Uniform"], ["bi", "Bimodal"]], pop) + FG.slider("cn", "Sample size n", 1, 100, 1, n) + '<div id="ct" class="small"></div>');
  const draw1 = (r) => (pop === "exp" ? -Math.log(1 - r()) * 10 : pop === "uni" ? r() * 20 : (r() < 0.5 ? 4 : 16) + FG.gauss(r) * 1.5);
  const sigma = () => (pop === "exp" ? 10 : pop === "uni" ? 20 / Math.sqrt(12) : Math.sqrt(36 + 2.25));
  const pic = FG.svgIn(st, (W, H, P) => { const r = FG.rng(7 + n); const means = Array.from({ length: 3000 }, () => { let s = 0; for (let i = 0; i < n; i++) s += draw1(r); return s / n; }); const lo = pop === "exp" ? 0 : 0, hi = pop === "exp" ? (n === 1 ? 40 : 25) : 20; const h = hist(W, H, P, means, lo, hi, { bins: 50 }); const m = mean(means), se = sigma() / Math.sqrt(n); let p = ""; for (let i = 0; i <= 120; i++) { const x = lo + (hi - lo) * i / 120; const d = Math.exp(-(((x - m) / se) ** 2) / 2) / (se * Math.sqrt(2 * Math.PI)); p += (i ? "L" : "M") + h.X(x) + " " + h.Y(d * 3000 * h.bw); } $("#ct", c).innerHTML = "SD of the 3,000 sample means: <b>" + sd(means).toFixed(2) + "</b> · σ/√n = <b>" + se.toFixed(2) + "</b>. Gold curve: the normal the CLT predicts."; return h.s + (n > 1 ? '<path d="' + p + '" fill="none" stroke="#c9a227" stroke-width="2.5"/>' : ""); });
  bindSeg(c, "cpop", (v) => { pop = v; pic.redraw(); }); FG.bindSlider(c, "cn", (v) => v, (v) => { n = v; pic.redraw(); });
};
// ---------- confidence intervals ----------
V.ci = () => (box, api) => {
  let n = 100, conf = 95, seed = 1; const p = 0.3; const st = stage(box, 300);
  const c = ctrls(box, FG.slider("cin", "Sample size n", 20, 1000, 10, n) + segH("cic", [[80, "80%"], [95, "95%"], [99, "99%"]], conf) + '<div class="row"><button class="btn sm" id="cire">New samples</button><span id="cit" class="small"></span></div>');
  const pic = FG.svgIn(st, (W, H, P) => { const r = FG.rng(seed * 1000 + n); const zc = { 80: 1.2816, 95: 1.96, 99: 2.5758 }[conf]; const L = 20, R = W - 20, X = (v) => L + ((v - 0.1) / 0.4) * (R - L); let s = '<line x1="' + X(p) + '" y1="4" x2="' + X(p) + '" y2="' + (H - 18) + '" stroke="#c9a227" stroke-width="2"/>' + T(X(p) + 4, H - 4, "true rate 0.30", { fs: 11, fill: P.golddk }); let hit = 0; const k = 40; for (let i = 0; i < k; i++) { let x = 0; for (let j = 0; j < n; j++) if (r() < p) x++; const ph = x / n, se = Math.sqrt(ph * (1 - ph) / n), lo = ph - zc * se, hi2 = ph + zc * se; const ok = lo <= p && p <= hi2; if (ok) hit++; const y = 6 + i * ((H - 30) / k); s += '<line x1="' + X(Math.max(0.1, lo)) + '" y1="' + y + '" x2="' + X(Math.min(0.5, hi2)) + '" y2="' + y + '" stroke="' + (ok ? P.navy : P.red) + '" stroke-width="3" stroke-linecap="round"/><circle cx="' + X(ph) + '" cy="' + y + '" r="2.5" fill="' + P.bg + '"/>'; } $("#cit", c).innerHTML = "<b>" + hit + " of " + k + "</b> intervals contain the true rate (" + Math.round(100 * hit / k) + "%). Target: " + conf + "%."; return s; });
  FG.bindSlider(c, "cin", (v) => v, (v) => { n = v; pic.redraw(); }); bindSeg(c, "cic", (v) => { conf = +v; pic.redraw(); }); $("#cire", c).addEventListener("click", () => { seed++; pic.redraw(); });
};
// ---------- p-value for coin flips ----------
const binom = (n, p) => { const out = []; let lp = n * Math.log(1 - p); for (let k = 0; k <= n; k++) { out.push(Math.exp(lp)); lp += Math.log((n - k) / (k + 1)) + Math.log(p / (1 - p)); } return out; };
V.pval = (o = {}) => (box, api) => {
  let h = 58; const n = 100, pmf = binom(n, 0.5); const st = stage(box, 220);
  const c = ctrls(box, FG.slider("ph", "Heads observed in 100 flips", 40, 75, 1, h) + '<div id="pt" class="small"></div>');
  const pv = (x) => { const d = Math.abs(x - 50); return Math.min(1, pmf.reduce((s, q, k) => s + (Math.abs(k - 50) >= d ? q : 0), 0)); };
  const pic = FG.svgIn(st, (W, H, P) => { const L = 20, R = W - 14, B = H - 26, lo = 25, hi = 75, bw = (R - L) / (hi - lo + 1), mx = pmf[50]; let s = ""; const d = Math.abs(h - 50); for (let k = lo; k <= hi; k++) { const ext = Math.abs(k - 50) >= d; s += '<rect x="' + (L + (k - lo) * bw) + '" y="' + (B - (pmf[k] / mx) * (B - 10)) + '" width="' + (bw - 1) + '" height="' + ((pmf[k] / mx) * (B - 10)) + '" fill="' + (ext ? P.red : P.steel) + '" opacity="' + (k === h ? 1 : 0.75) + '"/>'; } [30, 40, 50, 60, 70].forEach((k) => (s += T(L + (k - lo + 0.5) * bw, B + 15, String(k), { a: "middle", fs: 11, fill: P.muted }))); const p = pv(h); $("#pt", c).innerHTML = "Under a fair coin, P(result at least this far from 50) = <b>p = " + p.toFixed(4) + "</b> " + (p < 0.05 ? '<span style="color:var(--red)">significant at 0.05</span>' : "not significant at 0.05"); if (o.goal) { if (h === 61) api.done("61 heads is the first count with p < 0.05 (p ≈ 0.035). At 60, p ≈ 0.057."); else api.note(""); } return s; });
  FG.bindSlider(c, "ph", (v) => v, (v) => { h = v; pic.redraw(); });
};
// ---------- multiple testing ----------
V.multi = () => (box) => {
  let k = 20, bonf = false, seed = 3; const st = stage(box, 170);
  const c = ctrls(box, FG.slider("mk", "Number of metrics/segments tested (all truly null)", 1, 100, 1, k) + segH("mb", [["0", "α = 0.05 each"], ["1", "Bonferroni α/k"]], "0") + '<div class="row"><button class="btn sm" id="mre">Run again</button><span id="mt" class="small"></span></div>');
  const pic = FG.svgIn(st, (W, H, P) => { const r = FG.rng(seed * 101 + k); const th = bonf ? 0.05 / k : 0.05; const cols = Math.min(k, 25), sz = Math.min(26, (W - 20) / cols - 4); let s = "", fp = 0; for (let i = 0; i < k; i++) { const p = r(); const hit = p < th; if (hit) fp++; const x = 10 + (i % cols) * (sz + 4), y = 10 + Math.floor(i / cols) * (sz + 4); s += '<rect x="' + x + '" y="' + y + '" width="' + sz + '" height="' + sz + '" rx="5" fill="' + (hit ? P.red : P.surface) + '" stroke="' + P.line + '"/>'; } $("#mt", c).innerHTML = "<b>" + fp + "</b> false positives this run. P(at least one) = 1 − " + (1 - th).toFixed(4) + "<sup>" + k + "</sup> = <b>" + (1 - (1 - th) ** k).toFixed(3) + "</b>"; return s; });
  FG.bindSlider(c, "mk", (v) => v, (v) => { k = v; pic.redraw(); }); bindSeg(c, "mb", (v) => { bonf = v === "1"; pic.redraw(); }); $("#mre", c).addEventListener("click", () => { seed++; pic.redraw(); });
};
// ---------- peeking ----------
V.peek = () => (box) => {
  let mode = "peek"; const st = stage(box, 230);
  const c = ctrls(box, segH("pk", [["peek", "Check daily, stop at first p < 0.05"], ["once", "Look once at day 20"]], mode) + '<div id="pkt" class="small"></div>');
  const sims = (() => { const r = FG.rng(77); return Array.from({ length: 400 }, () => { let a = 0, b = 0; const path = []; for (let d = 1; d <= 20; d++) { for (let i = 0; i < 200; i++) { a += r() < 0.1 ? 1 : 0; b += r() < 0.1 ? 1 : 0; } const n = d * 200, pa = a / n, pb = b / n, pp = (a + b) / (2 * n), se = Math.sqrt(pp * (1 - pp) * 2 / n) || 1; const z = (pb - pa) / se; path.push(2 * (1 - Phi(Math.abs(z)))); } return path; }); })();
  const pic = FG.svgIn(st, (W, H, P) => { const L = 34, R = W - 10, B = H - 24, X = (d) => L + ((d - 1) / 19) * (R - L), Y = (p) => B - Math.min(1, -Math.log10(Math.max(p, 1e-4)) / 3) * (B - 10); let s = '<line x1="' + L + '" y1="' + Y(0.05) + '" x2="' + R + '" y2="' + Y(0.05) + '" stroke="' + P.red + '" stroke-dasharray="5 4"/>' + T(L + 4, Y(0.05) - 4, "p = 0.05", { fs: 11, fill: P.red }); sims.slice(0, 18).forEach((path) => { const hit = mode === "peek" ? path.some((p) => p < 0.05) : path[19] < 0.05; s += '<path d="' + path.map((p, i) => (i ? "L" : "M") + X(i + 1) + " " + Y(p)).join("") + '" fill="none" stroke="' + (hit ? P.red : P.steel) + '" stroke-width="' + (hit ? 2 : 1.2) + '" opacity="' + (hit ? 0.9 : 0.45) + '"/>'; }); s += T(L, B + 16, "day 1", { fs: 11, fill: P.muted }) + T(R, B + 16, "day 20", { fs: 11, fill: P.muted, a: "end" }) + T(4, 14, "smaller p ↑ (log scale)", { fs: 11, fill: P.muted }); const rate = sims.filter((path) => (mode === "peek" ? path.some((p) => p < 0.05) : path[19] < 0.05)).length / sims.length; $("#pkt", c).innerHTML = "400 A/A tests (no real difference). Declared a winner in <b>" + Math.round(rate * 100) + "%</b> of them."; return s; });
  bindSeg(c, "pk", (v) => { mode = v; pic.redraw(); });
};
// ---------- correlation ----------
V.corr = () => (box) => {
  let rho = 0.6, shape = "lin"; const st = stage(box, 260);
  const c = ctrls(box, segH("cs", [["lin", "Linear"], ["curve", "Curved"], ["out", "One outlier"]], shape) + FG.slider("cr", "Underlying strength", -1, 1, 0.05, rho, (v) => v.toFixed(2)) + '<div id="crt" class="small"></div>');
  const pic = FG.svgIn(st, (W, H, P) => { const r = FG.rng(5); const pts = Array.from({ length: 80 }, () => { const x = FG.gauss(r), e = FG.gauss(r); if (shape === "curve") return [x, x * x * Math.abs(rho) * 1.2 + e * 0.35 * (1 - Math.abs(rho) * 0.6)]; return [x, rho * x + Math.sqrt(Math.max(0, 1 - rho * rho)) * e]; }); if (shape === "out") pts.push([5, -5 * Math.sign(rho || 1)]); const mx = mean(pts.map((p) => p[0])), my = mean(pts.map((p) => p[1])); const cov = mean(pts.map((p) => (p[0] - mx) * (p[1] - my))); const rr = cov / (Math.sqrt(mean(pts.map((p) => (p[0] - mx) ** 2))) * Math.sqrt(mean(pts.map((p) => (p[1] - my) ** 2)))); const X = (v) => 20 + ((v + 3.5) / 9) * (W - 40), Y = (v) => H / 2 - (v / 6) * (H - 30); let s = '<line x1="10" y1="' + Y(0) + '" x2="' + (W - 10) + '" y2="' + Y(0) + '" stroke="' + P.line + '"/><line x1="' + X(0) + '" y1="6" x2="' + X(0) + '" y2="' + (H - 6) + '" stroke="' + P.line + '"/>'; pts.forEach((p, i) => (s += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="' + (shape === "out" && i === 80 ? 6 : 3.5) + '" fill="' + (shape === "out" && i === 80 ? P.red : P.navy) + '" opacity=".75"/>')); $("#crt", c).innerHTML = "Pearson r = <b>" + rr.toFixed(2) + "</b>" + (shape === "curve" ? " · a strong relationship can have r ≈ 0 when it isn't a straight line." : shape === "out" ? " · one point can drag r a long way. Check Spearman (rank) correlation too." : ""); return s; });
  bindSeg(c, "cs", (v) => { shape = v; pic.redraw(); }); FG.bindSlider(c, "cr", (v) => v.toFixed(2), (v) => { rho = v; pic.redraw(); });
};
// ---------- Simpson's paradox ----------
V.simpson = () => (box, api) => {
  let view = "all"; const D = { M2M: { promo: [128, 800], none: [40, 200] }, Contract: { promo: [8, 200], none: [40, 800] } };
  const c = ctrls(box, segH("sv", [["all", "Overall"], ["by", "By contract type"]], view) + '<div id="sx"></div>');
  const rate = (x) => x[0] / x[1];
  const draw = () => { const rows = view === "all" ? [["All customers", [128 + 8, 1000], [40 + 40, 1000]]] : Object.entries(D).map(([k, v]) => [k, v.promo, v.none]); $("#sx", c).innerHTML = FG.tableMini(["group", "promo churn", "no-promo churn", "better"], rows.map(([g, a, b]) => [g, (100 * rate(a)).toFixed(1) + "% of " + a[1], (100 * rate(b)).toFixed(1) + "% of " + b[1], rate(a) < rate(b) ? "promo" : "no promo"])) + '<p class="small muted" style="margin:8px 0 0">' + (view === "all" ? "Overall, promo customers churn more. Should we kill the promo?" : "Within each contract type, the promo group churns **less**. The promo mostly went to M2M customers, who churn more anyway.") + "</p>"; if (view === "by") api.done("Contract type is a confounder: it affects who got the promo and who churns. Comparing within contract types removes its effect."); };
  bindSeg(c, "sv", (v) => { view = v; draw(); }); draw();
};
// ---------- bootstrap ----------
V.boot = () => (box) => {
  const r0 = FG.rng(21); const sample = Array.from({ length: 25 }, () => Math.round((8 + -Math.log(1 - r0()) * 9) * 10) / 10);
  let stat = "median", B = 0, seed = 1; const st = stage(box, 220);
  const c = ctrls(box, '<div class="small muted">Sample of 25 install times (days): ' + sample.join(", ") + "</div>" + segH("bs", [["median", "Median"], ["mean", "Mean"]], stat) + '<div class="row"><button class="btn pri sm" id="bgo">Resample 2,000 times</button><span id="bt" class="small"></span></div>');
  const pic = FG.svgIn(st, (W, H, P) => { if (!B) return T(W / 2, H / 2, "Press resample", { a: "middle", fill: P.muted }); const r = FG.rng(seed); const f = stat === "median" ? (a) => quant(a, 0.5) : mean; const est = Array.from({ length: 2000 }, () => f(Array.from({ length: 25 }, () => sample[Math.floor(r() * 25)]))); const lo = quant(est, 0.025), hi = quant(est, 0.975); const h = hist(W, H, P, est, Math.min(...est) - 1, Math.max(...est) + 1, { bins: 40, color: (v) => (v < lo || v > hi ? P.line : P.steel) }); $("#bt", c).innerHTML = "Observed " + stat + " <b>" + f(sample).toFixed(1) + "</b> · 95% bootstrap CI <b>[" + lo.toFixed(1) + ", " + hi.toFixed(1) + "]</b>"; return h.s + vline(h.X(lo), h.Tp, h.B, "#c9a227", "2.5%", P) + vline(h.X(hi), h.Tp, h.B, "#c9a227", "97.5%", P); });
  bindSeg(c, "bs", (v) => { stat = v; pic.redraw(); }); $("#bgo", c).addEventListener("click", () => { B = 1; seed++; pic.redraw(); });
};
// ---------- regression slope uncertainty ----------
V.slopes = () => (box) => {
  let n = 20; const st = stage(box, 240); const c = ctrls(box, FG.slider("sn", "Sample size per study", 8, 400, 2, n) + '<div id="snt" class="small"></div>');
  const pic = FG.svgIn(st, (W, H, P) => { const X = (v) => 20 + (v / 10) * (W - 40), Y = (v) => H - 20 - (v / 12) * (H - 30); let s = ""; const slopes = []; for (let k = 0; k < 25; k++) { const r = FG.rng(k * 31 + n); const xs = [], ys = []; for (let i = 0; i < n; i++) { const x = r() * 10; xs.push(x); ys.push(2 + 0.5 * x + FG.gauss(r) * 2); } const mx = mean(xs), my = mean(ys); const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0); const a0 = my - b * mx; slopes.push(b); s += '<line x1="' + X(0) + '" y1="' + Y(a0) + '" x2="' + X(10) + '" y2="' + Y(a0 + 10 * b) + '" stroke="' + P.steel + '" opacity=".45" stroke-width="1.5"/>'; } s += '<line x1="' + X(0) + '" y1="' + Y(2) + '" x2="' + X(10) + '" y2="' + Y(7) + '" stroke="#c9a227" stroke-width="3"/>'; $("#snt", c).innerHTML = "25 studies, each fitting a line to its own sample. True slope 0.50 (gold). Spread of fitted slopes: SD <b>" + sd(slopes).toFixed(3) + "</b>. Theory: σ / (sd(x)·√n) ≈ " + (2 / (Math.sqrt(100 / 12) * Math.sqrt(n))).toFixed(3) + "."; return s; });
  FG.bindSlider(c, "sn", (v) => v, (v) => { n = v; pic.redraw(); });
};
// ---------- difference-in-differences ----------
V.did = () => (box, api) => {
  let view = "naive"; const st = stage(box, 230);
  const c = ctrls(box, segH("dv", [["naive", "Before vs after (treated only)"], ["post", "Treated vs control (after only)"], ["did", "Difference-in-differences"]], view) + '<div id="dt" class="small"></div>');
  const tr = [130, 132, 135, 137, 155, 157, 160, 162], co = [100, 102, 105, 107, 110, 112, 115, 117];
  const pic = FG.svgIn(st, (W, H, P) => { const X = (i) => 30 + (i / 7) * (W - 60), Y = (v) => H - 24 - ((v - 90) / 80) * (H - 40); let s = '<line x1="' + (X(3.5)) + '" y1="8" x2="' + X(3.5) + '" y2="' + (H - 20) + '" stroke="' + P.line + '" stroke-dasharray="4 4"/>' + T(X(3.5) + 4, 18, "campaign starts", { fs: 11, fill: P.muted }); const path = (a, col) => '<path d="' + a.map((v, i) => (i ? "L" : "M") + X(i) + " " + Y(v)).join("") + '" fill="none" stroke="' + col + '" stroke-width="3"/>' + a.map((v, i) => '<circle cx="' + X(i) + '" cy="' + Y(v) + '" r="3.5" fill="' + col + '"/>').join(""); s += path(co, P.steel) + path(tr, P.navy) + T(X(7) - 4, Y(162) - 8, "treated market", { a: "end", fs: 12, fill: P.navy, w: 600 }) + T(X(7) - 4, Y(117) + 18, "control market", { a: "end", fs: 12, fill: P.steel, w: 600 }); if (view === "did") { const cf = tr.slice(0, 4).concat(co.slice(4).map((v, i) => v + 30)); s += '<path d="' + cf.slice(3).map((v, i) => (i ? "L" : "M") + X(i + 3) + " " + Y(v)).join("") + '" fill="none" stroke="#c9a227" stroke-width="2.5" stroke-dasharray="6 5"/>' + T(X(7) - 4, Y(147) + 16, "treated if no campaign", { a: "end", fs: 11, fill: P.golddk }); } const pre = (a) => mean(a.slice(0, 4)), post = (a) => mean(a.slice(4)); const est = view === "naive" ? post(tr) - pre(tr) : view === "post" ? post(tr) - post(co) : post(tr) - pre(tr) - (post(co) - pre(co)); $("#dt", c).innerHTML = "Estimated campaign effect: <b>" + est.toFixed(1) + " connects/week</b>" + (view === "naive" ? " (includes the general upward trend)" : view === "post" ? " (includes the treated market's higher baseline)" : " (removes both the trend and the baseline gap)"); if (view === "did") api.done("DiD = (treated after − before) − (control after − before) = 25 − 10 = 15."); return s; });
  bindSeg(c, "dv", (v) => { view = v; pic.redraw(); });
};
// ---------- CUPED ----------
V.cuped = () => (box) => {
  let rho = 0.7; const st = stage(box, 220); const c = ctrls(box, FG.slider("cu", "Correlation between pre-period and test-period metric", 0, 0.95, 0.05, rho, (v) => v.toFixed(2)) + '<div id="cut" class="small"></div>');
  const pic = FG.svgIn(st, (W, H, P) => { const r = FG.rng(9); const pts = Array.from({ length: 160 }, () => { const x = FG.gauss(r); return [x, rho * x + Math.sqrt(1 - rho * rho) * FG.gauss(r)]; }); const X = (v) => 20 + ((v + 3) / 6) * (W / 2 - 30), Y = (v) => H / 2 - (v / 6.5) * (H - 20); let s = T(20, 14, "pre-period (x) vs test-period (y)", { fs: 11, fill: P.muted }); pts.forEach((p) => (s += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="2.6" fill="' + P.navy + '" opacity=".6"/>')); const red = rho * rho; const bw = W / 2 - 40, bx = W / 2 + 20; s += T(bx, 30, "variance of y", { fs: 12, fill: P.muted }) + '<rect x="' + bx + '" y="40" width="' + bw + '" height="22" rx="5" fill="' + P.steel + '"/>' + T(bx, 88, "variance of y − θ·(x − mean x)", { fs: 12, fill: P.muted }) + '<rect x="' + bx + '" y="98" width="' + bw * (1 - red) + '" height="22" rx="5" fill="#c9a227"/>'; $("#cut", c).innerHTML = "Variance cut by ρ² = <b>" + Math.round(red * 100) + "%</b>. Same precision with <b>" + Math.round((1 - red) * 100) + "%</b> of the sample, or detect a smaller effect with the same sample."; return s; });
  FG.bindSlider(c, "cu", (v) => v.toFixed(2), (v) => { rho = v; pic.redraw(); });
};

FG.addLessons([
  { id: "st-describe", track: "stats", title: "Center: mean, median and skew", blurb: "Which average to report", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "Mean vs median", viz: ["skew"], body: ["The **mean** is the balance point: sum ÷ count. The **median** is the middle value. On symmetric data they agree. Add a long right tail (incomes, install times, ticket durations) and the mean is pulled toward it while the median barely moves."] },
    { t: "num", q: "Install days: 2, 3, 3, 4, 48. What's the mean?", ans: 12, tol: 0, why: "60 ÷ 5. One 48-day permit nightmare drags it to 12." },
    { t: "num", q: "Same data. Median?", ans: 3, tol: 0, why: "Sorted: 2, 3, **3**, 4, 48. A typical customer waits 3 days; the mean says 12." },
    { t: "mc", q: "Leadership asks 'how long does a typical install take?' Report…", choices: ["The mean", "The median, plus a high percentile (P90) for the tail", "The mode", "The max"], a: 1, why: "Median answers 'typical'. P90 answers 'how bad does it get for 1 in 10'. The mean still matters for capacity planning (total crew-days = mean × count)." },
    { t: "info", h: "Percentiles and the box plot", body: ["The p-th **percentile** is the value below which p% of observations fall. P25, P50 (median) and P75 are the quartiles; **IQR** = P75 − P25 is the spread of the middle half.", "A box plot draws the IQR as a box, the median as a line, and whiskers to 1.5 × IQR. Points beyond are flagged as potential outliers."] },
    { t: "fill", code: "s = df[\"days_to_install\"]\nsummary = s.⟦*quantile|percentile|median⟧([0.25, 0.5, 0.75, 0.9])\niqr = s.quantile(0.75) ⟦*-|/|+⟧ s.quantile(0.25)", why: "`quantile` takes fractions. IQR = Q3 − Q1." },
    { t: "mc", q: "Mean ticket resolution is 20 hours, median 6. The distribution is…", choices: ["Symmetric", "Right-skewed (a few very long tickets)", "Left-skewed", "Bimodal for sure"], a: 1, why: "Mean > median signals a right tail." },
  ] },

  { id: "st-spread", track: "stats", title: "Spread: variance, SD and z-scores", blurb: "How far from typical", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "Standard deviation measures typical distance from the mean", body: ["**Variance** = average squared distance from the mean. **SD** = √variance, back in the original units.", "Sample variance divides by **n − 1** (Bessel's correction), because deviations from the sample mean are slightly too small. pandas `.std()` uses n − 1 by default; NumPy `np.std` uses n unless you pass `ddof=1`."] },
    { t: "num", q: "Population SD of 2, 4, 4, 4, 5, 5, 7, 9 (divide by n)?", ans: 2, tol: 0.001, why: "Mean 5. Squared deviations sum to 32; 32 ÷ 8 = 4; √4 = 2." },
    { t: "info", h: "z-scores and the normal curve", viz: ["zarea"], body: ["z = (x − mean) ÷ SD: how many SDs from the mean. For roughly normal data, about **68%** fall within ±1, **95%** within ±1.96 (≈2), **99.7%** within ±3."] },
    { t: "num", q: "Mean latency 100 ms, SD 15. A reading of 130 ms has z = ?", ans: 2, tol: 0.001, why: "(130 − 100) ÷ 15. Roughly the top 2.3% if latency were normal." },
    { t: "mc", q: "Latency has occasional huge spikes. Why is a z-score threshold a weak outlier detector here?", choices: ["z-scores need integers", "The spikes inflate the SD itself, so smaller spikes no longer look unusual. Use median and MAD instead", "z only works on positive data", "It's fine"], a: 1, why: "MAD = median(|x − median|). Robust z ≈ 0.6745 × (x − median) ÷ MAD. Outliers barely move it." },
    { t: "fill", code: "import numpy as np\nx = np.array([2, 4, 4, 4, 5, 5, 7, 9])\nsample_sd = x.std(ddof=⟦*1|0|2⟧)\nz = (x - x.⟦*mean()|median()|std()⟧) / sample_sd", why: "ddof = 'delta degrees of freedom': the divisor is n − ddof." },
    { t: "mc", q: "Coefficient of variation (SD ÷ mean) is most useful for…", choices: ["Comparing variability across metrics with different scales (latency in ms vs packet loss in %)", "Testing significance", "Negative data", "Medians"], a: 0, why: "It's unitless. Meaningless when the mean is near zero or the data can be negative." },
  ] },

  { id: "st-dists", track: "stats", title: "Common distributions", blurb: "Normal, binomial, Poisson, exponential", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "Pick the distribution from how the data is generated", viz: ["tbl", { cols: ["distribution", "generated by", "example", "mean / variance"], rows: [["Normal", "sums of many small effects", "measurement error, averages", "μ / σ²"], ["Binomial", "count of successes in n yes/no trials", "churners among 400 accounts", "np / np(1−p)"], ["Poisson", "count of events in a fixed window at a constant rate", "tickets per day, outages per month", "λ / λ"], ["Exponential", "waiting time between Poisson events", "time until the next ticket", "1/λ / 1/λ²"], ["Lognormal", "products of many effects (multiplicative)", "install days, revenue per customer", "right-skewed, log is normal"]] }], body: ["Knowing the shape tells you which test, interval and model to use, and what 'unusual' looks like."] },
    { t: "triage", q: "Which distribution fits each?", opts: [["norm", "Normal"], ["bin", "Binomial"], ["pois", "Poisson"], ["exp", "Exponential"]], cols: [
      { name: "Outage tickets per hour", desc: "Independent arrivals, steady rate", ans: "pois", why: "Counts in a fixed window." },
      { name: "Accepted offers out of 2,000 emails", desc: "Each customer accepts or not", ans: "bin", why: "Successes in n trials." },
      { name: "Minutes between support calls", desc: "", ans: "exp", why: "Waiting time between Poisson events." },
      { name: "Average speed-test result of 500 customers", desc: "", ans: "norm", why: "An average of many values is approximately normal (CLT)." }] },
    { t: "num", q: "Tickets arrive at λ = 2 per hour (Poisson). P(zero tickets in an hour) = e^(−2), to 3 decimals?", ans: 0.135, tol: 0.001, why: "P(k) = λᵏ e^(−λ) ÷ k!. For k = 0 that's e^(−λ)." },
    { t: "num", q: "400 accounts, each churns with p = 0.05 independently. Expected churners?", ans: 20, tol: 0, why: "np = 20, SD = √(np(1−p)) ≈ 4.4. So 28 churners in a month is about 2 SD above expected." },
    { t: "mc", q: "Ticket counts per customer have variance 9 and mean 2. What does that say?", choices: ["Perfectly Poisson", "Overdispersed: some customers have many more tickets than a constant rate implies. Consider negative binomial", "Normal", "Data error"], a: 1, why: "Poisson implies variance = mean. Real counts are usually overdispersed because customers differ." },
    { t: "mc", q: "A model's errors on log(install days) look normal. Install days themselves are…", choices: ["Normal", "Lognormal: model log(y), then transform predictions back (and mind the bias)", "Poisson", "Uniform"], a: 1, why: "exp(mean of logs) is the median, not the mean, of a lognormal. Multiply by exp(σ²/2) to recover the mean." },
  ] },

  { id: "st-clt", track: "stats", title: "Sampling and the central limit theorem", blurb: "Why averages behave", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "The distribution of sample means", viz: ["clt"], body: ["Draw a sample of n, compute its mean, repeat 3,000 times. Start at n = 1 (just the population) and increase n. Try all three populations."] },
    { t: "mc", q: "What does the central limit theorem say?", choices: ["Data becomes normal with large samples", "The sampling distribution of the mean approaches normal as n grows, with SD = σ/√n, whatever the population's shape (finite variance)", "Large samples have no error", "Medians are normal"], a: 1, why: "The data stays skewed. It's the averages that become normal. That's why z-tests and CIs for means and proportions work." },
    { t: "num", q: "σ = 20 ms, n = 100. Standard error of the mean?", ans: 2, tol: 0.001, why: "SE = σ / √n = 20 / 10." },
    { t: "mc", q: "To halve the standard error you need…", choices: ["2× the sample", "4× the sample", "Half the sample", "√2× the sample"], a: 1, why: "SE ∝ 1/√n. Precision gets expensive: 10× tighter needs 100× the data." },
    { t: "mc", q: "When does the CLT approximation need a **larger** n?", choices: ["Symmetric data", "Heavily skewed data or rare events (p near 0 or 1)", "Uniform data", "Never"], a: 1, why: "For proportions a rule of thumb is np ≥ 10 and n(1−p) ≥ 10. With 0.5% fraud, that needs 2,000+ rows." },
    { t: "info", h: "Sampling bias beats sample size", body: ["The CLT is about random sampling error. It does nothing for **bias**: surveying only customers who called support, measuring speed only on customers who ran a test, training only on accounts that survived to today.", "A biased sample of a million is still biased. Ask who is missing before asking how many you have."] },
  ] },

  { id: "st-ci", track: "stats", title: "Confidence intervals", blurb: "Estimates with honest error bars", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "95% of intervals built this way contain the truth", viz: ["ci"], body: ["Each line is one sample's 95% interval for a churn rate whose true value is 0.30. Change n and the confidence level; press New samples."] },
    { t: "mc", q: "Correct reading of a 95% CI of [4.1%, 6.3%]?", choices: ["95% chance the true rate is in this interval", "If we repeated the study many times, 95% of intervals built this way would contain the true rate", "95% of customers have rates in this range", "The rate is 5.2% for sure"], a: 1, why: "The true rate is fixed; the interval is what varies. In practice people say 'plausible range', which is fine as long as you don't claim a 95% probability for this particular interval." },
    { t: "num", q: "p̂ = 0.30, n = 400. 95% margin of error in percentage points (1.96 × SE × 100), to 1 decimal?", ans: 4.5, tol: 0.06, why: "SE = √(0.3 × 0.7 / 400) = 0.0229. × 1.96 = 0.0449 ≈ 4.5 points." },
    { t: "mc", q: "You raise confidence from 95% to 99%. The interval…", choices: ["Narrows", "Widens", "Stays the same", "Shifts"], a: 1, why: "More confidence needs a wider net: z goes from 1.96 to 2.58." },
    { t: "mc", q: "Offer minus control churn: −1.4 points, 95% CI [−2.4, −0.3]. Conclusion?", choices: ["No evidence of effect", "Churn is lower with the offer; the effect could be as small as 0.3 or as large as 2.4 points", "Exactly 1.4 points", "The test failed"], a: 1, why: "The interval excludes 0, so p < 0.05. Its width shows how uncertain the size is, which matters for the business case." },
    { t: "info", h: "Intervals beyond the mean", body: ["Wald interval (p̂ ± z·SE) misbehaves for small n or p near 0/1; use Wilson. For medians, percentiles and ratios, use the bootstrap. For model predictions, distinguish a **confidence** interval (for the average) from a **prediction** interval (for one new case), which is much wider."] },
  ] },

  { id: "st-tests", track: "stats", title: "Hypothesis tests and p-values", blurb: "How surprising is this, if nothing's going on?", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "The null distribution", viz: ["pval"], body: ["Is a coin fair? Under the **null hypothesis** (p = 0.5), 100 flips produce the grey distribution. The **p-value** is the probability of a result at least as extreme as the one observed, assuming the null is true."] },
    { t: "task", viz: ["pval", { goal: true }], q: "Find the **smallest** number of heads that's significant at α = 0.05 (two-sided)." },
    { t: "mc", q: "p = 0.03 means…", choices: ["3% chance the null is true", "If the null were true, results this extreme would happen about 3% of the time", "97% chance the effect is real", "The effect is large"], a: 1, why: "A p-value is about the data given the null, not the null given the data. It says nothing about effect size." },
    { t: "triage", q: "Type I or Type II error?", opts: [["t1", "Type I (false positive)"], ["t2", "Type II (false negative)"]], cols: [
      { name: "Ship a feature that does nothing because p = 0.04", desc: "", ans: "t1", why: "Rejected a true null." },
      { name: "Kill a feature that works because the test was too small", desc: "", ans: "t2", why: "Failed to reject a false null. Power = 1 − P(Type II)." }] },
    { t: "order", q: "Order the steps of a test done right.", items: ["State the decision and the metric", "Set H₀, H₁, α and the minimum effect worth detecting", "Compute the sample size for adequate power", "Collect data without peeking to stop early", "Compute the test statistic and p-value", "Report effect size with a CI, not just p"], why: "Everything before step 4 is decided before seeing data." },
    { t: "mc", q: "When is a one-sided test appropriate?", choices: ["When the two-sided p is 0.07", "Only when an effect in the other direction is truly impossible or would lead to the same decision, and you decided before seeing data", "Always for A/B tests", "Never"], a: 1, why: "Switching to one-sided after seeing data halves the p-value dishonestly." },
    { t: "mc", q: "Which test compares mean revenue between two independent groups with unequal variances?", choices: ["Paired t-test", "Welch's t-test", "Chi-square test", "Fisher's exact test"], a: 1, why: "Welch doesn't assume equal variances: the safer default. Chi-square/Fisher compare proportions; paired t compares before/after on the same units." },
  ] },

  { id: "st-corr", track: "stats", title: "Correlation and its traps", blurb: "r, rank correlation, and causation", sec: "machine-learning-in-one-page", steps: [
    { t: "info", h: "r measures straight-line association", viz: ["corr"], body: ["Pearson r runs from −1 to +1. It captures **linear** association only, and it's sensitive to outliers. Try all three shapes."] },
    { t: "mc", q: "r = 0 means…", choices: ["No relationship", "No **linear** relationship; there may be a strong curved one", "Independent variables", "Data error"], a: 1, why: "Always plot. Independent variables have r = 0, but r = 0 doesn't imply independence." },
    { t: "num", q: "r = 0.6 between tenure and spend. What share of spend's variance does a straight line on tenure explain (r², as a decimal)?", ans: 0.36, tol: 0.001, why: "r² = 0.36: 36%." },
    { t: "mc", q: "Stores with more support agents have more complaints. Best explanation?", choices: ["Agents cause complaints", "Confounding: bigger stores have more customers, which drives both", "Coincidence", "Reverse causation is impossible"], a: 1, why: "Normalize (complaints per 1,000 customers) and control for size before reading anything into it." },
    { t: "mc", q: "Two metrics that both grow over time (connects and Netflix subscribers) correlate at r = 0.97. That's…", choices: ["Proof they're linked", "Likely spurious: shared trends inflate correlation. Correlate the changes (differences) instead", "A data error", "Causation"], a: 1, why: "Trending time series almost always correlate. Detrend or difference first." },
    { t: "mc", q: "Spearman correlation is better when…", choices: ["Data is perfectly linear", "The relationship is monotonic but not linear, or there are outliers", "Data is categorical", "n is huge"], a: 1, why: "Spearman = Pearson on ranks." },
  ] },

  { id: "st-power", track: "stats", title: "Power and sample size", blurb: "Plan tests that can find what matters", sec: "text-recommenders-causal-and-rl", steps: [
    { t: "info", h: "Power: the chance to detect a real effect", viz: ["power"], body: ["Navy: the null (no effect). Gold: the world where the effect is real. Red: the rejection region. **Power** is the share of the gold curve inside the red zone. Change n and the effect size."] },
    { t: "info", h: "The rule of thumb", body: ["For two proportions at α = 0.05 (two-sided) and 80% power: **n per group ≈ 16 · p(1 − p) / δ²**, where p is the baseline rate and δ is the minimum detectable difference.", "Small effects on rare events need big samples."] },
    { t: "num", q: "Baseline churn 6% (p = 0.06), want to detect a 1-point drop (δ = 0.01). n per group ≈ ?", ans: 9024, tol: 100, why: "16 × 0.06 × 0.94 / 0.0001 = 9,024 per group." },
    { t: "mc", q: "Halving the minimum detectable effect multiplies the required sample by…", choices: ["2", "4", "√2", "8"], a: 1, why: "n ∝ 1/δ². Agree on the smallest effect that's worth acting on before you design the test." },
    { t: "mc", q: "An underpowered test happens to be significant. Its estimated effect is likely…", choices: ["Accurate", "Exaggerated (winner's curse / type M error)", "Too small", "Negative"], a: 1, why: "With low power, only lucky overestimates cross the threshold. Low-powered wins often shrink on replication." },
    { t: "order", q: "Order the inputs you need to size a test.", items: ["Baseline rate or mean and its variance", "Minimum effect worth detecting (business decision)", "α (usually 0.05) and power (usually 0.8)", "Compute n per group", "Check traffic: how many days to reach n?"], why: "If the duration is impractical, revisit the effect size, the metric (a more sensitive proxy), or variance reduction (CUPED)." },
  ] },

  { id: "st-multi", track: "stats", title: "Multiple testing and peeking", blurb: "Why so many 'wins' don't replicate", sec: "text-recommenders-causal-and-rl", steps: [
    { t: "info", h: "Test enough things and something wins", viz: ["multi"], body: ["Every square is a metric or segment where the true effect is **zero**. Each still has a 5% chance of p < 0.05."] },
    { t: "num", q: "20 independent null tests at α = 0.05. P(at least one false positive), to 2 decimals?", ans: 0.64, tol: 0.01, why: "1 − 0.95²⁰ = 0.64." },
    { t: "mc", q: "Bonferroni for 20 tests uses α = …", choices: ["0.05", "0.0025", "0.01", "1.0"], a: 1, why: "0.05 / 20. Strict: controls the chance of any false positive. Benjamini–Hochberg controls the false discovery rate instead and keeps more power." },
    { t: "info", h: "Peeking is multiple testing over time", viz: ["peek"], body: ["Checking an A/B test every day and stopping at the first p < 0.05 gives many chances to cross the line by luck. Compare the two modes."] },
    { t: "mc", q: "Your team wants to stop tests early when results are clear. Legitimate options?", choices: ["Stop whenever p < 0.05", "Use a sequential design built for it (alpha spending such as O'Brien–Fleming, or always-valid p-values) or pre-registered interim looks", "Lower α to 0.04", "Only peek on weekends"], a: 1, why: "Sequential methods pay for peeking with stricter thresholds early on, keeping the overall false-positive rate at 5%." },
    { t: "mc", q: "A post-hoc analysis finds the offer worked for 'Gig 2000 customers in Nampa activated on Tuesdays'. Treat it as…", choices: ["A finding to ship", "A hypothesis to test in a new, pre-registered experiment", "Proof of targeting", "Noise to delete"], a: 1, why: "Forking paths: with enough slicing something always looks significant. Exploration generates hypotheses; confirmation needs fresh data." },
  ] },

  { id: "st-regress", track: "stats", title: "Regression inference", blurb: "Coefficients, standard errors and what they mean", sec: "regression-models", steps: [
    { t: "info", h: "Slopes have sampling error too", viz: ["slopes"], body: ["Each grey line is the fitted slope from one random sample. Increase n and watch the lines converge on the gold truth. The coefficient's **standard error** measures this spread."] },
    { t: "mc", q: "In churn ~ tenure + tickets + contract, the tickets coefficient is +0.30 (logit). Meaning?", choices: ["Tickets cause churn", "Each extra ticket is associated with +0.30 in log-odds of churn, holding tenure and contract constant", "30% more churn per ticket", "Tickets explain 30% of churn"], a: 1, why: "'Holding others constant' is the key phrase. exp(0.30) ≈ 1.35: odds 35% higher per ticket. Causal language needs a causal design." },
    { t: "num", q: "A model predicts log(revenue). A coefficient of 0.05 on a feature means roughly what % change in revenue per unit?", ans: 5, tol: 0.2, why: "For small b, exp(b) − 1 ≈ b. Exactly: exp(0.05) − 1 = 5.1%." },
    { t: "mc", q: "Two highly correlated features (plan price and plan speed) are both in the model. Their coefficients…", choices: ["Are more precise", "Have inflated standard errors and can flip signs: multicollinearity", "Are unaffected", "Become zero"], a: 1, why: "Predictions may be fine, but individual coefficients become unstable. Check VIF; drop or combine features if you need to interpret them." },
    { t: "mc", q: "Residuals fan out as fitted values grow (heteroscedasticity). What's affected?", choices: ["Nothing", "Standard errors and p-values; use robust (HC) standard errors or model log(y)", "Coefficients become biased", "R² is undefined"], a: 1, why: "OLS coefficients stay unbiased, but the usual SEs are wrong." },
    { t: "mc", q: "R² = 0.12 for a model of churn drivers. Is the model useless?", choices: ["Yes", "Not necessarily: individual behaviour is noisy. Coefficients can still be precise and useful; judge by the decision it supports", "R² must exceed 0.7", "Only for linear models"], a: 1, why: "Low R² with precise coefficients is common in behavioural data. High R² with leakage is worse." },
  ] },

  { id: "st-boot", track: "stats", title: "Bootstrap and permutation tests", blurb: "Inference by resampling", sec: "what-if-analysis-and-statistics", steps: [
    { t: "info", h: "Resample your sample", viz: ["boot"], body: ["Treat the sample as a stand-in for the population. Draw 25 values **with replacement**, compute the statistic, repeat thousands of times. The spread of those statistics approximates the sampling distribution, even for medians where there's no simple formula."] },
    { t: "mc", q: "Why sample **with** replacement?", choices: ["It's faster", "Without replacement you'd get the same 25 values every time, just shuffled", "To remove outliers", "To make data normal"], a: 1, why: "With replacement, some values appear twice and some not at all, mimicking a fresh sample." },
    { t: "info", h: "Permutation test: shuffle the labels", body: ["To test whether control and treatment differ: pool all outcomes, randomly reassign the group labels, recompute the difference, repeat 10,000 times. The p-value is the share of shuffled differences at least as extreme as the real one.", "It assumes only that labels are exchangeable under the null: no normality, any statistic."] },
    { t: "fill", code: "rng = np.random.default_rng(0)\nboots = [np.median(rng.choice(x, size=len(x), replace=⟦*True|False⟧))\n         for _ in range(5000)]\nlo, hi = np.percentile(boots, [⟦*2.5|5|1⟧, ⟦*97.5|95|99⟧])", why: "The percentile method: the middle 95% of bootstrap statistics." },
    { t: "mc", q: "When does the bootstrap struggle?", choices: ["Large samples", "Very small samples, extremes (max/min) and dependent data like time series without block resampling", "Medians", "Means"], a: 1, why: "It can only resample what's in the sample. For time series, resample blocks of consecutive points." },
  ] },

  { id: "st-simpson", track: "stats", title: "Confounding and Simpson's paradox", blurb: "When the aggregate lies", sec: "text-recommenders-causal-and-rl", steps: [
    { t: "task", h: "The promo that 'increased churn'", viz: ["simpson"], q: "Look at the overall numbers, then split by contract type." },
    { t: "mc", q: "What makes contract type a **confounder** here?", choices: ["It's correlated with churn only", "It influences both who received the promo and who churns", "It's measured after the promo", "It's categorical"], a: 1, why: "A confounder is a common cause of treatment and outcome. Comparing within its levels (stratifying) or adjusting for it in a model removes that path." },
    { t: "triage", q: "Question: does the retention offer reduce churn? Classify each variable.", opts: [["conf", "Confounder (adjust)"], ["med", "Mediator (don't adjust for total effect)"], ["coll", "Collider (don't adjust)"]], cols: [
      { name: "Contract type before the offer", desc: "Drove targeting and churn", ans: "conf", why: "Common cause." },
      { name: "Plan downgrade after accepting the offer", desc: "The offer works partly by moving people to cheaper plans", ans: "med", why: "On the causal path. Adjusting for it hides part of the effect you want to measure." },
      { name: "'Called support last month'", desc: "Both unhappy customers and offer recipients (asking questions) call more", ans: "coll", why: "Caused by both. Conditioning on it creates a fake association." }] },
    { t: "mc", q: "Why do randomized experiments avoid confounding?", choices: ["Bigger samples", "Random assignment makes treatment independent of every pre-existing characteristic, measured or not", "They use better metrics", "They're shorter"], a: 1, why: "That's the whole point of randomizing. Observational methods have to adjust for confounders they can see and hope for the rest." },
    { t: "mc", q: "Draw a causal diagram (DAG) before modeling because…", choices: ["It's required by Python", "It makes your assumptions explicit and tells you which variables to adjust for and which to leave out", "It improves accuracy", "It replaces data"], a: 1, why: "Adjusting for everything isn't safe: mediators and colliders bias the answer." },
  ] },

  { id: "st-causal", track: "stats", title: "Causal inference without an experiment", blurb: "DiD, matching, IV, discontinuities", sec: "text-recommenders-causal-and-rl", steps: [
    { t: "info", h: "Difference-in-differences", viz: ["did"], body: ["A marketing campaign ran in one market. Compare three estimates of its effect."] },
    { t: "num", q: "Treated market: 120 → 150 connects. Control: 100 → 115. DiD estimate?", ans: 15, tol: 0, why: "(150 − 120) − (115 − 100) = 30 − 15." },
    { t: "mc", q: "DiD's key assumption?", choices: ["Same levels in both groups", "Parallel trends: without treatment, both groups would have changed by the same amount", "Random assignment", "Normal data"], a: 1, why: "Check by plotting pre-period trends. Levels may differ; trends must match." },
    { t: "triage", q: "Match each situation to a method.", opts: [["did", "Diff-in-diff"], ["rdd", "Regression discontinuity"], ["iv", "Instrumental variable"], ["psm", "Matching / weighting"]], cols: [
      { name: "Credit offered only to customers with a score ≥ 650", desc: "", ans: "rdd", why: "Compare just above vs just below the cutoff." },
      { name: "Fiber launched in some towns in 2025, not others", desc: "Data before and after for both", ans: "did", why: "Treated vs untreated, before vs after." },
      { name: "Random construction delays shifted install dates", desc: "Delays affect tenure but not churn directly", ans: "iv", why: "A source of variation in treatment unrelated to the outcome except through treatment." },
      { name: "Customers who chose autopay vs not", desc: "Rich pre-period features available", ans: "psm", why: "Compare similar customers, assuming no unmeasured confounding." }] },
    { t: "mc", q: "Propensity score matching's biggest weakness?", choices: ["Slow", "It only balances **measured** confounders; anything unmeasured still biases the estimate", "Needs normal data", "Only for binary outcomes"], a: 1, why: "Do a sensitivity analysis: how strong would an unmeasured confounder need to be to erase the effect?" },
    { t: "order", q: "Rank the evidence from strongest to weakest for 'the offer reduces churn'.", items: ["Randomized experiment", "Natural experiment (lottery, cutoff, staggered rollout) with checks", "Diff-in-diff with parallel pre-trends", "Regression adjustment on observational data", "Raw comparison of acceptors vs non-acceptors"], why: "The case study's 'acceptors churned 60% less' is the bottom rung: self-selection." },
  ] },

  { id: "st-cuped", track: "stats", title: "Experimentation at scale: CUPED, SRM and sequential tests", blurb: "Faster, safer A/B testing", sec: "text-recommenders-causal-and-rl", steps: [
    { t: "info", h: "CUPED: subtract what you could already predict", viz: ["cuped"], body: ["A customer's usage during the test is largely predictable from their usage before it. CUPED adjusts each outcome by θ·(pre-period value − its mean), with θ = cov(x, y) / var(x). Same expected treatment effect, less noise."] },
    { t: "num", q: "Pre-period metric correlates ρ = 0.7 with the outcome. % variance removed by CUPED?", ans: 49, tol: 0.5, why: "ρ² = 0.49. The test needs about half the sample for the same precision." },
    { t: "mc", q: "Which covariate is safe for CUPED?", choices: ["Usage during the test week", "Usage in the 4 weeks **before** assignment", "Whether they accepted the offer", "Post-test NPS"], a: 1, why: "It must be unaffected by treatment. Anything measured after assignment can absorb part of the effect." },
    { t: "info", h: "Sample ratio mismatch (SRM)", body: ["You split 50/50 but got 50,600 control and 49,400 treatment. A chi-square test against the planned split gives p ≈ 0.00015.", "SRM means assignment or logging is broken (bots filtered on one side, a redirect losing users, a crash in the new variant). **Don't analyze the results; find the bug.**"] },
    { t: "num", q: "100,000 users, planned 50/50. Expected count per arm?", ans: 50000, tol: 0, why: "Chi-square = Σ (observed − expected)² / expected = (600² + 600²) / 50,000 = 14.4 with 1 df: p ≈ 0.00015." },
    { t: "mc", q: "Novelty effects: a redesigned app shows +8% engagement in week 1, +1% by week 4. Best practice?", choices: ["Report week 1", "Run long enough to see the steady state, and look at the effect by days-since-exposure", "Average the weeks", "Stop at week 1"], a: 1, why: "Users react to change itself. Long-term holdouts measure lasting impact." },
    { t: "order", q: "Order an experiment-platform checklist for each test.", items: ["Pre-register metric, MDE, α, duration", "Check SRM daily", "Use CUPED or stratification for variance reduction", "Analyze once at the planned horizon (or with sequential boundaries)", "Report effect, CI and guardrail metrics", "Keep a long-term holdout for big launches"], why: "Guardrails (latency, cancellations, support calls) catch wins that hurt something else." },
  ] },
]);
}
