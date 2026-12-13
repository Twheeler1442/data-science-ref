{
// =====================================================================
// Labs: interactive mechanisms from the guide
// =====================================================================
const FG = window.FG;
const { esc } = FG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- helpers ----------
const probe = document.createElement("span");
probe.style.display = "none"; document.documentElement.appendChild(probe);
const col = (v) => { probe.style.color = "var(" + v + ")"; return getComputedStyle(probe).color; };
const PAL = () => ({ navy: col("--navy2"), gold: "#c9a227", steel: col("--steel"), ink: col("--ink"), muted: col("--muted"), line: col("--line"), bg: col("--bg"), surface: col("--surface"), red: col("--red"), green: col("--green") });
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function canvasIn(stage, draw) {
  const cv = document.createElement("canvas"); stage.appendChild(cv);
  const st = { cv, ctx: cv.getContext("2d"), W: 0, H: 0 };
  const fit = () => { const r = stage.getBoundingClientRect(); const d = window.devicePixelRatio || 1; st.W = r.width; st.H = r.height; cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); st.ctx.setTransform(d, 0, 0, d, 0, 0); draw(st); };
  const ro = new ResizeObserver(fit); ro.observe(stage);
  st.redraw = () => draw(st);
  return st;
}
const slider = (id, label, min, max, step, val, fmt = (v) => v) => '<label for="' + id + '"><span class="lh"><span>' + label + '</span><span class="v" id="' + id + '-v">' + fmt(val) + '</span></span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></label>';
const bindSlider = (root, id, fmt, fn) => { const el = $("#" + id, root); const out = $("#" + id + "-v", root); const h = () => { out.textContent = fmt(+el.value); fn(+el.value); }; el.addEventListener("input", h); return el; };
const seg = (id, opts, on) => '<div class="seg" id="' + id + '">' + opts.map(([v, l]) => '<button type="button" data-v="' + v + '" class="' + (v === on ? "on" : "") + '">' + l + "</button>").join("") + "</div>";
const bindSeg = (root, id, fn) => { const el = $("#" + id, root); el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $$("button", el).forEach((x) => x.classList.toggle("on", x === b)); fn(b.dataset.v); }); };
const stat = (id, label) => '<div class="stat"><b id="' + id + '">0</b><small>' + label + "</small></div>";
const fmtN = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "∞");
const thumb = (inner) => '<svg viewBox="0 0 300 118" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner + "</svg>";
const reg = (lab) => FG.labs.push(lab);

// shared 2-D classification data (two interleaved moons)
function moons(n, noise, seed) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2, t = Math.PI * r();
    let x = c ? 1 - Math.cos(t) : Math.cos(t), y = c ? 0.5 - Math.sin(t) : Math.sin(t);
    pts.push({ x: x + gauss(r) * noise, y: y + gauss(r) * noise, c });
  }
  return pts;
}
const MX = [-1.6, 2.6], MY = [-1.2, 1.7];
function mapXY(st, p) { return [((p.x - MX[0]) / (MX[1] - MX[0])) * st.W, st.H - ((p.y - MY[0]) / (MY[1] - MY[0])) * st.H]; }
function unmap(st, px, py) { return { x: MX[0] + (px / st.W) * (MX[1] - MX[0]), y: MY[0] + ((st.H - py) / st.H) * (MY[1] - MY[0]) }; }
function paintMap(st, predict, cell = 6) {
  const { ctx, W, H } = st;
  for (let py = 0; py < H; py += cell) for (let px = 0; px < W; px += cell) {
    const p = unmap(st, px + cell / 2, py + cell / 2); const v = predict(p.x, p.y);
    ctx.fillStyle = v >= 0.5 ? "rgba(201,162,39," + (0.12 + 0.3 * (v - 0.5) * 2) + ")" : "rgba(31,56,100," + (0.08 + 0.26 * (0.5 - v) * 2) + ")";
    ctx.fillRect(px, py, cell, cell);
  }
}
function drawPts(st, pts, P, hollow) {
  const { ctx } = st;
  for (const p of pts) { const [x, y] = mapXY(st, p); ctx.beginPath(); ctx.arc(x, y, hollow ? 3.4 : 4, 0, 7); if (hollow) { ctx.strokeStyle = p.c ? "#8c6d12" : P.navy; ctx.lineWidth = 1.4; ctx.stroke(); } else { ctx.fillStyle = p.c ? "#c9a227" : P.navy; ctx.fill(); ctx.strokeStyle = P.bg; ctx.lineWidth = 1; ctx.stroke(); } }
}
const acc = (pts, f) => pts.reduce((a, p) => a + ((f(p.x, p.y) >= 0.5 ? 1 : 0) === p.c ? 1 : 0), 0) / pts.length;

// =====================================================================
// SQL labs
// =====================================================================
reg({
  id: "exec-order", part: "sql", sec: "sql-order-of-execution", title: "Put SQL in execution order",
  blurb: "Why can a query start with SELECT when the database needs the source table first?",
  intro: "Put the clauses in logical order. At each step, think about whether SQL is working with raw rows, complete groups or the final result.",
  keywords: "order of execution from where group by having select qualify",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + ["FROM", "WHERE", "GROUP BY", "SELECT", "ORDER BY"].map((t, i) => '<rect x="' + (18 + i * 54) + '" y="' + (28 + i * 12) + '" width="50" height="26" rx="5" fill="' + (i === 3 ? "#c9a227" : "var(--navy2)") + '"/><text x="' + (43 + i * 54) + '" y="' + (45 + i * 12) + '" font-size="9" font-family="JetBrains Mono" fill="#fff" text-anchor="middle">' + t + "</text>").join("")),
  render(root) {
    const STEPS = [["FROM", "Source tables are loaded."], ["JOIN … ON", "Rows are combined. Fan-out happens here."], ["WHERE", "Row filter. No aggregates, no SELECT aliases (standard SQL)."], ["GROUP BY", "Rows collapse to one per group."], ["HAVING", "Group filter. Aggregates allowed."], ["SELECT", "Expressions, aliases and window functions are computed."], ["QUALIFY", "Filters on window results (Snowflake)."], ["DISTINCT", "Duplicate rows removed."], ["ORDER BY", "Sort. Can use SELECT aliases."], ["LIMIT", "Row cap applied last."]];
    let placed = [], pool = [];
    const shuffle = () => { const r = rng(Date.now() & 0xffff); pool = STEPS.map((s, i) => i).sort(() => r() - 0.5); placed = []; draw(); };
    root.innerHTML = '<div class="lab"><div><div class="panel" style="margin-bottom:14px"><div class="muted small" style="margin-bottom:8px">Clauses (tap to place next)</div><div class="chips" id="pool"></div></div><div class="slots" id="slots"></div></div><div class="ctrl"><div class="row"><button class="btn pri" id="check">Check order</button><button class="btn" id="shuf">Shuffle</button><button class="btn" id="reveal">Show answer</button></div><div id="fb"></div><div class="explain"><p><b>Written order:</b> WITH, SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, QUALIFY, ORDER BY, LIMIT.</p><p>The logical order decides what each clause can see. That is why WHERE cannot filter on SUM() and why a window over a grouped query only sees the groups that survived HAVING.</p></div></div></div>';
    const draw = (checked) => {
      $("#pool", root).innerHTML = STEPS.map((s, i) => i).filter((i) => !placed.includes(i)).sort((a, b) => pool.indexOf(a) - pool.indexOf(b)).map((i) => '<button class="chip" data-i="' + i + '">' + esc(STEPS[i][0]) + "</button>").join("") || '<span class="muted small">All placed. Check your order.</span>';
      $("#slots", root).innerHTML = STEPS.map((_, k) => { const i = placed[k]; const ok = checked && i === k; const bad = checked && i !== undefined && i !== k; return '<div class="slot ' + (ok ? "ok" : bad ? "bad" : "") + '" data-k="' + k + '"><span class="sn">' + (k + 1) + "</span><span>" + (i !== undefined ? '<b class="mono">' + esc(STEPS[i][0]) + "</b>" + (ok ? '<div class="small muted">' + esc(STEPS[i][1]) + "</div>" : "") : '<span class="muted small">empty</span>') + "</span>" + (i !== undefined ? '<button class="btn sm" data-rm="' + k + '" aria-label="Remove">✕</button>' : "<span></span>") + "</div>"; }).join("");
    };
    root.addEventListener("click", (e) => {
      const c = e.target.closest("[data-i]"); if (c) { placed.push(+c.dataset.i); draw(); }
      const rm = e.target.closest("[data-rm]"); if (rm) { placed.splice(+rm.dataset.rm, 1); draw(); }
    });
    $("#check", root).addEventListener("click", () => { const right = placed.filter((i, k) => i === k).length; draw(true); $("#fb", root).innerHTML = '<div class="msg ' + (right === 10 ? "ok" : "info") + '">' + right + " of 10 in the right position." + (right === 10 ? " That is the logical order." : " Wrong ones are red: tap ✕ to remove them.") + "</div>"; });
    $("#shuf", root).addEventListener("click", () => { $("#fb", root).innerHTML = ""; shuffle(); });
    $("#reveal", root).addEventListener("click", () => { placed = STEPS.map((_, i) => i); draw(true); });
    shuffle();
  },
});

