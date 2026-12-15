{
// =====================================================================
// Practice: quizzes, drills, flashcards, SQL and Python workbenches
// =====================================================================
const FG = window.FG;
const { esc, md, plain } = FG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const S = () => FG.S();

// ---------------- decks built from the guide's tables ----------------
let DECKS = [], CARDS = {};
const SKIP_HEAD = new Set(["", "#", "Rank", "Step", "Written order", "Level"]);
function buildDecks() {
  const C = FG.content(); DECKS = []; CARDS = {};
  C.parts.forEach((p) => p.sections.forEach((s) => {
    let ti = 0;
    s.blocks.forEach((b) => {
      if (b.t !== "table") return; ti++;
      if (!b.headers || b.rows.length < 3 || b.headers.length > 4 || SKIP_HEAD.has(plain(b.headers[0]))) return;
      const id = s.id + "-" + ti; const codes = new Set(b.code || []);
      const cards = [];
      b.rows.forEach((r) => {
        const front = plain([].concat(r[0]).join(" / "));
        if (!front || front.length > 140) return;
        const back = r.slice(1).map((c, i) => ({ h: plain(b.headers[i + 1]), v: [].concat(c).join("\n"), code: codes.has(i + 1) })).filter((x) => x.v.trim());
        if (!back.length) return;
        const cid = id + "-" + hash(front);
        const card = { id: cid, deck: id, front, frontCode: codes.has(0), back };
        CARDS[cid] = card; cards.push(cid);
      });
      if (cards.length >= 3) DECKS.push({ id, part: p.id, sec: s.id, name: s.title + (b.title ? " · " + plain(b.title) : ""), cards });
    });
  }));
}
const DAY = 86400000, INTERVAL = [0, 1, 3, 7, 16, 35];
function due(cid) { const r = S().cards[cid]; return r && r.due <= Date.now(); }
FG.cardStats = () => { const all = Object.values(S().cards); const boxes = [0, 0, 0, 0, 0]; all.forEach((r) => (boxes[Math.min(4, r.box - 1)] += 1)); return { total: all.length, boxes, due: Object.keys(S().cards).filter((k) => CARDS[k] && due(k)).length }; };
function grade(cid, g) {
  const st = S(); const r = st.cards[cid] || { box: 1, due: 0, seen: 0 };
  r.box = g === 0 ? 1 : Math.min(5, r.box + (g === 2 ? 2 : 1));
  r.due = Date.now() + (g === 0 ? 60000 : INTERVAL[r.box] * DAY); r.seen = Date.now();
  st.cards[cid] = r; FG.save();
}
function cardFaceHTML(c) {
  const deck = DECKS.find((d) => d.id === c.deck);
  const sec = FG.SEC[deck.sec];
  return '<div class="face front"><span class="deck">' + esc(deck.name) + '</span><div class="big' + (c.frontCode ? " mono" : "") + '">' + esc(c.front) + '</div><span class="hint">Tap to flip</span></div>' +
    '<div class="face back"><span class="deck">' + esc(sec.title) + '</span><div class="ans">' + c.back.map((b) => "<div><span class=\"small muted\">" + esc(b.h) + "</span><br>" + (b.code ? b.v.split("\n").map((v) => '<span class="k">' + esc(v) + "</span>").join(" ") : md(b.v)) + "</div>").join("") + "</div></div>";
}
function queue(deckIds, limitNew = 15) {
  const st = S(); const ids = deckIds ? DECKS.filter((d) => deckIds.includes(d.id)).flatMap((d) => d.cards) : Object.keys(st.cards).filter((k) => CARDS[k]);
  const dueC = ids.filter((k) => st.cards[k] && st.cards[k].due <= Date.now());
  const fresh = deckIds ? ids.filter((k) => !st.cards[k]).slice(0, limitNew) : [];
  return [...shuffle(dueC), ...fresh];
}
// Flashcard player used on Home and in the Flashcards mode
FG.cardWidget = (el, opt = {}) => {
  let q = opt.queue || queue(null);
  let label = "Due for review";
  if (!q.length && (opt.home || opt.starter)) { const starter = DECKS.filter((d) => ["vs-code-line-editing", "machine-learning-in-one-page", "sql-quick-cheats", "pandas-and-numpy-one-liners"].includes(d.sec)).map((d) => d.id); q = queue(starter, 12); label = "New cards"; }
  let i = 0, done = 0;
  const show = () => {
    if (i >= q.length) {
      el.innerHTML = '<div class="daily-head"><h2>' + (done ? "Session done" : "All caught up") + '</h2></div><div class="face front" style="position:relative;min-height:200px"><div class="big">' + (done ? done + " cards reviewed." : "Nothing is due right now.") + '</div><span class="hint">Cards come back on a schedule: 1, 3, 7, 16 and 35 days as you get them right.</span></div><a class="btn pri" href="#flashcards">Choose decks</a>';
      return;
    }
    const c = CARDS[q[i]];
    el.innerHTML = '<div class="daily-head"><h2>' + (opt.home ? "Today's cards" : "Flashcards") + '</h2><span class="pill">' + label + " · " + (i + 1) + " of " + q.length + '</span></div><button class="flash" id="fc" aria-label="Flip card"><div class="flash-in">' + cardFaceHTML(c) + '</div></button><div class="grade" id="gr" hidden><button class="g0" data-g="0">Again</button><button class="g1" data-g="1">Good</button><button class="g2" data-g="2">Easy</button></div><p class="small muted" id="grh" style="margin:0">Say the answer, flip, then grade yourself honestly.</p>';
    const fc = $("#fc", el);
    fc.addEventListener("click", () => { fc.classList.toggle("flip"); $("#gr", el).hidden = false; $("#grh", el).hidden = true; });
    $("#gr", el).addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; grade(c.id, +b.dataset.g); if (+b.dataset.g === 0) q.push(c.id); i++; done++; show(); });
  };
  show();
};

