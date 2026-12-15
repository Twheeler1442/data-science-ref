{
// =====================================================================
// Guided visual lessons (one idea per screen, answer to continue)
// =====================================================================
const FG = window.FG;
const { esc, md } = FG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = (box, h = 300) => { box.classList.add("free"); const d = document.createElement("div"); d.className = "vstage"; d.style.height = h + "px"; box.appendChild(d); return d; };
const ctrls = (box, html) => { const d = document.createElement("div"); d.className = "vctrl"; d.innerHTML = html; box.appendChild(d); return d; };
const T = (x, y, s, o = {}) => '<text x="' + x + '" y="' + y + '" font-size="' + (o.fs || 13) + '" fill="' + (o.fill || "currentColor") + '" text-anchor="' + (o.a || "start") + '" font-family="' + (o.mono ? "JetBrains Mono,monospace" : "Inter,sans-serif") + '"' + (o.w ? ' font-weight="' + o.w + '"' : "") + ">" + esc(s) + "</text>";
const segH = (id, opts, on) => '<div class="seg" id="' + id + '">' + opts.map(([v, l]) => '<button type="button" data-v="' + v + '" class="' + (String(v) === String(on) ? "on" : "") + '">' + l + "</button>").join("") + "</div>";
const bindSeg = (root, id, fn) => $("#" + id, root).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $$("#" + id + " button", root).forEach((x) => x.classList.toggle("on", x === b)); fn(b.dataset.v); });