reg({
  id: "joins", part: "sql", sec: "sql-joins-and-grain-explained", title: "Join visualizer and fan-out",
  blurb: "A new support ticket made revenue go up in a report. Find the repeated bill behind the jump.",
  intro: "Read the accounts and tickets side by side. An account with several tickets can produce several joined rows, each carrying the same monthly charge.",
  keywords: "inner left right full outer cross semi anti join fan-out grain",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/><circle cx="125" cy="59" r="40" fill="var(--navy2)" opacity=".85"/><circle cx="175" cy="59" r="40" fill="#c9a227" opacity=".8"/><text x="105" y="63" fill="#fff" font-size="12" font-family="Inter">A</text><text x="190" y="63" fill="#1f3864" font-size="12" font-family="Inter">B</text>'),
  render(root) {
    const A = [{ acct: 1, mrr: 80 }, { acct: 2, mrr: 65 }, { acct: 3, mrr: 120 }];
    let B = [{ acct: 1, tkt: "T1" }, { acct: 1, tkt: "T2" }, { acct: 4, tkt: "T3" }];
    let jt = "LEFT";
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:14px"><div class="two"><div><div class="muted small">A: accounts (one row per account)</div><div class="tw"><table class="mini"><thead><tr><th>acct</th><th>mrr</th></tr></thead><tbody>' + A.map((a) => "<tr><td>" + a.acct + "</td><td>" + a.mrr + "</td></tr>").join("") + '</tbody></table></div></div><div><div class="muted small">B: tickets (edit the acct column)</div><div class="tw"><table class="mini" id="bt"></table></div><button class="btn sm" id="addb" style="margin-top:8px">Add ticket</button></div></div><div><div class="muted small" id="sqltxt" style="margin-bottom:6px"></div><div class="tw"><table class="mini" id="res"></table></div><div class="legend" style="margin-top:8px"><span><i style="background:color-mix(in srgb,#c9a227 30%,transparent)"></i>account repeated (fan-out)</span><span><i style="background:var(--redbg)"></i>no match, NULLs filled</span></div></div></div>' +
      '<div class="ctrl">' + seg("jt", [["INNER", "INNER"], ["LEFT", "LEFT"], ["RIGHT", "RIGHT"], ["FULL", "FULL OUTER"], ["CROSS", "CROSS"], ["SEMI", "EXISTS (semi)"], ["ANTI", "NOT EXISTS (anti)"]], jt) + '<div class="stats">' + stat("j-rows", "rows out") + stat("j-sum", "SUM(a.mrr) after join") + stat("j-true", "true MRR of those accounts") + '</div><div id="j-msg"></div><div class="explain"><p>Grain is what one row represents. A has one row per account; after joining tickets the grain becomes one row per ticket, so account-level numbers repeat.</p><p><b>Fix:</b> aggregate B to account grain first, then join: <code>LEFT JOIN (SELECT acct, COUNT(*) n FROM b GROUP BY acct) t</code>.</p></div></div></div>';
    const draw = () => {
      $("#bt", root).innerHTML = "<thead><tr><th>acct</th><th>tkt</th><th></th></tr></thead><tbody>" + B.map((b, i) => '<tr><td><select data-bi="' + i + '" aria-label="Ticket account">' + [1, 2, 3, 4, 5].map((v) => "<option" + (v === b.acct ? " selected" : "") + ">" + v + "</option>").join("") + "</select></td><td>" + esc(b.tkt) + '</td><td><button class="btn sm" data-del="' + i + '" aria-label="Delete">✕</button></td></tr>').join("") + "</tbody>";
      let rows = [], cols = ["a.acct", "a.mrr", "b.acct", "b.tkt"];
      if (jt === "SEMI" || jt === "ANTI") { cols = ["a.acct", "a.mrr"]; rows = A.filter((a) => B.some((b) => b.acct === a.acct) === (jt === "SEMI")).map((a) => [a.acct, a.mrr]); }
      else if (jt === "CROSS") { A.forEach((a) => B.forEach((b) => rows.push([a.acct, a.mrr, b.acct, b.tkt]))); }
      else {
        A.forEach((a) => { const m = B.filter((b) => b.acct === a.acct); if (m.length) m.forEach((b) => rows.push([a.acct, a.mrr, b.acct, b.tkt])); else if (jt === "LEFT" || jt === "FULL") rows.push([a.acct, a.mrr, null, null]); });
        if (jt === "RIGHT" || jt === "FULL") B.forEach((b) => { if (!A.some((a) => a.acct === b.acct)) rows.push([null, null, b.acct, b.tkt]); });
        if (jt === "RIGHT") rows = rows.filter((r) => r[2] !== null);
      }
      const cnt = {}; rows.forEach((r) => r[0] !== null && (cnt[r[0]] = (cnt[r[0]] || 0) + 1));
      $("#res", root).innerHTML = "<thead><tr>" + cols.map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" + (rows.length ? rows.map((r) => '<tr class="' + (r.includes(null) ? "miss" : r[0] !== null && cnt[r[0]] > 1 ? "fan" : "") + '">' + r.map((v) => (v === null ? '<td class="null">NULL</td>' : "<td>" + esc(v) + "</td>")).join("") + "</tr>").join("") : '<tr><td colspan="4" class="null">no rows</td></tr>') + "</tbody>";
      const naive = rows.reduce((s, r) => s + (r[1] || 0), 0);
      const truth = [...new Set(rows.map((r) => r[0]).filter((x) => x !== null))].reduce((s, id) => s + A.find((a) => a.acct === id).mrr, 0);
      $("#j-rows", root).textContent = rows.length; $("#j-sum", root).textContent = naive; $("#j-true", root).textContent = truth;
      $("#j-msg", root).innerHTML = naive > truth ? '<div class="msg bad">Inflated by ' + (naive - truth) + ": some accounts appear more than once.</div>" : '<div class="msg ok">No fan-out: each account appears at most once.</div>';
      const sql = { INNER: "SELECT * FROM a INNER JOIN b ON b.acct = a.acct", LEFT: "SELECT * FROM a LEFT JOIN b ON b.acct = a.acct", RIGHT: "SELECT * FROM a RIGHT JOIN b ON b.acct = a.acct", FULL: "SELECT * FROM a FULL OUTER JOIN b ON b.acct = a.acct", CROSS: "SELECT * FROM a CROSS JOIN b", SEMI: "SELECT * FROM a WHERE EXISTS (SELECT 1 FROM b WHERE b.acct = a.acct)", ANTI: "SELECT * FROM a WHERE NOT EXISTS (SELECT 1 FROM b WHERE b.acct = a.acct)" }[jt];
      $("#sqltxt", root).innerHTML = "<code>" + esc(sql) + "</code>";
    };
    bindSeg(root, "jt", (v) => { jt = v; draw(); });
    root.addEventListener("change", (e) => { const s = e.target.closest("[data-bi]"); if (s) { B[+s.dataset.bi].acct = +s.value; draw(); } });
    root.addEventListener("click", (e) => { const d = e.target.closest("[data-del]"); if (d) { B.splice(+d.dataset.del, 1); draw(); } });
    $("#addb", root).addEventListener("click", () => { B.push({ acct: 2, tkt: "T" + (B.length + 1 + Math.floor(Math.random() * 90)) }); draw(); });
    draw();
  },
});

reg({
  id: "null-logic", part: "sql", sec: "sql-operator-precedence-and-null-logic", title: "NULL logic tester",
  blurb: "A single missing value can change which rows a filter keeps. Explore SQL’s third answer, unknown.",
  intro: "Type a value that is absent from the list and add NULL to the list. Inspect each comparison to see why NOT IN can stop returning true.",
  keywords: "null three valued logic not in coalesce count avg",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + ["TRUE", "NULL", "FALSE"].map((t, i) => ["TRUE", "NULL", "FALSE"].map((u, j) => '<rect x="' + (90 + j * 42) + '" y="' + (14 + i * 31) + '" width="38" height="27" rx="4" fill="' + (i === 1 || j === 1 ? "#c9a227" : "var(--navy2)") + '" opacity="' + (i === 1 || j === 1 ? ".75" : ".9") + '"/>').join("")).join("")),
  render(root) {
    const V = { T: "TRUE", F: "FALSE", N: "NULL" };
    const AND = (a, b) => (a === "F" || b === "F" ? "F" : a === "N" || b === "N" ? "N" : "T");
    const OR = (a, b) => (a === "T" || b === "T" ? "T" : a === "N" || b === "N" ? "N" : "F");
    const tt = (f, name) => '<div><div class="muted small" style="margin-bottom:4px">' + name + '</div><div class="tw"><table class="mini"><thead><tr><th>' + name + "</th>" + "TNF".split("").map((b) => "<th>" + V[b] + "</th>").join("") + "</tr></thead><tbody>" + "TNF".split("").map((a) => "<tr><th>" + V[a] + "</th>" + "TNF".split("").map((b) => { const r = f(a, b); return '<td class="' + (r === "N" ? "null" : "") + '"' + (r === "T" ? ' style="color:var(--green);font-weight:600"' : "") + ">" + V[r] + "</td>"; }).join("") + "</tr>").join("") + "</tbody></table></div></div>";
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:16px"><div class="two">' + tt(AND, "AND") + tt(OR, "OR") + '</div><div class="panel"><h3 style="margin-bottom:10px">IN and NOT IN with a NULL in the list</h3><div class="row"><label class="small">x = <input type="text" id="nx" value="5" style="width:6em"></label><label class="small">list = <input type="text" id="nl" value="1, 2, NULL" style="width:12em"></label></div><div id="nres" style="margin-top:12px"></div></div><div class="panel"><h3 style="margin-bottom:10px">Aggregates over a column</h3><label class="small">values = <input type="text" id="av" value="10, NULL, 20, NULL, 30" style="width:100%"></label><div class="stats" id="ares" style="margin-top:12px"></div></div></div><div class="ctrl explain"><p><b>WHERE keeps only TRUE.</b> FALSE and NULL rows are both dropped, which explains every NULL surprise.</p><p><code>x NOT IN (1, NULL)</code> expands to <code>x &lt;&gt; 1 AND x &lt;&gt; NULL</code>. The second comparison is always NULL, so the whole condition can never be TRUE.</p><p><code>NOT EXISTS</code> does not have this problem, and <code>IS NULL</code> / <code>IS DISTINCT FROM</code> are the null-safe comparisons.</p><p>Aggregates other than <code>COUNT(*)</code> skip NULLs, so <code>AVG</code> divides by the count of non-null values.</p></div></div>';
    const parse = (s) => s.split(",").map((x) => x.trim()).filter((x) => x).map((x) => (/^null$/i.test(x) ? null : isNaN(+x) ? x : +x));
    const cmpEq = (a, b) => (a === null || b === null ? "N" : a === b ? "T" : "F");
    const draw = () => {
      const x = parse($("#nx", root).value)[0] ?? null; const L = parse($("#nl", root).value);
      let inR = "F"; L.forEach((v) => (inR = OR(inR, cmpEq(x, v))));
      let notR = "T"; L.forEach((v) => { const e = cmpEq(x, v); notR = AND(notR, e === "N" ? "N" : e === "T" ? "F" : "T"); });
      const exp = L.map((v) => "x <> " + (v === null ? "NULL" : v)).join(" AND ");
      const notEx = L.some((v) => v !== null && x !== null && v === x) ? "F" : "T";
      $("#nres", root).innerHTML = '<div class="tw"><table class="mini"><tbody><tr><td>x IN (list)</td><td class="' + (inR === "N" ? "null" : "") + '">' + V[inR] + "</td><td>" + (inR === "T" ? "row kept" : "row dropped") + "</td></tr><tr><td>x NOT IN (list)</td><td class=\"" + (notR === "N" ? "null" : "") + '">' + V[notR] + "</td><td>" + (notR === "T" ? "row kept" : "row dropped") + '</td></tr><tr><td>NOT EXISTS (… = x)</td><td>' + V[notEx] + "</td><td>" + (notEx === "T" ? "row kept" : "row dropped") + '</td></tr></tbody></table></div><p class="small muted" style="margin:8px 0 0">NOT IN expands to: <code>' + esc(exp || "TRUE") + "</code></p>";
      const A = parse($("#av", root).value); const nn = A.filter((v) => v !== null && typeof v === "number");
      const sum = nn.reduce((a, b) => a + b, 0);
      const items = [["COUNT(*)", A.length], ["COUNT(col)", nn.length], ["SUM(col)", nn.length ? sum : "NULL"], ["AVG(col)", nn.length ? +(sum / nn.length).toFixed(3) : "NULL"], ["AVG(COALESCE(col,0))", A.length ? +(sum / A.length).toFixed(3) : "NULL"], ["COUNT(*) − COUNT(col)", A.length - nn.length]];
      $("#ares", root).innerHTML = items.map(([k, v]) => '<div class="stat"><b>' + esc(v) + "</b><small class=\"mono\">" + esc(k) + "</small></div>").join("");
    };
    root.addEventListener("input", draw); draw();
  },
});