// ---------------- quiz ----------------
FG.quizCount = (sec) => (FG.quizBank || []).filter((q) => q.sec === sec).length;
function renderQuizSetup(el) {
  const preset = FG.quizPreset || {}; FG.quizPreset = null;
  if (preset.sec) return runQuiz(el, FG.quizBank.filter((q) => q.sec === preset.sec), FG.SEC[preset.sec].title);
  let part = preset.part || "all", len = 10, weakFirst = true;
  const parts = [["all", "Everything"], ...Object.entries(FG.PART_META).map(([k, v]) => [k, v.short])];
  el.innerHTML = '<div class="wrap"><div class="qcard"><h1>Quiz</h1><p class="lead muted">' + FG.quizBank.length + ' questions to choose from. Pick a topic and length, then follow the explanation for any answer that surprises you.</p><div class="panel" style="display:grid;gap:16px"><div><b>Topic</b><div class="seg" id="qp" style="margin-top:8px">' + parts.map(([k, l]) => '<button type="button" data-v="' + k + '" class="' + (k === part ? "on" : "") + '">' + l + " <span class=\"muted\">" + (k === "all" ? FG.quizBank.length : FG.quizBank.filter((q) => q.part === k).length) + "</span></button>").join("") + '</div></div><div><b>Length</b><div class="seg" id="ql" style="margin-top:8px">' + [5, 10, 20].map((n) => '<button type="button" data-v="' + n + '" class="' + (n === len ? "on" : "") + '">' + n + " questions</button>").join("") + '</div></div><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="qw" checked style="width:20px;height:20px">Put questions I missed or haven\'t seen first</label><div><button class="btn pri" id="qgo">Start quiz</button></div></div></div></div>';
  const segB = (id, fn) => $("#" + id, el).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $$("#" + id + " button", el).forEach((x) => x.classList.toggle("on", x === b)); fn(b.dataset.v); });
  segB("qp", (v) => (part = v)); segB("ql", (v) => (len = +v));
  $("#qw", el).addEventListener("change", (e) => (weakFirst = e.target.checked));
  $("#qgo", el).addEventListener("click", () => {
    let pool = FG.quizBank.filter((q) => part === "all" || q.part === part);
    const st = S().quiz;
    pool = shuffle(pool);
    if (weakFirst) pool.sort((a, b) => { const sa = st[a.id], sb = st[b.id]; const k = (r) => (!r ? 1 : r.w > r.c ? 0 : 2); return k(sa) - k(sb); });
    runQuiz(el, pool.slice(0, len), part === "all" ? "Mixed quiz" : FG.PART_META[part].short);
  });
}
function runQuiz(el, qs, title, opts = {}) {
  let i = 0, score = 0; const log = [];
  const show = () => {
    if (i >= qs.length) return results();
    const q = qs[i];
    const order = shuffle(q.choices.map((c, k) => k));
    el.innerHTML = '<div class="wrap"><div class="qcard"><div class="qtop"><span class="pill">' + esc(title) + '</span><span class="small muted">Question ' + (i + 1) + " of " + qs.length + " · " + score + ' correct</span></div><div class="qbar"><i style="width:' + (100 * i) / qs.length + '%"></i></div><p class="qtext">' + md(q.q) + '</p><div class="opts" id="opts">' + order.map((k, j) => '<button class="opt" data-k="' + k + '"><span class="ol">' + "ABCD"[j] + "</span><span>" + md(q.choices[k]) + "</span></button>").join("") + '</div><div id="why"></div></div></div>';
    $("#opts", el).addEventListener("click", (e) => {
      const b = e.target.closest(".opt"); if (!b || b.disabled) return;
      const k = +b.dataset.k, ok = k === q.a;
      $$(".opt", el).forEach((o) => { o.disabled = true; if (+o.dataset.k === q.a) o.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      if (ok) score++;
      log.push({ q, ok });
      if (!opts.noRecord) { const st = S(); const r = st.quiz[q.id] || { c: 0, w: 0 }; ok ? r.c++ : r.w++; r.last = Date.now(); st.quiz[q.id] = r; FG.save(); }
      const sec = FG.SEC[q.sec];
      $("#why", el).innerHTML = '<div class="why"><b style="color:var(--' + (ok ? "green" : "red") + ')">' + (ok ? "Correct." : "Not quite.") + "</b> " + md(q.why) + (sec ? '<div class="small" style="margin-top:8px">From <a href="#' + sec.id + '">' + esc(sec.title) + "</a></div>" : "") + '</div><div class="row" style="margin-top:14px"><button class="btn pri" id="next">' + (i + 1 < qs.length ? "Next question" : "See results") + "</button>" + (FG.sample && !ok ? '<button class="btn" id="whyai">Ask Claude why</button>' : "") + "</div>";
      $("#next", el).addEventListener("click", () => { i++; show(); window.scrollTo(0, 0); });
      $("#next", el).focus();
      const wa = $("#whyai", el); if (wa) wa.addEventListener("click", () => FG.ask({ title: "this question", context: "Quiz question: " + q.q + "\nChoices: " + q.choices.join(" | ") + "\nCorrect: " + q.choices[q.a] + "\nThe learner chose: " + q.choices[k] + "\nExplanation: " + q.why + "\n\n" + (sec ? FG.sectionText(sec.id).slice(0, 4000) : ""), starter: "Why is my answer wrong, and how do I remember the right one?" }));
    });
  };
  const results = () => {
    const pct = Math.round((100 * score) / qs.length);
    const missed = log.filter((x) => !x.ok);
    el.innerHTML = '<div class="wrap"><div class="qcard"><span class="pill">' + esc(title) + '</span><div style="display:flex;gap:22px;align-items:center;margin:16px 0 8px;flex-wrap:wrap"><span class="score">' + score + "/" + qs.length + '</span><span class="lead">' + (pct >= 90 ? "Excellent. You know this cold." : pct >= 70 ? "Solid. Review the misses below." : "Worth another pass through the sections below.") + '</span></div><div class="row"><button class="btn pri" id="again">Same questions again</button><a class="btn" href="#practice">Practice home</a></div>' +
      (missed.length ? '<h2 style="margin-top:28px">Review what you missed</h2>' + missed.map(({ q }) => '<div class="why"><b>' + md(q.q) + '</b><p style="margin:6px 0">Answer: ' + md(q.choices[q.a]) + '</p><p class="small muted" style="margin:0">' + md(q.why) + (FG.SEC[q.sec] ? ' <a href="#' + q.sec + '">Read the section</a>' : "") + "</p></div>").join("") : "") + "</div></div>";
    $("#again", el).addEventListener("click", () => runQuiz(el, shuffle(qs), title, opts));
  };
  show();
}

// ---------------- drills generated from reference tables ----------------
const DRILLS = [
  { id: "models", title: "Model chooser", sec: "choosing-a-model-when-to-use-what", match: "Quick chooser", p: 0, a: 1, x: 3, ask: "Which model do you start with?" },
  { id: "metrics", title: "Metric picker", sec: "evaluation-metrics", match: "Classification metrics", p: 3, a: 0, x: 2, ask: "Which metric fits this situation?" },
  { id: "joins", title: "Join picker", sec: "sql-quick-cheats", match: "Joins in one line", p: 0, a: 1, ask: "Which SQL pattern?" },
  { id: "pandas", title: "SQL to pandas", sec: "sql-to-pandas-translation", match: null, p: 0, a: 1, ask: "What is the pandas equivalent?" },
  { id: "pyerrors", title: "Python error doctor", sec: "debugging-python", match: "Common errors", p: 1, a: 0, x: 2, ask: "Which error does this cause?" },
  { id: "xlerrors", title: "Excel error values", sec: "excel-formula-rules-and-order-of-operations", match: "Error values", p: 1, a: 0, x: 2, ask: "Which error value?" },
  { id: "leak", title: "Leakage spotter", sec: "core-concepts-generalization", match: null, find: "Leak type", p: 1, a: 0, x: 2, ask: "Which kind of leakage is this?" },
];
function drillQuestions(d) {
  const s = FG.SEC[d.sec]; if (!s) return [];
  const t = s.blocks.find((b) => b.t === "table" && (d.match ? plain(b.title || "").includes(d.match) : d.find ? plain((b.headers || [])[0]) === d.find : b.headers && /SQL/.test(plain(b.headers[0]))));
  if (!t) return [];
  const rows = t.rows.map((r) => r.map((c) => plain([].concat(c).join(" ")))).filter((r) => r[d.p] && r[d.a]);
  return shuffle(rows).map((r, i) => {
    const wrong = shuffle(rows.filter((x) => x[d.a] !== r[d.a]).map((x) => x[d.a])).filter((v, j, arr) => arr.indexOf(v) === j).slice(0, 3);
    const choices = [r[d.a], ...wrong];
    return { id: "d-" + d.id + i, sec: d.sec, q: d.ask + "\n" + r[d.p], choices, a: 0, why: (d.x !== undefined && r[d.x] ? r[d.x] : r[d.a]) };
  }).map((q) => { q.q = q.q.replace("\n", ": "); return q; });
}
FG.drillCount = (d) => drillQuestions(d).length;

// ---------------- practice home ----------------
FG.modesHTML = () => {
  const st = S(); const cs = FG.cardStats();
  const sqlDone = Object.keys(st.sql).length, pyDone = Object.keys(st.py).length;
  return '<div class="modes">' +
    '<div class="mode"><h3>Quiz</h3><p>' + FG.quizBank.length + ' questions with worked explanations. Revisit a missed answer while the reasoning is still fresh.</p><div class="row"><a class="btn pri" href="#quiz">Start a quiz</a></div></div>' +
    '<div class="mode"><h3>Missed lesson questions</h3><p>Lesson questions you missed on the first try come back here the next day, then 3, 7, 16 and 35 days later as you get them right. ' + FG.reviewItems(false).length + " due now, " + FG.reviewItems(true).length + ' waiting.</p><div class="row"><a class="btn pri" href="#review-missed">Review missed questions</a></div></div>' +
    '<div class="mode"><h3>Flashcards</h3><p>' + Object.keys(CARDS).length + " cards on shortcuts, formulas and commands. Rate each answer to schedule its next review. " + cs.due + ' due now.</p><div class="row"><a class="btn pri" href="#flashcards">Review cards</a></div></div>' +
    '<div class="mode"><h3>SQL workbench</h3><p>Join accounts to their plans and calculate revenue in SQLite. ' + FG.sqlExerciseCount + " exercises including interview problems. " + sqlDone + ' solved.</p><div class="row"><a class="btn pri" href="#workbench-sql">Open workbench</a></div></div>' +
    '<div class="mode"><h3>Python workbench</h3><p>Use pandas to sort tickets, build a summary table or calculate a rolling average. ' + PYX.length + " exercises. " + pyDone + ' solved.</p><div class="row"><a class="btn pri" href="#workbench-python">Open workbench</a></div></div>' +
    '<div class="mode"><h3>Drills</h3><p>Choose a join, identify an error or match a model to a problem in a short round of questions.</p><div class="row">' + DRILLS.map((d) => '<a class="btn sm" href="#drill-' + d.id + '">' + esc(d.title) + "</a>").join("") + "</div></div></div>";
};
function renderPractice(el) {
  el.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>Practice</h1><p>Have a few minutes? Review the cards due today. For a longer session, write a query or a few lines of Python and check the table you produce.</p></div></div><div class="lab plab"><div class="daily panel" id="pdaily" style="box-shadow:none"></div><div>' + FG.modesHTML() + "</div></div></div>";
  FG.cardWidget($("#pdaily", el), { home: true });
}

// ---------------- flashcards mode ----------------
function renderFlashcards(el) {
  const st = S();
  const byPart = {}; DECKS.forEach((d) => (byPart[d.part] = byPart[d.part] || []).push(d));
  const sel = new Set();
  el.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>Flashcards</h1><p>Say the answer before turning the card over. Choose Again for another try this session. Good and Easy schedule it for a later day.</p></div></div><div class="lab"><div class="daily panel" id="fcw" style="box-shadow:none;min-height:420px"></div><div class="ctrl"><div class="row"><button class="btn pri" id="fdue">Review due (' + FG.cardStats().due + ')</button><button class="btn" id="fsel" disabled>Study selected</button></div><div class="deckpick">' +
    Object.entries(byPart).map(([p, ds]) => '<details' + (p === "shortcuts" ? " open" : "") + '><summary style="font-weight:600;padding:6px 4px;cursor:pointer">' + esc(FG.PART_META[p].short) + " <span class=\"muted small\">" + ds.length + " decks</span></summary>" + ds.map((d) => { const learned = d.cards.filter((c) => st.cards[c]).length; return '<label><input type="checkbox" value="' + d.id + '">' + esc(d.name) + '<span class="dc">' + learned + "/" + d.cards.length + "</span></label>"; }).join("") + "</details>").join("") + "</div></div></div></div>";
  const w = $("#fcw", el);
  FG.cardWidget(w, { starter: true });
  el.firstElementChild.addEventListener("change", (e) => { if (e.target.type !== "checkbox") return; e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); $("#fsel", el).disabled = !sel.size; $("#fsel", el).textContent = "Study selected (" + sel.size + ")"; });
  $("#fsel", el).addEventListener("click", () => { FG.cardWidget(w, { queue: queue([...sel], 20) }); w.scrollIntoView({ block: "start" }); });
  $("#fdue", el).addEventListener("click", () => FG.cardWidget(w, {}));
}

// =====================================================================
// Sample data shared by the SQL and Python workbenches
// =====================================================================
function dataset() {
  if (FG._data) return FG._data;
  let seed = 20261124; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = (arr, w) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
  const day = (s) => new Date(s + "T00:00:00Z").getTime() / DAY;
  const iso = (d) => new Date(Math.round(d) * DAY).toISOString().slice(0, 10);
  const plans = [[1, "Fiber 300", 300, 55], [2, "Fiber 500", 500, 65], [3, "Gig 1000", 1000, 80], [4, "Gig 2000", 2000, 110], [5, "Business 1G", 1000, 150], [6, "Legacy 100", 100, 45]];
  const REG = { CO: ["Springs", "Denver North", "Pueblo"], ID: ["Boise", "Nampa"], NC: ["Raleigh", "Durham"], VA: ["Richmond"] };
  const end = day("2026-10-31"), a0 = day("2023-01-01"), a1 = day("2026-06-30");
  const accounts = [], tickets = [], mrr = [];
  let tid = 50001;
  for (let i = 0; i < 400; i++) {
    const state = pick(["CO", "ID", "NC", "VA"], [40, 20, 25, 15]);
    const region = REG[state][Math.floor(r() * REG[state].length)];
    const plan = pick([1, 2, 3, 4, 5, 6], [24, 26, 28, 8, 6, 8]);
    const contract = pick(["M2M", "12mo", "24mo"], [45, 35, 20]);
    const act = a0 + r() * (a1 - a0);
    const nT = Math.floor(-Math.log(1 - r()) * (plan === 6 ? 2.2 : 1.3));
    const hazard = (contract === "M2M" ? 0.030 : contract === "12mo" ? 0.012 : 0.007) * (1 + 0.35 * nT) * (plan === 6 ? 1.6 : 1);
    const life = -Math.log(1 - r()) / hazard * 30;
    const disc = act + life < end ? act + life : null;
    const stop = disc ?? end;
    accounts.push({ acct_id: 1001 + i, region, state, plan_id: plan, contract, status: disc ? "disconnected" : "active", activated_dt: iso(act), disconnect_dt: disc ? iso(disc) : null, referral_code: r() < 0.12 ? "REF" + Math.floor(r() * 900 + 100) : null });
    for (let k = 0; k < nT; k++) { const t = act + r() * (stop - act); tickets.push({ ticket_id: tid++, acct_id: 1001 + i, created_at: iso(t), category: r() < 0.06 ? null : pick(["billing", "outage", "install", "speed"], [35, 25, 15, 25]), resolved_hours: Math.round(r() * 700) / 10 }); }
    const price = plans[plan - 1][3];
    for (let m = 0; m < 12; m++) {
      const ms = new Date(Date.UTC(2025, 10 + m, 1)); const me = new Date(Date.UTC(2025, 11 + m, 0));
      const msd = ms.getTime() / DAY, med = me.getTime() / DAY;
      if (act <= med && stop >= msd) mrr.push({ acct_id: 1001 + i, month: ms.toISOString().slice(0, 10), mrr: Math.round(price * (r() < 0.1 ? 0.8 : 1) * 100) / 100 });
    }
  }
  tickets.sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).forEach((t, i) => (t.ticket_id = 50001 + i));
  FG._data = { plans: plans.map(([plan_id, plan_name, speed_mbps, price]) => ({ plan_id, plan_name, speed_mbps, price })), accounts, tickets, monthly_mrr: mrr };
  return FG._data;
}
const SCHEMA = [["plans", "plan_id, plan_name, speed_mbps, price"], ["accounts", "acct_id, region, state, plan_id, contract, status, activated_dt, disconnect_dt (NULL if active), referral_code"], ["tickets", "ticket_id, acct_id, created_at, category (some NULL), resolved_hours"], ["monthly_mrr", "acct_id, month (first of month), mrr"]];