// ---------------- visual components ----------------
const V = {};
V.join = (opt = {}) => (box, api) => {
  const A = [[1, 80], [2, 65], [3, 120]], B = [[1, "T1"], [1, "T2"], [4, "T3"]];
  let jt = opt.type || "INNER";
  const sg = stage(box, 250);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const lx = 24, rx = W - 24 - Math.min(150, W * 0.32), cw = Math.min(150, W * 0.32), rh = 40, top = 48;
    let s = T(lx, 28, "A: accounts", { fill: P.muted, w: 600 }) + T(rx, 28, "B: tickets", { fill: P.muted, w: 600 });
    const ay = (i) => top + i * (rh + 14), by = (i) => top + i * (rh + 14);
    const match = (a, b) => A[a][0] === B[b][0];
    A.forEach((a, i) => B.forEach((b, j) => { if (match(i, j)) s += '<path d="M' + (lx + cw) + " " + (ay(i) + rh / 2) + " C" + (W / 2) + " " + (ay(i) + rh / 2) + " " + (W / 2) + " " + (by(j) + rh / 2) + " " + rx + " " + (by(j) + rh / 2) + '" fill="none" stroke="#c9a227" stroke-width="3"/>'; }));
    A.forEach((a, i) => { const kept = jt !== "INNER" || B.some((b) => b[0] === a[0]); s += '<rect x="' + lx + '" y="' + ay(i) + '" width="' + cw + '" height="' + rh + '" rx="8" fill="' + (kept ? P.navy : P.surface) + '" stroke="' + P.line + '"/>' + T(lx + 12, ay(i) + 25, "acct " + a[0] + " · $" + a[1], { fill: kept ? "#fff" : P.muted, mono: 1, fs: 12 }); });
    B.forEach((b, j) => { const kept = jt === "FULL" || A.some((a) => a[0] === b[0]); s += '<rect x="' + rx + '" y="' + by(j) + '" width="' + cw + '" height="' + rh + '" rx="8" fill="' + (kept ? "#f3e7be" : P.surface) + '" stroke="' + P.line + '"/>' + T(rx + 12, by(j) + 25, "acct " + b[0] + " · " + b[1], { fill: kept ? "#1f3864" : P.muted, mono: 1, fs: 12 }); });
    return s;
  });
  const out = ctrls(box, (opt.pick ? segH("jt", [["INNER", "INNER"], ["LEFT", "LEFT"], ["FULL", "FULL OUTER"]], jt) : "") + '<div id="jres"></div>');
  const draw = () => {
    const rows = [];
    A.forEach((a) => { const m = B.filter((b) => b[0] === a[0]); if (m.length) m.forEach((b) => rows.push([a[0], a[1], b[1]])); else if (jt !== "INNER") rows.push([a[0], a[1], null]); });
    if (jt === "FULL") B.forEach((b) => { if (!A.some((a) => a[0] === b[0])) rows.push([null, null, b[1]]); });
    $("#jres", out).innerHTML = '<div class="small muted" style="margin:8px 0 4px">Result of A ' + jt + " JOIN B: " + rows.length + " rows, SUM(mrr) = " + rows.reduce((s, r) => s + (r[1] || 0), 0) + "</div>" + FG.tableMini(["a.acct", "a.mrr", "b.tkt"], rows, { rowCls: (r) => (r.includes(null) ? "miss" : rows.filter((x) => x[0] === r[0]).length > 1 ? "fan" : "") });
    pic.redraw();
    if (opt.pick) { if (jt === "LEFT") api.done("LEFT JOIN keeps every row of A. Accounts 2 and 3 get NULL tickets instead of vanishing."); else if (jt === "FULL") api.note("FULL OUTER keeps every account, but also adds ticket T3 for account 4, which isn't in A. Close, but you only wanted A's rows."); else api.note("INNER drops accounts 2 and 3 because they have no tickets."); }
  };
  if (opt.pick) bindSeg(out, "jt", (v) => { jt = v; draw(); });
  draw();
};
V.truth = () => (box) => {
  box.classList.add("free");
  const N = { T: "TRUE", F: "FALSE", N: "NULL" };
  const AND = (a, b) => (a === "F" || b === "F" ? "F" : a === "N" || b === "N" ? "N" : "T"), OR = (a, b) => (a === "T" || b === "T" ? "T" : a === "N" || b === "N" ? "N" : "F");
  const t = (f, nm) => '<table class="tt"><thead><tr><th>' + nm + "</th>" + "TNF".split("").map((b) => "<th>" + N[b] + "</th>").join("") + "</tr></thead><tbody>" + "TNF".split("").map((a) => "<tr><th>" + N[a] + "</th>" + "TNF".split("").map((b) => '<td class="v' + f(a, b) + '">' + N[f(a, b)] + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  box.innerHTML = '<div class="two">' + t(AND, "AND") + t(OR, "OR") + '</div><p class="small muted" style="margin:10px 0 0">Gold cells are NULL: the answer is unknown. Only green rows survive a WHERE clause.</p>';
};
V.frame = (opt = {}) => (box, api) => {
  const vals = [40, 55, 30, 70, 65, 80, 50, 90];
  let cur = 4, fr = opt.frame || "run", agg = opt.agg || "SUM";
  const sg = stage(box, 230);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const n = vals.length, bw = (W - 40) / n, mx = 100;
    const lo = fr === "run" ? 0 : fr === "mov" ? Math.max(0, cur - 2) : 0, hi = fr === "all" ? n - 1 : cur;
    let s = '<rect x="' + (20 + lo * bw) + '" y="8" width="' + (hi - lo + 1) * bw + '" height="' + (H - 40) + '" fill="#c9a227" opacity=".14" rx="8"/>';
    vals.forEach((v, i) => { const h = ((H - 70) * v) / mx; const inF = i >= lo && i <= hi; s += '<rect x="' + (24 + i * bw) + '" y="' + (H - 34 - h) + '" width="' + (bw - 8) + '" height="' + h + '" rx="4" fill="' + (i === cur ? "#c9a227" : inF ? P.navy : P.line) + '"/>' + T(24 + i * bw + (bw - 8) / 2, H - 38 - h, v, { a: "middle", fs: 12, fill: P.ink }) + T(24 + i * bw + (bw - 8) / 2, H - 14, "m" + (i + 1), { a: "middle", fs: 11, fill: P.muted }); });
    return s;
  });
  const c = ctrls(box, FG.slider("fcur", "Current row", 1, 8, 1, cur + 1, (v) => "m" + v) + '<div class="row">' + segH("ffr", [["run", "UNBOUNDED PRECEDING"], ["mov", "2 PRECEDING"], ["all", "whole partition"]], fr) + segH("fag", [["SUM", "SUM"], ["AVG", "AVG"]], agg) + '</div><div class="vout" id="fout"></div>');
  const draw = () => {
    const lo = fr === "run" ? 0 : fr === "mov" ? Math.max(0, cur - 2) : 0, hi = fr === "all" ? vals.length - 1 : cur; const w = vals.slice(lo, hi + 1);
    const v = agg === "SUM" ? w.reduce((a, b) => a + b, 0) : w.reduce((a, b) => a + b, 0) / w.length;
    $("#fout", c).innerHTML = "<code>" + agg + "(val) OVER (ORDER BY month " + (fr === "run" ? "ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW" : fr === "mov" ? "ROWS BETWEEN 2 PRECEDING AND CURRENT ROW" : "ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING") + ")</code> = <b>" + FG.fmt(v, 1) + "</b> at m" + (cur + 1);
    pic.redraw();
    if (opt.goal && fr === "mov" && agg === "AVG") api.done("A 3-row moving average averages the current row and the two before it.");
  };
  FG.bindSlider(c, "fcur", (v) => "m" + v, (v) => { cur = v - 1; draw(); });
  bindSeg(c, "ffr", (v) => { fr = v; draw(); }); bindSeg(c, "fag", (v) => { agg = v; draw(); });
  draw();
};
V.groupby = () => (box) => {
  box.classList.add("free");
  const rows = [["CO", 80], ["ID", 65], ["CO", 120], ["NC", 55], ["ID", 90], ["CO", 70]];
  const C = { CO: "#1f3864", ID: "#c9a227", NC: "#4a6278" };
  let st = 0, mode = "agg";
  const chip = (r) => '<div class="gr" style="border-left:6px solid ' + C[r[0]] + '"><span>' + r[0] + "</span><b>" + r[1] + "</b></div>";
  const draw = () => {
    const groups = ["CO", "ID", "NC"].map((g) => [g, rows.filter((r) => r[0] === g)]);
    let h = "";
    if (st === 0) h = '<div class="gcol"><div class="glab">df (6 rows)</div>' + rows.map(chip).join("") + "</div>";
    if (st === 1) h = groups.map(([g, rs]) => '<div class="gcol"><div class="glab">group ' + g + "</div>" + rs.map(chip).join("") + "</div>").join("");
    if (st === 2) h = groups.map(([g, rs]) => '<div class="gcol"><div class="glab">group ' + g + "</div>" + rs.map(chip).join("") + '<div class="gsum">sum = ' + rs.reduce((a, r) => a + r[1], 0) + "</div></div>").join("");
    if (st === 3) h = mode === "agg" ? '<div class="gcol"><div class="glab">.agg → one row per group</div>' + groups.map(([g, rs]) => chip([g, rs.reduce((a, r) => a + r[1], 0)])).join("") + "</div>" : '<div class="gcol"><div class="glab">.transform → same 6 rows, group value broadcast</div>' + rows.map((r) => '<div class="gr" style="border-left:6px solid ' + C[r[0]] + '"><span>' + r[0] + " · " + r[1] + "</span><b>" + rows.filter((x) => x[0] === r[0]).reduce((a, x) => a + x[1], 0) + "</b></div>").join("") + "</div>";
    box.innerHTML = '<div class="gsteps">' + ["Start", "Split", "Apply", "Combine"].map((n, k) => '<button class="' + (k === st ? "on" : "") + '" data-s="' + k + '">' + (k + 1) + ". " + n + "</button>").join("") + '</div><div class="gview">' + h + "</div>" + (st === 3 ? segH("gm", [["agg", ".agg('sum')"], ["tr", ".transform('sum')"]], mode) : "") + '<p class="small muted" style="margin:8px 0 0"><code>df.groupby("region").mrr.' + (mode === "agg" ? "sum()" : "transform('sum')") + "</code></p>";
    $$(".gsteps button", box).forEach((b) => b.addEventListener("click", () => { st = +b.dataset.s; draw(); }));
    if (st === 3) bindSeg(box, "gm", (v) => { mode = v; draw(); });
  };
  draw();
};
V.refs = () => (box) => {
  box.classList.add("free");
  const lock = (s) => esc(s).replace(/\$/g, '<b class="lk">$</b>');
  let h = '<table class="grid-xl"><thead><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr></thead><tbody><tr><th>1</th><td></td><td>1</td><td>2</td><td>3</td></tr>';
  for (let r = 2; r <= 4; r++) h += "<tr><th>" + r + "</th><td>" + (r - 1) + "</td>" + ["B", "C", "D"].map((c) => '<td class="' + (r === 2 && c === "B" ? "src" : "") + '">' + lock("=$A" + r + "*" + c + "$1") + '<div class="muted">' + (r - 1) * ("BCD".indexOf(c) + 1) + "</div></td>").join("") + "</tr>";
  box.innerHTML = '<div class="tw">' + h + '</tbody></table></div><p class="small muted" style="margin:8px 0 0">One formula typed in B2 and filled right and down builds the whole times table. <code>$A</code> pins the column, <code>$1</code> pins the row.</p>';
};
V.baseRate = (opt = {}) => (box, api) => {
  let prev = 0.02, sens = 0.9, spec = 0.95;
  const sg = stage(box, 260);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const cols = 50, rows = 20, cw = (W - 20) / cols, ch = (H - 16) / rows, r = Math.max(1.6, Math.min(cw, ch) / 2 - 1.2);
    const nP = Math.round(1000 * prev), TP = Math.round(nP * sens), FN = nP - TP, FP = Math.round((1000 - nP) * (1 - spec));
    let s = "";
    for (let k = 0; k < 1000; k++) { const x = 10 + (k % cols) * cw + cw / 2, y = 8 + Math.floor(k / cols) * ch + ch / 2; let fill = P.line, stroke = "none"; if (k < TP) fill = "#c9a227"; else if (k < nP) { fill = P.bg; stroke = "#c9a227"; } else if (k < nP + FP) fill = P.red; s += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + (stroke !== "none" ? ' stroke="' + stroke + '" stroke-width="1.5"' : "") + "/>"; }
    return s;
  });
  const c = ctrls(box, '<div class="legend"><span><i style="background:#c9a227"></i>has it, tests positive</span><span><i style="border:2px solid #c9a227;background:none"></i>has it, missed</span><span><i style="background:var(--red)"></i>false alarm</span><span><i style="background:var(--line)"></i>healthy, negative</span></div>' + FG.slider("br-p", "Base rate (prevalence)", 0.005, 0.3, 0.005, prev, (v) => (v * 100).toFixed(1) + "%") + FG.slider("br-se", "Sensitivity (recall)", 0.5, 1, 0.01, sens, (v) => (v * 100).toFixed(0) + "%") + FG.slider("br-sp", "Specificity", 0.5, 0.999, 0.001, spec, (v) => (v * 100).toFixed(1) + "%") + '<div class="vout" id="brout"></div>');
  const draw = () => { const nP = 1000 * prev, TP = nP * sens, FP = (1000 - nP) * (1 - spec); $("#brout", c).innerHTML = "Of <b>" + Math.round(TP + FP) + "</b> positive tests, <b>" + Math.round(TP) + "</b> are real. Precision (PPV) = <b>" + ((100 * TP) / (TP + FP || 1)).toFixed(1) + "%</b>"; pic.redraw(); };
  FG.bindSlider(c, "br-p", (v) => (v * 100).toFixed(1) + "%", (v) => { prev = v; draw(); });
  FG.bindSlider(c, "br-se", (v) => (v * 100).toFixed(0) + "%", (v) => { sens = v; draw(); });
  FG.bindSlider(c, "br-sp", (v) => (v * 100).toFixed(1) + "%", (v) => { spec = v; draw(); });
  draw();
};
V.power = () => (box) => {
  let n = 5000, base = 0.06, eff = 0.01;
  const sg = stage(box, 240);
  const st = FG.canvasIn(sg, ({ ctx, W, H }, P) => {
    ctx.clearRect(0, 0, W, H);
    const se = Math.sqrt((2 * base * (1 - base)) / n), crit = 1.96 * se, R = Math.max(eff * 2.2, crit * 2.6);
    const X = (d) => W / 2 + (d / R) * (W / 2 - 20), pdf = (x, m) => Math.exp(-(((x - m) / se) ** 2) / 2);
    const Y = (v) => H - 30 - v * (H - 60);
    const curve = (m, c, a) => { ctx.beginPath(); for (let i = 0; i <= 300; i++) { const x = -R + (2 * R * i) / 300; ctx[i ? "lineTo" : "moveTo"](X(x), Y(pdf(x, m))); } ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke(); ctx.globalAlpha = a; ctx.lineTo(X(R), Y(0)); ctx.lineTo(X(-R), Y(0)); ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; };
    curve(0, P.navy, 0.12); curve(eff, "#c9a227", 0.18);
    ctx.fillStyle = P.red; ctx.globalAlpha = 0.25; ctx.fillRect(X(crit), 10, X(R) - X(crit), H - 40); ctx.fillRect(X(-R), 10, X(-crit) - X(-R), H - 40); ctx.globalAlpha = 1;
    ctx.strokeStyle = P.red; ctx.setLineDash([4, 4]); [crit, -crit].forEach((v) => { ctx.beginPath(); ctx.moveTo(X(v), 10); ctx.lineTo(X(v), H - 30); ctx.stroke(); }); ctx.setLineDash([]);
    ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("difference in churn rate (control − offer) →", 10, H - 8);
    ctx.fillStyle = P.navy; ctx.fillText("no real effect", Math.max(4, X(0) - 40), 22); ctx.fillStyle = "#8c6d12"; ctx.fillText("true effect", Math.min(W - 70, X(eff) - 30), 38);
  });
  const c = ctrls(box, FG.slider("pw-n", "Customers per group", 500, 30000, 500, n, (v) => v.toLocaleString()) + FG.slider("pw-e", "True reduction in churn", 0.002, 0.03, 0.001, eff, (v) => (v * 100).toFixed(1) + " pts") + '<div class="vout" id="pwout"></div>');
  const draw = () => { const se = Math.sqrt((2 * base * (1 - base)) / n); const power = 1 - FG.ml.Phi(1.96 - eff / se) + FG.ml.Phi(-1.96 - eff / se); $("#pwout", c).innerHTML = "Standard error " + (se * 100).toFixed(2) + " pts. Differences beyond ±" + (1.96 * se * 100).toFixed(2) + " pts are significant at 5%. <b>Power = " + (power * 100).toFixed(0) + "%</b>: the chance this test detects the true effect. Baseline churn 6%."; st.redraw(); };
  FG.bindSlider(c, "pw-n", (v) => v.toLocaleString(), (v) => { n = v; draw(); });
  FG.bindSlider(c, "pw-e", (v) => (v * 100).toFixed(1) + " pts", (v) => { eff = v; draw(); });
  draw();
};
V.lineFit = (opt = {}) => (box, api) => {
  const r = FG.rng(11); const pts = Array.from({ length: 12 }, (_, i) => { const x = 0.5 + (9 * i) / 11 + r() * 0.4; return [x, 2 + 0.8 * x + FG.gauss(r) * 1.1]; });
  const fit = FG.ml.linreg(pts.map((p) => [p[0]]), pts.map((p) => p[1]), 0);
  const sseOf = (y1, y9) => pts.reduce((s, [x, y]) => s + (y - (y1 + ((y9 - y1) * (x - 1)) / 8)) ** 2, 0);
  const best = sseOf(fit.predict([1]), fit.predict([9]));
  let h1 = 7, h9 = 4, showBest = false, drag = null;
  const sg = stage(box, 300);
  let dims = null;
  const pic = FG.svgIn(sg, (W, H, P) => {
    const X = (x) => 30 + (x / 10) * (W - 50), Y = (y) => H - 24 - (y / 12) * (H - 40); dims = { X, Y, W, H };
    const yl = (x) => h1 + ((h9 - h1) * (x - 1)) / 8;
    let s = '<line x1="30" y1="' + Y(0) + '" x2="' + (W - 20) + '" y2="' + Y(0) + '" stroke="' + P.line + '"/>';
    pts.forEach(([x, y]) => { const yh = yl(x), side = Math.abs(Y(y) - Y(yh)); s += '<rect x="' + X(x) + '" y="' + Math.min(Y(y), Y(yh)) + '" width="' + side + '" height="' + side + '" fill="' + P.red + '" opacity=".13"/><line x1="' + X(x) + '" y1="' + Y(y) + '" x2="' + X(x) + '" y2="' + Y(yh) + '" stroke="' + P.red + '" stroke-width="1.5"/>'; });
    if (showBest) s += '<line x1="' + X(0) + '" y1="' + Y(fit.predict([0])) + '" x2="' + X(10) + '" y2="' + Y(fit.predict([10])) + '" stroke="' + P.steel + '" stroke-dasharray="6 5" stroke-width="2"/>';
    s += '<line x1="' + X(0) + '" y1="' + Y(yl(0)) + '" x2="' + X(10) + '" y2="' + Y(yl(10)) + '" stroke="#c9a227" stroke-width="3.5"/>';
    pts.forEach(([x, y]) => (s += '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="5" fill="' + P.navy + '"/>'));
    [[1, h1], [9, h9]].forEach(([x, y]) => (s += '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="12" fill="#c9a227" stroke="' + P.bg + '" stroke-width="3" style="cursor:grab"/>'));
    return s + T(36, 20, "drag the gold handles", { fill: P.muted, fs: 12 });
  });
  const c = ctrls(box, '<div class="vout" id="lfout"></div><button class="btn sm" id="lfb">Show best fit</button>');
  const draw = () => { const sse = sseOf(h1, h9); $("#lfout", c).innerHTML = "Sum of squared errors (red area) = <b>" + sse.toFixed(1) + "</b>" + (showBest ? " · least-squares minimum = " + best.toFixed(1) : ""); pic.redraw(); if (opt.goal && sse <= best * 1.05) api.done("Within 5% of the least-squares line. OLS finds this exact line with one formula, no dragging."); };
  const pos = (e) => { const rc = pic.svg.getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; };
  pic.svg.addEventListener("pointerdown", (e) => { if (!dims) return; const [px, py] = pos(e); const d1 = Math.hypot(px - dims.X(1), py - dims.Y(h1)), d9 = Math.hypot(px - dims.X(9), py - dims.Y(h9)); drag = d1 < d9 ? 1 : 9; pic.svg.setPointerCapture(e.pointerId); e.preventDefault(); });
  pic.svg.addEventListener("pointermove", (e) => { if (!drag) return; const [, py] = pos(e); const y = ((dims.H - 24 - py) / (dims.H - 40)) * 12; if (drag === 1) h1 = Math.max(0, Math.min(12, y)); else h9 = Math.max(0, Math.min(12, y)); draw(); });
  pic.svg.addEventListener("pointerup", () => (drag = null));
  pic.svg.style.touchAction = "none";
  $("#lfb", c).addEventListener("click", () => { showBest = !showBest; $("#lfb", c).textContent = showBest ? "Hide best fit" : "Show best fit"; draw(); });
  draw();
};
V.bullseye = () => (box) => {
  const sg = stage(box, 250);
  FG.svgIn(sg, (W, H, P) => {
    const cases = [["Low bias, low variance", 0, 0, 0.08], ["Low bias, high variance", 0, 0, 0.3], ["High bias, low variance", 0.32, -0.22, 0.07], ["High bias, high variance", 0.3, -0.2, 0.28]];
    const cw = W / (W < 520 ? 2 : 4), R = Math.min(cw / 2 - 14, (W < 520 ? H / 2 : H) / 2 - 22);
    let s = "";
    cases.forEach(([nm, bx, by, sd], k) => {
      const cx = (k % (W < 520 ? 2 : 4)) * cw + cw / 2, cy = (W < 520 ? Math.floor(k / 2) * (H / 2) + H / 4 : H / 2) + 6; const r = FG.rng(k + 3);
      [1, 0.66, 0.33].forEach((f, j) => (s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R * f + '" fill="' + (j === 2 ? "#c9a227" : j ? P.ice : P.surface) + '" stroke="' + P.line + '"/>'));
      for (let d = 0; d < 12; d++) s += '<circle cx="' + (cx + (bx + FG.gauss(r) * sd) * R) + '" cy="' + (cy + (by + FG.gauss(r) * sd) * R) + '" r="3.6" fill="' + P.navy + '" stroke="' + P.bg + '"/>';
      s += T(cx, cy - R - 6, nm, { a: "middle", fs: 11.5, fill: P.ink, w: 600 });
    });
    return s;
  });
};
V.poly = (opt = {}) => (box, api) => {
  const r = FG.rng(9); const f = (x) => Math.sin(Math.PI * x);
  const tr = Array.from({ length: 22 }, () => { const x = -1 + 2 * r(); return [x, f(x) + FG.gauss(r) * 0.28]; }), te = Array.from({ length: 80 }, () => { const x = -1 + 2 * r(); return [x, f(x) + FG.gauss(r) * 0.28]; });
  const feats = (x, d) => Array.from({ length: d }, (_, k) => x ** (k + 1));
  const fitD = (d) => FG.ml.linreg(tr.map(([x]) => feats(x, d)), tr.map((p) => p[1]), 1e-9);
  const err = (m, d, set) => Math.sqrt(set.reduce((s, [x, y]) => s + (m.predict(feats(x, d)) - y) ** 2, 0) / set.length);
  const testErrs = Array.from({ length: 12 }, (_, k) => err(fitD(k + 1), k + 1, te)); const bestD = testErrs.indexOf(Math.min(...testErrs)) + 1;
  let d = 1;
  const sg = stage(box, 260);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const X = (x) => 16 + ((x + 1) / 2) * (W - 32), Y = (y) => H / 2 - y * (H / 2 - 16) / 1.7; const m = fitD(d);
    let s = te.map(([x, y]) => '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="3" fill="none" stroke="' + P.steel + '"/>').join("") + tr.map(([x, y]) => '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="4.5" fill="' + P.navy + '"/>').join("");
    let path = ""; for (let i = 0; i <= 200; i++) { const x = -1 + i / 100; path += (i ? "L" : "M") + X(x) + " " + Y(Math.max(-3, Math.min(3, m.predict(feats(x, d))))); }
    return s + '<path d="' + path + '" fill="none" stroke="#c9a227" stroke-width="3"/>';
  });
  const c = ctrls(box, FG.slider("pd", "Polynomial degree", 1, 12, 1, 1) + '<div class="vout" id="pout"></div>');
  const draw = () => { const m = fitD(d); const a = err(m, d, tr), b = err(m, d, te); $("#pout", c).innerHTML = "Train error <b>" + a.toFixed(3) + "</b> · test error <b>" + b.toFixed(3) + "</b>"; pic.redraw(); if (opt.goal && d === bestD) api.done("Degree " + d + " gives the lowest test error. Lower degrees underfit; higher ones chase noise."); };
  FG.bindSlider(c, "pd", (v) => v, (v) => { d = v; draw(); }); draw();
};
V.ball = (opt = {}) => (box, api) => {
  let lr = 0.15, path = [-3];
  const f = (w) => 0.5 * (w - 2) ** 2 + 1, g = (w) => w - 2;
  const sg = stage(box, 250);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const X = (w) => 20 + ((w + 5) / 14) * (W - 40), Y = (v) => H - 20 - (Math.min(v, 26) / 26) * (H - 40);
    let c = ""; for (let i = 0; i <= 200; i++) { const w = -5 + (14 * i) / 200; c += (i ? "L" : "M") + X(w) + " " + Y(f(w)); }
    let s = '<path d="' + c + '" fill="none" stroke="' + P.steel + '" stroke-width="2.5"/>';
    path.forEach((w, k) => { if (k) s += '<line x1="' + X(path[k - 1]) + '" y1="' + Y(f(path[k - 1])) + '" x2="' + X(w) + '" y2="' + Y(f(w)) + '" stroke="#c9a227" stroke-width="2" opacity=".8"/>'; });
    path.forEach((w, k) => { if (Math.abs(w) < 40) s += '<circle cx="' + X(w) + '" cy="' + Y(f(w)) + '" r="' + (k === path.length - 1 ? 9 : 4) + '" fill="' + (k === path.length - 1 ? "#c9a227" : P.navy) + '"/>'; });
    return s + '<line x1="' + X(2) + '" y1="' + (H - 20) + '" x2="' + X(2) + '" y2="' + (H - 12) + '" stroke="' + P.ink + '"/>' + T(X(2), H - 2, "minimum", { a: "middle", fs: 11, fill: P.muted });
  });
  const c = ctrls(box, FG.slider("blr", "Learning rate", 0.05, 2.3, 0.05, lr, (v) => v.toFixed(2)) + '<div class="row"><button class="btn pri sm" id="bstep">Step</button><button class="btn sm" id="brun">10 steps</button><button class="btn sm" id="breset">Reset</button></div><div class="vout" id="bout"></div>');
  const draw = () => { const w = path[path.length - 1]; $("#bout", c).innerHTML = "Step " + (path.length - 1) + ": w = <b>" + (Math.abs(w) > 1e4 ? w.toExponential(1) : w.toFixed(3)) + "</b>, gradient = " + FG.fmt(g(w), 3) + (Math.abs(w) > 30 ? " · <b style=\"color:var(--red)\">diverging</b>" : ""); pic.redraw(); if (opt.goal && path.length - 1 <= 10 && Math.abs(w - 2) < 0.05) api.done("Converged in " + (path.length - 1) + " steps. Learning rates near 1 jump almost straight to the minimum of this bowl; above 2 they diverge."); };
  const step = () => { const w = path[path.length - 1]; path.push(w - lr * g(w)); draw(); };
  FG.bindSlider(c, "blr", (v) => v.toFixed(2), (v) => { lr = v; path = [-3]; draw(); });
  $("#bstep", c).addEventListener("click", step); $("#brun", c).addEventListener("click", () => { for (let k = 0; k < 10; k++) step(); });
  $("#breset", c).addEventListener("click", () => { path = [-3]; draw(); });
  draw();
};
V.sigmoid = (opt = {}) => (box, api) => {
  const r = FG.rng(4); const pts = Array.from({ length: 40 }, () => { const x = r() * 36; const p = 1 / (1 + Math.exp(-(1.6 - 0.16 * x))); return [x, r() < p ? 1 : 0]; });
  const ll = (b0, b1) => -pts.reduce((s, [x, y]) => { const p = 1 / (1 + Math.exp(-(b0 + b1 * x))); return s + (y ? Math.log(p + 1e-9) : Math.log(1 - p + 1e-9)); }, 0) / pts.length;
  let bb = [0, 0], bl = Infinity; for (let a = -4; a <= 4; a += 0.05) for (let b = -0.5; b <= 0.2; b += 0.005) { const v = ll(a, b); if (v < bl) { bl = v; bb = [a, b]; } }
  let b0 = 0, b1 = 0;
  const sg = stage(box, 250);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const X = (x) => 30 + (x / 36) * (W - 50), Y = (p) => H - 26 - p * (H - 50);
    let s = '<line x1="30" y1="' + Y(0.5) + '" x2="' + (W - 20) + '" y2="' + Y(0.5) + '" stroke="' + P.line + '" stroke-dasharray="4 4"/>';
    pts.forEach(([x, y], k) => (s += '<circle cx="' + X(x) + '" cy="' + (Y(y) + (y ? 1 : -1) * ((k % 3) * 4)) + '" r="4.5" fill="' + (y ? "#c9a227" : P.navy) + '" opacity=".85"/>'));
    let c = ""; for (let i = 0; i <= 120; i++) { const x = (36 * i) / 120; c += (i ? "L" : "M") + X(x) + " " + Y(1 / (1 + Math.exp(-(b0 + b1 * x)))); }
    return s + '<path d="' + c + '" fill="none" stroke="' + P.red + '" stroke-width="3"/>' + T(34, Y(1) - 6, "churned = 1", { fill: P.muted, fs: 11 }) + T(34, Y(0) + 18, "stayed = 0 · tenure (months) →", { fill: P.muted, fs: 11 });
  });
  const c = ctrls(box, FG.slider("sb0", "Intercept b₀", -4, 4, 0.05, 0, (v) => v.toFixed(2)) + FG.slider("sb1", "Slope b₁ (per month)", -0.5, 0.2, 0.005, 0, (v) => v.toFixed(3)) + '<div class="vout" id="sout"></div>');
  const draw = () => { const v = ll(b0, b1); $("#sout", c).innerHTML = "P(churn) = 1 / (1 + e<sup>−(" + b0.toFixed(2) + " + " + b1.toFixed(3) + "·tenure)</sup>) · log loss <b>" + v.toFixed(3) + "</b> (best possible " + bl.toFixed(3) + ")"; pic.redraw(); if (opt.goal && v <= bl + 0.015) api.done("Close to the maximum-likelihood fit (b₀ ≈ " + bb[0].toFixed(2) + ", b₁ ≈ " + bb[1].toFixed(3) + "). The negative slope says churn risk falls with tenure."); };
  FG.bindSlider(c, "sb0", (v) => v.toFixed(2), (v) => { b0 = v; draw(); }); FG.bindSlider(c, "sb1", (v) => v.toFixed(3), (v) => { b1 = v; draw(); });
  draw();
};
V.gini = (opt = {}) => (box, api) => {
  const data = [[0, 0], [0, 0], [1, 0], [1, 0], [1, 1], [2, 0], [2, 0], [3, 1], [3, 0], [4, 1], [4, 1], [5, 1], [5, 0], [6, 1], [7, 1], [8, 1]];
  const g = (a) => { if (!a.length) return 0; const p = a.filter((d) => d[1]).length / a.length; return 1 - p * p - (1 - p) ** 2; };
  const W8 = (t) => { const L = data.filter((d) => d[0] <= t), R = data.filter((d) => d[0] > t); return { L, R, w: (L.length / data.length) * g(L) + (R.length / data.length) * g(R) }; };
  const cands = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5]; const best = Math.min(...cands.map((t) => W8(t).w));
  let t = 1.5;
  const sg = stage(box, 220);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const X = (x) => 24 + (x / 8) * (W - 48); const cnt = {};
    let s = '<line x1="24" y1="' + (H - 40) + '" x2="' + (W - 24) + '" y2="' + (H - 40) + '" stroke="' + P.line + '"/>';
    for (let k = 0; k <= 8; k++) s += T(X(k), H - 22, k, { a: "middle", fs: 12, fill: P.muted });
    data.forEach(([x, y]) => { cnt[x] = (cnt[x] || 0) + 1; s += '<circle cx="' + X(x) + '" cy="' + (H - 40 - cnt[x] * 22) + '" r="9" fill="' + (y ? "#c9a227" : P.navy) + '"/>'; });
    s += '<line x1="' + X(t) + '" y1="10" x2="' + X(t) + '" y2="' + (H - 30) + '" stroke="' + P.red + '" stroke-width="3"/>' + T(X(t) + 6, 22, "tickets ≤ " + Math.floor(t) + " | > " + Math.floor(t), { fs: 12, fill: P.red });
    return s + T(24, H - 4, "tickets in last 90 days · gold = churned, navy = stayed", { fs: 11.5, fill: P.muted });
  });
  const c = ctrls(box, FG.slider("gt", "Split threshold", 0.5, 7.5, 1, t) + '<div class="vout" id="gout"></div>');
  const draw = () => { const { L, R, w } = W8(t); const ch = (a) => a.filter((d) => d[1]).length; $("#gout", c).innerHTML = "Left: " + ch(L) + " churn / " + (L.length - ch(L)) + " stay, Gini " + g(L).toFixed(3) + " · Right: " + ch(R) + " / " + (R.length - ch(R)) + ", Gini " + g(R).toFixed(3) + " · <b>Weighted Gini " + w.toFixed(3) + "</b> (parent " + g(data).toFixed(3) + ")"; pic.redraw(); if (opt.goal && Math.abs(w - best) < 1e-9) api.done("That's the split a decision tree would choose: the largest drop in impurity. The tree repeats this search inside each side."); };
  FG.bindSlider(c, "gt", (v) => v, (v) => { t = v; draw(); }); draw();
};
V.units = (opt = {}) => (box, api) => {
  const r = FG.rng(21); const people = Array.from({ length: 100 }, (_, k) => { const y = k < 30 ? 1 : 0; return { y, s: Math.min(0.99, Math.max(0.01, (y ? 0.62 : 0.36) + FG.gauss(r) * 0.17)) }; }).sort((a, b) => b.s - a.s);
  let t = 0.5;
  const sg = stage(box, 250);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const cols = 20, rows = 5, cw = (W - 20) / cols, ch = (H - 20) / rows, R = Math.min(cw, ch) / 2 - 3; let s = "";
    people.forEach((p, k) => { const x = 10 + (k % cols) * cw + cw / 2, y = 10 + Math.floor(k / cols) * ch + ch / 2; const pred = p.s >= t; const tp = pred && p.y, fp = pred && !p.y, fn = !pred && p.y;
      s += '<circle cx="' + x + '" cy="' + (y - R * 0.45) + '" r="' + R * 0.42 + '" fill="' + (tp ? "#c9a227" : fp ? P.red : fn ? P.bg : P.line) + '"' + (fn ? ' stroke="#c9a227" stroke-width="2"' : "") + '/><path d="M' + (x - R * 0.75) + " " + (y + R) + " Q" + x + " " + (y - R * 0.1) + " " + (x + R * 0.75) + " " + (y + R) + 'Z" fill="' + (tp ? "#c9a227" : fp ? P.red : fn ? P.bg : P.line) + '"' + (fn ? ' stroke="#c9a227" stroke-width="2"' : "") + "/>"; });
    return s;
  });
  const c = ctrls(box, '<div class="legend"><span><i style="background:#c9a227"></i>TP: flagged churner</span><span><i style="background:var(--red)"></i>FP: flagged, stays</span><span><i style="border:2px solid #c9a227;background:none"></i>FN: missed churner</span><span><i style="background:var(--line)"></i>TN</span></div>' + FG.slider("ut", "Threshold (flag if score ≥)", 0.05, 0.95, 0.01, t, (v) => v.toFixed(2)) + '<div class="vout" id="uout"></div>');
  const draw = () => { let TP = 0, FP = 0, FN = 0, TN = 0; people.forEach((p) => { const pr = p.s >= t; if (pr && p.y) TP++; else if (pr) FP++; else if (p.y) FN++; else TN++; }); const prec = TP / (TP + FP || 1), rec = TP / (TP + FN || 1); $("#uout", c).innerHTML = "TP " + TP + " · FP " + FP + " · FN " + FN + " · TN " + TN + " · <b>precision " + (prec * 100).toFixed(0) + "%</b> · <b>recall " + (rec * 100).toFixed(0) + "%</b>"; pic.redraw(); if (opt.goal && rec >= 0.8) api.done("Recall " + (rec * 100).toFixed(0) + "%, but precision fell to " + (prec * 100).toFixed(0) + "%. Catching more churners costs more false alarms."); };
  FG.bindSlider(c, "ut", (v) => v.toFixed(2), (v) => { t = v; draw(); }); draw();
};
V.folds = () => (box) => {
  let k = 5, ts = false, cur = 0;
  const sg = stage(box, 200);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const rowH = Math.min(30, (H - 20) / k - 4); let s = "";
    for (let i = 0; i < k; i++) { const y = 10 + i * (rowH + 4); const op = i === cur ? 1 : 0.45;
      if (!ts) for (let j = 0; j < k; j++) s += '<rect x="' + (70 + (j * (W - 90)) / k) + '" y="' + y + '" width="' + ((W - 90) / k - 3) + '" height="' + rowH + '" rx="4" fill="' + (i === j ? "#c9a227" : P.steel) + '" opacity="' + op + '"/>';
      else { const tw = ((W - 90) * (i + 1)) / (k + 1); s += '<rect x="70" y="' + y + '" width="' + tw + '" height="' + rowH + '" rx="4" fill="' + P.steel + '" opacity="' + op + '"/><rect x="' + (70 + tw + 2) + '" y="' + y + '" width="' + ((W - 90) / (k + 1) - 3) + '" height="' + rowH + '" rx="4" fill="#c9a227" opacity="' + op + '"/>'; }
      s += T(10, y + rowH / 2 + 4, (ts ? "split " : "fold ") + (i + 1), { fs: 12, fill: P.ink }); }
    return s;
  });
  const c = ctrls(box, '<div class="legend"><span><i style="background:var(--steel)"></i>train</span><span><i style="background:#c9a227"></i>validate</span></div>' + FG.slider("fk", "k", 3, 8, 1, k) + '<div class="row">' + segH("fts", [["0", "Shuffled k-fold"], ["1", "Time-series split"]], "0") + '<button class="btn sm" id="fnext">Next round</button></div>');
  FG.bindSlider(c, "fk", (v) => v, (v) => { k = v; cur = 0; pic.redraw(); });
  bindSeg(c, "fts", (v) => { ts = v === "1"; cur = 0; pic.redraw(); });
  $("#fnext", c).addEventListener("click", () => { cur = (cur + 1) % k; pic.redraw(); });
};
V.neuron = (opt = {}) => (box, api) => {
  const pts = [[0.2, 0.3, 0], [0.4, 0.15, 0], [0.15, 0.6, 0], [0.5, 0.4, 0], [0.3, 0.8, 0], [0.7, 0.2, 0], [0.6, 0.85, 1], [0.85, 0.6, 1], [0.9, 0.9, 1], [0.75, 0.75, 1], [0.95, 0.35, 1], [0.55, 0.95, 1]];
  let w1 = 1, w2 = -1, b = 0;
  const sg = stage(box, 260);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const S = Math.min(W - 40, H - 30), ox = (W - S) / 2, oy = 10; const X = (x) => ox + x * S, Y = (y) => oy + (1 - y) * S;
    let s = "", cell = S / 30;
    for (let i = 0; i < 30; i++) for (let j = 0; j < 30; j++) { const x = (i + 0.5) / 30, y = (j + 0.5) / 30; const z = w1 * x + w2 * y + b; s += '<rect x="' + (ox + i * cell) + '" y="' + (oy + (29 - j) * cell) + '" width="' + (cell + 0.5) + '" height="' + (cell + 0.5) + '" fill="' + (z >= 0 ? "#c9a227" : P.navy) + '" opacity=".16"/>'; }
    pts.forEach(([x, y, c]) => { const ok = (w1 * x + w2 * y + b >= 0 ? 1 : 0) === c; s += '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="8" fill="' + (c ? "#c9a227" : P.navy) + '" stroke="' + (ok ? P.bg : P.red) + '" stroke-width="' + (ok ? 2 : 4) + '"/>'; });
    return s + '<rect x="' + ox + '" y="' + oy + '" width="' + S + '" height="' + S + '" fill="none" stroke="' + P.line + '"/>';
  });
  const c = ctrls(box, '<div class="neq" id="neq"></div>' + FG.slider("nw1", "Weight w₁ (x₁)", -3, 3, 0.1, w1, (v) => v.toFixed(1)) + FG.slider("nw2", "Weight w₂ (x₂)", -3, 3, 0.1, w2, (v) => v.toFixed(1)) + FG.slider("nb", "Bias b", -3, 3, 0.1, b, (v) => v.toFixed(1)) + '<div class="vout" id="nout"></div>');
  const draw = () => { const ok = pts.filter(([x, y, c]) => (w1 * x + w2 * y + b >= 0 ? 1 : 0) === c).length; $("#neq", c).innerHTML = "<code>output = step(" + w1.toFixed(1) + "·x₁ + " + w2.toFixed(1) + "·x₂ + " + b.toFixed(1) + ")</code>"; $("#nout", c).innerHTML = "<b>" + ok + " of " + pts.length + "</b> points on the correct side (red ring = wrong)"; pic.redraw(); if (opt.goal && ok === pts.length) api.done("One neuron draws one straight boundary: w₁x₁ + w₂x₂ + b = 0. Networks stack many of these and bend them with activations."); };
  FG.bindSlider(c, "nw1", (v) => v.toFixed(1), (v) => { w1 = v; draw(); }); FG.bindSlider(c, "nw2", (v) => v.toFixed(1), (v) => { w2 = v; draw(); }); FG.bindSlider(c, "nb", (v) => v.toFixed(1), (v) => { b = v; draw(); });
  draw();
};
V.kmeans = () => (box) => {
  const r = FG.rng(8); const cen = [[0.25, 0.3], [0.7, 0.25], [0.5, 0.75]]; const pts = Array.from({ length: 120 }, (_, i) => { const c = cen[i % 3]; return { x: c[0] + FG.gauss(r) * 0.07, y: c[1] + FG.gauss(r) * 0.07, a: -1 }; });
  let C = [[0.1, 0.9], [0.2, 0.85], [0.3, 0.95]], phase = 0, it = 0;
  const COL = ["#1f3864", "#c9a227", "#9b2c2c"];
  const sg = stage(box, 260);
  const pic = FG.svgIn(sg, (W, H, P) => {
    const X = (x) => 10 + x * (W - 20), Y = (y) => 10 + (1 - y) * (H - 20); let s = "";
    pts.forEach((p) => (s += '<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="4" fill="' + (p.a < 0 ? P.muted : COL[p.a]) + '" opacity=".85"/>'));
    C.forEach((c, j) => (s += '<path d="M' + (X(c[0]) - 9) + " " + (Y(c[1]) - 9) + "l18 18M" + (X(c[0]) + 9) + " " + (Y(c[1]) - 9) + 'l-18 18" stroke="' + P.bg + '" stroke-width="7"/><path d="M' + (X(c[0]) - 9) + " " + (Y(c[1]) - 9) + "l18 18M" + (X(c[0]) + 9) + " " + (Y(c[1]) - 9) + 'l-18 18" stroke="' + COL[j] + '" stroke-width="4"/>'));
    return s;
  });
  const c = ctrls(box, '<div class="row"><button class="btn pri sm" id="kst">Assign points to nearest ✕</button><button class="btn sm" id="krs">Reset</button></div><div class="vout" id="kout"></div>');
  const inertia = () => pts.reduce((s, p) => s + (p.a < 0 ? 0 : (p.x - C[p.a][0]) ** 2 + (p.y - C[p.a][1]) ** 2), 0);
  const draw = () => { $("#kst", c).textContent = phase ? "Move each ✕ to its points' mean" : "Assign points to nearest ✕"; $("#kout", c).innerHTML = "Iteration " + it + (pts[0].a >= 0 ? " · inertia <b>" + inertia().toFixed(3) + "</b>" : ""); pic.redraw(); };
  $("#kst", c).addEventListener("click", () => { if (!phase) pts.forEach((p) => { let b = 0, bd = 9; C.forEach((q, j) => { const d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2; if (d < bd) { bd = d; b = j; } }); p.a = b; }); else { C = C.map((q, j) => { const m = pts.filter((p) => p.a === j); return m.length ? [m.reduce((a, p) => a + p.x, 0) / m.length, m.reduce((a, p) => a + p.y, 0) / m.length] : q; }); it++; } phase = 1 - phase; draw(); });
  $("#krs", c).addEventListener("click", () => { C = [[0.1, 0.9], [0.2, 0.85], [0.3, 0.95]]; pts.forEach((p) => (p.a = -1)); phase = 0; it = 0; draw(); });
  draw();
};
FG.V = V;