reg({
  id: "windows", part: "sql", sec: "window-functions-deep-dive", title: "Window function playground",
  blurb: "Rank ties, look back one row and calculate a running total without losing individual records.",
  intro: "Edit two values to make a tie. Compare the next position assigned by RANK and DENSE_RANK, then switch on group boundaries to restart the count.",
  keywords: "window row_number rank dense_rank lag lead running total rows range frame last_value",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + [30, 46, 46, 70, 88, 60, 94].map((h, i) => '<rect x="' + (40 + i * 32) + '" y="' + (100 - h) + '" width="22" height="' + h + '" fill="var(--navy2)"/>').join("") + '<polyline points="51,92 83,74 115,58 147,40 179,24 211,14 243,6" fill="none" stroke="#c9a227" stroke-width="3"/>'),
  render(root) {
    const FN = [["rn", "ROW_NUMBER()"], ["rk", "RANK()"], ["dr", "DENSE_RANK()"], ["nt", "NTILE(2)"], ["sr", "SUM … ROWS"], ["sg", "SUM … RANGE (default)"], ["lag", "LAG(val)"], ["lead", "LEAD(val)"], ["ma", "AVG 3-row moving"], ["lv", "LAST_VALUE default frame"], ["lvf", "LAST_VALUE full frame"]];
    let on = new Set(["rn", "rk", "dr", "sr", "sg"]), part = true;
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:12px"><div class="tw"><table class="mini" id="wout"></table></div><div class="muted small" id="wsql"></div></div><div class="ctrl"><label>Rows: grp, date, val (one per line)<textarea id="wrows" class="editor" style="min-height:170px">CO, 2026-01, 100\nCO, 2026-02, 90\nCO, 2026-02, 90\nCO, 2026-03, 80\nID, 2026-01, 50\nID, 2026-02, 75\nID, 2026-03, 75</textarea></label><label style="flex-direction:row;align-items:center;gap:10px;font-weight:500"><input type="checkbox" id="wpart" checked style="width:20px;height:20px">PARTITION BY grp</label><div class="seg" id="wfn">' + FN.map(([k, l]) => '<button type="button" data-k="' + k + '" class="' + (on.has(k) ? "on" : "") + '">' + l + "</button>").join("") + '</div><div class="explain"><p>Ordering is by <code>date</code>; ranking functions order by <code>val DESC</code>. The two 2026-02 rows tie: watch RANK skip a number, DENSE_RANK not skip, and the RANGE running sum jump by both rows at once.</p></div></div></div>';
    const draw = () => {
      const rows = $("#wrows", root).value.split("\n").map((l) => l.split(",").map((x) => x.trim())).filter((r) => r.length >= 3 && r[2] !== "").map(([g, d, v], i) => ({ g, d, v: +v, i }));
      const groups = {}; rows.forEach((r) => (groups[part ? r.g : "all"] = groups[part ? r.g : "all"] || []).push(r));
      for (const k in groups) {
        const byDate = [...groups[k]].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i));
        const byVal = [...groups[k]].sort((a, b) => b.v - a.v || a.i - b.i);
        byVal.forEach((r, j) => { r.rn = j + 1; r.rk = byVal.findIndex((x) => x.v === r.v) + 1; r.dr = [...new Set(byVal.map((x) => x.v))].indexOf(r.v) + 1; r.nt = Math.floor((j * 2) / byVal.length) + 1; });
        let run = 0;
        byDate.forEach((r, j) => { run += r.v; r.sr = run; r.sg = byDate.filter((x) => x.d <= r.d).reduce((s, x) => s + x.v, 0); r.lag = j ? byDate[j - 1].v : null; r.lead = j < byDate.length - 1 ? byDate[j + 1].v : null; const w = byDate.slice(Math.max(0, j - 2), j + 1); r.ma = +(w.reduce((s, x) => s + x.v, 0) / w.length).toFixed(1); const peers = byDate.filter((x) => x.d === r.d); r.lv = peers[peers.length - 1].v; r.lvf = byDate[byDate.length - 1].v; });
      }
      const shown = FN.filter(([k]) => on.has(k));
      const sorted = [...rows].sort((a, b) => (a.g < b.g ? -1 : a.g > b.g ? 1 : a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i));
      $("#wout", root).innerHTML = "<thead><tr><th>grp</th><th>date</th><th>val</th>" + shown.map(([, l]) => "<th>" + esc(l) + "</th>").join("") + "</tr></thead><tbody>" + sorted.map((r) => "<tr><td>" + esc(r.g) + "</td><td>" + esc(r.d) + "</td><td>" + r.v + "</td>" + shown.map(([k]) => (r[k] === null ? '<td class="null">NULL</td>' : "<td>" + r[k] + "</td>")).join("") + "</tr>").join("") + "</tbody>";
      const P = part ? "PARTITION BY grp " : "";
      $("#wsql", root).innerHTML = "<code>SUM(val) OVER (" + P + "ORDER BY date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)</code> vs <code>SUM(val) OVER (" + P + "ORDER BY date)</code>";
    };
    $("#wfn", root).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); b.classList.toggle("on"); draw(); });
    $("#wpart", root).addEventListener("change", (e) => { part = e.target.checked; draw(); });
    $("#wrows", root).addEventListener("input", draw);
    draw();
  },
});

// =====================================================================
// Excel labs
// =====================================================================
reg({
  id: "excel-refs", part: "excel", sec: "references-explained-with-a-worked-grid", title: "Copy a formula, watch the $ signs",
  blurb: "What should move when you copy a formula? Watch the row and column references change across a grid.",
  intro: "Use the price grid to follow one reference across a row and down a column. A dollar sign fixes the part that comes immediately after it.",
  keywords: "absolute relative mixed reference dollar f4",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => '<rect x="' + (50 + c * 52) + '" y="' + (14 + r * 30) + '" width="50" height="28" fill="' + (r === 0 && c === 0 ? "#c9a227" : "var(--bg)") + '" stroke="var(--line)"/>').join("")).join("") + '<text x="62" y="32" font-size="10" font-family="JetBrains Mono" fill="#1f3864">$A$1</text>'),
  render(root) {
    const PRE = [["=$A3*(1-B$2*$G$1)", "B3", "Price grid"], ["=$A2*B$1", "B2", "Times table"], ["=SUM($B$2:B2)", "C2", "Running total"], ["=A2+B2", "C2", "All relative"], ["=XLOOKUP($A2,Plans!$A:$A,Plans!C:C)", "B2", "Lookup copied right"]];
    root.innerHTML = '<div class="lab"><div><div class="tw" id="xg"></div><div class="legend" style="margin-top:8px"><span><i style="background:color-mix(in srgb,#c9a227 30%,transparent)"></i>source cell</span><span><b class="lk" style="color:var(--red)">$</b> locked part</span></div></div><div class="ctrl"><label>Formula<input type="text" id="xf" value="' + PRE[0][0] + '" spellcheck="false" style="font-family:JetBrains Mono,monospace"></label><label>Source cell<input type="text" id="xs" value="B3" style="width:6em"></label>' + slider("xr", "Fill down (rows)", 1, 8, 1, 3) + slider("xc", "Fill right (columns)", 1, 5, 1, 3) + '<div class="seg" id="xp">' + PRE.map((p, i) => '<button type="button" data-i="' + i + '">' + p[2] + "</button>").join("") + '</div><div class="explain"><p><b>$ locks what follows it.</b> <code>$A3</code> keeps column A, <code>B$2</code> keeps row 2, <code>$G$1</code> keeps both. F4 cycles through the four forms while editing.</p></div></div></div>';
    const colN = (s) => s.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
    const colS = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
    const shift = (f, dr, dc) => f.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(A-Za-z_])/g, (m, c$, c, r$, r, off, str) => {
      const prev = str[off - 1]; if (prev && /[A-Za-z_]/.test(prev)) return m;
      const nc = c$ ? c : colS(colN(c) + dc), nr = r$ ? r : String(+r + dr);
      return (c$ ? '<b class="lk">$</b>' : "") + nc + (r$ ? '<b class="lk">$</b>' : "") + nr;
    }).replace(/(?<=[!:])(\$?)([A-Z]{1,3})(?=[:,)\s]|$)/g, (m, c$, c) => (c$ ? '<b class="lk">$</b>' + c : colS(colN(c) + dc)));
    const draw = () => {
      const f = $("#xf", root).value; const src = ($("#xs", root).value.toUpperCase().match(/^([A-Z]{1,3})(\d+)$/) || [0, "B", "3"]);
      const sc = colN(src[1]), sr = +src[2], R = +$("#xr", root).value, Cn = +$("#xc", root).value;
      let h = '<table class="grid-xl"><thead><tr><th></th>' + Array.from({ length: Cn }, (_, j) => "<th>" + colS(sc + j) + "</th>").join("") + "</tr></thead><tbody>";
      for (let i = 0; i < R; i++) h += "<tr><th>" + (sr + i) + "</th>" + Array.from({ length: Cn }, (_, j) => '<td class="' + (i === 0 && j === 0 ? "src" : "") + '">' + shift(esc(f), i, j) + "</td>").join("") + "</tr>";
      $("#xg", root).innerHTML = h + "</tbody></table>";
    };
    bindSlider(root, "xr", (v) => v, draw); bindSlider(root, "xc", (v) => v, draw);
    $("#xf", root).addEventListener("input", draw); $("#xs", root).addEventListener("input", draw);
    $("#xp", root).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const p = PRE[+b.dataset.i]; $("#xf", root).value = p[0]; $("#xs", root).value = p[1]; draw(); });
    draw();
  },
});