// ---------------- SQL exercises (SQLite dialect) ----------------
const SQLX = [
  { t: "Active accounts by state", sec: "sql-syntax-skeletons", ordered: true, q: "Count active accounts per state, largest first. Columns: state, active_accts.", hint: "Filter with WHERE before GROUP BY, then ORDER BY the count descending.", sol: "SELECT state, COUNT(*) AS active_accts\nFROM accounts\nWHERE status = 'active'\nGROUP BY state\nORDER BY active_accts DESC;" },
  { t: "Gig plans in CO and ID", sec: "sql-operator-precedence-and-null-logic", ordered: true, q: "Active accounts on any plan whose name starts with 'Gig', in Colorado or Idaho only, counted per state. Columns: state, accts. Order by state.", hint: "Join plans. Use IN for the states (mixing OR with AND without parentheses is the classic bug) and LIKE 'Gig%'.", sol: "SELECT a.state, COUNT(*) AS accts\nFROM accounts a\nJOIN plans p ON p.plan_id = a.plan_id\nWHERE a.state IN ('CO', 'ID')\n  AND p.plan_name LIKE 'Gig%'\n  AND a.status = 'active'\nGROUP BY a.state\nORDER BY a.state;" },
  { t: "Tickets with no category", sec: "sql-operator-precedence-and-null-logic", ordered: false, q: "How many tickets have no category? One column: n.", hint: "= NULL is never TRUE. Use IS NULL.", sol: "SELECT COUNT(*) AS n FROM tickets WHERE category IS NULL;" },
  { t: "Busy regions", sec: "aggregation-and-grouping", ordered: true, q: "Regions with more than 25 active accounts. Columns: region, active_accts. Order by region.", hint: "Filter rows with WHERE, filter groups with HAVING.", sol: "SELECT region, COUNT(*) AS active_accts\nFROM accounts\nWHERE status = 'active'\nGROUP BY region\nHAVING COUNT(*) > 25\nORDER BY region;" },
  { t: "The fan-out trap", sec: "sql-joins-and-grain-explained", ordered: true, q: "For active accounts, per state: number of accounts and total tickets they have ever opened. Columns: state, accts, tickets. Order by state.", hint: "Joining tickets directly multiplies account rows, so COUNT(*) counts tickets, not accounts. Aggregate tickets to account grain in a subquery first, or use COUNT(DISTINCT a.acct_id).", sol: "SELECT a.state,\n       COUNT(*) AS accts,\n       COALESCE(SUM(t.n), 0) AS tickets\nFROM accounts a\nLEFT JOIN (SELECT acct_id, COUNT(*) AS n FROM tickets GROUP BY acct_id) t\n       ON t.acct_id = a.acct_id\nWHERE a.status = 'active'\nGROUP BY a.state\nORDER BY a.state;" },
  { t: "Never called support", sec: "sql-quick-cheats", ordered: false, q: "How many active accounts have never opened a ticket? One column: n.", hint: "Anti-join: WHERE NOT EXISTS (SELECT 1 FROM tickets t WHERE t.acct_id = a.acct_id).", sol: "SELECT COUNT(*) AS n\nFROM accounts a\nWHERE a.status = 'active'\n  AND NOT EXISTS (SELECT 1 FROM tickets t WHERE t.acct_id = a.acct_id);" },
  { t: "Churn rate by contract", sec: "aggregation-and-grouping", ordered: true, q: "For each contract type: accounts, churned (disconnected) accounts, and churn_rate rounded to 3 decimals. Highest rate first.", hint: "Ratio of sums: SUM(CASE WHEN status = 'disconnected' THEN 1 ELSE 0 END) * 1.0 / COUNT(*). Multiply by 1.0 so SQLite does not do integer division.", sol: "SELECT contract,\n       COUNT(*) AS accts,\n       SUM(CASE WHEN status = 'disconnected' THEN 1 ELSE 0 END) AS churned,\n       ROUND(SUM(CASE WHEN status = 'disconnected' THEN 1 ELSE 0 END) * 1.0 / COUNT(*), 3) AS churn_rate\nFROM accounts\nGROUP BY contract\nORDER BY churn_rate DESC;" },
  { t: "Latest ticket per account", sec: "window-functions-deep-dive", ordered: false, q: "For every account with tickets, return its most recent ticket: acct_id, ticket_id, created_at. If two share a date, take the higher ticket_id.", hint: "ROW_NUMBER() OVER (PARTITION BY acct_id ORDER BY created_at DESC, ticket_id DESC) in a CTE, then keep rn = 1 (SQLite has no QUALIFY).", sol: "WITH ranked AS (\n  SELECT acct_id, ticket_id, created_at,\n         ROW_NUMBER() OVER (PARTITION BY acct_id ORDER BY created_at DESC, ticket_id DESC) AS rn\n  FROM tickets\n)\nSELECT acct_id, ticket_id, created_at FROM ranked WHERE rn = 1;" },
  { t: "MRR with running total", sec: "window-functions-deep-dive", ordered: true, q: "Company MRR by month with a running total. Columns: month, total_mrr, running_total (both rounded to 2). Order by month.", hint: "Aggregate by month, then SUM(SUM(mrr)) OVER (ORDER BY month ROWS UNBOUNDED PRECEDING).", sol: "SELECT month,\n       ROUND(SUM(mrr), 2) AS total_mrr,\n       ROUND(SUM(SUM(mrr)) OVER (ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_total\nFROM monthly_mrr\nGROUP BY month\nORDER BY month;" },
  { t: "Month-over-month change", sec: "window-functions-deep-dive", ordered: true, q: "Company MRR by month and the change from the previous month (NULL for the first). Columns: month, total_mrr, change, rounded to 2.", hint: "Aggregate in a CTE, then total_mrr - LAG(total_mrr) OVER (ORDER BY month).", sol: "WITH m AS (\n  SELECT month, SUM(mrr) AS total_mrr FROM monthly_mrr GROUP BY month\n)\nSELECT month,\n       ROUND(total_mrr, 2) AS total_mrr,\n       ROUND(total_mrr - LAG(total_mrr) OVER (ORDER BY month), 2) AS change\nFROM m\nORDER BY month;" },
  { t: "Top 3 per state", sec: "sql-quick-cheats", ordered: false, q: "Top 3 accounts by lifetime MRR (sum over monthly_mrr) in each state. Columns: state, acct_id, total_mrr (rounded to 2). Break ties by lower acct_id.", hint: "Sum per account in a CTE joined to accounts for state, then ROW_NUMBER() OVER (PARTITION BY state ORDER BY total DESC, acct_id) <= 3.", sol: "WITH t AS (\n  SELECT a.state, m.acct_id, SUM(m.mrr) AS total\n  FROM monthly_mrr m JOIN accounts a ON a.acct_id = m.acct_id\n  GROUP BY a.state, m.acct_id\n), r AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY state ORDER BY total DESC, acct_id) AS rn FROM t\n)\nSELECT state, acct_id, ROUND(total, 2) AS total_mrr FROM r WHERE rn <= 3;" },
  { t: "Plan mix", sec: "sql-quick-cheats", ordered: true, q: "Share of active accounts on each plan. Columns: plan_name, accts, share (rounded to 3). Largest first.", hint: "COUNT(*) * 1.0 / SUM(COUNT(*)) OVER () gives percent of total after grouping.", sol: "SELECT p.plan_name,\n       COUNT(*) AS accts,\n       ROUND(COUNT(*) * 1.0 / SUM(COUNT(*)) OVER (), 3) AS share\nFROM accounts a JOIN plans p ON p.plan_id = a.plan_id\nWHERE a.status = 'active'\nGROUP BY p.plan_name\nORDER BY accts DESC;" },
  { t: "Point-in-time feature", sec: "sql-for-ml-feature-patterns", ordered: false, q: "Snapshot 2026-06-01. For every account active on that date (activated before it, not disconnected before it), count tickets in the 90 days before the snapshot. Include zeros. Columns: acct_id, tickets_90d.", hint: "Population: activated_dt < '2026-06-01' AND (disconnect_dt IS NULL OR disconnect_dt >= '2026-06-01'). LEFT JOIN tickets with the date window in the ON clause, created_at >= date('2026-06-01', '-90 days') AND created_at < '2026-06-01'.", sol: "SELECT a.acct_id, COUNT(t.ticket_id) AS tickets_90d\nFROM accounts a\nLEFT JOIN tickets t\n  ON t.acct_id = a.acct_id\n AND t.created_at >= date('2026-06-01', '-90 days')\n AND t.created_at < '2026-06-01'\nWHERE a.activated_dt < '2026-06-01'\n  AND (a.disconnect_dt IS NULL OR a.disconnect_dt >= '2026-06-01')\nGROUP BY a.acct_id;" },
  { t: "60-day churn label", sec: "sql-for-ml-feature-patterns", ordered: false, q: "Same snapshot population. How many accounts, and how many disconnected within 60 days after the snapshot? Columns: accts, churners.", hint: "Label window: disconnect_dt >= '2026-06-01' AND disconnect_dt < date('2026-06-01', '+60 days').", sol: "SELECT COUNT(*) AS accts,\n       SUM(CASE WHEN disconnect_dt >= '2026-06-01' AND disconnect_dt < date('2026-06-01', '+60 days') THEN 1 ELSE 0 END) AS churners\nFROM accounts\nWHERE activated_dt < '2026-06-01'\n  AND (disconnect_dt IS NULL OR disconnect_dt >= '2026-06-01');" },
];
FG.sqlExerciseCount = SQLX.length;
let SQLdb = null, sqlLoading = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Could not load " + src)); document.head.appendChild(s); }); }
async function getDB() {
  if (SQLdb) return SQLdb;
  if (!sqlLoading) sqlLoading = (async () => {
    await loadScript("vendor/sql-asm.js");
    const SQL = await window.initSqlJs();
    const db = new SQL.Database(); const d = dataset();
    db.run("CREATE TABLE plans(plan_id INTEGER, plan_name TEXT, speed_mbps INTEGER, price REAL); CREATE TABLE accounts(acct_id INTEGER, region TEXT, state TEXT, plan_id INTEGER, contract TEXT, status TEXT, activated_dt TEXT, disconnect_dt TEXT, referral_code TEXT); CREATE TABLE tickets(ticket_id INTEGER, acct_id INTEGER, created_at TEXT, category TEXT, resolved_hours REAL); CREATE TABLE monthly_mrr(acct_id INTEGER, month TEXT, mrr REAL);");
    for (const [t, rows] of Object.entries(d)) {
      const cols = Object.keys(rows[0]); const st = db.prepare("INSERT INTO " + t + " VALUES (" + cols.map(() => "?").join(",") + ")");
      db.run("BEGIN"); rows.forEach((r) => st.run(cols.map((c) => r[c]))); db.run("COMMIT"); st.free();
    }
    const ct = FG.caseTables ? FG.caseTables() : {};
    for (const [t, rows] of Object.entries(ct)) {
      const cols = Object.keys(rows[0]);
      const types = cols.map((c) => { const v = rows.find((r) => r[c] !== null)?.[c]; return typeof v === "number" ? (rows.every((r) => r[c] === null || Number.isInteger(r[c])) ? "INTEGER" : "REAL") : "TEXT"; });
      db.run("CREATE TABLE " + t + "(" + cols.map((c, i) => c + " " + types[i]).join(", ") + ")");
      const st = db.prepare("INSERT INTO " + t + " VALUES (" + cols.map(() => "?").join(",") + ")");
      db.run("BEGIN"); rows.forEach((r) => st.run(cols.map((c) => r[c]))); db.run("COMMIT"); st.free();
    }
    SQLdb = db; return db;
  })();
  return sqlLoading;
}
function runSQL(db, q) { const res = db.exec(q); const last = res[res.length - 1]; return last ? { cols: last.columns, rows: last.values } : { cols: [], rows: [] }; }
const normV = (v) => (v === null || v === undefined ? null : typeof v === "number" ? Math.round(v * 1e4) / 1e4 : String(v));
function sameResult(a, b, ordered) {
  if (a.cols.length !== b.cols.length) return { ok: false, why: "Expected " + b.cols.length + " column" + (b.cols.length > 1 ? "s" : "") + " (" + b.cols.join(", ") + "), got " + a.cols.length + "." };
  if (a.rows.length !== b.rows.length) return { ok: false, why: "Expected " + b.rows.length + " row" + (b.rows.length !== 1 ? "s" : "") + ", got " + a.rows.length + "." + (a.rows.length > b.rows.length ? " Too many rows often means a join multiplied rows or a filter is missing." : " Too few rows often means an INNER join or WHERE dropped rows you needed.") };
  const A = a.rows.map((r) => JSON.stringify(r.map(normV))), B = b.rows.map((r) => JSON.stringify(r.map(normV)));
  if (!ordered) { A.sort(); B.sort(); }
  for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return { ok: false, why: "Same shape, different values" + (ordered ? " or order" : "") + ". First difference at row " + (i + 1) + ": expected " + B[i] + ", got " + A[i] + "." };
  return { ok: true };
}
function resultTable(r, max = 200) {
  if (!r.cols.length) return '<div class="msg info">Statement ran. No rows returned.</div>';
  return '<div class="out"><table><thead><tr>' + r.cols.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" + r.rows.slice(0, max).map((row) => "<tr>" + row.map((v) => (v === null ? '<td class="muted"><i>NULL</i></td>' : "<td>" + esc(v) + "</td>")).join("") + "</tr>").join("") + "</tbody></table></div>" + (r.rows.length > max ? '<p class="small muted">Showing ' + max + " of " + r.rows.length + " rows.</p>" : '<p class="small muted">' + r.rows.length + " row" + (r.rows.length !== 1 ? "s" : "") + ".</p>");
}
FG.sql = { getDB, run: runSQL, same: sameResult, table: resultTable, done: {} };
const drafts = {};
function editorKeys(ta, run) {
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
    else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText("  ", s, ta.selectionEnd, "end"); }
  });
}
const SQLI = [
  { t: "Nth highest value", sec: "sql-quick-cheats", ordered: false, q: "From `case_installs`, return the **3rd highest distinct** days_to_install. One column: days.", hint: "SELECT DISTINCT … ORDER BY … DESC LIMIT 1 OFFSET 2, or DENSE_RANK() = 3.", sol: "SELECT DISTINCT days_to_install AS days\nFROM case_installs\nORDER BY days DESC\nLIMIT 1 OFFSET 2;" },
  { t: "Top N per group", sec: "window-functions-deep-dive", ordered: false, q: "The two longest installs per building_type from `case_installs`: building_type, install_id, days_to_install. Break ties by lower install_id.", hint: "ROW_NUMBER() OVER (PARTITION BY building_type ORDER BY days_to_install DESC, install_id) in a CTE, keep rn <= 2.", sol: "WITH r AS (\n  SELECT building_type, install_id, days_to_install,\n         ROW_NUMBER() OVER (PARTITION BY building_type ORDER BY days_to_install DESC, install_id) AS rn\n  FROM case_installs\n)\nSELECT building_type, install_id, days_to_install FROM r WHERE rn <= 2;" },
  { t: "Median without MEDIAN()", sec: "window-functions-deep-dive", ordered: true, q: "Median days_to_install per building_type (rounded to 2), ordered by building_type. SQLite has no MEDIAN.", hint: "Number rows within each group and count them; keep rows where rn is (n+1)/2 or (n+2)/2 and average.", sol: "WITH r AS (\n  SELECT building_type, days_to_install,\n         ROW_NUMBER() OVER (PARTITION BY building_type ORDER BY days_to_install) AS rn,\n         COUNT(*) OVER (PARTITION BY building_type) AS n\n  FROM case_installs\n)\nSELECT building_type, ROUND(AVG(days_to_install), 2) AS median_days\nFROM r\nWHERE rn IN ((n + 1) / 2, (n + 2) / 2)\nGROUP BY building_type\nORDER BY building_type;" },
  { t: "Pivot with conditional aggregation", sec: "aggregation-and-grouping", ordered: true, q: "From `case_churn`: one row per region with churn rates (rounded to 3) as columns m2m, mo12, mo24. Order by region.", hint: "AVG(CASE WHEN contract = 'M2M' THEN churn_60d END): AVG skips the NULLs from other contracts.", sol: "SELECT region,\n       ROUND(AVG(CASE WHEN contract = 'M2M'  THEN churn_60d END), 3) AS m2m,\n       ROUND(AVG(CASE WHEN contract = '12mo' THEN churn_60d END), 3) AS mo12,\n       ROUND(AVG(CASE WHEN contract = '24mo' THEN churn_60d END), 3) AS mo24\nFROM case_churn\nGROUP BY region\nORDER BY region;" },
  { t: "A/B readout in one query", sec: "aggregation-and-grouping", ordered: false, q: "From `case_offer_test`: control_rate and offer_rate (churned_90d means, rounded to 4) and diff_pts = (offer − control) × 100 rounded to 2.", hint: "Conditional AVG for each group in a single SELECT.", sol: "SELECT ROUND(AVG(CASE WHEN test_group = 'control' THEN churned_90d END), 4) AS control_rate,\n       ROUND(AVG(CASE WHEN test_group = 'offer' THEN churned_90d END), 4) AS offer_rate,\n       ROUND((AVG(CASE WHEN test_group = 'offer' THEN churned_90d END)\n            - AVG(CASE WHEN test_group = 'control' THEN churned_90d END)) * 100, 2) AS diff_pts\nFROM case_offer_test;" },
  { t: "Month-over-month growth", sec: "window-functions-deep-dive", ordered: true, q: "Boise only, from `case_connects`: month (YYYY-MM from week_start), connects (sum), pct_change vs previous month (×100, rounded to 1; NULL for the first). Order by month.", hint: "substr(week_start, 1, 7) for the month; aggregate in a CTE, then LAG.", sol: "WITH m AS (\n  SELECT substr(week_start, 1, 7) AS month, SUM(connects) AS connects\n  FROM case_connects WHERE market = 'Boise'\n  GROUP BY month\n)\nSELECT month, connects,\n       ROUND((connects - LAG(connects) OVER (ORDER BY month)) * 100.0 / LAG(connects) OVER (ORDER BY month), 1) AS pct_change\nFROM m ORDER BY month;" },
  { t: "Moving average with a filter trap", sec: "window-functions-deep-dive", ordered: true, q: "Boise weekly connects for **2025 weeks only**, with a 4-week moving average (current + 3 previous weeks, rounded to 1). The first 2025 weeks must still use late-2024 weeks in their average. Columns: week_start, connects, ma4.", hint: "Compute the window over all weeks in a CTE, then filter to 2025 outside it. Filtering first would starve the first windows.", sol: "WITH w AS (\n  SELECT week_start, connects,\n         ROUND(AVG(connects) OVER (ORDER BY week_start ROWS BETWEEN 3 PRECEDING AND CURRENT ROW), 1) AS ma4\n  FROM case_connects WHERE market = 'Boise'\n)\nSELECT * FROM w WHERE week_start >= '2025-01-01' ORDER BY week_start;" },
  { t: "Longest streak (gaps and islands)", sec: "sql-quick-cheats", ordered: false, q: "Springs, from `case_connects`: the longest run of consecutive weeks with connects above 230. One column: streak.", hint: "ROW_NUMBER over all weeks minus ROW_NUMBER over only the qualifying weeks is constant within a streak.", sol: "WITH w AS (\n  SELECT week_start, connects,\n         ROW_NUMBER() OVER (ORDER BY week_start) AS rn\n  FROM case_connects WHERE market = 'Springs'\n), hi AS (\n  SELECT rn - ROW_NUMBER() OVER (ORDER BY week_start) AS grp\n  FROM w WHERE connects > 230\n)\nSELECT MAX(n) AS streak FROM (SELECT grp, COUNT(*) AS n FROM hi GROUP BY grp);" },
  { t: "Cohort retention", sec: "aggregation-and-grouping", ordered: true, q: "From base `accounts`: activation year, accounts activated, and share still active (rounded to 3). Order by year.", hint: "strftime('%Y', activated_dt) and AVG(CASE WHEN status = 'active' THEN 1.0 ELSE 0 END).", sol: "SELECT strftime('%Y', activated_dt) AS cohort,\n       COUNT(*) AS accts,\n       ROUND(AVG(CASE WHEN status = 'active' THEN 1.0 ELSE 0 END), 3) AS still_active\nFROM accounts\nGROUP BY cohort\nORDER BY cohort;" },
  { t: "Deciles with NTILE", sec: "window-functions-deep-dive", ordered: true, q: "From `case_signups`: split by email_age_days into 10 deciles (NTILE(10), ordered by email_age_days then signup_id). Columns: decile, n, fraud_rate (rounded to 4).", hint: "NTILE in a CTE, then GROUP BY decile.", sol: "WITH d AS (\n  SELECT NTILE(10) OVER (ORDER BY email_age_days, signup_id) AS decile, is_fraud\n  FROM case_signups\n)\nSELECT decile, COUNT(*) AS n, ROUND(AVG(is_fraud), 4) AS fraud_rate\nFROM d GROUP BY decile ORDER BY decile;" },
  { t: "EXISTS with a date window", sec: "sql-quick-cheats", ordered: false, q: "From base tables: how many disconnected accounts opened at least one ticket in the 30 days before their disconnect date? One column: n.", hint: "WHERE EXISTS (SELECT 1 FROM tickets t WHERE t.acct_id = a.acct_id AND t.created_at >= date(a.disconnect_dt, '-30 days') AND t.created_at <= a.disconnect_dt).", sol: "SELECT COUNT(*) AS n\nFROM accounts a\nWHERE a.status = 'disconnected'\n  AND EXISTS (\n    SELECT 1 FROM tickets t\n    WHERE t.acct_id = a.acct_id\n      AND t.created_at >= date(a.disconnect_dt, '-30 days')\n      AND t.created_at <= a.disconnect_dt);" },
  { t: "Bucketed rates", sec: "sql-syntax-skeletons", ordered: true, q: "From `case_signups`: bucket ('3+' when same_ip_24h >= 3, else '0-2'), n, fraud_rate (rounded to 4). Order by bucket.", hint: "CASE in SELECT, then GROUP BY the bucket.", sol: "SELECT CASE WHEN same_ip_24h >= 3 THEN '3+' ELSE '0-2' END AS bucket,\n       COUNT(*) AS n,\n       ROUND(AVG(is_fraud), 4) AS fraud_rate\nFROM case_signups\nGROUP BY bucket\nORDER BY bucket;" },
];
const SQL_SETS = { core: { title: "Core exercises", items: SQLX, key: "s" }, interview: { title: "Interview problems", items: SQLI, key: "i" } };
FG.sqlExerciseCount = SQLX.length + SQLI.length;
function renderSQL(el) {
  let set = FG.sqlSet || "core"; FG.sqlSet = null;
  let cur = set === "interview" ? 1 : 0; // 0 = sandbox
  const X = () => SQL_SETS[set].items, K = (i) => SQL_SETS[set].key + i;
  const caseSchema = FG.caseTables ? Object.entries(FG.caseTables()).map(([t, rows]) => [t, Object.keys(rows[0]).join(", ")]) : [];
  el.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>SQL workbench</h1><p>Try a query in the sandbox or choose an exercise to check your result. You have four account tables and eight case tables. This editor uses SQLite. Filter window results in an outer query instead of QUALIFY. Dates are text, so use <code>date(\'2026-06-01\', \'-90 days\')</code> for date math.</p></div></div><div class="seg" id="sset" style="margin-bottom:10px">' + Object.entries(SQL_SETS).map(([k, v]) => '<button data-v="' + k + '" class="' + (k === set ? "on" : "") + '">' + v.title + " (" + v.items.length + ")</button>").join("") + '</div><div class="exlist" id="exl"></div><div class="ide"><div style="display:grid;gap:12px"><div id="exq"></div><details class="more panel" style="padding:10px 14px"><summary>Tables</summary><div class="schema">' + [...SCHEMA, ...caseSchema].map(([t, c]) => "<div><b>" + t + "</b>(" + esc(c) + ")</div>").join("") + '</div></details></div><div style="display:grid;gap:10px"><textarea class="editor" id="sqled" spellcheck="false" aria-label="SQL editor"></textarea><div class="row"><button class="btn pri" id="srun">Run  <span class="small" style="color:#cfdbec">Ctrl+Enter</span></button><button class="btn" id="schk">Check answer</button><button class="btn" id="shint">Hint</button><button class="btn" id="ssol">Show solution</button><button class="btn ai-only" id="sai">Ask Claude to review</button></div><div id="sout"><div class="msg info">Loading the database…</div></div></div></div></div>';
  const ed = $("#sqled", el), out = $("#sout", el);
  const list = () => { $("#exl", el).innerHTML = '<button data-i="0" class="' + (cur === 0 ? "on" : "") + '">Sandbox</button>' + X().map((x, i) => '<button data-i="' + (i + 1) + '" title="' + esc(x.t) + '" class="' + (cur === i + 1 ? "on " : "") + (S().sql[K(i)] ? "done" : "") + '">' + (i + 1) + "</button>").join(""); };
  const dk = () => set + cur;
  const show = () => {
    list(); const x = X()[cur - 1];
    $("#exq", el).innerHTML = cur === 0 ? '<div class="panel"><h3>Sandbox</h3><p class="small">Query anything. Try these:</p><ul class="small" style="padding-left:18px"><li><code>SELECT * FROM case_churn LIMIT 20;</code></li><li><code>SELECT contract, AVG(churn_60d) FROM case_churn GROUP BY contract;</code></li><li><code>SELECT state, AVG(price) FROM accounts JOIN plans USING (plan_id) GROUP BY state;</code></li></ul></div>'
      : '<div class="panel"><div class="row" style="justify-content:space-between"><span class="pill">' + (set === "interview" ? "Interview problem " : "Exercise ") + cur + " of " + X().length + "</span>" + (S().sql[K(cur - 1)] ? '<span class="pill" style="color:var(--green)">Solved</span>' : "") + '</div><h3 style="margin:10px 0 8px">' + esc(x.t) + "</h3><p>" + md(x.q) + '</p><p class="small muted" style="margin:0">Background: <a href="#' + x.sec + '">' + esc(FG.SEC[x.sec]?.title || "") + "</a></p></div>";
    ed.value = drafts[dk()] ?? (cur === 0 ? "SELECT contract, COUNT(*) AS n, AVG(churn_60d) AS churn_rate\nFROM case_churn\nGROUP BY contract\nORDER BY churn_rate DESC;" : "-- " + x.t + "\nSELECT ");
    $("#schk", el).hidden = $("#shint", el).hidden = $("#ssol", el).hidden = cur === 0;
    out.innerHTML = SQLdb ? "" : out.innerHTML;
  };
  ed.addEventListener("input", () => (drafts[dk()] = ed.value));
  $("#exl", el).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; cur = +b.dataset.i; show(); });
  $("#sset", el).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; set = b.dataset.v; $$("#sset button", el).forEach((x) => x.classList.toggle("on", x === b)); cur = 1; show(); });
  const run = async (check) => {
    const db = await getDB().catch((e) => { out.innerHTML = '<div class="msg bad">' + esc(e.message) + "</div>"; });
    if (!db) return;
    let r;
    try { r = runSQL(db, ed.value); } catch (e) { out.innerHTML = '<div class="msg bad">SQL error: ' + esc(e.message) + "</div>"; FG.lastSQL = { err: e.message }; return; }
    FG.lastSQL = { rows: r.rows.length, cols: r.cols };
    let msg = "";
    if (check && cur > 0) {
      const x = X()[cur - 1]; const exp = runSQL(db, x.sol); const c = sameResult(r, exp, x.ordered);
      if (c.ok) { S().sql[K(cur - 1)] = 1; FG.save(); list(); msg = '<div class="msg ok">Correct. ' + (cur < X().length ? '<button class="btn sm" id="snext">Next</button>' : "That was the last one.") + "</div>"; }
      else msg = '<div class="msg bad">Not yet. ' + esc(c.why) + "</div>";
      FG.lastSQL.check = c;
    }
    out.innerHTML = msg + resultTable(r);
    const n = $("#snext", el); if (n) n.addEventListener("click", () => { cur++; show(); window.scrollTo(0, 0); });
  };
  editorKeys(ed, () => run(cur > 0));
  $("#srun", el).addEventListener("click", () => run(false));
  $("#schk", el).addEventListener("click", () => run(true));
  $("#shint", el).addEventListener("click", () => { out.insertAdjacentHTML("afterbegin", '<div class="msg info">Hint: ' + md(X()[cur - 1].hint) + "</div>"); });
  $("#ssol", el).addEventListener("click", () => { ed.value = X()[cur - 1].sol; drafts[dk()] = ed.value; run(true); });
  $("#sai", el).addEventListener("click", () => {
    const x = X()[cur - 1];
    FG.ask({ title: x ? x.t : "the SQL sandbox", context: "Database (SQLite): " + [...SCHEMA, ...caseSchema].map(([t, c]) => t + "(" + c + ")").join("; ") + "\n\nExercise: " + (x ? x.q : "free practice") + "\n\nLearner's query:\n" + ed.value + "\n\nLast run: " + JSON.stringify(FG.lastSQL || {}) + (x ? "\n\nReference solution (do not reveal unless asked):\n" + x.sol : ""), starter: "Review my query. Give me a hint about what's wrong before showing a fix." });
  });
  show();
  getDB().then(() => { if (!out.querySelector(".out")) out.innerHTML = '<div class="msg ok">Database ready: 4 base tables and ' + caseSchema.length + " case tables. Press Run.</div>"; }).catch((e) => (out.innerHTML = '<div class="msg bad">' + esc(e.message) + "</div>"));
}