// ---------------- lessons ----------------
const L = [
  { id: "joins", track: "sql", title: "Joins and grain", blurb: "Follow one account into the tickets table and count how many times its monthly charge appears.", sec: "sql-joins-and-grain-explained", min: 6, steps: [
    { t: "info", h: "Every table has a grain", viz: V.join({ type: "INNER" }), body: ["Grain is what one row means. Table A has **one row per account**. Table B has **one row per ticket**, so account 1 appears twice.", "A join matches rows whose keys are equal. The gold lines are the matches an INNER JOIN keeps."] },
    { t: "mc", q: "After `A LEFT JOIN B ON a.acct = b.acct`, how many rows does account 1 have?", choices: ["1", "2", "3", "0"], a: 1, why: "Account 1 matches two tickets, so it appears once per match. The result is now at ticket grain." },
    { t: "num", q: "MRR is 80, 65 and 120. What does `SUM(a.mrr)` return after that LEFT JOIN?", ans: 345, tol: 0.5, why: "80 + 80 + 65 + 120 = 345. The true total is 265. Account 1's MRR was counted twice: that's **fan-out**." },
    { t: "task", h: "Keep every account", viz: V.join({ pick: true, type: "INNER" }), q: "Pick the join that keeps **every account**, even those with no tickets, and nothing else.", why: "LEFT JOIN keeps all of A." },
    { t: "mc", q: "You need ticket counts per account without inflating MRR. Best fix?", choices: ["`SELECT DISTINCT` at the end", "Aggregate tickets to one row per account first, then join", "Switch to INNER JOIN", "`SUM(DISTINCT mrr)`"], a: 1, why: "Bring the many side to the one side's grain before joining. DISTINCT hides the symptom, and `SUM(DISTINCT)` breaks as soon as two accounts share an MRR value." },
    { t: "info", h: "The rule", body: ["Before every join, ask what the grain is on each side and what it will be after. After the join, compare `COUNT(*)` with `COUNT(DISTINCT key)`.", "Write the grain as a comment on every CTE: `-- grain: account x month`."] },
  ] },
  { id: "nulls", track: "sql", title: "NULL means unknown", blurb: "Two missing values look alike. Check what SQL returns when you compare them and how to find both.", sec: "sql-operator-precedence-and-null-logic", min: 5, steps: [
    { t: "info", h: "Three-valued logic", viz: V.truth(), body: ["SQL has TRUE, FALSE and NULL (unknown). Is unknown equal to 5? Unknown. That uncertainty spreads through every comparison."] },
    { t: "mc", q: "What does `NULL = NULL` return?", choices: ["TRUE", "FALSE", "NULL", "An error"], a: 2, why: "Two unknowns might or might not be equal, so the answer is unknown. Use `IS NULL`." },
    { t: "mc", q: "Which rows does a WHERE clause keep?", choices: ["Rows where the condition is not FALSE", "Rows where the condition is TRUE", "Rows where the condition is TRUE or NULL", "All rows, then filters NULLs"], a: 1, why: "Only TRUE survives. FALSE and NULL are both dropped." },
    { t: "mc", q: "`x NOT IN (1, NULL)` with x = 5. Is the row kept?", choices: ["Yes, 5 is not 1", "No, the condition is NULL", "Only in Snowflake", "Error"], a: 1, why: "It expands to `x <> 1 AND x <> NULL`. The second part is NULL, so the whole AND can never be TRUE. Use NOT EXISTS." },
    { t: "num", q: "`AVG(col)` over 10, NULL, 20, NULL, 30?", ans: 20, tol: 0.01, why: "AVG skips NULLs: (10 + 20 + 30) / 3. If NULL should count as zero, use `AVG(COALESCE(col, 0))` = 12." },
    { t: "num", q: "Same column. `COUNT(*) − COUNT(col)`?", ans: 2, tol: 0, why: "COUNT(*) counts rows (5); COUNT(col) counts non-null values (3). The gap is the null count." },
  ] },
  { id: "windows", track: "sql", title: "Window functions", blurb: "Give each month a three-month average while keeping the original monthly figures visible.", sec: "window-functions-deep-dive", min: 6, steps: [
    { t: "info", h: "Look at neighbours without collapsing rows", viz: V.frame(), body: ["A window function computes over a **frame** of rows around the current one, then keeps every row. Move the current row and change the frame."] },
    { t: "task", viz: V.frame({ goal: true, frame: "run", agg: "SUM" }), q: "Set the window to a **3-month moving average**.", why: "ROWS BETWEEN 2 PRECEDING AND CURRENT ROW with AVG." },
    { t: "mc", q: "Scores 100, 90, 90, 80. Which function returns 1, 2, 2, 3?", choices: ["ROW_NUMBER()", "RANK()", "DENSE_RANK()", "NTILE(3)"], a: 2, why: "DENSE_RANK gives ties the same rank and doesn't skip. RANK gives 1, 2, 2, 4." },
    { t: "num", q: "Values 5, 3, 7, 2 in date order. Running SUM at the third row?", ans: 15, tol: 0, why: "5 + 3 + 7. With ties in the ORDER BY column, the default RANGE frame would include all tied rows at once." },
    { t: "mc", q: "`LAST_VALUE(x) OVER (ORDER BY d)` keeps returning the current row's value. Why?", choices: ["A bug", "The default frame ends at the current row", "It needs PARTITION BY", "LAST_VALUE ignores ORDER BY"], a: 1, why: "Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`." },
  ] },
  { id: "groupby", track: "python", title: "GroupBy: split, apply, combine", blurb: "Give every row its region’s total and see how that differs from keeping one result per region.", sec: "groupby-and-merge-explained", min: 5, steps: [
    { t: "info", h: "Three moves", viz: V.groupby(), body: ["`groupby` splits rows into groups, applies a function to each, and combines the results. Step through it, then compare `.agg` with `.transform` at the end."] },
    { t: "mc", q: "You want each row to carry its region's total. Which method?", choices: [".agg", ".transform", ".filter", ".apply"], a: 1, why: "`.transform` returns one value per original row, like `SUM() OVER (PARTITION BY region)`." },
    { t: "num", q: "Regions: A has MRR 10 and 20, B has 30. After `df['t'] = df.groupby('region').mrr.transform('sum')`, what is `t` on A's second row?", ans: 30, tol: 0, why: "Every A row gets A's total, 30." },
    { t: "order", q: "Put this pandas pipeline in a sensible order.", items: ["`.query(\"status == 'active'\")`", "`.assign(arpu=...)`", "`.groupby('region')`", "`.agg(accts=('acct_id','nunique'))`", "`.sort_values('accts')`"], why: "Filter early, derive columns, group, aggregate, then sort the small result." },
    { t: "mc", q: "`df.groupby('region').mrr.mean()` returns", choices: ["A DataFrame with a region column", "A Series indexed by region", "A scalar", "A GroupBy object"], a: 1, why: "Use `as_index=False` or `.reset_index()` for a flat DataFrame." },
  ] },
  { id: "refs", track: "excel", title: "Relative and absolute references", blurb: "Copy a formula across a grid. Place the dollar signs so only the row or column you choose stays fixed.", sec: "references-explained-with-a-worked-grid", min: 4, steps: [
    { t: "info", h: "One formula, a whole grid", viz: V.refs(), body: ["When you copy a formula, Excel shifts every reference by the same offset, unless a `$` pins that part."] },
    { t: "mc", q: "Which reference keeps the **row** fixed but lets the column move?", choices: ["$A$1", "A$1", "$A1", "A1"], a: 1, why: "The `$` sits in front of what it locks: `A$1` locks row 1." },
    { t: "mc", q: "`=$A3*(1-B$2*$G$1)` in B3 is filled to D5. What does `B$2` become?", choices: ["B$2", "D$4", "D$2", "B$4"], a: 2, why: "Column moves two to the right (B to D); row 2 is locked." },
    { t: "num", q: "B2:B6 hold 4, 6, 5, 3, 2. `=SUM($B$2:B2)` in C2 is filled down to C6. What is C6?", ans: 20, tol: 0, why: "C6 becomes `=SUM($B$2:B6)`, a running total: 4 + 6 + 5 + 3 + 2." },
  ] },
  { id: "bayes", track: "stats", title: "Base rates and Bayes", blurb: "Of 1,000 customers, only 20 have the condition you’re looking for. How many alerts would be false alarms?", sec: "evaluation-metrics", min: 5, steps: [
    { t: "info", h: "1,000 customers", viz: V.baseRate(), body: ["A churn alert catches 90% of churners and wrongly flags 5% of loyal customers. Only 2% actually churn this month. Each dot is one customer."] },
    { t: "num", q: "With 2% prevalence, 90% sensitivity and 95% specificity, what share of flagged customers will actually churn? (percent)", ans: 26.9, tol: 1, suffix: "%", why: "18 true positives (90% of 20) and 49 false alarms (5% of 980): 18 / 67 = 26.9%. Most alerts are wrong because loyal customers vastly outnumber churners." },
    { t: "mc", q: "Which change raises that precision the most?", choices: ["Sensitivity from 90% to 99%", "Specificity from 95% to 99.5%", "Test twice as many customers", "Nothing changes it"], a: 1, why: "False alarms come from the huge negative group, so cutting the false positive rate matters most. Try it with the sliders." },
    { t: "info", h: "Where you'll see this", body: ["Fraud, churn alerts, outage detection and medical tests all live at low base rates. That's why PR AUC and precision at k matter more than accuracy or ROC AUC there."] },
  ] },
  { id: "abtest", track: "stats", title: "A/B tests, p-values and power", blurb: "Compare two groups and read a p-value of 0.03. What would a larger experiment help you detect?", sec: "text-recommenders-causal-and-rl", min: 6, steps: [
    { t: "info", h: "Signal against noise", viz: V.power(), body: ["Navy is the spread of differences you'd see if the retention offer did nothing. Gold is the spread if it truly cuts churn. Red zones are differences big enough to call significant."] },
    { t: "mc", q: "A test returns p = 0.03. What does that mean?", choices: ["There is a 3% chance the offer works", "If the offer did nothing, a difference this large would show up about 3% of the time", "The effect is 3 points", "97% of customers responded"], a: 1, why: "A p-value is about the data assuming no effect, not the probability that the hypothesis is true." },
    { t: "num", q: "Control: 300 of 5,000 churn. Offer: 250 of 5,000 churn. What is |z| for the two-proportion test? (2 decimals)", ans: 2.19, tol: 0.03, hint: "pooled p = 0.055; SE = √(p(1−p)(1/n₁ + 1/n₂))", why: "Pooled p = 0.055, SE = 0.00456, difference = 0.01, z = 2.19, p ≈ 0.028." },
    { t: "mc", q: "To detect an effect **half** as big with the same power, you need about", choices: ["2× the sample", "4× the sample", "√2× the sample", "The same sample"], a: 1, why: "Standard error shrinks with √n, so halving the detectable effect takes 4× the data." },
    { t: "mc", q: "Checking the dashboard daily and stopping the first day p < 0.05 does what?", choices: ["Nothing", "Inflates the false positive rate well above 5%", "Lowers power", "Makes the test more conservative"], a: 1, why: "Every peek is another chance to cross the line by luck. Fix the sample size in advance or use sequential methods." },
  ] },
  { id: "least-squares", track: "ml", title: "Least squares", blurb: "Drag a line through the points and watch how squaring each miss makes the largest gaps matter more.", sec: "regression-models", min: 5, steps: [
    { t: "info", h: "The line with the least red", viz: V.lineFit(), body: ["Each red square's side is one residual (actual minus predicted). Linear regression picks the line that makes the **total red area** as small as possible."] },
    { t: "task", viz: V.lineFit({ goal: true }), q: "Drag the handles until the squared error is within 5% of the minimum.", why: "You did by hand what OLS does with one formula." },
    { t: "mc", q: "Why square the residuals instead of adding them up?", choices: ["Positive and negative errors would cancel out", "It's faster", "It ignores outliers", "Squares are always smaller"], a: 0, why: "Squaring removes signs, punishes big misses more, and gives a smooth function with an exact solution." },
    { t: "num", q: "A model says ŷ = 20 + 1.5 × tenure_months. Predict for 10 months.", ans: 35, tol: 0, why: "20 + 1.5 × 10 = 35. The slope 1.5 means each extra month is associated with 1.5 more units of y." },
    { t: "mc", q: "One point sits far above the rest. What happens to the OLS line?", choices: ["Nothing", "It gets pulled toward the outlier", "It ignores it", "It becomes flat"], a: 1, why: "Squared error gives big residuals huge weight. Robust options: Huber loss, MAE, or fix the data." },
  ] },
  { id: "bias-variance", track: "ml", title: "Bias and variance", blurb: "Bend the curve to follow the training points. Find where a closer fit starts making new predictions worse.", sec: "core-concepts-generalization", min: 5, steps: [
    { t: "info", h: "Two ways to miss", viz: V.bullseye(), body: ["Each dart is the model trained on a different sample. **Bias** is how far the average throw lands from the centre. **Variance** is how scattered the throws are."] },
    { t: "task", viz: V.poly({ goal: true }), q: "Find the degree with the **lowest test error**.", why: "That's the balance point between bias and variance." },
    { t: "mc", q: "Train accuracy 0.99, validation 0.70. Diagnosis?", choices: ["High bias", "High variance (overfitting)", "Perfect fit", "Data leakage only"], a: 1, why: "A big gap between train and validation means the model memorised training noise." },
    { t: "mc", q: "Which most directly reduces variance?", choices: ["A more complex model", "More training data or stronger regularization", "Fewer training rows", "Removing the validation set"], a: 1, why: "More data and regularization both make the fit less sensitive to any one sample." },
  ] },
  { id: "gradient-descent", track: "ml", title: "Gradient descent", blurb: "Pick a step size that gets you to the bottom of the curve in ten moves without jumping past it.", sec: "core-concepts-generalization", min: 5, steps: [
    { t: "info", h: "Roll downhill", viz: V.ball(), body: ["Training means lowering the loss. Gradient descent measures the slope and steps against it: **w ← w − learning rate × gradient**. Try a few learning rates."] },
    { t: "task", viz: V.ball({ goal: true }), q: "Reach the minimum (within 0.05) in **10 steps or fewer**.", why: "Learning rate controls step size." },
    { t: "num", q: "Loss = (w − 2)². At w = 5 the gradient is 2(w − 2). With learning rate 0.1, what is the next w?", ans: 4.4, tol: 0.001, why: "Gradient = 6. New w = 5 − 0.1 × 6 = 4.4." },
    { t: "mc", q: "Loss jumps around and grows. Most likely fix?", choices: ["Raise the learning rate", "Lower the learning rate", "Add features", "Train longer"], a: 1, why: "Steps are overshooting the minimum." },
  ] },
  { id: "logistic", track: "ml", title: "Logistic regression and odds", blurb: "Adjust the starting score and slope to turn a straight line into a curve of predicted probabilities.", sec: "classification-models", min: 6, steps: [
    { t: "info", h: "A line, squashed into a probability", viz: V.sigmoid(), body: ["Logistic regression computes a linear score b₀ + b₁x, then the sigmoid turns it into a probability between 0 and 1. Gold dots churned; navy dots stayed."] },
    { t: "task", viz: V.sigmoid({ goal: true }), q: "Adjust the intercept and slope until the log loss is close to the best possible.", why: "Fitting means maximizing likelihood, which is minimizing log loss." },
    { t: "num", q: "A customer has P(churn) = 0.2. What are the odds?", ans: 0.25, tol: 0.001, why: "Odds = p / (1 − p) = 0.2 / 0.8 = 0.25, or 1 to 4." },
    { t: "num", q: "A coefficient of 0.69 means the odds multiply by e^0.69 per unit. What is that (2 decimals)?", ans: 1.99, tol: 0.02, why: "e^0.69 ≈ 2. Each extra unit roughly doubles the odds." },
    { t: "mc", q: "Odds double from p = 0.10. The new probability is about", choices: ["0.20", "0.18", "0.15", "0.05"], a: 1, why: "Odds 0.111 → 0.222, and p = 0.222 / 1.222 ≈ 0.18. Doubling odds is not doubling probability." },
  ] },
  { id: "trees", track: "ml", title: "Decision trees and Gini", blurb: "Eight customers leave and two stay. Measure the mix, then look for a split that separates the groups.", sec: "tree-based-models", min: 6, steps: [
    { t: "info", h: "Find the purest cut", viz: V.gini(), body: ["A tree asks one yes/no question at a time. It tries every threshold and keeps the one whose two sides are purest, measured by **Gini impurity** = 1 − Σp²."] },
    { t: "num", q: "A node has 8 churners and 2 stayers. Gini impurity? (2 decimals)", ans: 0.32, tol: 0.005, why: "1 − (0.8² + 0.2²) = 1 − 0.68 = 0.32. A pure node is 0; a 50/50 node is 0.5." },
    { t: "task", viz: V.gini({ goal: true }), q: "Move the split to the threshold with the **lowest weighted Gini**.", why: "Trees pick the split with the biggest impurity drop." },
    { t: "mc", q: "Why does an unlimited-depth tree overfit?", choices: ["It can't model interactions", "It keeps splitting until each leaf is pure, memorising noise", "It ignores categorical data", "It needs scaled features"], a: 1, why: "Limit depth or leaf size, or average many trees (random forest)." },
  ] },
  { id: "thresholds", track: "ml", title: "Precision, recall and thresholds", blurb: "Move the cutoff on 100 customer scores. Count the likely cancellations you catch and the false alarms you add.", sec: "evaluation-metrics", min: 6, steps: [
    { t: "info", h: "100 customers, sorted by churn score", viz: V.units(), body: ["The model gives everyone a score. The threshold decides who gets a retention call. Move it and watch the four outcomes trade places."] },
    { t: "num", q: "TP = 12, FP = 8. Precision? (percent)", ans: 60, tol: 0.5, suffix: "%", why: "12 / (12 + 8) = 60%: of those called, 60% would have churned." },
    { t: "num", q: "TP = 12, FN = 18. Recall? (percent)", ans: 40, tol: 0.5, suffix: "%", why: "12 / (12 + 18) = 40%: we reached 40% of all churners." },
    { t: "task", viz: V.units({ goal: true }), q: "Set the threshold so recall is **at least 80%**.", why: "Lower thresholds catch more churners." },
    { t: "mc", q: "As you lower the threshold, precision usually", choices: ["Rises", "Falls", "Stays the same", "Becomes undefined"], a: 1, why: "You flag more people, and the extra ones are less likely to be real churners." },
  ] },
  { id: "validation", track: "ml", title: "Cross-validation and leakage", blurb: "Take turns holding rows out for evaluation. What changes when every prediction has to be about the future?", sec: "core-concepts-generalization", min: 6, steps: [
    { t: "info", h: "Test on data the model hasn't seen", viz: V.folds(), body: ["K-fold trains k times, each time holding out a different fold. Time-series splits only ever train on the past."] },
    { t: "mc", q: "You're forecasting next month's connects. Which scheme?", choices: ["Shuffled k-fold", "Time-series split", "Leave-one-out", "No validation"], a: 1, why: "Shuffling lets the model train on the future, which inflates scores." },
    { t: "triage", q: "Predicting churn in the next 60 days from a snapshot. Classify each column.", cols: [
      { name: "tenure_days", desc: "days since activation, at snapshot", ans: "feature", why: "Known at prediction time." },
      { name: "disconnect_reason", desc: "filled when the account disconnects", ans: "leak", why: "Only exists because the customer churned." },
      { name: "acct_id", desc: "account number", ans: "id", why: "An identifier, not a signal." },
      { name: "tickets_next_30d", desc: "tickets opened after the snapshot", ans: "leak", why: "Future information." },
      { name: "churn_60d", desc: "1 if disconnected within 60 days", ans: "target", why: "This is what we predict." },
    ] },
    { t: "mc", q: "You fit StandardScaler on the full dataset, then split. What's wrong?", choices: ["Nothing", "Test-set statistics leaked into training (preprocessing leakage)", "The scaler is too slow", "Trees need scaling"], a: 1, why: "Put every transform inside a Pipeline so each fold refits it." },
  ] },
  { id: "neurons", track: "ml", title: "Neurons and networks", blurb: "Change two weights and a bias to separate colored points. See why a harder pattern needs another layer.", sec: "neural-networks-and-deep-learning", min: 5, steps: [
    { t: "info", h: "A neuron is a weighted vote", viz: V.neuron(), body: ["One neuron multiplies each input by a weight, adds a bias, and fires if the total is above zero. Its boundary is a straight line."] },
    { t: "task", viz: V.neuron({ goal: true }), q: "Set the weights and bias so **every point** is on the correct side.", why: "You just trained a perceptron by hand." },
    { t: "num", q: "Inputs x₁ = 2, x₂ = 1, weights 0.5 and −1, bias 0.2. What does ReLU output?", ans: 0.2, tol: 0.001, why: "z = 0.5·2 − 1·1 + 0.2 = 0.2. ReLU(0.2) = 0.2." },
    { t: "mc", q: "Why can't one neuron learn XOR?", choices: ["Too few weights", "XOR's classes can't be separated by one straight line", "It needs a sigmoid", "It needs more data"], a: 1, why: "A hidden layer combines several lines into a bent boundary." },
  ] },
  { id: "kmeans", track: "ml", title: "K-means clustering", blurb: "Assign each point to its closest center, move the centers and check whether any point changes groups.", sec: "unsupervised-learning", min: 4, steps: [
    { t: "info", h: "Assign, update, repeat", viz: V.kmeans(), body: ["Press the button repeatedly. Points join the nearest ✕, then each ✕ moves to the middle of its points. The inertia number is what k-means minimizes."] },
    { t: "order", q: "Put the k-means steps in order.", items: ["Pick k starting centroids", "Assign every point to its nearest centroid", "Move each centroid to the mean of its points", "Repeat until assignments stop changing"], why: "Two alternating steps until nothing moves." },
    { t: "mc", q: "Why scale features before k-means?", choices: ["It's faster", "Otherwise the feature with the biggest units dominates the distance", "K-means needs normal data", "To remove outliers"], a: 1, why: "Usage in GB and tenure in months live on very different scales." },
    { t: "mc", q: "Best way to choose k for customer segments?", choices: ["Always 5", "Elbow and silhouette, then check the segments are distinct and actionable", "The largest k", "Whatever gives lowest inertia"], a: 1, why: "Inertia always falls as k grows; the business test decides." },
  ] },
];
FG.lessons = L;
const TRACKS = [["basics", "Zero to Model"], ["sql", "SQL"], ["python", "Python"], ["excel", "Excel"], ["stats", "Statistics"], ["ml", "Machine learning"], ["agents", "Agentic AI"]];
const trackIntroductions = {
  agents: "Learn what makes something an agent, the five workflow patterns, tools and the MCP and A2A standards, memory, multi-agent systems and swarms, frameworks and hosting, then how to test and secure what you build.",
  basics: "Start here if you have no background. Go from what a row and a column are to training a small neural network by hand and judging whether to trust it. Every step says what to do, why, and why not the obvious alternative.",
  sql: "Begin with a question about a table. Predict the rows a query will return, then write the clause that produces them.",
  python: "Follow a value through a few lines of Python before tackling a whole column of data in pandas.",
  excel: "Practice on a small grid. Work out which cells a formula will read after you move it, then try a lookup.",
  stats: "An average can hide a lot of variation. Compare samples and work out how much confidence to place in a difference.",
  ml: "Choose the answer you want to predict. Work through how a model learns from mistakes and check its performance on new examples."
};
const LEVELS = [[1, "Beginner"], [2, "Intermediate"], [3, "Advanced"], [4, "Expert"]];
FG.lessonTracks = TRACKS; FG.lessonLevels = LEVELS;
FG.LX = { V, stage, ctrls, T, segH, bindSeg, $, $$ };
// curriculum order: track -> [[id, level], ...]; lessons from track files are pushed into L, then sorted here
FG.CURRICULUM = {};
FG.addLessons = (arr) => { arr.forEach((l) => { const k = L.findIndex((x) => x.id === l.id); if (k >= 0) L[k] = Object.assign(L[k], l, { steps: l.steps || L[k].steps }); else L.push(l); }); FG.finalizeLessons(); };
FG.finalizeLessons = () => {
  const pos = {}; TRACKS.forEach(([t], ti) => (FG.CURRICULUM[t] || []).forEach(([id, lv], k) => (pos[id] = [ti, k, lv])));
  L.forEach((l) => { if (pos[l.id]) l.lvl = pos[l.id][2]; l.lvl = l.lvl || 2; if (!l.min) l.min = Math.max(3, Math.round(l.steps.length * 0.9)); });
  const key = (l) => (pos[l.id] ? pos[l.id][0] * 1000 + pos[l.id][1] : TRACKS.findIndex((t) => t[0] === l.track) * 1000 + 900);
  L.sort((a, b) => key(a) - key(b));
};
FG.lessonDone = (id) => !!(FG.S().lessons || {})[id]?.done;
const trackName = (t) => (TRACKS.find((x) => x[0] === t) || [t, t])[1];
const lvlName = (n) => (LEVELS.find((x) => x[0] === n) || [n, ""])[1];
const lrec = (id) => (FG.S().lessons || {})[id];
FG.lessonPathHTML = () => '<div class="tracks">' + TRACKS.map(([t, nm]) => {
  const ls = L.filter((l) => l.track === t); const dn = ls.filter((l) => FG.lessonDone(l.id)).length; const nx = ls.find((l) => !FG.lessonDone(l.id));
  return '<div class="trk mt-' + t + '"><div class="trkh"><a href="#lessons" data-track="' + t + '" class="trkname">' + nm + '</a><span class="mono small">' + dn + "/" + ls.length + '</span></div><div class="trkdots">' + LEVELS.map(([lv, ln]) => { const g = ls.filter((l) => l.lvl === lv); return g.length ? '<div class="trklv"><span>' + ln + "</span><div>" + g.map((l) => { const r = lrec(l.id); return '<a href="#lesson-' + l.id + '" title="' + esc(l.title) + '" class="dot' + (r?.done ? " done" : r ? " started" : "") + '"></a>'; }).join("") + "</div></div>" : ""; }).join("") + "</div>" + (nx ? '<a class="trknext" href="#lesson-' + nx.id + '"><span class="small muted">' + (dn ? "Continue" : "Start") + ' · ' + lvlName(nx.lvl) + "</span><b>" + esc(nx.title) + "</b></a>" : '<div class="trknext"><b>Track complete</b></div>') + "</div>";
}).join("") + "</div>";
document.addEventListener("click", (e) => { const a = e.target.closest("[data-track]"); if (a) { FG.S().ltrack = a.dataset.track; FG.save(); } });
FG.renderLessons = (el) => {
  const st = FG.S(); let tr = st.ltrack || "basics";
  const draw = () => {
    const ls = L.filter((l) => l.track === tr); const done = L.filter((l) => FG.lessonDone(l.id)).length; const tdone = ls.filter((l) => FG.lessonDone(l.id)).length;
    el.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>Lessons</h1><p>' + esc(trackIntroductions[tr]) + " You’ve finished " + done + " of " + L.length + ' lessons across all seven tracks.</p></div></div><div class="ltabs">' + segH("ltr", TRACKS.map(([t, nm]) => [t, nm + ' <span class="muted">' + L.filter((l) => l.track === t).length + "</span>"]), tr) + '</div><div class="lprog mt-' + tr + '"><div><b>' + trackName(tr) + "</b> · " + tdone + " of " + ls.length + ' done</div><div class="bar"><i style="width:' + (ls.length ? (100 * tdone) / ls.length : 0) + '%"></i></div></div>' +
      LEVELS.map(([lv, ln]) => { const g = ls.filter((l) => l.lvl === lv); if (!g.length) return ""; return '<h2 class="lvlh">' + ln + ' <span class="muted small">' + g.filter((l) => FG.lessonDone(l.id)).length + "/" + g.length + '</span></h2><div class="llist">' + g.map((l) => { const r = lrec(l.id); const n = ls.indexOf(l) + 1; const kinds = [...new Set(l.steps.map((s) => s.t))]; return '<a class="lrow mt-' + l.track + (r?.done ? " done" : r ? " started" : "") + '" href="#lesson-' + l.id + '"><span class="lnum">' + n + '</span><span class="lmain"><b>' + esc(l.title) + '</b><span class="lesson-summary">' + esc(l.blurb) + '</span><span class="small muted">' + l.steps.length + " steps · " + l.min + " min" + (kinds.includes("sql") ? " · live SQL" : "") + (kinds.includes("fill") ? " · code" : "") + '</span></span><span class="lstat small">' + (r?.done ? Math.round((r.score || 0) * 100) + "%" : r ? "step " + (r.step + 1) : "") + "</span></a>"; }).join("") + "</div>"; }).join("") + "</div>";
    bindSeg(el, "ltr", (v) => { tr = v; st.ltrack = v; FG.save(); draw(); });
  };
  draw();
};
FG.renderLesson = (el, id) => {
  const l = L.find((x) => x.id === id); if (!l) return FG.renderLessons(el);
  const ls = L.filter((x) => x.track === l.track); const k = ls.indexOf(l); const nx = ls[k + 1];
  FG.playSteps(el, { id: l.id, store: "lessons", kicker: trackName(l.track) + " · " + lvlName(l.lvl) + " · " + (k + 1) + " of " + ls.length, title: l.title, steps: l.steps, back: "#lessons", backLabel: "All lessons", next: nx ? { href: "#lesson-" + nx.id, title: nx.title } : null, doneText: "Go deeper in the reference section or try the matching lab.", context: FG.sectionText(l.sec).slice(0, 4000) });
};
}