reg({
  id: "lookup-tiers", part: "excel", sec: "lookups-explained", title: "XLOOKUP match modes",
  blurb: "A sale falls between two tiers. Which threshold should determine the reward?",
  intro: "Read the tier labels as minimum spending amounts. Test an exact boundary and then move slightly above it to see why the matching rule matters.",
  keywords: "xlookup approximate match tier vlookup true match_mode",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + [0, 1, 2, 3].map((i) => '<rect x="60" y="' + (12 + i * 24) + '" width="180" height="20" rx="3" fill="' + (i === 2 ? "#c9a227" : "var(--navy2)") + '" opacity="' + (i === 2 ? 1 : 0.8) + '"/>').join("") + '<path d="M250 70 l14 -6 v12z" fill="#c9a227"/>'),
  render(root) {
    const T = [[0, "Bronze"], [2500, "Silver"], [5000, "Gold"], [10000, "Platinum"]];
    let mode = "-1";
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:14px"><div class="stat" style="text-align:center;padding:22px"><b id="lt-res" style="font-size:clamp(34px,6vw,52px)">Gold</b><small id="lt-f" class="mono"></small></div><div class="tw"><table class="mini" id="lt-t"></table></div></div><div class="ctrl">' + slider("lt-a", "Sale amount (A2)", 0, 20000, 100, 7400, (v) => "$" + v.toLocaleString()) + seg("lt-m", [["0", "0 exact"], ["-1", "-1 exact or next smaller"], ["1", "1 exact or next larger"]], mode) + '<div class="explain"><p>Tier tables list each tier\'s <b>lower bound</b> in ascending order, so <b>-1</b> is the mode you want: the largest bound at or below the amount.</p><p>Exact mode (0) only matches 0, 2,500, 5,000 or 10,000 and returns #N/A otherwise. Legacy <code>VLOOKUP(A2, F2:G5, 2, TRUE)</code> behaves like -1 but silently breaks if the table is not sorted.</p></div></div></div>';
    const draw = () => {
      const a = +$("#lt-a", root).value; let idx = -1;
      if (mode === "0") idx = T.findIndex((t) => t[0] === a);
      else if (mode === "-1") T.forEach((t, i) => { if (t[0] <= a) idx = i; });
      else idx = T.findIndex((t) => t[0] >= a);
      $("#lt-res", root).textContent = idx < 0 ? "#N/A" : T[idx][1];
      $("#lt-res", root).style.color = idx < 0 ? "var(--red)" : "";
      $("#lt-f", root).textContent = "=XLOOKUP(" + a + ", F2:F5, G2:G5, , " + mode + ")";
      $("#lt-t", root).innerHTML = "<thead><tr><th>F: lower bound</th><th>G: tier</th></tr></thead><tbody>" + T.map((t, i) => '<tr class="' + (i === idx ? "fan" : "") + '"><td>' + t[0].toLocaleString() + "</td><td>" + t[1] + "</td></tr>").join("") + "</tbody>";
    };
    bindSlider(root, "lt-a", (v) => "$" + v.toLocaleString(), draw); bindSeg(root, "lt-m", (v) => { mode = v; draw(); }); draw();
  },
});

// =====================================================================
// ML labs
// =====================================================================
// linear algebra: solve (X'X + λI) w = X'y
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i] || 1e-12;
    for (let k = i + 1; k < n; k++) { const f = M[k][i] / d; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / (M[i][i] || 1e-12); }
  return x;
}
function polyFit(xs, ys, deg, lam) {
  const F = (x) => Array.from({ length: deg + 1 }, (_, k) => x ** k);
  const X = xs.map(F), n = deg + 1;
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0) + (i === j && i > 0 ? lam : 0) + (i === j ? 1e-10 : 0)));
  const b = Array.from({ length: n }, (_, i) => X.reduce((s, r, k) => s + r[i] * ys[k], 0));
  const w = solve(A, b);
  return (x) => F(x).reduce((s, v, i) => s + v * w[i], 0);
}
const rmse = (f, xs, ys) => Math.sqrt(xs.reduce((s, x, i) => s + (f(x) - ys[i]) ** 2, 0) / xs.length);

reg({
  id: "overfit", part: "ml", sec: "core-concepts-generalization", title: "Overfitting and regularization",
  blurb: "A curve can pass close to every training point and still make poor predictions. Find where extra bends stop helping.",
  intro: "Increase the degree of the curve one step at a time. Compare the error on the dots used for fitting with the error on examples the model has never seen.",
  keywords: "overfitting underfitting bias variance polynomial ridge regularization",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/><path d="M10 80 C60 10 100 10 150 59 S240 108 290 40" fill="none" stroke="var(--steel)" stroke-dasharray="5 4"/><path d="M10 82 C30 20 50 90 80 30 S120 100 150 50 S190 10 210 90 S260 30 290 44" fill="none" stroke="#c9a227" stroke-width="3"/>' + [20, 55, 90, 130, 170, 205, 240, 275].map((x, i) => '<circle cx="' + x + '" cy="' + [70, 28, 36, 52, 92, 88, 60, 38][i] + '" r="4" fill="var(--navy2)"/>').join("")),
  render(root) {
    let deg = 4, lam = 0, noise = 0.25, seed = 7, tr, te;
    const gen = () => { const r = rng(seed); const f = (x) => Math.sin(Math.PI * x * 1.0); tr = { x: [], y: [] }; te = { x: [], y: [] }; for (let i = 0; i < 24; i++) { const x = -1 + 2 * r(); tr.x.push(x); tr.y.push(f(x) + gauss(r) * noise); } for (let i = 0; i < 80; i++) { const x = -1 + 2 * r(); te.x.push(x); te.y.push(f(x) + gauss(r) * noise); } };
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:12px"><div class="stage" id="ofs"></div><div class="stage" id="ofc" style="min-height:170px"></div><div class="legend"><span><i style="background:var(--navy2)"></i>training points</span><span><i style="border:2px solid var(--steel);background:none"></i>test points</span><span><i style="background:#c9a227"></i>model</span></div></div><div class="ctrl">' + slider("of-d", "Polynomial degree", 1, 15, 1, deg) + slider("of-l", "Ridge penalty λ", 0, 6, 0.1, 0, (v) => (v === 0 ? "0" : "1e" + (v - 6).toFixed(1))) + slider("of-n", "Noise", 0, 0.6, 0.05, noise, (v) => v.toFixed(2)) + '<button class="btn" id="of-new">New sample</button><div class="stats">' + stat("of-tr", "train RMSE") + stat("of-te", "test RMSE") + stat("of-gap", "gap") + '</div><div id="of-msg"></div><div class="explain"><p>The lower chart sweeps every degree at the current λ. Training error (navy) only falls; test error (gold) dips, then climbs. The bottom of the gold curve is the complexity you want.</p></div></div></div>';
    const lamV = () => (lam === 0 ? 0 : 10 ** (lam - 6));
    let model;
    const fitAll = () => { model = polyFit(tr.x, tr.y, deg, lamV()); };
    root.readGuide = () => ({ x: te.x[0], y: te.y[0], prediction: model(te.x[0]), lambda: lamV() });
    const main = canvasIn($("#ofs", root), (st) => {
      const { ctx, W, H } = st; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const X = (x) => 16 + ((x + 1) / 2) * (W - 32), Y = (y) => H / 2 - y * (H / 2 - 20) / 1.8;
      ctx.strokeStyle = P.line; ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke();
      ctx.setLineDash([5, 4]); ctx.strokeStyle = P.steel; ctx.beginPath(); for (let i = 0; i <= 200; i++) { const x = -1 + i / 100; ctx[i ? "lineTo" : "moveTo"](X(x), Y(Math.sin(Math.PI * x))); } ctx.stroke(); ctx.setLineDash([]);
      te.x.forEach((x, i) => { ctx.beginPath(); ctx.arc(X(x), Y(te.y[i]), 3, 0, 7); ctx.strokeStyle = P.steel; ctx.lineWidth = 1.2; ctx.stroke(); });
      tr.x.forEach((x, i) => { ctx.beginPath(); ctx.arc(X(x), Y(tr.y[i]), 4.5, 0, 7); ctx.fillStyle = P.navy; ctx.fill(); });
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i <= 300; i++) { const x = -1 + (2 * i) / 300; const y = Math.max(-4, Math.min(4, model(x))); ctx[i ? "lineTo" : "moveTo"](X(x), Y(y)); } ctx.stroke(); ctx.restore();
    });
    const curve = canvasIn($("#ofc", root), (st) => {
      const { ctx, W, H } = st; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const pts = []; for (let d = 1; d <= 15; d++) { const m = polyFit(tr.x, tr.y, d, lamV()); pts.push([rmse(m, tr.x, tr.y), Math.min(2, rmse(m, te.x, te.y))]); }
      const mx = Math.max(0.6, ...pts.map((p) => p[1])) * 1.05;
      const X = (d) => 40 + ((d - 1) / 14) * (W - 60), Y = (v) => H - 24 - (v / mx) * (H - 40);
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("error", 6, 14); ctx.fillText("degree →", W - 64, H - 6);
      [[0, P.navy], [1, "#c9a227"]].forEach(([k, c]) => { ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](X(i + 1), Y(p[k]))); ctx.stroke(); });
      ctx.strokeStyle = P.muted; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(deg), 18); ctx.lineTo(X(deg), H - 22); ctx.stroke(); ctx.setLineDash([]);
      for (let d = 1; d <= 15; d += W < 420 ? 2 : 1) { ctx.fillStyle = P.muted; ctx.fillText(d, X(d) - 4, H - 6); }
    });
    const update = () => {
      fitAll(); main.redraw(); curve.redraw();
      const a = rmse(model, tr.x, tr.y), b = rmse(model, te.x, te.y);
      $("#of-tr", root).textContent = fmtN(a, 3); $("#of-te", root).textContent = fmtN(b, 3); $("#of-gap", root).textContent = fmtN(b - a, 3);
      $("#of-msg", root).innerHTML = deg <= 2 ? '<div class="msg info">Underfitting: a low-degree curve cannot bend enough. Both errors are high.</div>' : b - a > 0.15 ? '<div class="msg bad">Overfitting: the curve chases noise in 24 points. Raise λ or lower the degree.</div>' : '<div class="msg ok">Good balance: test error close to training error.</div>';
    };
    bindSlider(root, "of-d", (v) => v, (v) => { deg = v; update(); });
    bindSlider(root, "of-l", (v) => (v === 0 ? "0" : "1e" + (v - 6).toFixed(1)), (v) => { lam = v; update(); });
    bindSlider(root, "of-n", (v) => v.toFixed(2), (v) => { noise = v; gen(); update(); });
    $("#of-new", root).addEventListener("click", () => { seed++; gen(); update(); });
    gen(); update();
  },
});

