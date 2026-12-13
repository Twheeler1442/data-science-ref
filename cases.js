{
// =====================================================================
// Case studies: real-world problems with test data and live models
// =====================================================================
const FG = window.FG;
const { esc, md } = FG;
const ML = FG.ml;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const r2 = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const pick = (r, arr, w) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
const sig = (z) => 1 / (1 + Math.exp(-z));
const pois = (r, lam) => { let L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= r(); } while (p > L && k < 60); return k - 1; };

// ---------------- datasets (deterministic, invented) ----------------
const GEN = {
  case_churn() {
    const r = FG.rng(101); const out = [];
    for (let i = 0; i < 3000; i++) {
      const contract = pick(r, ["M2M", "12mo", "24mo"], [48, 34, 18]), plan = pick(r, ["Fiber 300", "Fiber 500", "Gig 1000", "Legacy 100"], [30, 30, 28, 12]);
      const price = { "Fiber 300": 55, "Fiber 500": 65, "Gig 1000": 80, "Legacy 100": 45 }[plan] + (r() < 0.2 ? -10 : 0);
      const tenure = Math.max(1, Math.round(-Math.log(1 - r()) * 22)), autopay = r() < 0.62 ? 1 : 0, tickets = pois(r, plan === "Legacy 100" ? 1.3 : 0.6), outage = Math.round(pois(r, 0.7) * (20 + r() * 60)), late = pois(r, autopay ? 0.2 : 0.9), speed = pois(r, 1.2 + tickets * 0.8), promo = r() < 0.14 ? 1 : 0;
      const nps = r() < 0.35 ? null : Math.max(0, Math.min(10, Math.round(8 - tickets * 0.9 - outage / 120 + FG.gauss(r) * 1.6)));
      const z = -3.6 + 1.5 * ((contract === "M2M" ? 1.3 : contract === "12mo" ? 0.45 : 0) - 0.025 * tenure + 0.38 * tickets + 0.0035 * outage + 0.35 * late - 0.55 * autopay + 0.95 * promo + (plan === "Legacy 100" ? 0.5 : 0) + 0.05 * speed + (nps === null ? 0 : -0.12 * (nps - 7))) + FG.gauss(r) * 0.3;
      const ch = r() < sig(z) ? 1 : 0;
      out.push({ acct_id: 300001 + i, region: pick(r, ["Springs", "Denver North", "Pueblo", "Boise", "Raleigh"], [28, 24, 12, 18, 18]), contract, plan, monthly_price: price, tenure_m: tenure, autopay, tickets_90d: tickets, outage_min_90d: outage, late_pay_12m: late, speed_tests_30d: speed, promo_ends_60d: promo, nps, disconnect_reason: ch ? pick(r, ["moved", "price", "competitor", "service"], [30, 30, 25, 15]) : null, final_bill_amt: ch ? r2(price * (0.3 + r() * 0.9)) : 0, churn_60d: ch });
    }
    return out;
  },
  case_installs() {
    const r = FG.rng(202); const out = [];
    for (let i = 0; i < 1500; i++) {
      const bt = pick(r, ["SFH", "MDU", "Business"], [70, 20, 10]), drop = Math.round(80 + r() * (bt === "SFH" ? 600 : 250)), permit = r() < (bt === "Business" ? 0.45 : 0.15) ? 1 : 0, backlog = Math.round(5 + r() * 40), month = 1 + Math.floor(r() * 12), winter = [12, 1, 2].includes(month) ? 1 : 0, weather = pois(r, winter ? 2.2 : 0.5), ch = pick(r, ["web", "phone", "door"], [50, 30, 20]);
      const days = Math.max(1, 3 + 0.006 * drop + 6 * permit + 0.28 * backlog + (bt === "MDU" ? 2 : bt === "Business" ? 5 : 0) + 1.3 * weather + 2 * winter + Math.abs(FG.gauss(r)) * 3.5 + FG.gauss(r) * 1.5);
      out.push({ install_id: 70001 + i, region: pick(r, ["Springs", "Denver North", "Pueblo", "Boise"], [35, 30, 15, 20]), building_type: bt, order_month: month, order_channel: ch, drop_length_ft: drop, needs_permit: permit, crew_backlog: backlog, weather_days_lost: weather, tech_hours_logged: r2(1.5 + days * 0.35 + r() * 0.8, 1), days_to_install: r2(days, 1) });
    }
    return out;
  },
  case_connects() {
    const r = FG.rng(303); const out = []; const M = [["Springs", 210], ["Boise", 140], ["Raleigh", 170]];
    M.forEach(([m, base], mi) => {
      for (let w = 0; w < 156; w++) {
        const d = new Date(Date.UTC(2023, 0, 2 + w * 7)); const woy = w % 52; const hol = [46, 47, 51, 0, 26].includes(woy) ? 1 : 0; const spend = Math.round((8 + 4 * Math.sin((2 * Math.PI * (woy - 6)) / 52) + r() * 3) * 1000);
        const y = base * (1 + 0.004 * w) * (1 + 0.22 * Math.sin((2 * Math.PI * (woy - 8)) / 52)) * (hol ? 0.72 : 1) + spend * 0.004 + FG.gauss(r) * base * 0.06;
        out.push({ market: m, week_start: d.toISOString().slice(0, 10), week_of_year: woy + 1, holiday_week: hol, marketing_spend: spend, connects: Math.max(0, Math.round(y)) });
      }
    });
    return out;
  },
  case_usage() {
    const r = FG.rng(404); const P = [["streamer", 30, [38, 0.48, 0.08, 9, 0.18]], ["remote_worker", 22, [24, 0.22, 0.32, 7, 0.55]], ["light", 33, [5, 0.3, 0.1, 3, 0.25]], ["creator_gamer", 15, [30, 0.4, 0.45, 12, 0.3]]];
    const out = [];
    for (let i = 0; i < 1500; i++) {
      const [nm, , m] = pick(r, P, P.map((p) => p[1]));
      out.push({ cust_id: 500001 + i, avg_daily_gb: r2(Math.max(0.3, m[0] * (1 + FG.gauss(r) * 0.25)), 1), peak_share: r2(Math.min(0.9, Math.max(0.05, m[1] + FG.gauss(r) * 0.06)), 3), upload_ratio: r2(Math.min(0.9, Math.max(0.02, m[2] + FG.gauss(r) * 0.05)), 3), devices: Math.max(1, Math.round(m[3] + FG.gauss(r) * 2)), daytime_share: r2(Math.min(0.9, Math.max(0.05, m[4] + FG.gauss(r) * 0.07)), 3), tenure_m: Math.max(1, Math.round(-Math.log(1 - r()) * 24)), plan_mbps: pick(r, [300, 500, 1000, 2000], nm === "light" ? [60, 30, 10, 0] : nm === "creator_gamer" ? [5, 20, 50, 25] : [20, 35, 40, 5]) });
    }
    return out;
  },
  case_telemetry() {
    const r = FG.rng(505); const out = []; const inc = [[300, 312, "spike"], [870, 900, "spike"], [1160, 1230, "shift"], [1700, 1708, "spike"]];
    for (let t = 0; t < 2016; t++) {
      const hr = ((t % 288) / 12); const util = 30 + 35 * Math.max(0, Math.sin((Math.PI * (hr - 7)) / 16)) + FG.gauss(r) * 4; let lat = 8 + util * 0.33 + Math.abs(FG.gauss(r)) * 1.6, loss = Math.max(0, FG.gauss(r) * 0.05 + 0.03);
      const ev = inc.find(([a, b]) => t >= a && t <= b); if (ev) { if (ev[2] === "spike") { lat += 22 + r() * 18; loss += 0.8 + r(); } else { lat += 10 + r() * 3; loss += 0.2; } }
      const d = new Date(Date.UTC(2026, 10, 2, 0, t * 5)); out.push({ ts: d.toISOString().slice(0, 16).replace("T", " "), latency_ms: r2(lat, 1), packet_loss_pct: r2(loss, 2), util_pct: r2(Math.max(0, util), 1), incident: ev ? 1 : 0 });
    }
    return out;
  },
  case_offer_test() {
    const r = FG.rng(606); const out = [];
    for (let i = 0; i < 8000; i++) {
      const g = r() < 0.5 ? "offer" : "control", contract = pick(r, ["M2M", "12mo", "24mo"], [50, 32, 18]), tenure = Math.max(1, Math.round(-Math.log(1 - r()) * 20)), engaged = r() < 0.45 ? 1 : 0;
      let p = (contract === "M2M" ? 0.11 : contract === "12mo" ? 0.05 : 0.03) * (engaged ? 0.6 : 1.25);
      if (g === "offer" && contract === "M2M") p -= 0.035;
      const acc = g === "offer" ? (r() < (engaged ? 0.55 : 0.15) ? 1 : 0) : 0;
      out.push({ cust_id: 800001 + i, test_group: g, contract, tenure_m: tenure, opened_email: engaged, accepted_offer: acc, churned_90d: r() < p ? 1 : 0 });
    }
    return out;
  },
  case_tickets_text() {
    const r = FG.rng(707);
    const T = {
      billing: ["charged twice this month please refund", "my bill went up without notice", "autopay failed and now there is a late fee", "need a copy of my invoice for taxes", "promo price ended and bill doubled", "why is there a fee on my statement", "update credit card on file for payment", "dispute charge from last month"],
      outage: ["internet down since this morning no lights on router", "service keeps dropping every hour", "total outage in my neighborhood", "no connection at all red light on ont", "lost internet after storm", "wifi and ethernet both offline", "connection drops at night completely"],
      install: ["need to reschedule my installation appointment", "technician never showed up for install", "when will fiber be installed at my address", "install crew left cable across yard", "want to move my router during install", "appointment window for new service setup", "drop cable not buried after installation"],
      speed: ["paying for gig but only getting 200 mbps", "speed test very slow in evenings", "wifi slow upstairs", "upload speed much lower than plan", "latency high when gaming", "video calls buffering slow speeds", "download speed dropped this week"],
    };
    const filler = ["please help", "thanks", "asap", "this is frustrating", "account holder here", "called yesterday", "internet not working right", "service issue again", "need someone to call me", "", ""];
    const out = []; let id = 90001;
    for (let i = 0; i < 1200; i++) { const c = pick(r, ["billing", "outage", "install", "speed"], [32, 24, 18, 26]); let txt = T[c][Math.floor(r() * T[c].length)]; const words = txt.split(" "); if (r() < 0.35) txt = words.filter(() => r() > 0.35).join(" "); if (r() < 0.4) { const o = ["billing", "outage", "install", "speed"][Math.floor(r() * 4)]; txt += " and " + T[o][Math.floor(r() * T[o].length)].split(" ").slice(0, 4).join(" "); } txt += " " + filler[Math.floor(r() * filler.length)]; const lab = r() < 0.06 ? ["billing", "outage", "install", "speed"][Math.floor(r() * 4)] : c; out.push({ ticket_id: id++, channel: pick(r, ["chat", "email", "phone_transcript"], [40, 35, 25]), text: txt.trim(), category: lab }); }
    return out;
  },
  case_signups() {
    const r = FG.rng(808); const out = [];
    for (let i = 0; i < 6000; i++) {
      const fraud = r() < 0.022 ? 1 : 0, soph = fraud && r() < 0.35; const f = fraud && !soph;
      const email = Math.round(f ? -Math.log(1 - r()) * 40 : -Math.log(1 - r()) * (fraud ? 300 : 700)), ip = f ? pois(r, 1.6) : pois(r, 0.3), addr = r2(Math.min(1, Math.max(0, f ? 0.68 + FG.gauss(r) * 0.2 : 0.86 + FG.gauss(r) * 0.13)), 2), bin = r2(Math.min(1, Math.max(0, fraud ? 0.34 + FG.gauss(r) * 0.18 : 0.2 + FG.gauss(r) * 0.15)), 2), dev = f ? (r() < 0.3 ? 1 : 0) : r() < 0.58 ? 1 : 0, secs = Math.max(15, Math.round(f ? 50 + r() * 140 : 110 + FG.gauss(r) * 50 + r() * 220)), hour = f ? Math.floor(r() * 24) : Math.min(23, Math.max(0, Math.round(14 + FG.gauss(r) * 4.5)));
      out.push({ signup_id: 610001 + i, email_age_days: email, same_ip_24h: ip, address_match: addr, card_bin_risk: bin, device_seen_before: dev, form_seconds: secs, signup_hour: hour, promo_code: r() < (fraud ? 0.7 : 0.25) ? 1 : 0, chargeback_amt: fraud ? r2(60 + r() * 200) : 0, is_fraud: fraud });
    }
    return out;
  },
};
let CACHE = null;
FG.caseTables = () => { if (CACHE) return CACHE; CACHE = {}; for (const k of Object.keys(GEN)) CACHE[k] = GEN[k](); return CACHE; };
const T = (k) => FG.caseTables()[k];
const toCSV = (rows) => { const c = Object.keys(rows[0]); return [c.join(","), ...rows.map((r) => c.map((k) => (r[k] === null ? "" : /[",]/.test(String(r[k])) ? '"' + String(r[k]).replace(/"/g, '""') + '"' : r[k])).join(","))].join("\n"); };
const dataStep = (key, dict) => ({
  t: "info", h: "Meet the data", html: () => { const rows = T(key); const cols = Object.keys(rows[0]); return '<p class="small muted">Table <code>' + key + "</code> · " + rows.length.toLocaleString() + " rows · invented test data. It's loaded in the SQL and Python workbenches under the same name.</p>" + FG.tableMini(cols, rows.slice(0, 6).map((r) => cols.map((c) => r[c]))) + '<details class="more"><summary>Data dictionary</summary>' + FG.tableMini(["column", "meaning"], dict) + '</details><div class="row" style="margin-top:8px"><button class="btn sm" data-csv="' + key + '">Copy as CSV</button><a class="btn sm" href="#workbench-sql">Query it in SQL</a><a class="btn sm" href="#workbench-python">Explore in pandas</a></div>'; },
});
document.addEventListener("click", async (e) => { const b = e.target.closest("[data-csv]"); if (!b) return; try { await navigator.clipboard.writeText(toCSV(T(b.dataset.csv))); b.textContent = "Copied " + T(b.dataset.csv).length.toLocaleString() + " rows"; } catch (err) { b.textContent = "Copy blocked here"; } });
const brief = (o) => ({ t: "info", h: "The brief", html: '<div class="brief"><div><b>Situation</b><p>' + md(o.sit) + "</p></div><div><b>Who asks, and what they'll decide</b><p>" + md(o.ask) + "</p></div><div><b>Constraints</b><p>" + md(o.con) + "</p></div></div>" });
const wrap = (o) => ({ t: "info", h: "Wrap-up", html: '<div class="brief"><div><b>Recommendation</b><p>' + md(o.rec) + '</p></div><div><b>Say it in an interview (60 seconds)</b><p>' + md(o.say) + "</p></div><div><b>What to do next</b><ul>" + o.next.map((x) => "<li>" + md(x) + "</li>").join("") + "</ul></div></div>" + (o.sql ? '<div class="code"><div class="code-h"><span><span class="lang">SQL</span>Starter query</span></div><pre>' + o.sql.split("\n").map((l) => FG.hl(l, "sql")).join("\n") + "</pre></div>" : "") + (o.py ? '<div class="code"><div class="code-h"><span><span class="lang">Python</span>Starter pandas</span></div><pre>' + o.py.split("\n").map((l) => FG.hl(l, "py")).join("\n") + "</pre></div>" : "") });

// ---------------- modelling widgets ----------------
// Binary classifier: choose features, train logistic regression, read AUC, lift, coefficients
const W = {};
W.classifier = (o) => (box, api) => {
  box.classList.add("free");
  const rows = T(o.table); const y = rows.map((r) => r[o.target]); const sp = ML.split(rows.length, 0.3, 7);
  const sel = new Set(o.start || []); let pw = 1, cap = o.capDefault || 10;
  box.innerHTML = '<div class="cw"><div class="cwl"><b class="small">Features</b><div class="feats">' + o.feats.map(([f, kind, note]) => '<label class="feat' + (note === "leak" ? " leakf" : "") + '"><input type="checkbox" value="' + f + '"' + (sel.has(f) ? " checked" : "") + '><span class="mono">' + esc(f) + "</span>" + (kind === "cat" ? '<span class="pill">cat</span>' : "") + "</label>").join("") + '</div>' + (o.weights ? '<label class="feat"><input type="checkbox" id="cwpw"><span>class_weight = balanced</span></label>' : "") + '<button class="btn pri" id="cwtrain">Train logistic regression</button></div><div class="cwr" id="cwr"><div class="msg info">Pick features and train. The model fits on 70% of rows and is scored on the other 30%.</div></div></div>';
  $(".feats", box).addEventListener("change", (e) => { e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); });
  const pwb = $("#cwpw", box); if (pwb) pwb.addEventListener("change", (e) => (pw = e.target.checked ? (rows.length - y.reduce((a, b) => a + b, 0)) / y.reduce((a, b) => a + b, 0) : 1));
  let last = null;
  const render = () => {
    const { m, enc, s, yt } = last; const auc = ML.auc(s, yt), ap = ML.ap(s, yt), base = yt.reduce((a, b) => a + b, 0) / yt.length;
    const ord = s.map((v, i) => i).sort((a, b) => s[b] - s[a]); const k = Math.max(1, Math.round((cap / 100) * s.length)); const tk = ord[k - 1]; const t = s[tk];
    const cm = ML.confusion(s, yt, t); const acc05 = ML.confusion(s, yt, 0.5).accuracy;
    const lift = ML.lift(s, yt); const coefs = enc.names.map((n, i) => [n, m.w[i]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 10); const mx = Math.max(...coefs.map((c) => Math.abs(c[1])), 0.01);
    const leaky = [...sel].some((f) => (o.feats.find((x) => x[0] === f) || [])[2] === "leak");
    $("#cwr", box).innerHTML = (auc > 0.97 ? '<div class="msg bad"><b>Too good to be true.</b> ROC AUC ' + auc.toFixed(3) + ". Check whether a feature is only known after the outcome.</div>" : "") +
      '<div class="stats">' + [["ROC AUC", auc.toFixed(3)], ["PR AUC", ap.toFixed(3)], ["base rate", (base * 100).toFixed(1) + "%"], ["accuracy @0.5", (acc05 * 100).toFixed(1) + "%"]].map(([a, b]) => '<div class="stat"><b>' + b + "</b><small>" + a + "</small></div>").join("") + "</div>" +
      FG.slider("cwcap", o.capLabel || "Act on the top % of scores", 1, 40, 1, cap, (v) => v + "%") + '<p class="small">Top ' + cap + "% = " + k.toLocaleString() + " " + (o.unit || "rows") + ": precision <b>" + (cm.precision * 100).toFixed(1) + "%</b>, recall <b>" + (cm.recall * 100).toFixed(1) + "%</b>, lift <b>" + (base ? (cm.precision / base).toFixed(1) : "–") + "×</b> over random.</p>" +
      '<div class="two"><div><b class="small">Lift by decile</b><div class="bars">' + lift.map((l) => '<div class="br"><span>D' + l.decile + '</span><span class="tr"><i class="g" style="width:' + Math.min(100, (l.rate / Math.max(...lift.map((q) => q.rate), 0.001)) * 100) + '%"></i></span><span class="val">' + (l.rate * 100).toFixed(0) + "%</span></div>").join("") + '</div></div><div><b class="small">Strongest coefficients (standardized; + raises risk)</b><div class="coefs">' + coefs.map(([n, w]) => '<div class="cf"><span class="mono">' + esc(n) + '</span><span class="cbar"><i class="' + (w > 0 ? "pos" : "neg") + '" style="width:' + (Math.abs(w) / mx) * 50 + "%;" + (w > 0 ? "left:50%" : "right:50%") + '"></i></span><span class="val">' + (w > 0 ? "+" : "") + w.toFixed(2) + "</span></div>").join("") + "</div></div></div>";
    FG.bindSlider($("#cwr", box), "cwcap", (v) => v + "%", (v) => { cap = v; render(); });
    if (!leaky && auc >= (o.goalAuc || 0.7)) api.done(o.doneMsg || "A clean model with ROC AUC " + auc.toFixed(2) + ".");
    else if (leaky) api.note("You included a column that only exists after the outcome. Remove it and retrain.");
    else api.note("ROC AUC " + auc.toFixed(2) + ". Add more informative features to pass " + (o.goalAuc || 0.7) + ".");
  };
  $("#cwtrain", box).addEventListener("click", () => {
    if (!sel.size) { $("#cwr", box).innerHTML = '<div class="msg bad">Pick at least one feature.</div>'; return; }
    $("#cwr", box).innerHTML = '<div class="msg info">Training…</div>';
    setTimeout(() => {
      const feats = [...sel]; const schema = Object.fromEntries(o.feats.map(([f, k]) => [f, k]));
      const trR = sp.train.map((i) => rows[i]), teR = sp.test.map((i) => rows[i]);
      const enc = ML.encoder(trR, feats, schema); const m = ML.logreg(enc.X(trR), sp.train.map((i) => y[i]), { posWeight: pw, iters: 250 });
      last = { m, enc, s: enc.X(teR).map(m.predict), yt: sp.test.map((i) => y[i]) }; render();
    }, 20);
  });
};
W.regression = (o) => (box, api) => {
  box.classList.add("free");
  const rows = T(o.table); const sp = ML.split(rows.length, 0.3, 3); const sel = new Set(o.start || []);
  box.innerHTML = '<div class="cw"><div class="cwl"><b class="small">Features</b><div class="feats">' + o.feats.map(([f, kind, note]) => '<label class="feat"><input type="checkbox" value="' + f + '"' + (sel.has(f) ? " checked" : "") + '><span class="mono">' + esc(f) + "</span>" + (kind === "cat" ? '<span class="pill">cat</span>' : "") + "</label>").join("") + '</div><button class="btn pri" id="rwtrain">Train linear regression</button></div><div class="cwr" id="rwr"><div class="msg info">Pick features and train. Scored on a 30% holdout.</div></div></div>';
  $(".feats", box).addEventListener("change", (e) => { e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); });
  $("#rwtrain", box).addEventListener("click", () => {
    if (!sel.size) return;
    const feats = [...sel], schema = Object.fromEntries(o.feats.map(([f, k]) => [f, k])); const trR = sp.train.map((i) => rows[i]), teR = sp.test.map((i) => rows[i]);
    const enc = ML.encoder(trR, feats, schema); const m = ML.linreg(enc.X(trR), trR.map((r) => r[o.target]), 1e-4);
    const p = enc.X(teR).map(m.predict), yt = teR.map((r) => r[o.target]); const res = yt.map((v, i) => v - p[i]);
    const base = ML.mae(yt.map(() => trR.reduce((a, r) => a + r[o.target], 0) / trR.length), yt);
    const mae = ML.mae(p, yt), r2v = ML.r2(p, yt), q80 = ML.quantile(res, 0.8);
    const coefs = enc.names.map((n, i) => { const s = enc.spec.find((x) => x.f === n || n.startsWith(x.f + " = ")); return [n, s && s.kind === "num" ? m.w[i] / s.sd : m.w[i], s && s.kind === "num" ? "per unit" : "vs " + (s ? s.base : "")]; }).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const leaky = feats.some((f) => (o.feats.find((x) => x[0] === f) || [])[2] === "leak");
    $("#rwr", box).innerHTML = (r2v > 0.95 ? '<div class="msg bad"><b>Suspiciously accurate.</b> Is any feature only recorded after the install is done?</div>' : "") + '<div class="stats">' + [["R²", r2v.toFixed(3)], ["MAE (" + o.unit + ")", mae.toFixed(2)], ["baseline MAE", base.toFixed(2)], ["80th pct residual", "+" + q80.toFixed(1)]].map(([a, b]) => '<div class="stat"><b>' + b + "</b><small>" + a + "</small></div>").join("") + '</div><div class="two"><div class="vstage" id="rwplot" style="height:240px;position:relative;border:1px solid var(--line);border-radius:10px"></div><div><b class="small">Effect of each feature (' + esc(o.unit) + ')</b>' + FG.tableMini(["feature", "effect", "scale"], coefs.slice(0, 9).map(([n, w, s]) => [n, (w > 0 ? "+" : "") + w.toFixed(3), s])) + "</div></div>";
    FG.svgIn($("#rwplot", box), (Wd, H, P) => { const mx = Math.max(...yt, ...p) * 1.05; const X = (v) => 34 + (v / mx) * (Wd - 44), Y = (v) => H - 26 - (v / mx) * (H - 36); let s = '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(mx) + '" y2="' + Y(mx) + '" stroke="' + P.line + '" stroke-dasharray="5 4"/>'; p.slice(0, 450).forEach((v, i) => (s += '<circle cx="' + X(v) + '" cy="' + Y(yt[i]) + '" r="2.6" fill="' + P.navy + '" opacity=".55"/>')); return s + '<text x="34" y="' + (H - 6) + '" font-size="11" fill="' + P.muted + '">predicted → (dashed = perfect)</text><text x="38" y="14" font-size="11" fill="' + P.muted + '">actual ↑</text>'; });
    if (!leaky && r2v >= (o.goalR2 || 0.6)) api.done(o.doneMsg || "R² " + r2v.toFixed(2) + " on the holdout.");
    else if (leaky) api.note("One feature is recorded during or after the install. It won't exist when you quote a date. Remove it.");
    else api.note("R² " + r2v.toFixed(2) + ". Add the drivers of install time to pass " + (o.goalR2 || 0.6) + ".");
  });
};
W.forecast = () => (box, api) => {
  box.classList.add("free");
  const rows = T("case_connects"); let market = "Springs", method = "snaive";
  box.innerHTML = '<div class="row">' + ["Springs", "Boise", "Raleigh"].map((m) => '<button class="btn sm' + (m === market ? " pri" : "") + '" data-m="' + m + '">' + m + "</button>").join("") + '</div><div class="seg" id="fm" style="margin:10px 0">' + [["snaive", "Seasonal naive (same week last year)"], ["ma", "4-week moving average"], ["reg", "Trend + seasonality + spend regression"]].map(([v, l]) => '<button data-v="' + v + '" class="' + (v === method ? "on" : "") + '">' + l + "</button>").join("") + '</div><div class="vstage" id="fplot" style="height:260px"></div><div id="fstats"></div>';
  let pic;
  const calc = () => {
    const S = rows.filter((r) => r.market === market); const n = S.length, H = 26, cut = n - H; const y = S.map((r) => r.connects);
    let f = [];
    if (method === "snaive") f = S.slice(cut).map((_, i) => y[cut + i - 52]);
    else if (method === "ma") { const lvl = y.slice(cut - 4, cut).reduce((a, b) => a + b, 0) / 4; f = Array(H).fill(lvl); }
    else { const X = (r, i) => [i, Math.sin((2 * Math.PI * (r.week_of_year - 1)) / 52), Math.cos((2 * Math.PI * (r.week_of_year - 1)) / 52), Math.sin((4 * Math.PI * (r.week_of_year - 1)) / 52), Math.cos((4 * Math.PI * (r.week_of_year - 1)) / 52), r.holiday_week, r.marketing_spend / 1000]; const m = ML.linreg(S.slice(0, cut).map(X), y.slice(0, cut), 1e-6); f = S.slice(cut).map((r, i) => m.predict(X(r, cut + i))); }
    const act = y.slice(cut); const mae = ML.mae(f, act), wape = act.reduce((s, v, i) => s + Math.abs(v - f[i]), 0) / act.reduce((a, b) => a + b, 0); const sn = S.slice(cut).map((_, i) => y[cut + i - 52]); const snMae = ML.mae(sn, act);
    return { S, y, cut, f, mae, wape, mase: mae / snMae };
  };
  const draw = () => {
    const c = calc(); if (!pic) pic = FG.svgIn($("#fplot", box), () => "");
    pic.svg.innerHTML = ""; const Wd = $("#fplot", box).clientWidth, H = 260; pic.svg.setAttribute("viewBox", "0 0 " + Wd + " " + H);
    const P = FG.pal(); const mx = Math.max(...c.y, ...c.f) * 1.08; const X = (i) => 30 + (i / (c.y.length - 1)) * (Wd - 40), Y = (v) => H - 24 - (v / mx) * (H - 36);
    let s = '<rect x="' + X(c.cut) + '" y="6" width="' + (X(c.y.length - 1) - X(c.cut)) + '" height="' + (H - 30) + '" fill="#c9a227" opacity=".1"/>';
    s += '<path d="' + c.y.map((v, i) => (i ? "L" : "M") + X(i) + " " + Y(v)).join("") + '" fill="none" stroke="' + P.navy + '" stroke-width="1.6"/>';
    s += '<path d="' + c.f.map((v, i) => (i ? "L" : "M") + X(c.cut + i) + " " + Y(v)).join("") + '" fill="none" stroke="#c9a227" stroke-width="3"/>';
    s += '<text x="' + (X(c.cut) + 6) + '" y="20" font-size="11" fill="' + P.muted + '">26-week backtest</text><text x="30" y="' + (H - 6) + '" font-size="11" fill="' + P.muted + '">2023 → 2025, weekly connects (navy actual, gold forecast)</text>';
    pic.svg.innerHTML = s;
    $("#fstats", box).innerHTML = '<div class="stats">' + [["MAE (connects/wk)", c.mae.toFixed(1)], ["WAPE", (c.wape * 100).toFixed(1) + "%"], ["MASE vs seasonal naive", c.mase.toFixed(2)]].map(([a, b]) => '<div class="stat"><b>' + b + "</b><small>" + a + "</small></div>").join("") + "</div>";
    if (method === "reg" && c.mase < 0.95) api.done("The regression beats seasonal naive (MASE " + c.mase.toFixed(2) + ") because it uses trend, smooth seasonality, holidays and planned spend.");
    else api.note(method === "snaive" ? "Seasonal naive is the baseline: MASE is 1.00 by definition." : method === "ma" ? "A moving average ignores seasonality, so it lags the spring ramp." : "");
  };
  box.addEventListener("click", (e) => { const m = e.target.closest("[data-m]"); if (m) { market = m.dataset.m; $$("[data-m]", box).forEach((b) => b.classList.toggle("pri", b === m)); draw(); } const v = e.target.closest("#fm button"); if (v) { method = v.dataset.v; $$("#fm button", box).forEach((b) => b.classList.toggle("on", b === v)); draw(); } });
  setTimeout(draw, 30);
};
W.cluster = () => (box, api) => {
  box.classList.add("free");
  const rows = T("case_usage"); const F = ["avg_daily_gb", "peak_share", "upload_ratio", "devices", "daytime_share", "tenure_m", "plan_mbps"];
  const sel = new Set(["avg_daily_gb", "peak_share", "upload_ratio", "devices", "daytime_share"]); let k = 4, scale = true, ax = ["avg_daily_gb", "upload_ratio"];
  const COL = ["#1f3864", "#c9a227", "#4a6278", "#9b2c2c", "#5b8c5a", "#8f7fc4", "#d0773a"];
  box.innerHTML = '<div class="cw"><div class="cwl"><b class="small">Features</b><div class="feats">' + F.map((f) => '<label class="feat"><input type="checkbox" value="' + f + '"' + (sel.has(f) ? " checked" : "") + '><span class="mono">' + f + "</span></label>").join("") + "</div>" + FG.slider("ck", "k", 2, 7, 1, k) + '<label class="feat"><input type="checkbox" id="cscale" checked><span>Standardize features</span></label><button class="btn pri" id="crun">Run k-means</button></div><div class="cwr" id="cres"></div></div>';
  $(".feats", box).addEventListener("change", (e) => { e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); });
  FG.bindSlider(box, "ck", (v) => v, (v) => (k = v));
  $("#cscale", box).addEventListener("change", (e) => (scale = e.target.checked));
  const run = () => {
    const fs = [...sel]; if (fs.length < 2) return;
    const raw = rows.map((r) => fs.map((f) => r[f])); const mu = fs.map((_, j) => raw.reduce((a, x) => a + x[j], 0) / raw.length), sd = fs.map((_, j) => Math.sqrt(raw.reduce((a, x) => a + (x[j] - mu[j]) ** 2, 0) / raw.length) || 1);
    const X = scale ? raw.map((x) => x.map((v, j) => (v - mu[j]) / sd[j])) : raw; const km = ML.kmeans(X, k, 5);
    const prof = Array.from({ length: k }, (_, c) => { const m = rows.filter((_, i) => km.labels[i] === c); return [c, m.length, ...F.map((f) => m.reduce((a, r) => a + r[f], 0) / (m.length || 1))]; });
    const res = $("#cres", box);
    res.innerHTML = '<div class="row small"><span>Plot:</span><select id="cax">' + F.map((f) => "<option" + (f === ax[0] ? " selected" : "") + ">" + f + "</option>").join("") + '</select><span>vs</span><select id="cay">' + F.map((f) => "<option" + (f === ax[1] ? " selected" : "") + ">" + f + "</option>").join("") + '</select></div><div class="vstage" id="cplot" style="height:240px;position:relative"></div><b class="small">Segment profiles (means)</b>' + FG.tableMini(["seg", "n", ...F], prof.map((p) => [p[0] + 1, p[1], ...p.slice(2).map((v) => FG.fmt(v, 2))]), { cls: "prof" });
    const plot = () => { const box2 = $("#cplot", res); box2.innerHTML = ""; FG.svgIn(box2, (Wd, H, P) => { const xs = rows.map((r) => r[ax[0]]), ys = rows.map((r) => r[ax[1]]); const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const X = (v) => 30 + ((v - x0) / (x1 - x0 || 1)) * (Wd - 40), Y = (v) => H - 22 - ((v - y0) / (y1 - y0 || 1)) * (H - 32); return rows.slice(0, 900).map((r, i) => '<circle cx="' + X(r[ax[0]]) + '" cy="' + Y(r[ax[1]]) + '" r="2.8" fill="' + COL[km.labels[i]] + '" opacity=".7"/>').join("") + '<text x="30" y="' + (H - 6) + '" font-size="11" fill="' + P.muted + '">' + ax[0] + " → · " + ax[1] + " ↑</text>"; }); };
    $("#cax", res).addEventListener("change", (e) => { ax[0] = e.target.value; plot(); }); $("#cay", res).addEventListener("change", (e) => { ax[1] = e.target.value; plot(); });
    plot();
    if (!scale) api.note("Without scaling, the feature with the biggest numbers (plan_mbps or avg_daily_gb) dominates the distance. Compare the profiles with scaling on.");
    else if (k === 4 && !sel.has("plan_mbps") && !sel.has("tenure_m")) api.done("Four distinct behaviour segments appear: heavy evening streamers, daytime remote workers with high upload, light users, and high-upload multi-device creators.");
    else api.note("Try k = 4 on the five behaviour features (leave tenure and plan out: they describe the account, not the behaviour).");
  };
  $("#crun", box).addEventListener("click", run);
};
W.anomaly = () => (box, api) => {
  box.classList.add("free");
  const rows = T("case_telemetry"); const y = rows.map((r) => r.latency_ms), lab = rows.map((r) => r.incident);
  let method = "static", k = 3;
  box.innerHTML = '<div class="seg" id="am">' + [["static", "Fixed threshold (ms)"], ["z", "Global z-score"], ["mad", "Rolling median ± k·MAD"]].map(([v, l]) => '<button data-v="' + v + '" class="' + (v === method ? "on" : "") + '">' + l + "</button>").join("") + '</div><div id="aslider" style="margin:10px 0"></div><div class="vstage" id="aplot" style="height:240px"></div><div id="astats"></div>';
  const flags = () => {
    if (method === "static") return y.map((v) => v >= k);
    if (method === "z") { const mu = y.reduce((a, b) => a + b, 0) / y.length, sd = Math.sqrt(y.reduce((a, b) => a + (b - mu) ** 2, 0) / y.length); return y.map((v) => (v - mu) / sd >= k); }
    return y.map((v, i) => { const w = y.slice(Math.max(0, i - 36), i).sort((a, b) => a - b); if (w.length < 12) return false; const med = w[Math.floor(w.length / 2)]; const mad = [...w.map((x) => Math.abs(x - med))].sort((a, b) => a - b)[Math.floor(w.length / 2)] || 0.5; return v > med + k * 1.4826 * mad; });
  };
  const sliderFor = () => { $("#aslider", box).innerHTML = method === "static" ? FG.slider("ak", "Alert when latency ≥", 15, 70, 0.5, (k = 30), (v) => v + " ms") : FG.slider("ak", "k (sensitivity)", 1, 8, 0.1, (k = method === "z" ? 3 : 4), (v) => v.toFixed(1)); FG.bindSlider(box, "ak", (v) => (method === "static" ? v + " ms" : v.toFixed(1)), (v) => { k = v; draw(); }); };
  let pic;
  const draw = () => {
    const f = flags(); const P = FG.pal(); const box2 = $("#aplot", box); if (!pic) pic = FG.svgIn(box2, () => "");
    const Wd = box2.clientWidth, H = 240; pic.svg.setAttribute("viewBox", "0 0 " + Wd + " " + H); const mx = Math.max(...y) * 1.05; const X = (i) => 26 + (i / (y.length - 1)) * (Wd - 34), Y = (v) => H - 22 - (v / mx) * (H - 30);
    let s = ""; let a = -1; lab.forEach((v, i) => { if (v && a < 0) a = i; if ((!v || i === lab.length - 1) && a >= 0) { s += '<rect x="' + X(a) + '" y="4" width="' + Math.max(2, X(i) - X(a)) + '" height="' + (H - 26) + '" fill="' + P.red + '" opacity=".12"/>'; a = -1; } });
    s += '<path d="' + y.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("") + '" fill="none" stroke="' + P.navy + '" stroke-width="1"/>';
    f.forEach((v, i) => { if (v) s += '<circle cx="' + X(i) + '" cy="' + Y(y[i]) + '" r="2.6" fill="#c9a227"/>'; });
    pic.svg.innerHTML = s + '<text x="28" y="' + (H - 6) + '" font-size="11" fill="' + P.muted + '">7 days of 5-minute latency · red bands = real incidents · gold = alerts</text>';
    const ev = []; let st = -1; lab.forEach((v, i) => { if (v && st < 0) st = i; if (!v && st >= 0) { ev.push([st, i - 1]); st = -1; } });
    const caught = ev.filter(([s0, e0]) => f.slice(s0, e0 + 1).some(Boolean)).length; const falseA = f.filter((v, i) => v && !lab[i]).length; const tp = f.filter((v, i) => v && lab[i]).length;
    $("#astats", box).innerHTML = '<div class="stats">' + [["incidents caught", caught + " of " + ev.length], ["false alerts / day", (falseA / 7).toFixed(1)], ["alert precision", (tp / (f.filter(Boolean).length || 1) * 100).toFixed(0) + "%"]].map(([a, b]) => '<div class="stat"><b>' + b + "</b><small>" + a + "</small></div>").join("") + "</div>";
    if (caught === ev.length && falseA / 7 <= 2) api.done("All " + ev.length + " incidents caught with at most two false alerts a day. The level shift is the hard one: a fixed threshold misses it or floods you with daytime alerts.");
    else api.note(caught < ev.length ? "Missing " + (ev.length - caught) + " incident(s). The overnight level shift on day 5 is subtle." : "Too noisy: " + (falseA / 7).toFixed(1) + " false alerts a day. On-call engineers will mute it.");
  };
  box.addEventListener("click", (e) => { const b = e.target.closest("#am button"); if (!b) return; method = b.dataset.v; $$("#am button", box).forEach((x) => x.classList.toggle("on", x === b)); sliderFor(); draw(); });
  sliderFor(); setTimeout(draw, 30);
};
W.abtest = () => (box, api) => {
  box.classList.add("free");
  const rows = T("case_offer_test"); let view = "overall";
  box.innerHTML = '<div class="seg" id="abv">' + [["overall", "Randomized: offer vs control"], ["segment", "By contract type"], ["naive", "Accepted vs didn't accept"]].map(([v, l]) => '<button data-v="' + v + '" class="' + (v === view ? "on" : "") + '">' + l + "</button>").join("") + '</div><div id="abr" style="margin-top:12px"></div>';
  const test = (a, b) => { const x1 = a.filter((r) => r.churned_90d).length, x2 = b.filter((r) => r.churned_90d).length; return ML.twoProp(x1, a.length, x2, b.length); };
  const row = (nm, a, b) => { const t = test(a, b); return [nm, a.length.toLocaleString(), (t.p1 * 100).toFixed(2) + "%", b.length.toLocaleString(), (t.p2 * 100).toFixed(2) + "%", (t.diff * 100 >= 0 ? "+" : "") + (t.diff * 100).toFixed(2) + " pts", "[" + (t.lo * 100).toFixed(2) + ", " + (t.hi * 100).toFixed(2) + "]", t.p < 0.001 ? "<0.001" : t.p.toFixed(3)]; };
  const draw = () => {
    const C = rows.filter((r) => r.test_group === "control"), O = rows.filter((r) => r.test_group === "offer"); let html = "";
    if (view === "overall") html = FG.tableMini(["comparison", "n control", "churn", "n offer", "churn", "difference", "95% CI", "p-value"], [row("All customers", C, O)]) + '<p class="small muted">Randomization makes the groups comparable, so the difference is the causal effect of sending the offer.</p>';
    if (view === "segment") html = FG.tableMini(["contract", "n control", "churn", "n offer", "churn", "difference", "95% CI", "p-value"], ["M2M", "12mo", "24mo"].map((c) => row(c, C.filter((r) => r.contract === c), O.filter((r) => r.contract === c)))) + '<p class="small muted">Segment cuts were planned before the test, which keeps this from being a fishing trip. Still, three comparisons means some chance of a false positive.</p>';
    if (view === "naive") html = FG.tableMini(["comparison", "n didn't accept", "churn", "n accepted", "churn", "difference", "95% CI", "p-value"], [row("Offer group only", O.filter((r) => !r.accepted_offer), O.filter((r) => r.accepted_offer))]) + '<p class="small muted">Looks like a huge effect. But who accepts? Customers who open emails, and they churn less anyway. This is selection bias, not the offer.</p>';
    $("#abr", box).innerHTML = html;
    if (view === "segment") api.done("The offer cuts month-to-month churn by about 2.6 points and shows no measurable effect for contract customers. Target the offer at month-to-month accounts.");
  };
  $("#abv", box).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; view = b.dataset.v; $$("#abv button", box).forEach((x) => x.classList.toggle("on", x === b)); draw(); });
  draw();
};
W.text = () => (box, api) => {
  box.classList.add("free");
  const rows = T("case_tickets_text"); const sp = ML.split(rows.length, 0.25, 9); const tr = sp.train.map((i) => rows[i]), te = sp.test.map((i) => rows[i]);
  const nb = ML.nbTrain(tr.map((r) => r.text), tr.map((r) => r.category)); const pred = te.map((r) => nb.predict(r.text)); const acc = pred.filter((p, i) => p === te[i].category).length / te.length;
  const cls = nb.classes.sort(); const cm = cls.map((a) => cls.map((b) => te.filter((r, i) => r.category === a && pred[i] === b).length));
  box.innerHTML = '<div class="stats"><div class="stat"><b>' + (acc * 100).toFixed(1) + '%</b><small>holdout accuracy</small></div><div class="stat"><b>' + (Math.max(...cls.map((c) => te.filter((r) => r.category === c).length)) / te.length * 100).toFixed(1) + '%</b><small>always guess the biggest class</small></div></div><div class="two" style="margin-top:12px"><div><b class="small">Confusion matrix (rows = actual)</b>' + FG.tableMini(["", ...cls], cm.map((r, i) => [cls[i], ...r])) + '</div><div><b class="small">Most telling words per category</b>' + FG.tableMini(["category", "top words"], cls.map((c) => [c, nb.top(c, 6).join(", ")])) + '</div></div><label style="display:block;margin-top:14px"><b class="small">Type a ticket and see the routing</b><input type="text" id="tt" value="my bill shows a fee i did not expect" style="width:100%"></label><div id="tout" class="vout"></div>';
  const go = () => { const s = $("#tt", box).value; const sc = nb.scores(s).sort((a, b) => b.s - a.s); const mx = sc[0].s; const ex = sc.map((x) => Math.exp(x.s - mx)); const tot = ex.reduce((a, b) => a + b, 0); $("#tout", box).innerHTML = "Routes to <b>" + esc(sc[0].c) + "</b> · " + sc.map((x, i) => esc(x.c) + " " + ((ex[i] / tot) * 100).toFixed(0) + "%").join(" · "); if (s.length > 12) api.done("Naive Bayes multiplies per-word likelihoods. Fast, cheap, and a strong baseline before embeddings or an LLM."); };
  $("#tt", box).addEventListener("input", go); go();
};

// ---------------- the cases ----------------
const CHURN_FEATS = [["tenure_m", "num"], ["contract", "cat"], ["plan", "cat"], ["monthly_price", "num"], ["autopay", "num"], ["tickets_90d", "num"], ["outage_min_90d", "num"], ["late_pay_12m", "num"], ["speed_tests_30d", "num"], ["promo_ends_60d", "num"], ["nps", "num"], ["region", "cat"], ["disconnect_reason", "cat", "leak"], ["final_bill_amt", "num", "leak"]];
const CASES = [
  { id: "churn", title: "Churn early warning", tag: "Classification", min: 12, tables: ["case_churn"], blurb: "You have 300 calls this month. Rank the accounts most likely to cancel using only facts the team knows today.", steps: [
    brief({ sit: "Monthly disconnects are up. The retention team has capacity for about **300 outbound calls a month** and currently calls whoever complained most recently.", ask: "The VP of Customer Experience wants a ranked call list every month, and wants to know which drivers are worth fixing upstream.", con: "Scores must use only data available on the snapshot date. The list must be explainable to call-center leads." }),
    { t: "mc", q: "What exactly is the model predicting?", choices: ["How many customers will churn next quarter", "For each active account on the snapshot date, the probability it disconnects in the next 60 days", "Why customers churn", "Each customer's lifetime value"], a: 1, why: "A per-account probability over a fixed horizon from a fixed moment is what turns into a ranked list. Totals are a forecasting problem; 'why' needs causal methods." },
    { t: "mc", q: "What is one row of the training table?", choices: ["One ticket", "One account at one snapshot date", "One region per month", "One phone call"], a: 1, why: "Account × snapshot grain lets you build many training examples from history, each with features before the snapshot and a label after it." },
    dataStep("case_churn", [["acct_id", "account number"], ["contract / plan / monthly_price", "account terms at snapshot"], ["tenure_m", "months since activation"], ["autopay", "1 if on autopay"], ["tickets_90d, outage_min_90d", "support tickets and outage minutes in the 90 days before snapshot"], ["late_pay_12m", "late payments in the past year"], ["speed_tests_30d", "self-run speed tests, last 30 days"], ["promo_ends_60d", "1 if a promo price expires in the next 60 days (known in advance)"], ["nps", "latest survey score, often missing"], ["disconnect_reason, final_bill_amt", "recorded when the account disconnects"], ["churn_60d", "1 if disconnected within 60 days of snapshot"]]),
    { t: "triage", q: "Classify each column for this model.", cols: [
      { name: "acct_id", desc: "account number", ans: "id", why: "Identifiers carry no generalizable signal." },
      { name: "tickets_90d", desc: "tickets before snapshot", ans: "feature", why: "Known at prediction time, and a strong driver." },
      { name: "promo_ends_60d", desc: "promo expires soon", ans: "feature", why: "The end date is scheduled, so it's known in advance. Not leakage." },
      { name: "disconnect_reason", desc: "filled on disconnect", ans: "leak", why: "Exists only because the customer left." },
      { name: "final_bill_amt", desc: "last invoice after disconnect", ans: "leak", why: "Post-outcome data." },
      { name: "churn_60d", desc: "disconnected within 60 days", ans: "target", why: "The label." },
    ] },
    { t: "mc", q: "Best first model?", choices: ["Deep neural network", "Regularized logistic regression, then gradient boosting", "K-means", "ARIMA"], a: 1, why: "Logistic regression gives an explainable baseline and calibrated probabilities; boosting usually adds accuracy on tabular data." },
    { t: "mc", q: "Churn is about 14%. Which metric matches the decision?", choices: ["Accuracy", "Precision and lift in the top 300 (top ~10%)", "R²", "MAPE"], a: 1, why: "The team acts on the top of the list, so measure how many of those calls reach real churners." },
    { t: "task", h: "Build the model", viz: W.classifier({ table: "case_churn", target: "churn_60d", feats: CHURN_FEATS, start: ["tenure_m", "contract"], goalAuc: 0.82, unit: "accounts", capDefault: 10, doneMsg: "A clean model ranks churners well. Try adding a leaky column to see what leakage looks like." }), q: "Pick features, train, and get a **clean** model to ROC AUC ≥ 0.82. Then try adding `final_bill_amt` and see what happens.", why: "Good features, no leakage." },
    { t: "mc", q: "The `autopay` coefficient is negative. What can you tell the VP?", choices: ["Autopay causes customers to stay, so force it", "Autopay customers churn less, holding other features constant; test an autopay incentive before claiming it causes retention", "Autopay doesn't matter", "Remove autopay"], a: 1, why: "Coefficients show association. Engaged customers choose autopay. An experiment tells you whether pushing it helps." },
    wrap({ rec: "Score active accounts monthly; send the top 300 by probability to retention, with the top 3 drivers per account. Fix the biggest upstream driver (repeat tickets and outages) with network ops.", say: "I framed it as 60-day churn per account from a monthly snapshot, built features strictly before the snapshot, excluded post-outcome fields like disconnect reason, used logistic regression as an explainable baseline, and measured precision and lift in the top 10% because that's the team's call capacity. Top decile lift was about 4×.", next: ["Try gradient boosting and compare top-decile lift", "Hold out a random 10% of the call list as a control to measure saved customers", "Monitor score drift monthly (PSI)"], sql: "SELECT contract,\n       COUNT(*) AS accts,\n       AVG(churn_60d) AS churn_rate,\n       AVG(tickets_90d) AS avg_tickets\nFROM case_churn\nGROUP BY contract\nORDER BY churn_rate DESC;", py: "df = case_churn.copy()\ndf.groupby('contract').agg(accts=('acct_id','size'), churn=('churn_60d','mean'))\npd.crosstab(pd.cut(df.tickets_90d, [-1,0,1,2,20]), df.churn_60d, normalize='index')" }),
  ] },
  { id: "installs", title: "Install date quoting", tag: "Regression", min: 10, tables: ["case_installs"], blurb: "A single promised date keeps disappointing customers. Use past jobs to quote a date crews can meet about 80% of the time.", steps: [
    brief({ sit: "Sales quotes every customer '7 to 10 days' for installation. Actual times range from 3 to 40 days, and missed dates drive cancellations.", ask: "Field Operations wants a predicted install time per order and a quote they can hit **80% of the time**.", con: "The quote is made when the order is placed, before a technician is assigned." }),
    { t: "mc", q: "What's the target?", choices: ["Whether an install is late", "Days from order to completed install", "Number of technicians needed", "Customer satisfaction"], a: 1, why: "A continuous duration makes it a regression problem. 'Late' depends on the quote you haven't set yet." },
    { t: "mc", q: "When is the prediction made?", choices: ["After the install", "At order time", "When the tech arrives", "End of month"], a: 1, why: "Only features known at order time can be used." },
    dataStep("case_installs", [["install_id", "order id"], ["region, building_type", "SFH, MDU (apartments) or Business"], ["order_month, order_channel", "when and how ordered"], ["drop_length_ft", "cable distance from the street, from GIS"], ["needs_permit", "1 if a municipal permit is required"], ["crew_backlog", "open jobs for the area's crews at order time"], ["weather_days_lost", "forecast bad-weather days in the next 2 weeks"], ["tech_hours_logged", "hours the technician logged on the job"], ["days_to_install", "target"]]),
    { t: "triage", q: "Classify each column.", cols: [
      { name: "drop_length_ft", desc: "from GIS at order time", ans: "feature", why: "Known up front, longer drops take longer." },
      { name: "crew_backlog", desc: "open jobs at order time", ans: "feature", why: "Captures capacity." },
      { name: "tech_hours_logged", desc: "logged during the job", ans: "leak", why: "Recorded during the install itself." },
      { name: "install_id", desc: "order id", ans: "id", why: "No signal." },
      { name: "days_to_install", desc: "order to completion", ans: "target", why: "The label." },
    ] },
    { t: "mc", q: "You need a date you'll hit 80% of the time. Best approach?", choices: ["Quote the predicted mean", "Quote prediction + the 80th percentile of past residuals, or train quantile regression at 0.8", "Always quote 40 days", "Use classification"], a: 1, why: "The mean is hit about half the time. A P80 quote adds a buffer sized from the error distribution." },
    { t: "task", h: "Fit the model", viz: W.regression({ table: "case_installs", target: "days_to_install", unit: "days", feats: [["drop_length_ft", "num"], ["needs_permit", "num"], ["crew_backlog", "num"], ["building_type", "cat"], ["weather_days_lost", "num"], ["order_month", "num"], ["order_channel", "cat"], ["region", "cat"], ["tech_hours_logged", "num", "leak"]], start: ["drop_length_ft"], goalR2: 0.6 }), q: "Reach R² ≥ 0.6 on the holdout without leakage. Read the 80th percentile residual: that's your quote buffer.", why: "Strong order-time drivers." },
    { t: "mc", q: "Order month is entered as a number 1 to 12. What's the problem?", choices: ["None", "It assumes a straight line from January to December, but the winter effect wraps around", "Too many categories", "It leaks"], a: 1, why: "December and January are adjacent. Use a winter flag, month as a category, or sine/cosine encoding." },
    wrap({ rec: "Quote = model prediction + the 80th percentile residual. Re-quote automatically if a permit is required or backlog jumps. Track the hit rate weekly.", say: "It's a regression on order-time features: drop length, permits, crew backlog, building type and weather. I excluded technician hours because they're recorded during the job. Since the business wants a date it can hit 80% of the time, I quoted the point prediction plus the 80th percentile residual, and I'd validate the hit rate on recent months.", next: ["Train quantile regression or LightGBM with a quantile loss", "Log-transform the target: install times are right-skewed", "Break out residuals by region to find process issues"], sql: "SELECT building_type, needs_permit,\n       COUNT(*) AS n,\n       AVG(days_to_install) AS avg_days\nFROM case_installs\nGROUP BY building_type, needs_permit\nORDER BY avg_days DESC;", py: "df = case_installs\ndf.groupby('building_type').days_to_install.describe(percentiles=[.5, .8, .9])" }),
  ] },
  { id: "forecast", title: "Weekly connects forecast", tag: "Time series", min: 9, tables: ["case_connects"], blurb: "It takes months to hire and train a crew. Forecast 26 weeks of new connections and compare your plan with last year’s seasonal pattern.", steps: [
    brief({ sit: "Install crews are hired and trained months ahead. Last year two markets were short-staffed in spring and overstaffed in winter.", ask: "Workforce planning wants weekly new-connect forecasts per market for the next 26 weeks.", con: "Marketing spend is planned in advance and can be used. Holidays are known." }),
    { t: "mc", q: "Which problem type is this?", choices: ["Classification", "Time-series forecasting", "Clustering", "Survival analysis"], a: 1, why: "Ordered weekly values with trend and seasonality." },
    { t: "mc", q: "How should you validate?", choices: ["Random 80/20 split of weeks", "Backtest: train on earlier weeks, test on the last 26", "Cross-validate across markets", "No validation"], a: 1, why: "Never train on the future." },
    dataStep("case_connects", [["market", "Springs, Boise or Raleigh"], ["week_start", "Monday of the week"], ["week_of_year", "1 to 52"], ["holiday_week", "1 for major holiday weeks"], ["marketing_spend", "planned spend, USD"], ["connects", "new installations completed (target)"]]),
    { t: "mc", q: "Which baseline must every model beat?", choices: ["Zero", "Seasonal naive: same week last year", "The overall mean", "ARIMA"], a: 1, why: "With strong yearly seasonality, last year's same week is a tough benchmark." },
    { t: "task", h: "Backtest three methods", viz: W.forecast(), q: "Compare methods on each market. Find one that beats seasonal naive (MASE below 0.95).", why: "Trend + seasonality + known drivers." },
    { t: "mc", q: "MASE is 0.80. What does that mean?", choices: ["80% accurate", "Errors are 20% smaller than the seasonal naive baseline", "MAPE is 80%", "The model is worse than naive"], a: 1, why: "MASE scales your error by the baseline's error." },
    wrap({ rec: "Use the regression with trend, Fourier seasonality, holidays and planned spend. Present it as a range (prediction intervals), refresh weekly, and keep seasonal naive as a guardrail.", say: "I backtested on the last 26 weeks per market and compared against seasonal naive, measuring MAE and MASE. A regression with trend, sine/cosine seasonality, holiday flags and planned marketing spend beat naive by about 20%. I'd report intervals and refit weekly.", next: ["Try ETS or SARIMA per market and compare", "Train one global LightGBM across markets with lag features", "Add prediction intervals from backtest residuals"], sql: "SELECT market,\n       week_of_year,\n       AVG(connects) AS avg_connects\nFROM case_connects\nGROUP BY market, week_of_year\nORDER BY market, week_of_year;", py: "s = case_connects[case_connects.market == 'Springs'].set_index('week_start').connects\ns.rolling(4).mean().tail(10)" }),
  ] },
  { id: "segments", title: "Customer usage segments", tag: "Clustering", min: 8, tables: ["case_usage"], blurb: "Nobody has labeled the different types of customers. Group them by how they use the service and explain what each group needs.", steps: [
    brief({ sit: "Product is designing new plan tiers and marketing wants personas. There are no labels: nobody has tagged customers by type.", ask: "Product wants 3 to 6 segments that differ in how people use the internet, with a clear description of each.", con: "Segments must be explainable and stable enough to use in campaigns." }),
    { t: "mc", q: "Which family of methods?", choices: ["Supervised classification", "Unsupervised clustering", "Regression", "Forecasting"], a: 1, why: "No target column: you're finding structure." },
    dataStep("case_usage", [["cust_id", "customer"], ["avg_daily_gb", "average data per day"], ["peak_share", "share of usage from 7 to 11 pm"], ["upload_ratio", "upload as a share of total"], ["devices", "connected devices"], ["daytime_share", "share of usage 9 am to 5 pm weekdays"], ["tenure_m", "months as customer"], ["plan_mbps", "current plan speed"]]),
    { t: "mc", q: "Why standardize before k-means?", choices: ["Required by law", "avg_daily_gb and plan_mbps are on much bigger scales and would dominate distance", "It removes outliers", "It speeds it up"], a: 1, why: "Distance treats one unit the same everywhere; scaling makes features comparable." },
    { t: "task", h: "Find the segments", viz: W.cluster(), q: "Run k-means on the behaviour features with k = 4 and scaling on. Then turn scaling off and compare.", why: "Behaviour features, scaled." },
    { t: "mc", q: "One segment has high upload_ratio, high devices and medium evening use. Best name?", choices: ["Light users", "Creators and gamers", "Retirees", "Evening streamers"], a: 1, why: "Upload-heavy, many devices: content creators, gamers, smart-home heavy households." },
    wrap({ rec: "Four behaviour segments: evening streamers, daytime remote workers, light users, creators/gamers. Use them to shape tiers (an upload-heavy plan, a light plan) and target messaging. Re-run quarterly and check stability.", say: "There's no label, so I used k-means on standardized behaviour features, deliberately excluding plan and tenure so segments describe behaviour, not account terms. I picked k with the elbow and silhouette and then checked that each segment was distinct, sizeable and actionable.", next: ["Check silhouette scores for k = 3 to 6", "Try a Gaussian mixture for soft membership", "Profile segments by churn and ARPU"], sql: "SELECT plan_mbps,\n       COUNT(*) AS n,\n       AVG(avg_daily_gb) AS gb,\n       AVG(upload_ratio) AS upload\nFROM case_usage\nGROUP BY plan_mbps;", py: "from sklearn.preprocessing import StandardScaler\nfrom sklearn.cluster import KMeans\nX = StandardScaler().fit_transform(case_usage[['avg_daily_gb','peak_share','upload_ratio','devices','daytime_share']])\nlabels = KMeans(4, n_init=10, random_state=0).fit_predict(X)" }),
  ] },
  { id: "anomaly", title: "Network latency alerts", tag: "Anomaly detection", min: 8, tables: ["case_telemetry"], blurb: "The network slows down every evening. Decide when a delay is unusual enough to wake the on-call engineer.", steps: [
    brief({ sit: "An optical line terminal reports latency, packet loss and utilization every 5 minutes. The NOC currently alerts when latency passes a fixed number, which pages engineers every busy evening and misses slow degradations.", ask: "The NOC manager wants alerts that catch real incidents with at most about 2 false alerts a day.", con: "Labels are sparse: only a week with 4 confirmed incidents." }),
    { t: "mc", q: "Why not train a supervised classifier?", choices: ["Too slow", "Only 4 labelled incidents, and future incidents may look different", "Classifiers can't use time", "Telemetry is categorical"], a: 1, why: "With so few labels, model normal behaviour and flag departures from it." },
    dataStep("case_telemetry", [["ts", "5-minute timestamp"], ["latency_ms", "round-trip latency"], ["packet_loss_pct", "packet loss"], ["util_pct", "port utilization"], ["incident", "1 during confirmed incidents (for evaluation only)"]]),
    { t: "mc", q: "Latency rises every evening with traffic. What does that mean for a fixed threshold?", choices: ["Nothing", "A low threshold fires every evening; a high one misses smaller incidents", "It improves precision", "It only affects packet loss"], a: 1, why: "Normal varies with time of day. Compare each point with recent normal instead." },
    { t: "task", h: "Tune the detector", viz: W.anomaly(), q: "Catch **all 4 incidents** with **≤ 2 false alerts a day**.", why: "Adaptive baselines handle daily cycles." },
    { t: "mc", q: "Why use median and MAD instead of mean and standard deviation?", choices: ["Faster", "They aren't dragged around by the spikes you're trying to detect", "They're always smaller", "Required for time series"], a: 1, why: "Robust statistics keep the baseline stable during an incident." },
    wrap({ rec: "Rolling median ± k·MAD over the past 3 hours, k tuned on labelled weeks, plus a packet-loss rule. Require 2 consecutive points to cut flapping. Review alerts weekly and add labels.", say: "With only a handful of labelled incidents I used an unsupervised, robust baseline: a rolling median plus k times MAD, which adapts to the daily traffic cycle and isn't distorted by spikes. I tuned k to catch every labelled incident at under two false alerts a day, measured at the incident level.", next: ["Add packet loss and utilization as a multivariate score (Isolation Forest)", "Seasonal baseline: same time last week", "Suppress alerts during planned maintenance"], sql: "SELECT substr(ts, 1, 10) AS day,\n       MAX(latency_ms) AS max_latency,\n       SUM(incident) AS incident_points\nFROM case_telemetry\nGROUP BY day ORDER BY day;", py: "s = case_telemetry.latency_ms\nmed = s.rolling(36).median().shift(1)\nmad = (s - med).abs().rolling(36).median().shift(1)\nflags = s > med + 4 * 1.4826 * mad" }),
  ] },
  { id: "abtest", title: "Retention offer experiment", tag: "Causal / A/B test", min: 9, tables: ["case_offer_test"], blurb: "Customers who accepted a $10 discount stayed longer. Look at the original random assignment to find out whether sending the offer helped.", steps: [
    brief({ sit: "Marketing randomly sent half of 8,000 at-risk customers a $10-off retention offer. Ninety days later they report: 'customers who accepted churned 60% less!'", ask: "The CFO asks whether to roll the offer out to everyone. It costs $10 a month per accepter.", con: "Randomization was done properly at the customer level." }),
    { t: "mc", q: "Which comparison estimates the offer's effect?", choices: ["Accepted vs didn't accept", "Offer group vs control group, as randomized", "Before vs after", "Churners vs non-churners"], a: 1, why: "Only the randomized comparison removes selection: people who accept differ from people who don't." },
    dataStep("case_offer_test", [["cust_id", "customer"], ["test_group", "offer or control (random)"], ["contract", "contract type"], ["tenure_m", "months"], ["opened_email", "1 if opened the campaign email"], ["accepted_offer", "1 if accepted (offer group only)"], ["churned_90d", "outcome"]]),
    { t: "task", h: "Read the experiment", viz: W.abtest(), q: "Compare the three views, ending on **By contract type**.", why: "Randomized, then segmented." },
    { t: "mc", q: "Why is 'accepted vs didn't accept' misleading?", choices: ["Small sample", "Engaged customers both accept more and churn less: selection bias", "Wrong test", "It isn't"], a: 1, why: "The acceptors were already lower risk." },
    { t: "mc", q: "What should the CFO do?", choices: ["Roll out to everyone", "Target month-to-month customers, where it works, and keep a holdout to keep measuring", "Cancel it", "Only send to acceptors"], a: 1, why: "Spend where there's uplift; contract customers rarely churn anyway." },
    wrap({ rec: "Target the offer at month-to-month customers only. Keep a 10% random holdout. Compare savings (churn reduction × margin) with the cost of discounts given to customers who would have stayed.", say: "The headline 'acceptors churned 60% less' compares self-selected groups. The valid estimate is the randomized offer-vs-control difference, which was about 1.4 points overall and about 2.6 points for month-to-month, with nothing measurable for contract customers. So I'd target M2M and keep a holdout; next step is an uplift model to rank who's persuadable.", next: ["Compute ROI: saved margin vs discount cost", "Build an uplift (two-model or T-learner) model", "Check power for the contract segments"], sql: "SELECT test_group, contract,\n       COUNT(*) AS n,\n       AVG(churned_90d) AS churn_rate\nFROM case_offer_test\nGROUP BY test_group, contract\nORDER BY contract, test_group;", py: "case_offer_test.pivot_table(index='contract', columns='test_group', values='churned_90d', aggfunc='mean')" }),
  ] },
  { id: "routing", title: "Support ticket routing", tag: "NLP classification", min: 7, tables: ["case_tickets_text"], blurb: "Read an incoming support request and choose the right queue. When should a person step in to resolve an ambiguous message?", steps: [
    brief({ sit: "Agents triage every incoming ticket by hand into billing, outage, install or speed queues. Mis-routes add a day to resolution.", ask: "The support director wants automatic routing, with low-confidence tickets left for a human.", con: "Text is short and messy. Labels come from past human routing." }),
    { t: "mc", q: "Fastest strong baseline for short text classification?", choices: ["Train a transformer from scratch", "Bag-of-words / TF-IDF with Naive Bayes or logistic regression", "K-means on characters", "Regex only"], a: 1, why: "Simple word models are fast, cheap and surprisingly accurate. Then try embeddings or an LLM if needed." },
    dataStep("case_tickets_text", [["ticket_id", "ticket"], ["channel", "chat, email or phone transcript"], ["text", "customer's words"], ["category", "queue chosen by a human (target)"]]),
    { t: "task", h: "Train and try it", viz: W.text(), q: "Read the confusion matrix, then type your own ticket.", why: "Naive Bayes trained on 900 tickets." },
    { t: "mc", q: "Some tickets mention two issues. How should production routing handle low-confidence predictions?", choices: ["Route anyway", "Send to a human queue when the top probability is below a threshold", "Discard them", "Pick randomly"], a: 1, why: "A confidence threshold trades automation rate against mis-routes." },
    wrap({ rec: "Deploy Naive Bayes or logistic regression on TF-IDF as the router, auto-route when confidence ≥ 0.8, send the rest to humans, and retrain monthly from corrected routes.", say: "Short labelled text, four classes: I started with bag-of-words Naive Bayes as a baseline, evaluated with a confusion matrix since mis-routes between outage and speed cost more, and added a confidence threshold so ambiguous tickets go to people. Next I'd compare sentence embeddings with logistic regression.", next: ["Compare TF-IDF + logistic regression", "Try sentence embeddings", "Measure the automation rate at each confidence threshold"], sql: "SELECT category, channel, COUNT(*) AS n\nFROM case_tickets_text\nGROUP BY category, channel\nORDER BY category;", py: "from sklearn.feature_extraction.text import TfidfVectorizer\nfrom sklearn.linear_model import LogisticRegression\nX = TfidfVectorizer(ngram_range=(1,2), min_df=2).fit_transform(case_tickets_text.text)" }),
  ] },
  { id: "fraud", title: "Fraudulent sign-ups", tag: "Imbalanced classification", min: 9, tables: ["case_signups"], blurb: "Only 2% of sign-ups are fraudulent. Decide which 120 applications reviewers should check today and how to judge their list.", steps: [
    brief({ sit: "Fraud rings sign up with stolen cards, take equipment and vanish. About **2%** of sign-ups are fraud. A review team can manually check about **120 sign-ups a day** out of roughly 6,000.", ask: "The risk manager wants a score that fills the review queue with as much fraud as possible.", con: "Chargebacks only arrive weeks later." }),
    { t: "mc", q: "A model is 98% accurate. Is it good?", choices: ["Yes", "Not necessarily: predicting 'not fraud' for everyone is also about 98% accurate", "Only if AUC is 0.5", "Accuracy is the right metric here"], a: 1, why: "At a 2% base rate, accuracy is meaningless." },
    dataStep("case_signups", [["signup_id", "id"], ["email_age_days", "age of the email address"], ["same_ip_24h", "other sign-ups from the same IP in 24 h"], ["address_match", "service address vs billing address match score"], ["card_bin_risk", "risk score of the card's issuing bank range"], ["device_seen_before", "1 if device has a history"], ["form_seconds", "time spent filling the form"], ["signup_hour", "hour of day"], ["promo_code", "1 if a promo was used"], ["chargeback_amt", "chargebacks received weeks later"], ["is_fraud", "target"]]),
    { t: "triage", q: "Classify each column.", cols: [
      { name: "same_ip_24h", desc: "sign-ups from same IP", ans: "feature", why: "Known at sign-up." },
      { name: "chargeback_amt", desc: "arrives weeks later", ans: "leak", why: "Post-outcome." },
      { name: "signup_id", desc: "id", ans: "id", why: "No signal." },
      { name: "is_fraud", desc: "confirmed fraud", ans: "target", why: "The label." },
    ] },
    { t: "mc", q: "Which metric fits a 120-a-day review queue?", choices: ["Accuracy", "Precision in the top 2% of scores (and PR AUC)", "R²", "ROC AUC only"], a: 1, why: "120 of 6,000 is the top 2%. Precision there is how much fraud the reviewers see." },
    { t: "task", h: "Build the scorer", viz: W.classifier({ table: "case_signups", target: "is_fraud", feats: [["email_age_days", "num"], ["same_ip_24h", "num"], ["address_match", "num"], ["card_bin_risk", "num"], ["device_seen_before", "num"], ["form_seconds", "num"], ["signup_hour", "num"], ["promo_code", "num"], ["chargeback_amt", "num", "leak"]], start: ["promo_code"], goalAuc: 0.86, weights: true, unit: "sign-ups", capDefault: 2, capLabel: "Review the top % of scores", doneMsg: "Strong ranking from sign-up-time signals. Look at precision in the top 2%: that's what reviewers experience." }), q: "Train a clean scorer with ROC AUC ≥ 0.86. Set the review slider to 2% and read the precision.", why: "Velocity, identity and device signals." },
    { t: "mc", q: "Turning on class_weight = balanced mainly changes", choices: ["The ranking dramatically", "The probabilities (they're no longer calibrated), while ranking often stays similar", "The data", "Nothing"], a: 1, why: "Weights shift the decision boundary. If probabilities feed cost math, recalibrate." },
    wrap({ rec: "Score every sign-up in real time; send the top 120 a day to review; auto-block only above a very high threshold. Track precision@120 and fraud dollars caught, and retrain as fraud patterns shift.", say: "With a 2% base rate I ignored accuracy and optimized precision in the top 2%, matching review capacity, plus PR AUC. Features were all available at sign-up time: IP velocity, email age, address match, card risk, device history. Chargebacks were excluded as post-outcome. I'd expect drift as fraudsters adapt, so I'd monitor weekly.", next: ["Try gradient boosting with monotonic constraints", "Add graph features (shared devices and cards)", "Simulate review capacity changes"], sql: "SELECT same_ip_24h,\n       COUNT(*) AS n,\n       AVG(is_fraud) AS fraud_rate\nFROM case_signups\nGROUP BY same_ip_24h\nORDER BY same_ip_24h;", py: "df = case_signups\ndf.groupby(pd.qcut(df.email_age_days, 10, duplicates='drop')).is_fraud.mean()" }),
  ] },
];
FG.cases = CASES;
FG.renderCases = (el) => {
  const st = FG.S().cases || {};
  el.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>Case studies</h1><p>Take the analyst’s seat at a fictional internet provider. Read a team’s request, work out which records you can use and recommend a decision you can defend with the results.</p></div></div><div class="casegrid">' + CASES.map((c) => { const r = st[c.id]; return '<a class="case" href="#case-' + c.id + '"><span class="pill">' + esc(c.tag) + "</span><h3>" + esc(c.title) + "</h3><p>" + esc(c.blurb) + '</p><div class="small muted">' + c.steps.length + " steps · " + c.min + " min · <span class=\"mono\">" + c.tables.join(", ") + "</span></div>" + (r ? '<div class="small" style="color:var(--' + (r.done ? "green" : "golddk") + ')">' + (r.done ? "Finished" : "In progress: step " + (r.step + 1)) + "</div>" : "") + "</a>"; }).join("") + '</div><div class="note info" style="margin-top:24px"><p><span class="nl">Test data</span>Eight invented datasets (about 29,000 rows) are loaded as tables in the SQL workbench and as DataFrames in the Python workbench: ' + Object.keys(GEN).map((k) => "<code>" + k + "</code>").join(", ") + ".</p></div></div>";
};
FG.renderCase = (el, id) => {
  const k = CASES.findIndex((c) => c.id === id); const c = CASES[k]; if (!c) return FG.renderCases(el);
  FG.playSteps(el, { id: c.id, store: "cases", kicker: "Case study · " + c.tag, title: c.title, steps: c.steps, back: "#cases", backLabel: "All cases", next: CASES[k + 1] ? { href: "#case-" + CASES[k + 1].id, title: CASES[k + 1].title } : null, doneText: "You framed it, chose the variables, modelled it and wrote the recommendation.", context: "Case study: " + c.title + ". " + c.blurb });
};
}