// ---------------- Python exercises (pandas via Pyodide) ----------------
const PYX = [
  { t: "Active accounts by state", sec: "groupby-and-merge-explained", ordered: true, q: "DataFrame with columns state, active_accts: active accounts per state, largest first.", hint: "accounts[accounts.status == 'active'].groupby('state').size() then reset_index(name=...) and sort_values.", sol: "result = (accounts[accounts.status == 'active']\n          .groupby('state').size()\n          .reset_index(name='active_accts')\n          .sort_values('active_accts', ascending=False))" },
  { t: "Filter with & and parentheses", sec: "python-order-of-operations", ordered: false, q: "A number: how many active accounts in CO are on plan_id 3 or 4?", hint: "Wrap every comparison in parentheses: (a) & (b) & (c.isin([...])).", sol: "result = len(accounts[(accounts.state == 'CO') & (accounts.status == 'active') & (accounts.plan_id.isin([3, 4]))])" },
  { t: "Merge and aggregate", sec: "groupby-and-merge-explained", ordered: true, q: "Average plan price of active accounts per region, rounded to 2. Columns: region, avg_price, ordered by region.", hint: "accounts.merge(plans, on='plan_id', how='left', validate='many_to_one'), then named aggregation.", sol: "m = accounts[accounts.status == 'active'].merge(plans, on='plan_id', how='left', validate='many_to_one')\nresult = (m.groupby('region', as_index=False)\n           .agg(avg_price=('price', 'mean'))\n           .round(2).sort_values('region'))" },
  { t: "transform: share of region", sec: "groupby-and-merge-explained", ordered: false, q: "For month '2026-10-01': acct_id, region, mrr and share = mrr / region total MRR, rounded to 4.", hint: "Merge region onto monthly_mrr, then df.groupby('region').mrr.transform('sum').", sol: "m = monthly_mrr[monthly_mrr.month == '2026-10-01'].merge(accounts[['acct_id', 'region']], on='acct_id')\nm['share'] = (m.mrr / m.groupby('region').mrr.transform('sum')).round(4)\nresult = m[['acct_id', 'region', 'mrr', 'share']]" },
  { t: "Tickets per account, zeros included", sec: "groupby-and-merge-explained", ordered: false, q: "For every active account: acct_id and n_tickets (0 if none), as integers.", hint: "Count tickets per acct_id, left-merge onto active accounts, fillna(0).astype(int).", sol: "n = tickets.groupby('acct_id').size().rename('n_tickets').reset_index()\nresult = (accounts.loc[accounts.status == 'active', ['acct_id']]\n          .merge(n, on='acct_id', how='left', validate='one_to_one')\n          .fillna({'n_tickets': 0}).astype({'n_tickets': int}))" },
  { t: "Latest ticket per account", sec: "sql-to-pandas-translation", ordered: false, q: "Most recent ticket per account: acct_id, ticket_id, created_at. Ties on date: higher ticket_id wins.", hint: "sort_values(['created_at', 'ticket_id']).drop_duplicates('acct_id', keep='last').", sol: "result = (tickets.sort_values(['created_at', 'ticket_id'])\n          .drop_duplicates('acct_id', keep='last')[['acct_id', 'ticket_id', 'created_at']])" },
  { t: "Pivot: tickets by state and category", sec: "pandas-and-numpy-one-liners", ordered: true, q: "pivot_table of ticket counts with state as rows and category as columns (billing, install, outage, speed), missing = 0. Ignore tickets with no category. Reset the index so state is a column.", hint: "Merge state onto tickets, then pivot_table(index='state', columns='category', values='ticket_id', aggfunc='count', fill_value=0).", sol: "m = tickets.dropna(subset=['category']).merge(accounts[['acct_id', 'state']], on='acct_id')\nresult = m.pivot_table(index='state', columns='category', values='ticket_id', aggfunc='count', fill_value=0).reset_index()" },
  { t: "CASE WHEN with np.select", sec: "pandas-and-numpy-one-liners", ordered: true, q: "Tenure bucket for active accounts as of 2026-10-31: '<1y' (under 365 days), '1-2y' (under 730), '2y+'. Columns: bucket, accts, ordered by bucket.", hint: "days = (pd.Timestamp('2026-10-31') - pd.to_datetime(activated_dt)).dt.days; np.select([days < 365, days < 730], ['<1y', '1-2y'], default='2y+').", sol: "a = accounts[accounts.status == 'active'].copy()\ndays = (pd.Timestamp('2026-10-31') - pd.to_datetime(a.activated_dt)).dt.days\na['bucket'] = np.select([days < 365, days < 730], ['<1y', '1-2y'], default='2y+')\nresult = a.groupby('bucket').size().reset_index(name='accts').sort_values('bucket')" },
  { t: "Rolling 3-month MRR", sec: "pandas-and-numpy-one-liners", ordered: true, q: "Company MRR by month with a 3-month rolling mean (NaN for the first two). Columns: month, total, roll3, both rounded to 2.", hint: "groupby('month').mrr.sum().reset_index(name='total'), then .total.rolling(3).mean().", sol: "m = monthly_mrr.groupby('month').mrr.sum().reset_index(name='total').sort_values('month')\nm['roll3'] = m.total.rolling(3).mean()\nresult = m.round(2)" },
,
  { t: "Churn rate by contract (case data)", sec: "groupby-and-merge-explained", ordered: true, q: "From `case_churn`: contract and churn_rate (mean of churn_60d, rounded to 3), highest first.", hint: "groupby('contract').churn_60d.mean().round(3).reset_index(name='churn_rate').sort_values(...)", sol: "result = (case_churn.groupby('contract').churn_60d.mean().round(3)\n          .reset_index(name='churn_rate').sort_values('churn_rate', ascending=False))" },
  { t: "P80 install time (case data)", sec: "pandas-and-numpy-one-liners", ordered: true, q: "From `case_installs`: building_type and p80 = 80th percentile of days_to_install, rounded to 1, ordered by building_type.", hint: "groupby('building_type').days_to_install.quantile(0.8)", sol: "result = (case_installs.groupby('building_type').days_to_install.quantile(0.8).round(1)\n          .reset_index(name='p80').sort_values('building_type'))" },
  { t: "Fraud rate by IP velocity (case data)", sec: "pandas-and-numpy-one-liners", ordered: true, q: "From `case_signups`: bucket ('0-2' or '3+' by same_ip_24h), n, fraud_rate rounded to 4. Order by bucket.", hint: "np.where(df.same_ip_24h >= 3, '3+', '0-2'), then groupby with named aggregation.", sol: "df = case_signups.assign(bucket=np.where(case_signups.same_ip_24h >= 3, '3+', '0-2'))\nresult = df.groupby('bucket', as_index=False).agg(n=('signup_id', 'size'), fraud_rate=('is_fraud', 'mean')).round(4).sort_values('bucket')" },
  { t: "A/B test pivot (case data)", sec: "sql-to-pandas-translation", ordered: true, q: "From `case_offer_test`: one row per contract with columns contract, control, offer = churn rate in each group (rounded to 4).", hint: "pivot_table(index='contract', columns='test_group', values='churned_90d', aggfunc='mean').round(4).reset_index()", sol: "result = case_offer_test.pivot_table(index='contract', columns='test_group', values='churned_90d', aggfunc='mean').round(4).reset_index()" },
];
FG.pyExerciseCount = PYX.length;
let PY = null, pyLoading = null;
const PYV = "0.26.4";
async function getPy(status) {
  if (PY) return PY;
  if (!pyLoading) pyLoading = (async () => {
    status("Downloading the Python runtime (about 10 MB, once)…");
    await loadScript("https://cdn.jsdelivr.net/pyodide/v" + PYV + "/full/pyodide.js");
    const py = await window.loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v" + PYV + "/full/" });
    status("Loading pandas…");
    await py.loadPackage(["numpy", "pandas"]);
    py.globals.set("_DATA", JSON.stringify(Object.assign({}, dataset(), FG.caseTables ? FG.caseTables() : {})));
    await py.runPythonAsync(`
import json, numpy as np, pandas as pd
_d = json.loads(_DATA)
for _k, _v in _d.items():
    globals()[_k] = pd.DataFrame(_v)
def _norm(x, ordered):
    if isinstance(x, pd.Series):
        x = x.reset_index() if any(n is not None for n in x.index.names) else x.reset_index(drop=True).to_frame()
    if isinstance(x, pd.DataFrame):
        x = x.reset_index() if any(n is not None for n in x.index.names) else x.reset_index(drop=True)
        rows = []
        for r in x.itertuples(index=False):
            rows.append([None if (v is None or (isinstance(v, float) and np.isnan(v))) else (round(float(v), 4) if isinstance(v, (int, float, np.integer, np.floating)) and not isinstance(v, bool) else str(v)) for v in r])
        if not ordered: rows = sorted(rows, key=lambda r: json.dumps(r, default=str))
        return {'shape': list(x.shape), 'rows': rows}
    if isinstance(x, (int, float, np.integer, np.floating)): return {'scalar': round(float(x), 4)}
    return {'scalar': str(x)}
def _preview(x):
    if isinstance(x, (pd.DataFrame, pd.Series)): return x.head(30).to_string()
    return repr(x)
`);
    PY = py; return py;
  })();
  return pyLoading;
}
function renderPy(el) {
  let cur = 0;
  el.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>Python workbench</h1><p>Select a task and save the table you produce as <code>result</code>. The first run loads Python in your browser. Start with the sample DataFrames <code>accounts</code>, <code>plans</code>, <code>tickets</code>, <code>monthly_mrr</code>, with pandas (<code>pd</code>) and NumPy (<code>np</code>) already imported.</p></div></div><div class="exlist" id="pxl"></div><div class="ide"><div style="display:grid;gap:12px"><div id="pxq"></div><details class="more panel" style="padding:10px 14px"><summary>DataFrames</summary><div class="schema">' + SCHEMA.map(([t, c]) => "<div><b>" + t + "</b>: " + esc(c) + "</div>").join("") + '<div class="muted" style="margin-top:6px">Dates are strings (YYYY-MM-DD); convert with pd.to_datetime.</div></div></details></div><div style="display:grid;gap:10px"><textarea class="editor" id="pyed" spellcheck="false" aria-label="Python editor"></textarea><div class="row"><button class="btn pri" id="prun">Run</button><button class="btn" id="pchk">Check answer</button><button class="btn" id="phint">Hint</button><button class="btn" id="psol">Show solution</button><button class="btn ai-only" id="pai">Ask Claude to review</button></div><div id="pout"><div class="msg info">Python loads the first time you press Run.</div></div></div></div></div>';
  const ed = $("#pyed", el), out = $("#pout", el);
  const list = () => { $("#pxl", el).innerHTML = PYX.map((x, i) => '<button data-i="' + i + '" title="' + esc(x.t) + '" class="' + (cur === i ? "on " : "") + (S().py["p" + i] ? "done" : "") + '">' + (i + 1) + "</button>").join(""); };
  const show = () => {
    list(); const x = PYX[cur];
    $("#pxq", el).innerHTML = '<div class="panel"><div class="row" style="justify-content:space-between"><span class="pill">Exercise ' + (cur + 1) + " of " + PYX.length + "</span>" + (S().py["p" + cur] ? '<span class="pill" style="color:var(--green)">Solved</span>' : "") + '</div><h3 style="margin:10px 0 8px">' + esc(x.t) + "</h3><p>" + md(x.q) + '</p><p class="small muted" style="margin:0">Background: <a href="#' + x.sec + '">' + esc(FG.SEC[x.sec]?.title || "") + "</a></p></div>";
    ed.value = drafts["p" + cur] ?? "# " + x.t + "\nresult = ";
  };
  ed.addEventListener("input", () => (drafts["p" + cur] = ed.value));
  $("#pxl", el).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; cur = +b.dataset.i; show(); });
  const status = (m) => (out.innerHTML = '<div class="msg info">' + esc(m) + "</div>");
  const run = async (check) => {
    let py;
    try { py = await getPy(status); } catch (e) { out.innerHTML = '<div class="msg bad">The Python runtime could not load in this view (' + esc(e.message) + '). You can still read the hint and solution' + (FG.sample ? ", or ask Claude to review your code" : "") + ".</div>"; pyLoading = null; return; }
    const x = PYX[cur];
    try {
      py.globals.set("_USER", ed.value);
      const res = await py.runPythonAsync("result = None\nexec(_USER, globals())\n_preview(result)");
      let msg = "";
      if (check) {
        py.globals.set("_SOL", x.sol);
        const u = await py.runPythonAsync("json.dumps(_norm(result, " + (x.ordered ? "True" : "False") + "), default=str)");
        const e = await py.runPythonAsync("_saved = result\nexec(_SOL, globals())\n_exp = json.dumps(_norm(result, " + (x.ordered ? "True" : "False") + "), default=str)\nresult = _saved\n_exp");
        const U = JSON.parse(u), E = JSON.parse(e);
        if (u === e) { S().py["p" + cur] = 1; FG.save(); list(); msg = '<div class="msg ok">Correct. ' + (cur < PYX.length - 1 ? '<button class="btn sm" id="pnext">Next exercise</button>' : "That was the last one.") + "</div>"; }
        else msg = '<div class="msg bad">Not yet. ' + (U.shape && E.shape && (U.shape[0] !== E.shape[0] || U.shape[1] !== E.shape[1]) ? "Expected shape " + E.shape.join(" × ") + ", got " + U.shape.join(" × ") + "." : U.scalar !== undefined || E.scalar !== undefined ? "Expected " + (E.scalar ?? "a table") + ", got " + (U.scalar ?? "a table") + "." : "Same shape, different values" + (x.ordered ? " or order" : "") + ". Check rounding, filters and sort.") + "</div>";
      }
      out.innerHTML = msg + '<div class="out"><pre style="margin:0;padding:12px;font-size:13px">' + esc(res) + "</pre></div>";
      FG.lastPy = { output: String(res).slice(0, 1500) };
      const n = $("#pnext", el); if (n) n.addEventListener("click", () => { cur++; show(); window.scrollTo(0, 0); });
    } catch (e) {
      const m = String(e.message || e).split("\n").filter((l) => l.trim()).slice(-4).join("\n");
      out.innerHTML = '<div class="msg bad"><pre style="margin:0;white-space:pre-wrap;font-size:13px">' + esc(m) + "</pre></div>"; FG.lastPy = { error: m };
    }
  };
  editorKeys(ed, () => run(true));
  $("#prun", el).addEventListener("click", () => run(false));
  $("#pchk", el).addEventListener("click", () => run(true));
  $("#phint", el).addEventListener("click", () => out.insertAdjacentHTML("afterbegin", '<div class="msg info">Hint: ' + md(PYX[cur].hint) + "</div>"));
  $("#psol", el).addEventListener("click", () => { ed.value = PYX[cur].sol; drafts["p" + cur] = ed.value; out.innerHTML = '<div class="code"><div class="code-h"><span><span class="lang">Python</span>Solution</span></div><pre>' + PYX[cur].sol.split("\n").map((l) => FG.hl(l, "py")).join("\n") + "</pre></div>"; });
  $("#pai", el).addEventListener("click", () => { const x = PYX[cur]; FG.ask({ title: "Python exercise " + (cur + 1), context: "DataFrames: " + SCHEMA.map(([t, c]) => t + "(" + c + ")").join("; ") + "\n\nExercise: " + x.q + "\n\nLearner's code:\n" + ed.value + "\n\nLast run: " + JSON.stringify(FG.lastPy || {}) + "\n\nReference solution (do not reveal unless asked):\n" + x.sol, starter: "Review my code. Hint first, then a fix if I ask." }); });
  show();
}

// ---------------- drills ----------------
function renderDrill(el, d) {
  const qs = drillQuestions(d).slice(0, 10);
  if (!qs.length) { el.innerHTML = '<div class="wrap"><div class="msg bad">This drill has no questions.</div></div>'; return; }
  runQuiz(el, qs, d.title + " drill", { noRecord: true });
}

// ---------------- register ----------------
FG.initPractice = () => {
  buildDecks();
  FG.routes.practice = renderPractice;
  FG.routes.quiz = renderQuizSetup;
  FG.routes.flashcards = renderFlashcards;
  FG.routes["workbench-sql"] = renderSQL;
  FG.routes["workbench-python"] = renderPy;
  DRILLS.forEach((d) => (FG.routes["drill-" + d.id] = (el) => renderDrill(el, d)));
};
}