reg({
  id: "gradient-descent", part: "ml", sec: "core-concepts-generalization", title: "Gradient descent",
  blurb: "Can an update be too big? Follow a pair of weights as they move across a map of prediction error.",
  intro: "Select a starting point on the plot. Each step changes the two weights in an attempt to lower the error. A step that travels too far can cross the valley.",
  keywords: "gradient descent learning rate momentum loss optimizer",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + [90, 70, 50, 30, 14].map((r) => '<ellipse cx="150" cy="59" rx="' + r * 1.6 + '" ry="' + r * 0.6 + '" fill="none" stroke="var(--steel)" opacity=".6"/>').join("") + '<polyline points="40,30 70,80 95,40 118,70 135,52 146,61 150,59" fill="none" stroke="#c9a227" stroke-width="3"/>'),
  render(root) {
    let lr = 0.08, mom = 0, cond = 6, start = [-2.6, 2.2], path = [], timer = null;
    const loss = (w) => w[0] ** 2 + cond * w[1] ** 2, grad = (w) => [2 * w[0], 2 * cond * w[1]];
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:12px"><div class="stage" id="gds" style="cursor:crosshair"></div><div class="stage" id="gdl" style="min-height:140px"></div></div><div class="ctrl">' + slider("gd-lr", "Learning rate", 0.005, 0.2, 0.005, lr, (v) => v.toFixed(3)) + slider("gd-m", "Momentum", 0, 0.95, 0.05, mom, (v) => v.toFixed(2)) + slider("gd-c", "Valley steepness ratio", 1, 20, 1, cond) + '<div class="row"><button class="btn pri" id="gd-run">Run 40 steps</button><button class="btn" id="gd-step">One step</button><button class="btn" id="gd-reset">Reset</button></div><div class="stats">' + stat("gd-i", "steps") + stat("gd-loss", "loss") + '</div><div id="gd-msg"></div><div class="explain"><p>Each step moves against the gradient by <i>learning rate × gradient</i>. A steep valley in one direction means a large gradient there, so a big learning rate overshoots across it. Stability needs learning rate &lt; 1 / steepness, here <b id="gd-lim"></b>. Momentum carries speed along the shallow direction and damps the zig-zag.</p></div></div></div>';
    const R = 3.2;
    const st = canvasIn($("#gds", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const X = (x) => W / 2 + (x / R) * (W / 2), Y = (y) => H / 2 - (y / R) * (H / 2);
      for (let k = 1; k <= 9; k++) { const L = k * k * 0.5; ctx.beginPath(); ctx.ellipse(W / 2, H / 2, (Math.sqrt(L) / R) * (W / 2), (Math.sqrt(L / cond) / R) * (H / 2), 0, 0, 7); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.fillStyle = P.navy; ctx.beginPath(); ctx.arc(W / 2, H / 2, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 2.5; ctx.beginPath(); path.forEach((w, i) => ctx[i ? "lineTo" : "moveTo"](X(w[0]), Y(w[1]))); ctx.stroke();
      path.forEach((w) => { ctx.beginPath(); ctx.arc(X(w[0]), Y(w[1]), 3, 0, 7); ctx.fillStyle = "#c9a227"; ctx.fill(); });
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("tap to set the start point", 10, 18);
      s.X = X; s.Y = Y;
    });
    const lc = canvasIn($("#gdl", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const ls = path.map(loss).map((v) => Math.log10(v + 1e-6)); if (!ls.length) return;
      const mx = Math.max(...ls, 1), mn = Math.min(...ls, -3);
      ctx.strokeStyle = P.navy; ctx.lineWidth = 2; ctx.beginPath();
      ls.forEach((v, i) => ctx[i ? "lineTo" : "moveTo"](36 + (i / 40) * (W - 50), 12 + ((mx - v) / (mx - mn || 1)) * (H - 34))); ctx.stroke();
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("log loss by step", 8, H - 6);
    });
    let vel = [0, 0];
    const reset = () => { clearInterval(timer); path = [start.slice()]; vel = [0, 0]; draw(); };
    const step = () => {
      const w = path[path.length - 1]; const g = grad(w);
      vel = [mom * vel[0] - lr * g[0], mom * vel[1] - lr * g[1]];
      const n = [w[0] + vel[0], w[1] + vel[1]];
      if (!Number.isFinite(n[0]) || Math.abs(n[0]) > 1e6 || Math.abs(n[1]) > 1e6) { clearInterval(timer); return false; }
      path.push(n); draw(); return true;
    };
    const draw = () => {
      st.redraw(); lc.redraw(); const L = loss(path[path.length - 1]);
      $("#gd-i", root).textContent = path.length - 1; $("#gd-loss", root).textContent = L > 1e4 ? L.toExponential(1) : L.toFixed(4);
      $("#gd-lim", root).textContent = (1 / cond).toFixed(3);
      $("#gd-msg", root).innerHTML = L > loss(start) * 1.5 ? '<div class="msg bad">Diverging: the steps overshoot and grow. Lower the learning rate.</div>' : path.length > 30 && L < 1e-3 ? '<div class="msg ok">Converged to the minimum.</div>' : "";
    };
    root.readGuide = () => ({ w: path.at(-1), gradient: grad(path.at(-1)), vel });
    $("#gds", root).addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width - 0.5) * 2 * R, y = -((e.clientY - r.top) / r.height - 0.5) * 2 * R; start = [x, y]; reset(); });
    bindSlider(root, "gd-lr", (v) => v.toFixed(3), (v) => { lr = v; reset(); });
    bindSlider(root, "gd-m", (v) => v.toFixed(2), (v) => { mom = v; reset(); });
    bindSlider(root, "gd-c", (v) => v, (v) => { cond = v; reset(); });
    $("#gd-step", root).addEventListener("click", step);
    $("#gd-reset", root).addEventListener("click", reset);
    $("#gd-run", root).addEventListener("click", () => { reset(); let k = 0; timer = setInterval(() => { if (++k > 40 || !step()) clearInterval(timer); }, 60); });
    reset();
  },
});

// normal CDF
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp((-z * z) / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
reg({
  id: "threshold", part: "ml", sec: "evaluation-metrics", title: "Threshold, confusion matrix and ROC",
  blurb: "A call costs money and a missed cancellation costs business. Find a cutoff that balances those mistakes.",
  intro: "Imagine a model has scored 10,000 customers. Move the cutoff to change who gets flagged, then compare the calls you would make with the customers you would miss.",
  keywords: "threshold precision recall f1 roc auc confusion matrix imbalance cost",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/><path d="M10 110 C60 110 70 20 110 20 S160 110 200 110Z" fill="var(--navy2)" opacity=".55"/><path d="M110 110 C150 110 170 40 200 40 S250 110 290 110Z" fill="#c9a227" opacity=".7"/><line x1="165" y1="6" x2="165" y2="112" stroke="var(--red)" stroke-width="2.5"/>'),
  render(root) {
    let pos = 0.08, sep = 1.8, thr = 0.5, val = 600, cost = 40;
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:12px"><div class="stage" id="ths" style="min-height:240px"></div><div class="two"><div class="tw"><table class="mini" id="thcm"></table></div><div class="stage" id="thr" style="min-height:200px"></div></div></div><div class="ctrl">' + slider("th-t", "Threshold", 0.01, 0.99, 0.01, thr, (v) => v.toFixed(2)) + slider("th-p", "Share who actually churn", 0.01, 0.5, 0.01, pos, (v) => (v * 100).toFixed(0) + "%") + slider("th-s", "Model quality (separation)", 0.2, 4, 0.1, sep, (v) => v.toFixed(1)) + '<div class="stats">' + stat("th-acc", "accuracy") + stat("th-pr", "precision") + stat("th-re", "recall") + stat("th-f1", "F1") + stat("th-auc", "ROC AUC") + '</div><div class="panel"><div class="row"><label class="small">Value of a saved churner $<input type="number" id="th-v" value="600" style="width:6em"></label><label class="small">Cost per outreach $<input type="number" id="th-c" value="40" style="width:5em"></label></div><p class="small" style="margin:10px 0 0">Expected profit at this threshold: <b id="th-profit"></b>. Best threshold: <b id="th-best"></b> <button class="btn sm" id="th-go">Use it</button></p></div><div class="explain"><p>Accuracy looks great at low churn rates even for a useless model. Precision answers "of those we call, how many would churn"; recall answers "of all churners, how many did we reach".</p></div></div></div>';
    const N = 10000;
    const logit = (p) => Math.log(p / (1 - p));
    const calc = (t) => { const z = logit(t); const mn = -sep / 2 - 1.4, mp = sep / 2 - 1.4; const tpr = 1 - Phi(z - mp), fpr = 1 - Phi(z - mn); const P_ = N * pos, N_ = N - P_; const TP = tpr * P_, FP = fpr * N_; return { tpr, fpr, TP, FP, FN: P_ - TP, TN: N_ - FP }; };
    const dist = canvasIn($("#ths", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const mn = -sep / 2 - 1.4, mp = sep / 2 - 1.4;
      const dens = (x, m) => { const z = logit(x); return Math.exp(-((z - m) ** 2) / 2) / (x * (1 - x)); };
      const xs = Array.from({ length: 300 }, (_, i) => 0.002 + (i / 299) * 0.996);
      const nrm = (a) => { const m = Math.max(...a); return a.map((v) => v / m); };
      const dn = nrm(xs.map((x) => dens(x, mn))), dp = nrm(xs.map((x) => dens(x, mp)));
      const mx = 1.08; const X = (x) => 30 + x * (W - 46), Y = (v) => H - 26 - (Math.min(v, mx) / mx) * (H - 50);
      [[dn, P.navy, 0.35], [dp, "#c9a227", 0.6]].forEach(([d, c, a]) => { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(X(xs[0]), Y(0)); xs.forEach((x, i) => ctx.lineTo(X(x), Y(d[i]))); ctx.lineTo(X(xs[299]), Y(0)); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); xs.forEach((x, i) => ctx[i ? "lineTo" : "moveTo"](X(x), Y(d[i]))); ctx.stroke(); });
      ctx.strokeStyle = P.red; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(thr), 10); ctx.lineTo(X(thr), H - 24); ctx.stroke();
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("predicted probability of churn →   (each curve scaled to its own peak)", 30, H - 6);
      ctx.fillStyle = P.navy; ctx.fillText("stay", 34, 18); ctx.fillStyle = "#8c6d12"; ctx.fillText("churn", 76, 18);
      ctx.fillStyle = P.red; ctx.fillText("flag ≥ " + thr.toFixed(2), Math.min(W - 80, X(thr) + 6), 18);
    });
    const roc = canvasIn($("#thr", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const m = 28, S = Math.min(W, H) - m - 10; const X = (v) => m + v * S, Y = (v) => H - m + 6 - v * S;
      ctx.strokeStyle = P.line; ctx.strokeRect(X(0), Y(1), S, S); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(1), Y(1)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = P.navy; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i <= 100; i++) { const c = calc(0.0005 + (i / 100) * 0.999); ctx[i ? "lineTo" : "moveTo"](X(c.fpr), Y(c.tpr)); } ctx.stroke();
      const c = calc(thr); ctx.fillStyle = P.red; ctx.beginPath(); ctx.arc(X(c.fpr), Y(c.tpr), 6, 0, 7); ctx.fill();
      ctx.fillStyle = P.muted; ctx.font = "11px Inter"; ctx.fillText("FPR →", X(1) - 34, H - 4); ctx.save(); ctx.translate(11, Y(0.3)); ctx.rotate(-Math.PI / 2); ctx.fillText("TPR (recall) →", 0, 0); ctx.restore();
    });
    const best = () => { let bt = 0.5, bp = -Infinity; for (let t = 0.01; t < 0.99; t += 0.005) { const c = calc(t); const pr = c.TP * val - (c.TP + c.FP) * cost; if (pr > bp) { bp = pr; bt = t; } } return [bt, bp]; };
    const draw = () => {
      const c = calc(thr); const prec = c.TP / (c.TP + c.FP || 1), rec = c.tpr, f1 = (2 * prec * rec) / (prec + rec || 1);
      $("#thcm", root).innerHTML = '<thead><tr><th></th><th>flagged</th><th>not flagged</th></tr></thead><tbody><tr><th>churn</th><td style="color:var(--green);font-weight:600">TP ' + Math.round(c.TP).toLocaleString() + '</td><td style="color:var(--red)">FN ' + Math.round(c.FN).toLocaleString() + '</td></tr><tr><th>stay</th><td style="color:var(--red)">FP ' + Math.round(c.FP).toLocaleString() + "</td><td>TN " + Math.round(c.TN).toLocaleString() + "</td></tr></tbody>";
      $("#th-acc", root).textContent = (((c.TP + c.TN) / N) * 100).toFixed(1) + "%"; $("#th-pr", root).textContent = (prec * 100).toFixed(1) + "%"; $("#th-re", root).textContent = (rec * 100).toFixed(1) + "%"; $("#th-f1", root).textContent = f1.toFixed(2); $("#th-auc", root).textContent = Phi(sep / Math.SQRT2).toFixed(3);
      const pr = c.TP * val - (c.TP + c.FP) * cost; const [bt, bp] = best();
      $("#th-profit", root).textContent = (pr < 0 ? "-$" : "$") + Math.abs(Math.round(pr)).toLocaleString(); $("#th-best", root).textContent = bt.toFixed(2) + " ($" + Math.round(bp).toLocaleString() + ")";
      dist.redraw(); roc.redraw();
    };
    root.readGuide = () => calc(thr);
    bindSlider(root, "th-t", (v) => v.toFixed(2), (v) => { thr = v; draw(); });
    bindSlider(root, "th-p", (v) => (v * 100).toFixed(0) + "%", (v) => { pos = v; draw(); });
    bindSlider(root, "th-s", (v) => v.toFixed(1), (v) => { sep = v; draw(); });
    $("#th-v", root).addEventListener("input", (e) => { val = +e.target.value || 0; draw(); });
    $("#th-c", root).addEventListener("input", (e) => { cost = +e.target.value || 0; draw(); });
    $("#th-go", root).addEventListener("click", () => { const [bt] = best(); thr = +bt.toFixed(2); $("#th-t", root).value = thr; $("#th-t-v", root).textContent = thr.toFixed(2); draw(); });
    draw();
  },
});

reg({
  id: "kmeans", part: "ml", sec: "unsupervised-learning", title: "K-means, step by step",
  blurb: "Do the dots move toward the centers, or do the centers move toward the dots? Take one step at a time.",
  intro: "Assign each dot to its closest center. Now calculate the average location of each group and watch the centers move to those positions.",
  keywords: "k-means clustering centroids inertia elbow",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + [[70, 40, "var(--navy2)"], [150, 80, "#c9a227"], [230, 36, "var(--steel)"]].map(([x, y, c], k) => Array.from({ length: 9 }, (_, i) => '<circle cx="' + (x + Math.cos(i * 2.1 + k) * (8 + (i % 3) * 7)) + '" cy="' + (y + Math.sin(i * 2.1 + k) * (6 + (i % 3) * 6)) + '" r="3.5" fill="' + c + '"/>').join("") + '<path d="M' + (x - 7) + " " + (y - 7) + "l14 14M" + (x + 7) + " " + (y - 7) + 'l-14 14" stroke="var(--ink)" stroke-width="3"/>').join("")),
  render(root) {
    let k = 4, pts = [], C = [], phase = "assign", iter = 0, seed = 3, timer = null;
    const COLS = ["#1f3864", "#c9a227", "#4a6278", "#9b2c2c", "#5b8c5a", "#8f7fc4", "#d0773a", "#3a9aa8"];
    const gen = () => { const r = rng(seed); pts = []; const centers = Array.from({ length: 4 }, () => [-0.8 + 1.6 * r(), -0.8 + 1.6 * r()]); for (let i = 0; i < 220; i++) { const c = centers[i % 4]; pts.push({ x: c[0] + gauss(r) * 0.18, y: c[1] + gauss(r) * 0.18, a: -1 }); } init(); };
    const init = () => { const r = rng(seed * 7 + k); C = Array.from({ length: k }, () => { const p = pts[Math.floor(r() * pts.length)]; return { x: p.x + 0.01, y: p.y }; }); pts.forEach((p) => (p.a = -1)); phase = "assign"; iter = 0; draw(); };
    root.innerHTML = '<div class="lab"><div class="stage" id="kms" style="min-height:420px;cursor:crosshair"></div><div class="ctrl">' + slider("km-k", "k (clusters)", 2, 8, 1, k) + '<div class="row"><button class="btn pri" id="km-step">Assign points</button><button class="btn" id="km-run">Run to convergence</button></div><div class="row"><button class="btn" id="km-init">New centroids</button><button class="btn" id="km-data">New data</button></div><div class="stats">' + stat("km-it", "iterations") + stat("km-in", "inertia") + '</div><div class="explain"><p><b>Assign:</b> every point joins its nearest centroid. <b>Update:</b> every centroid moves to the mean of its points. Repeat until nothing changes.</p><p>Try k = 2 and k = 6 on 4 true blobs, and different starting centroids: k-means can settle in a worse local minimum, which is why libraries run several starts (<code>n_init</code>).</p></div></div></div>';
    const R = 1.4;
    const st = canvasIn($("#kms", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const X = (x) => W / 2 + (x / R) * (W / 2), Y = (y) => H / 2 - (y / R) * (H / 2);
      if (pts.some((p) => p.a >= 0)) { const cell = 10; for (let py = 0; py < H; py += cell) for (let px = 0; px < W; px += cell) { const x = ((px + cell / 2) / W - 0.5) * 2 * R, y = -((py + cell / 2) / H - 0.5) * 2 * R; let b = 0, bd = 1e9; C.forEach((c, i) => { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; b = i; } }); ctx.fillStyle = COLS[b]; ctx.globalAlpha = 0.08; ctx.fillRect(px, py, cell, cell); } ctx.globalAlpha = 1; }
      pts.forEach((p) => { ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 3.6, 0, 7); ctx.fillStyle = p.a < 0 ? P.muted : COLS[p.a]; ctx.fill(); });
      C.forEach((c, i) => { const x = X(c.x), y = Y(c.y); ctx.lineWidth = 6; ctx.strokeStyle = P.bg; ctx.beginPath(); ctx.moveTo(x - 9, y - 9); ctx.lineTo(x + 9, y + 9); ctx.moveTo(x + 9, y - 9); ctx.lineTo(x - 9, y + 9); ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = COLS[i]; ctx.stroke(); });
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("tap to add a point", 10, 18);
    });
    const assign = () => { let ch = 0; pts.forEach((p) => { let b = 0, bd = 1e9; C.forEach((c, i) => { const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2; if (d < bd) { bd = d; b = i; } }); if (p.a !== b) ch++; p.a = b; }); return ch; };
    const update = () => { C = C.map((c, i) => { const m = pts.filter((p) => p.a === i); return m.length ? { x: m.reduce((s, p) => s + p.x, 0) / m.length, y: m.reduce((s, p) => s + p.y, 0) / m.length } : c; }); };
    const inertia = () => pts.reduce((s, p) => s + (p.a < 0 ? 0 : (p.x - C[p.a].x) ** 2 + (p.y - C[p.a].y) ** 2), 0);
    const draw = () => { st.redraw(); $("#km-it", root).textContent = iter; $("#km-in", root).textContent = pts.some((p) => p.a >= 0) ? inertia().toFixed(2) : "–"; $("#km-step", root).textContent = phase === "assign" ? "Assign points" : "Move centroids"; };
    const one = () => { if (phase === "assign") { const ch = assign(); phase = "update"; draw(); return ch; } update(); iter++; phase = "assign"; draw(); return 1; };
    root.readGuide = () => {
      const p = pts[0], distances = C.map(c => (p.x - c.x) ** 2 + (p.y - c.y) ** 2);
      const j = distances.indexOf(Math.min(...distances)), group = pts.filter(q => q.a === j);
      return { p, count: pts.length, j, center: C[j], distance: distances[j], members: group.length,
        meanX: group.length ? group.reduce((acc,q) => acc + q.x, 0) / group.length : null };
    };
    $("#km-step", root).addEventListener("click", one);
    $("#km-run", root).addEventListener("click", () => { clearInterval(timer); let guard = 0; timer = setInterval(() => { const ch = one(); if ((phase === "update" && ch === 0) || ++guard > 80) { clearInterval(timer); FG.toast("Converged"); } }, 280); });
    $("#km-init", root).addEventListener("click", () => { seed++; init(); });
    $("#km-data", root).addEventListener("click", () => { seed += 11; gen(); });
    bindSlider(root, "km-k", (v) => v, (v) => { k = v; init(); });
    $("#kms", root).addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(); pts.push({ x: ((e.clientX - r.left) / r.width - 0.5) * 2 * R, y: -((e.clientY - r.top) / r.height - 0.5) * 2 * R, a: -1 }); if (pts.some((p) => p.a >= 0)) assign(); draw(); });
    gen();
  },
});

// CART for 2-D classification
function buildTree(pts, depth, minLeaf) {
  const node = (P, d) => {
    const n = P.length, p1 = P.filter((p) => p.c).length / (n || 1);
    const leaf = { leaf: true, p: p1, n };
    if (d >= depth || n < 2 * minLeaf || p1 === 0 || p1 === 1) return leaf;
    const gini = (a, b) => { const t = a + b; if (!t) return 0; const q = a / t; return 1 - q * q - (1 - q) * (1 - q); };
    let best = null;
    for (const f of ["x", "y"]) {
      const S = [...P].sort((a, b) => a[f] - b[f]); let l1 = 0; const tot1 = S.filter((p) => p.c).length;
      for (let i = 0; i < n - 1; i++) { l1 += S[i].c; const L = i + 1; if (L < minLeaf || n - L < minLeaf || S[i][f] === S[i + 1][f]) continue; const g = (L / n) * gini(l1, L - l1) + ((n - L) / n) * gini(tot1 - l1, n - L - (tot1 - l1)); if (!best || g < best.g) best = { g, f, t: (S[i][f] + S[i + 1][f]) / 2 }; }
    }
    if (!best) return leaf;
    return { f: best.f, t: best.t, l: node(P.filter((p) => p[best.f] <= best.t), d + 1), r: node(P.filter((p) => p[best.f] > best.t), d + 1), n, p: p1 };
  };
  return node(pts, 0);
}
const treePred = (t, x, y) => { while (!t.leaf) t = (t.f === "x" ? x : y) <= t.t ? t.l : t.r; return t.p; };
const leaves = (t) => (t.leaf ? 1 : leaves(t.l) + leaves(t.r));
reg({
  id: "decision-tree", part: "ml", sec: "tree-based-models", title: "Decision tree splits",
  blurb: "A tree divides a cloud of colored dots into boxes. Which cut should it make first?",
  intro: "Begin with a single split and inspect the colors on either side. Each additional level gives the tree another chance to separate mixed groups.",
  keywords: "decision tree gini impurity depth min_samples_leaf split",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/><rect x="0" y="0" width="120" height="118" fill="var(--navy2)" opacity=".25"/><rect x="120" y="0" width="180" height="60" fill="#c9a227" opacity=".35"/><rect x="120" y="60" width="90" height="58" fill="var(--navy2)" opacity=".25"/><rect x="210" y="60" width="90" height="58" fill="#c9a227" opacity=".35"/><path d="M120 0V118M120 60H300M210 60V118" stroke="var(--ink)" stroke-width="2"/>'),
  render(root) {
    let depth = 3, minLeaf = 5, noise = 0.25, seed = 4, tr, te, tree;
    root.innerHTML = '<div class="lab"><div class="stage" id="dts" style="min-height:420px"></div><div class="ctrl">' + slider("dt-d", "max_depth", 1, 10, 1, depth) + slider("dt-m", "min_samples_leaf", 1, 40, 1, minLeaf) + slider("dt-n", "Noise", 0.05, 0.5, 0.05, noise, (v) => v.toFixed(2)) + '<button class="btn" id="dt-new">New sample</button><div class="stats">' + stat("dt-tr", "train accuracy") + stat("dt-te", "test accuracy") + stat("dt-lv", "leaves") + '</div><div id="dt-rules" class="small"></div><div class="explain"><p>Shading shows the predicted class; deeper colour means a purer leaf. Push depth to 10 with min_samples_leaf 1: training accuracy nears 100% while test accuracy drops. That gap is why forests and boosting exist.</p></div></div></div>';
    const gen = () => { tr = moons(200, noise, seed); te = moons(300, noise, seed + 99); };
    const st = canvasIn($("#dts", root), (s) => { const P = PAL(); s.ctx.clearRect(0, 0, s.W, s.H); paintMap(s, (x, y) => treePred(tree, x, y), 5); drawPts(s, tr, P); });
    const rules = (t, pre, out) => { if (t.leaf) { out.push((pre || "always") + " → " + (t.p >= 0.5 ? "gold" : "navy") + " (" + Math.round(Math.max(t.p, 1 - t.p) * 100) + "% pure, n=" + t.n + ")"); return out; } rules(t.l, (pre ? pre + " and " : "") + t.f + " ≤ " + t.t.toFixed(2), out); rules(t.r, (pre ? pre + " and " : "") + t.f + " > " + t.t.toFixed(2), out); return out; };
    const update = () => {
      tree = buildTree(tr, depth, minLeaf); st.redraw();
      $("#dt-tr", root).textContent = (acc(tr, (x, y) => treePred(tree, x, y)) * 100).toFixed(1) + "%"; $("#dt-te", root).textContent = (acc(te, (x, y) => treePred(tree, x, y)) * 100).toFixed(1) + "%"; $("#dt-lv", root).textContent = leaves(tree);
      $("#dt-rules", root).innerHTML = depth <= 3 ? "<b>The tree as rules</b><ul style=\"padding-left:18px;margin:6px 0\">" + rules(tree, "", []).map((r) => '<li class="mono" style="font-size:12.5px">' + esc(r) + "</li>").join("") + "</ul>" : "";
    };
    root.readGuide = () => tree;
    bindSlider(root, "dt-d", (v) => v, (v) => { depth = v; update(); });
    bindSlider(root, "dt-m", (v) => v, (v) => { minLeaf = v; update(); });
    bindSlider(root, "dt-n", (v) => v.toFixed(2), (v) => { noise = v; gen(); update(); });
    $("#dt-new", root).addEventListener("click", () => { seed++; gen(); update(); });
    gen(); update();
  },
});

reg({
  id: "knn", part: "ml", sec: "classification-models", title: "K-nearest neighbors",
  blurb: "Tap a location to ask nearby dots which color it should be. How much does the size of the vote matter?",
  intro: "Choose a point close to the boundary. The nearest examples vote on its color, so increasing the number of voters can change its predicted group.",
  keywords: "knn k nearest neighbors distance vote",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + Array.from({ length: 14 }, (_, i) => '<circle cx="' + (150 + Math.cos(i) * (20 + i * 4)) + '" cy="' + (59 + Math.sin(i * 1.7) * (14 + i * 2)) + '" r="4" fill="' + (i % 3 ? "var(--navy2)" : "#c9a227") + '"/>').join("") + '<circle cx="150" cy="59" r="34" fill="none" stroke="var(--red)" stroke-dasharray="4 3" stroke-width="2"/><circle cx="150" cy="59" r="5" fill="var(--red)"/>'),
  render(root) {
    let k = 15, tr = moons(200, 0.28, 4), te = moons(300, 0.28, 103), probeP = null;
    root.innerHTML = '<div class="lab"><div class="stage" id="kns" style="min-height:420px;cursor:crosshair"></div><div class="ctrl">' + slider("kn-k", "k neighbors", 1, 75, 2, k) + '<div class="stats">' + stat("kn-tr", "train accuracy") + stat("kn-te", "test accuracy") + '</div><div id="kn-vote"></div><div class="explain"><p>k = 1 memorizes the training set (100% train accuracy, ragged islands). Large k averages over many points and smooths away real structure. The sweet spot is usually somewhere between, chosen by cross-validation.</p><p>KNN has no training step at all: every prediction compares the new point with all stored points, which is why it slows down on big data and needs scaled features.</p></div></div></div>';
    const nn = (x, y, kk, excludeSelf) => tr.map((p) => ({ p, d: (p.x - x) ** 2 + (p.y - y) ** 2 })).filter((o) => !excludeSelf || o.d > 0).sort((a, b) => a.d - b.d).slice(0, kk);
    const pred = (x, y) => nn(x, y, k).reduce((s, o) => s + o.p.c, 0) / k;
    const st = canvasIn($("#kns", root), (s) => {
      const P = PAL(); s.ctx.clearRect(0, 0, s.W, s.H); paintMap(s, pred, 8); drawPts(s, tr, P);
      if (probeP) { const near = nn(probeP.x, probeP.y, k); const [px, py] = mapXY(s, probeP); s.ctx.strokeStyle = P.red; s.ctx.lineWidth = 1.2; near.forEach((o) => { const [x, y] = mapXY(s, o.p); s.ctx.beginPath(); s.ctx.moveTo(px, py); s.ctx.lineTo(x, y); s.ctx.stroke(); }); s.ctx.fillStyle = P.red; s.ctx.beginPath(); s.ctx.arc(px, py, 6, 0, 7); s.ctx.fill(); }
    });
    const update = () => {
      st.redraw(); $("#kn-tr", root).textContent = (acc(tr, pred) * 100).toFixed(1) + "%"; $("#kn-te", root).textContent = (acc(te, pred) * 100).toFixed(1) + "%";
      if (probeP) { const v = nn(probeP.x, probeP.y, k).reduce((s, o) => s + o.p.c, 0); $("#kn-vote", root).innerHTML = '<div class="msg info">Vote at the tapped point: <b>' + v + "</b> gold, <b>" + (k - v) + "</b> navy, so it predicts <b>" + (v / k >= 0.5 ? "gold" : "navy") + "</b>.</div>"; }
    };
    bindSlider(root, "kn-k", (v) => v, (v) => { k = v; update(); });
    $("#kns", root).addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(); probeP = unmap({ W: r.width, H: r.height }, e.clientX - r.left, e.clientY - r.top); update(); });
    update();
  },
});

// 1-D regression tree for boosting
function regTree(xs, rs, depth, minLeaf = 3) {
  const idx = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  const node = (I, d) => {
    const mean = I.reduce((s, i) => s + rs[i], 0) / I.length;
    if (d >= depth || I.length < 2 * minLeaf) return { v: mean };
    let best = null, tot = I.reduce((s, i) => s + rs[i], 0), tot2 = I.reduce((s, i) => s + rs[i] ** 2, 0), l = 0, l2 = 0;
    for (let j = 0; j < I.length - 1; j++) { l += rs[I[j]]; l2 += rs[I[j]] ** 2; const nL = j + 1, nR = I.length - nL; if (nL < minLeaf || nR < minLeaf) continue; const sse = l2 - (l * l) / nL + (tot2 - l2) - ((tot - l) ** 2) / nR; if (!best || sse < best.s) best = { s: sse, j }; }
    if (!best) return { v: mean };
    const t = (xs[I[best.j]] + xs[I[best.j + 1]]) / 2;
    return { t, l: node(I.slice(0, best.j + 1), d + 1), r: node(I.slice(best.j + 1), d + 1) };
  };
  const root = node(idx, 0);
  return (x) => { let n = root; while (n.v === undefined) n = x <= n.t ? n.l : n.r; return n.v; };
}
reg({
  id: "boosting", part: "ml", sec: "tree-based-models", title: "Gradient boosting, tree by tree",
  blurb: "What can a second tree learn from the first tree’s mistakes? Inspect the corrections as they accumulate.",
  intro: "Begin with one guess for everyone. Each tree studies the errors left by the previous guesses and supplies a correction. The learning rate controls how much to keep.",
  keywords: "gradient boosting residuals learning rate early stopping xgboost lightgbm",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + Array.from({ length: 30 }, (_, i) => '<circle cx="' + (10 + i * 9.6) + '" cy="' + (59 - Math.sin(i / 4.5) * 30 - i * 0.6 + ((i * 7) % 5) * 2) + '" r="3" fill="var(--steel)"/>').join("") + '<path d="M10 59H70V35H130V40H190V75H250V52H290" fill="none" stroke="#c9a227" stroke-width="3"/>'),
  render(root) {
    let M = 30, lr = 0.1, depth = 2, seed = 5, D;
    const gen = () => { const r = rng(seed); const f = (x) => Math.sin(x) * 2 + 0.4 * x; const mk = (n) => { const xs = [], ys = []; for (let i = 0; i < n; i++) { const x = 6 * r(); xs.push(x); ys.push(f(x) + gauss(r) * 0.45); } return { xs, ys }; }; D = { tr: mk(90), va: mk(200), f }; };
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:12px"><div class="stage" id="bss" style="min-height:300px"></div><div class="stage" id="bsc" style="min-height:160px"></div></div><div class="ctrl">' + slider("bs-m", "Number of trees", 1, 300, 1, M) + slider("bs-lr", "Learning rate", 0.01, 1, 0.01, lr, (v) => v.toFixed(2)) + slider("bs-d", "Tree depth", 1, 4, 1, depth) + '<button class="btn" id="bs-new">New sample</button><div class="stats">' + stat("bs-tr", "train RMSE") + stat("bs-va", "validation RMSE") + stat("bs-best", "best # trees") + '</div><div class="explain"><p>Start from the mean. Each round computes residuals (actual minus current prediction), fits a shallow tree to them, and adds it scaled by the learning rate. Small learning rates need more trees but generalize better.</p><p>The lower chart is the early-stopping view: validation error falls, flattens, then can creep back up. Libraries stop at its minimum.</p></div></div></div>';
    let hist = [], stages = [];
    const train = () => {
      const { tr, va } = D; let ptr = tr.xs.map(() => tr.ys.reduce((a, b) => a + b, 0) / tr.ys.length), pva = va.xs.map(() => ptr[0]);
      const base = ptr[0]; const trees = []; hist = [];
      for (let m = 0; m < 300; m++) {
        const res = tr.ys.map((y, i) => y - ptr[i]); const t = regTree(tr.xs, res, depth); trees.push(t);
        ptr = ptr.map((p, i) => p + lr * t(tr.xs[i])); pva = pva.map((p, i) => p + lr * t(va.xs[i]));
        hist.push([Math.sqrt(ptr.reduce((s, p, i) => s + (p - tr.ys[i]) ** 2, 0) / ptr.length), Math.sqrt(pva.reduce((s, p, i) => s + (p - va.ys[i]) ** 2, 0) / pva.length)]);
      }
      stages = { base, trees };
    };
    const predict = (x, m) => stages.base + stages.trees.slice(0, m).reduce((s, t) => s + lr * t(x), 0);
    const main = canvasIn($("#bss", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H);
      const X = (x) => 14 + (x / 6) * (W - 28), Y = (y) => H - 16 - ((y + 2.6) / 7.2) * (H - 30);
      D.tr.xs.forEach((x, i) => { ctx.beginPath(); ctx.arc(X(x), Y(D.tr.ys[i]), 3.4, 0, 7); ctx.fillStyle = P.steel; ctx.fill(); });
      ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= 400; i++) { const x = (6 * i) / 400; ctx[i ? "lineTo" : "moveTo"](X(x), Y(predict(x, M))); } ctx.stroke();
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("prediction after " + M + " tree" + (M > 1 ? "s" : ""), 14, 18);
    });
    const curve = canvasIn($("#bsc", root), (s) => {
      const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H); if (!hist.length) return;
      const mx = Math.max(...hist.map((h) => h[1]), ...hist.map((h) => h[0])), mn = 0;
      const X = (m) => 34 + (m / 300) * (W - 46), Y = (v) => H - 22 - ((v - mn) / (mx - mn)) * (H - 36);
      [[0, P.navy], [1, "#c9a227"]].forEach(([k, c]) => { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); hist.forEach((h, i) => ctx[i ? "lineTo" : "moveTo"](X(i + 1), Y(h[k]))); ctx.stroke(); });
      ctx.strokeStyle = P.red; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(M), 8); ctx.lineTo(X(M), H - 20); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("RMSE: train (navy) vs validation (gold) by number of trees", 34, H - 5);
    });
    const show = () => { main.redraw(); curve.redraw(); const h = hist[M - 1]; $("#bs-tr", root).textContent = h[0].toFixed(3); $("#bs-va", root).textContent = h[1].toFixed(3); let b = 0; hist.forEach((x, i) => { if (x[1] < hist[b][1]) b = i; }); $("#bs-best", root).textContent = b + 1; };
    const full = () => { train(); show(); };
    root.readGuide = () => {
      const x = D.tr.xs[0], y = D.tr.ys[0];
      return { x, y, base: stages.base, previous: predict(x, M - 1), correction: stages.trees[M - 1](x), current: predict(x, M) };
    };
    bindSlider(root, "bs-m", (v) => v, (v) => { M = v; show(); });
    bindSlider(root, "bs-lr", (v) => v.toFixed(2), (v) => { lr = v; full(); });
    bindSlider(root, "bs-d", (v) => v, (v) => { depth = v; full(); });
    $("#bs-new", root).addEventListener("click", () => { seed++; gen(); full(); });
    gen(); full();
  },
});

reg({
  id: "neural-net", part: "ml", sec: "neural-networks-and-deep-learning", title: "Train a neural network",
  blurb: "Can a network draw a curved boundary between two crescents of dots? Watch the regions change as it trains.",
  intro: "The horizontal and vertical positions are the inputs. The dot’s color is the answer. Train a narrow network first and look for the arc it struggles to follow.",
  keywords: "neural network mlp hidden layer activation relu tanh backpropagation adam epoch",
  thumb: thumb('<rect width="300" height="118" fill="var(--surface)"/>' + [[60, [30, 59, 88]], [150, [20, 45, 72, 98]], [240, [59]]].map(([x, ys], li, L) => ys.map((y) => (li < 2 ? L[li + 1][1].map((y2) => '<line x1="' + x + '" y1="' + y + '" x2="' + L[li + 1][0] + '" y2="' + y2 + '" stroke="var(--line)"/>').join("") : "") + '<circle cx="' + x + '" cy="' + y + '" r="9" fill="' + (li === 2 ? "#c9a227" : "var(--navy2)") + '"/>').join("")).join("")),
  render(root) {
    let H1 = 8, layers = 2, lr = 0.03, act = "tanh", net, epoch = 0, running = false, lossH = [], adam;
    const tr = moons(200, 0.22, 21), te = moons(300, 0.22, 77);
    const A = { tanh: [Math.tanh, (y) => 1 - y * y], relu: [(z) => Math.max(0, z), (y) => (y > 0 ? 1 : 0)], sigmoid: [(z) => 1 / (1 + Math.exp(-z)), (y) => y * (1 - y)] };
    const init = () => {
      const r = rng(5 + H1 * 3 + layers); const sizes = [2, ...Array(layers).fill(H1), 1];
      net = sizes.slice(1).map((n, i) => ({ W: Array.from({ length: n }, () => Array.from({ length: sizes[i] }, () => gauss(r) * Math.sqrt(2 / sizes[i]))), b: Array(n).fill(0) }));
      adam = net.map((L) => ({ mW: L.W.map((r) => r.map(() => 0)), vW: L.W.map((r) => r.map(() => 0)), mb: L.b.map(() => 0), vb: L.b.map(() => 0) }));
      epoch = 0; lossH = [];
    };
    const fwd = (x, y) => { const outs = [[x, y]]; net.forEach((L, li) => { const a = outs[li]; const z = L.W.map((w, j) => w.reduce((s, wi, i) => s + wi * a[i], L.b[j])); outs.push(li === net.length - 1 ? z.map((v) => 1 / (1 + Math.exp(-v))) : z.map(A[act][0])); }); return outs; };
    const pred = (x, y) => { const o = fwd(x, y); return o[o.length - 1][0]; };
    let t = 0;
    const trainEpoch = () => {
      const gW = net.map((L) => L.W.map((r) => r.map(() => 0))), gb = net.map((L) => L.b.map(() => 0)); let loss = 0;
      for (const p of tr) {
        const o = fwd(p.x, p.y); const yhat = o[o.length - 1][0]; loss += -(p.c * Math.log(yhat + 1e-9) + (1 - p.c) * Math.log(1 - yhat + 1e-9));
        let delta = [yhat - p.c];
        for (let li = net.length - 1; li >= 0; li--) {
          const a = o[li];
          delta.forEach((d, j) => { gb[li][j] += d; a.forEach((ai, i) => (gW[li][j][i] += d * ai)); });
          if (li > 0) delta = a.map((ai, i) => net[li].W.reduce((s, w, j) => s + w[i] * delta[j], 0) * A[act][1](ai));
        }
      }
      t++; const b1 = 0.9, b2 = 0.999, n = tr.length;
      net.forEach((L, li) => { const S = adam[li]; L.W.forEach((r, j) => r.forEach((_, i) => { const g = gW[li][j][i] / n; S.mW[j][i] = b1 * S.mW[j][i] + (1 - b1) * g; S.vW[j][i] = b2 * S.vW[j][i] + (1 - b2) * g * g; r[i] -= (lr * (S.mW[j][i] / (1 - b1 ** t))) / (Math.sqrt(S.vW[j][i] / (1 - b2 ** t)) + 1e-8); })); L.b.forEach((_, j) => { const g = gb[li][j] / n; S.mb[j] = b1 * S.mb[j] + (1 - b1) * g; S.vb[j] = b2 * S.vb[j] + (1 - b2) * g * g; L.b[j] -= (lr * (S.mb[j] / (1 - b1 ** t))) / (Math.sqrt(S.vb[j] / (1 - b2 ** t)) + 1e-8); }); });
      epoch++; lossH.push(loss / n);
    };
    root.innerHTML = '<div class="lab"><div style="display:grid;gap:12px"><div class="stage" id="nns" style="min-height:380px"></div><div class="stage" id="nnl" style="min-height:120px"></div></div><div class="ctrl">' + slider("nn-h", "Hidden units per layer", 1, 16, 1, H1) + slider("nn-l", "Hidden layers", 1, 3, 1, layers) + slider("nn-lr", "Learning rate (Adam)", 0.002, 0.1, 0.002, lr, (v) => v.toFixed(3)) + seg("nn-a", [["tanh", "tanh"], ["relu", "ReLU"], ["sigmoid", "sigmoid"]], act) + '<div class="row"><button class="btn pri" id="nn-go">Train</button><button class="btn" id="nn-step">+1 epoch</button><button class="btn" id="nn-reset">Reset weights</button></div><div class="stats">' + stat("nn-ep", "epochs") + stat("nn-loss", "log loss") + stat("nn-te", "test accuracy") + '</div><div class="explain"><p>One hidden unit can only draw a straight-ish line. Add units and layers and the network bends the boundary around the moons. Each epoch runs a forward pass, backpropagates the log-loss gradient to every weight, and takes an Adam step.</p></div></div></div>';
    const st = canvasIn($("#nns", root), (s) => { const P = PAL(); s.ctx.clearRect(0, 0, s.W, s.H); paintMap(s, pred, 8); drawPts(s, tr, P); });
    const lc = canvasIn($("#nnl", root), (s) => { const { ctx, W, H } = s; const P = PAL(); ctx.clearRect(0, 0, W, H); if (lossH.length < 2) { ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("training loss appears here", 10, 20); return; } const mx = Math.max(...lossH); ctx.strokeStyle = P.navy; ctx.lineWidth = 2; ctx.beginPath(); lossH.forEach((v, i) => ctx[i ? "lineTo" : "moveTo"](10 + (i / (lossH.length - 1)) * (W - 20), 10 + (1 - v / mx) * (H - 30))); ctx.stroke(); ctx.fillStyle = P.muted; ctx.font = "12px Inter"; ctx.fillText("training log loss by epoch", 10, H - 6); });
    const show = () => { st.redraw(); lc.redraw(); $("#nn-ep", root).textContent = epoch; $("#nn-loss", root).textContent = lossH.length ? lossH[lossH.length - 1].toFixed(3) : "–"; $("#nn-te", root).textContent = (acc(te, pred) * 100).toFixed(1) + "%"; };
    const loop = () => { if (!running || !root.isConnected) { running = false; return; } for (let i = 0; i < 5; i++) trainEpoch(); show(); if (epoch >= 1500) { running = false; $("#nn-go", root).textContent = "Train"; return; } requestAnimationFrame(loop); };
    $("#nn-go", root).addEventListener("click", (e) => { running = !running; e.target.textContent = running ? "Pause" : "Train"; if (running) loop(); });
    const re = () => { running = false; $("#nn-go", root).textContent = "Train"; t = 0; init(); show(); };
    root.readGuide = () => {
      const p = tr[0], values = fwd(p.x, p.y);
      return { p, values, weights: net[0].W[0], bias: net[0].b[0], act, running };
    };
    $("#nn-step", root).addEventListener("click", () => {
      running = false; $("#nn-go", root).textContent = "Train";
      if (epoch < 1500) trainEpoch();
      show();
    });
    $("#nn-reset", root).addEventListener("click", re);
    bindSlider(root, "nn-h", (v) => v, (v) => { H1 = v; re(); });
    bindSlider(root, "nn-l", (v) => v, (v) => { layers = v; re(); });
    bindSlider(root, "nn-lr", (v) => v.toFixed(3), (v) => { lr = v; });
    bindSeg(root, "nn-a", (v) => { act = v; re(); });
    re();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { for (let i = 0; i < 300; i++) trainEpoch(); show(); }
    else { running = true; $("#nn-go", root).textContent = "Pause"; requestAnimationFrame(loop); }
  },
});
}
