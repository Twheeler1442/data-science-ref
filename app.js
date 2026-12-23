{
// =====================================================================
// Core: data, progress store, routing, reader, search, home, progress
// =====================================================================
const FG = (window.FG = { labs: [], routes: {} });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const md = (s) => String(s ?? "").split("`").map((seg, i) => (i % 2 ? "<code>" + esc(seg) + "</code>" : esc(seg).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"))).join("");
const plain = (s) => String(s ?? "").replace(/\*\*/g, "").replace(/`/g, "");
Object.assign(FG, { $, $$, esc, md, plain });

const view = $("#view");
const PART_META = {
  shortcuts: { short: "Shortcuts", tag: "I" }, sql: { short: "SQL", tag: "II" }, python: { short: "Python", tag: "III" },
  excel: { short: "Excel", tag: "IV" }, ml: { short: "Machine learning", tag: "V" }, agents: { short: "Agentic AI", tag: "VI" },
};
FG.PART_META = PART_META;

// ---------------- toast ----------------
let toastT;
FG.toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2200); };

// ---------------- progress store (local + per-person db) ----------------
const KEY = "fg-progress-v1";
const blank = () => ({ read: {}, labChecks: {}, quiz: {}, cards: {}, sql: {}, py: {}, last: null, lastTs: 0, days: {}, lessons: {}, cases: {}, iv: {}, ivDraft: {}, star: {}, guides: {} });
let S = blank();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) {}
FG.S = () => S;
let remoteRef = null, saveT = null, writing = false, pending = false;
function mergeIn(o) {
  if (!o || typeof o !== "object") return;
  for (const k of Object.keys(o.read || {})) if (!S.read[k] || o.read[k] < S.read[k]) S.read[k] = o.read[k];
  for (const k of Object.keys(o.quiz || {})) { const a = S.quiz[k], b = o.quiz[k]; if (!a || (b.c + b.w) > (a.c + a.w)) S.quiz[k] = b; }
  for (const k of Object.keys(o.cards || {})) { const a = S.cards[k], b = o.cards[k]; if (!a || (b.seen || 0) > (a.seen || 0)) S.cards[k] = b; }
  for (const k of Object.keys(o.labChecks || {})) S.labChecks[k] = 1;
  for (const k of Object.keys(o.sql || {})) S.sql[k] = 1;
  for (const k of Object.keys(o.py || {})) S.py[k] = 1;
  for (const k of Object.keys(o.days || {})) S.days[k] = Math.max(S.days[k] || 0, o.days[k]);
  for (const store of ["lessons", "cases"]) for (const k of Object.keys(o[store] || {})) { const a = S[store][k], b = o[store][k]; if (!a || (b.done && !a.done) || (!a.done && (b.step || 0) > (a.step || 0))) S[store][k] = b; }
  for (const k of Object.keys(o.iv || {})) { const a = S.iv[k], b = o.iv[k]; if (!a || (b.ts || 0) > (a.ts || 0)) S.iv[k] = b; }
  for (const k of Object.keys(o.star || {})) if (!S.star[k] || !Object.values(S.star[k]).join("").trim()) S.star[k] = o.star[k];
  for (const k of Object.keys(o.ivDraft || {})) if (!S.ivDraft[k]) S.ivDraft[k] = o.ivDraft[k];
  S.guides = S.guides || {};
  for (const k of Object.keys(o.guides || {})) { const a = S.guides[k], b = o.guides[k]; if (!a || (b.updated || 0) > (a.updated || 0)) S.guides[k] = b; }
  if ((o.lastTs || 0) > S.lastTs) { S.last = o.last; S.lastTs = o.lastTs; }
}
async function pushRemote() {
  if (!remoteRef) return;
  if (writing) { pending = true; return; }
  writing = true;
  try { await remoteRef.set(JSON.parse(JSON.stringify(S))); } catch (e) { console.warn("progress sync", e); }
  writing = false;
  if (pending) { pending = false; pushRemote(); }
}
FG.save = () => {
  const d = new Date().toISOString().slice(0, 10); S.days[d] = (S.days[d] || 0) + 1;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  clearTimeout(saveT); saveT = setTimeout(pushRemote, 1500);
};
FG.resetProgress = () => { S = blank(); FG.save(); pushRemote(); };
async function connectRemote() {
  if (!window.claude || !window.claude.use) return;
  try {
    const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    remoteRef = db.collection("data/users/" + id).doc("progress");
    const timer = new Promise((r) => setTimeout(() => r("timeout"), 10000));
    const got = await Promise.race([remoteRef.get(), timer]);
    if (got === "timeout") return;
    let data = got;
    if (got && typeof got.data === "function") data = got.data();
    else if (got && got.data && typeof got.data === "object" && !got.read) data = got.data;
    mergeIn(data);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    pushRemote();
    FG.synced = true;
    route();
  } catch (e) { console.warn("db unavailable", e); }
}
async function connectAI() {
  if (!window.claude || !window.claude.use) return;
  try { const s = await window.claude.use("sample"); if (s) { FG.sample = s; document.body.classList.add("has-ai"); } } catch (e) {}
}

// ---------------- content ----------------
let C = null; const SEC = {}; const ORDER = [];
FG.content = () => C; FG.SEC = SEC; FG.ORDER = ORDER;

function hl(line, lang) {
  let body = line, cm = "";
  let i = -1;
  if (lang === "sql") i = line.indexOf("--");
  else if (lang === "py" || lang === "sh" || lang === "txt") { const m = line.match(/(^|\s)#/); if (m) i = m.index + m[1].length; }
  else if (lang === "json" || lang === "xl") { const m = line.match(/(\s\/\/|\s<-)/); if (m) i = m.index; }
  if (i >= 0) { body = line.slice(0, i); cm = line.slice(i); }
  let h = esc(body);
  const kws = lang === "sql" ? /\b(SELECT|FROM|WHERE|GROUP|BY|HAVING|ORDER|QUALIFY|LIMIT|WITH|AS|JOIN|LEFT|RIGHT|INNER|FULL|OUTER|CROSS|ON|AND|OR|NOT|IN|IS|NULL|CASE|WHEN|THEN|ELSE|END|DISTINCT|OVER|PARTITION|ROWS|RANGE|BETWEEN|PRECEDING|FOLLOWING|CURRENT|ROW|UNBOUNDED|DESC|ASC|CREATE|REPLACE|TABLE|VIEW|INSERT|INTO|VALUES|UPDATE|SET|DELETE|MERGE|USING|UNION|ALL|EXCEPT|INTERSECT|EXISTS|CALL)\b/g
    : lang === "py" ? /\b(def|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|as|with|try|except|finally|class|lambda|yield|break|continue|raise|pass)\b/g : null;
  if (kws) h = h.replace(kws, '<span class="kw">$1</span>');
  return h + (cm ? '<span class="cm">' + esc(cm) + "</span>" : "");
}
FG.hl = hl;
const LANG = { sql: "SQL", py: "Python", sh: "Terminal", xl: "Excel", json: "JSON", txt: "Text" };

function cellHTML(c, isCode) {
  const arr = Array.isArray(c) ? c : [c];
  if (isCode) return arr.map((x) => '<span class="ln">' + esc(x) + "</span>").join("");
  return arr.map((x) => (arr.length > 1 ? '<span class="ln">' + md(x) + "</span>" : md(x))).join("");
}
function tableHTML(b) {
  const codes = new Set(b.code || []);
  const n = (b.headers || b.rows[0]).length;
  const stack = b.headers && n >= 3;
  const heads = (b.headers || []).map(plain);
  let h = '<div class="tw"><table class="' + (stack ? "stack" : "") + '">';
  if (b.title) h += "<caption>" + md(b.title) + "</caption>";
  if (b.headers) h += "<thead><tr>" + b.headers.map((x) => "<th>" + md(x) + "</th>").join("") + "</tr></thead>";
  h += "<tbody>" + b.rows.map((r) => "<tr>" + r.map((c, i) => {
    const cls = [codes.has(i) ? "c" : "", i === 0 && b.boldFirst && !codes.has(0) ? "first" : ""].join(" ").trim();
    return "<td" + (cls ? ' class="' + cls + '"' : "") + (stack ? ' data-l="' + esc(heads[i] || "") + '"' : "") + ">" + cellHTML(c, codes.has(i)) + "</td>";
  }).join("") + "</tr>").join("") + "</tbody></table></div>";
  return h;
}
FG.tableHTML = tableHTML;
function codeHTML(b) {
  return '<div class="code"><div class="code-h"><span><span class="lang">' + (LANG[b.lang] || b.lang) + "</span>" + md(b.title) +
    '</span><button class="copy" data-copy>Copy</button></div><pre>' + b.lines.map((l) => hl(l, b.lang)).join("\n") + "</pre></div>";
}
function blockHTML(b) {
  switch (b.t) {
    case "p": return "<p>" + md(b.text) + "</p>";
    case "lead": return '<p class="lead">' + md(b.text) + "</p>";
    case "h3": return "<h3>" + md(b.text) + "</h3>";
    case "ul": return "<ul>" + b.items.map((x) => "<li>" + md(x) + "</li>").join("") + "</ul>";
    case "ol": return "<ol>" + b.items.map((x) => "<li>" + md(x) + "</li>").join("") + "</ol>";
    case "table": return tableHTML(b);
    case "note": return '<div class="note ' + b.kind + '">' + b.text.map((t, i) => "<p>" + (i === 0 ? '<span class="nl">' + esc(b.label) + "</span>" : "") + md(t) + "</p>").join("") + "</div>";
    case "code": return codeHTML(b);
    case "card": return '<div class="mcard"><div class="mcard-h"><b>' + esc(b.name) + "</b>" + (b.tagline ? "<i>" + esc(b.tagline) + "</i>" : "") + "</div><dl>" + b.rows.map(([k, v]) => "<dt>" + md(k) + "</dt><dd>" + md(v) + "</dd>").join("") + "</dl></div>";
    case "fig": return '<figure class="fig"><img src="figs/' + esc(b.file) + '" alt="' + esc(plain(b.caption)) + '" loading="lazy"><figcaption>' + md(b.caption) + "</figcaption></figure>";
  }
  return "";
}
function blockText(b) {
  switch (b.t) {
    case "table": return [b.title || "", ...(b.headers || []), ...b.rows.flat(2)].map(plain).join(" ");
    case "note": return b.label + " " + b.text.map(plain).join(" ");
    case "code": return b.title + " " + b.lines.join(" ");
    case "card": return b.name + " " + b.tagline + " " + b.rows.flat().map(plain).join(" ");
    case "fig": return plain(b.caption);
    case "ul": case "ol": return b.items.map(plain).join(" ");
    default: return plain(b.text);
  }
}
FG.sectionText = (id) => { const s = SEC[id]; return s ? s.title + "\n" + s.blocks.map(blockText).join("\n") : ""; };

// ---------------- search ----------------
let IDX = [];
function buildIndex() {
  IDX = ORDER.map((id) => { const s = SEC[id]; const text = [s.summary, ...s.blocks.map(blockText)].filter(Boolean).join(" • "); return { id, part: s.part, title: s.title, lt: s.title.toLowerCase(), text, low: text.toLowerCase() }; });
  IDX.push({id:"start",part:"lab",title:"Start with a question",lt:"start with a question",text:"Match a question about your data to a method that can answer it.",low:"beginner first start goals question teach me choose model inputs add variables"});
  IDX.push({id:"scale",part:"lab",title:"Learn normalization",lt:"learn normalization",text:"See where one value falls between the minimum and maximum or how far it sits from the average.",low:"normalization standardization scale variance z scores inputs features"});
  IDX.push({id:"build", part:"lab", title:"From dataset to model",lt:"from dataset to model",text:"Paste spreadsheet rows, build a formula and test whether the new column helps a model predict.",low:"dataset csv select features variables input layer layers neural network feature engineering scaling one hot leakage target calculate"});
  IDX.push({id:"model-map",part:"lab",title:"Machine learning model map",lt:"machine learning model map",text:"Explore model families, algorithms and worked examples.",low:"machine learning algorithms model map"});
  for (const m of FG.modelMap || []) {
    const text = [m.family, m.task, m.idea].join(" · ");
    IDX.push({id:"model-"+m.id,part:"lab",title:"Model map: "+m.name,lt:("model map "+m.name).toLowerCase(),text,low:text.toLowerCase()});
  }
  IDX.push({id:"visual",part:"lab",title:"Visual ML",lt:"visual ml",text:"Interactive machine learning experiments",low:"visual experiments machine learning"});
  (FG.visuals || []).forEach(item => IDX.push({
    id:"visual-"+item.id, part:"lab", title:"Visual ML: "+item.title,
    lt:("visual ml "+item.title).toLowerCase(), text:item.text, low:item.text.toLowerCase()
  }));
  FG.labs.forEach((l) => IDX.push({ id: "lab-" + l.id, part: "lab", title: "Lab: " + l.title, lt: ("lab " + l.title).toLowerCase(), text: l.blurb, low: [l.blurb, l.intro, l.keywords].join(" ").toLowerCase() }));
  const stepText = (steps) => steps.map((s) => [s.h, ...(Array.isArray(s.body) ? s.body : [s.body || ""]), s.q, ...(s.choices || []), s.why].filter(Boolean).map(plain).join(" ")).join(" \u2022 ");
  (FG.lessons || []).forEach((l) => { const t = l.blurb + " " + stepText(l.steps); IDX.push({ id: "lesson-" + l.id, part: "lesson", title: "Lesson: " + l.title, lt: ("lesson " + l.title).toLowerCase(), text: t, low: t.toLowerCase() }); });
  (FG.cases || []).forEach((c) => { const t = c.blurb + " " + c.tag + " " + c.tables.join(" ") + " " + stepText(c.steps); IDX.push({ id: "case-" + c.id, part: "case", title: "Case: " + c.title, lt: ("case " + c.title + " " + c.tag).toLowerCase(), text: t, low: t.toLowerCase() }); });
  (FG.ivBank || []).forEach((q) => { const t = plain(q.q) + " " + q.a.map(plain).join(" "); IDX.push({ id: "iv-q-" + q.id, part: "iv", title: "Interview: " + plain(q.q).slice(0, 80), lt: plain(q.q).toLowerCase(), text: t, low: t.toLowerCase() }); });
}
FG.searchIndex = () => IDX;
function search(q) {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return [];
  const out = [];
  for (const e of IDX) {
    let score = 0, first = -1;
    for (const t of terms) {
      const inT = e.lt.includes(t); const pos = e.low.indexOf(t);
      if (!inT && pos < 0) { score = -1; break; }
      score += (inT ? 10 : 0) + Math.min(8, e.low.split(t).length - 1);
      if (pos >= 0 && (first < 0 || pos < first)) first = pos;
    }
    if (score > 0) out.push({ e, score, first });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, 12).map(({ e, first }) => {
    let snip = "";
    if (first >= 0) { const a = Math.max(0, first - 50); snip = (a > 0 ? "…" : "") + e.text.slice(a, first + 110) + "…"; } else snip = e.text.slice(0, 140) + "…";
    let sh = esc(snip);
    for (const t of terms) sh = sh.replace(new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    return { id: e.id, part: e.part, title: e.title, snip: sh, term: terms[0] };
  });
}
const qIn = $("#q"), resBox = $("#results");
let resSel = 0, resItems = [];
function showResults() {
  const v = qIn.value.trim();
  if (!v) { resBox.hidden = true; return; }
  resItems = search(v); resSel = 0;
  resBox.innerHTML = resItems.length ? resItems.map((r, i) => '<a href="#' + r.id + '" data-term="' + esc(r.term) + '" class="' + (i === 0 ? "on" : "") + '"><span class="rp">' + esc(({ lab: "Lab", lesson: "Lesson", case: "Case study", iv: "Interview" })[r.part] || PART_META[r.part].short) + "</span><b>" + esc(r.title) + "</b><small>" + r.snip + "</small></a>").join("") : '<div class="muted small" style="padding:10px">No matches. Try a function name, a model, or a shortcut action.</div>';
  resBox.hidden = false;
}
qIn.addEventListener("input", showResults);
qIn.addEventListener("focus", showResults);
qIn.addEventListener("keydown", (e) => {
  const links = $$("a", resBox);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!links.length) return; resSel = (resSel + (e.key === "ArrowDown" ? 1 : links.length - 1)) % links.length; links.forEach((a, i) => a.classList.toggle("on", i === resSel)); links[resSel].scrollIntoView({ block: "nearest" }); }
  else if (e.key === "Enter") { e.preventDefault(); if (links[resSel]) links[resSel].click(); }
  else if (e.key === "Escape") { resBox.hidden = true; qIn.blur(); }
});
resBox.addEventListener("click", (e) => { const a = e.target.closest("a"); if (!a) return; FG.pendingHit = a.dataset.term; resBox.hidden = true; qIn.value = ""; qIn.blur(); });
document.addEventListener("click", (e) => { if (!e.target.closest(".searchbox")) resBox.hidden = true; });
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); qIn.focus(); }
});

// ---------------- copy buttons (delegated) ----------------
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  const pre = b.closest(".code").querySelector("pre");
  try { await navigator.clipboard.writeText(pre.textContent); b.textContent = "Copied"; } catch (err) { b.textContent = "Select and copy"; }
  setTimeout(() => (b.textContent = "Copy"), 1500);
});

// ---------------- sidebar ----------------
function sideHTML(cur) {
  return C.parts.map((p) => {
    const done = p.sections.filter((s) => S.read[s.id]).length;
    const open = p.id === (SEC[cur]?.part || cur) ? " open" : "";
    return "<details" + open + '><summary><span><span class="pnum">' + PART_META[p.id].tag + "</span>" + esc(p.title) + '</span><span class="cnt">' + done + "/" + p.sections.length + "</span></summary><ol>" +
      '<li><a href="#' + p.id + '" class="' + (cur === p.id ? "on" : "") + '"><span class="dot" style="border-style:dashed"></span>Part overview</a></li>' +
      p.sections.map((s) => '<li><a href="#' + s.id + '" class="' + (S.read[s.id] ? "read " : "") + (cur === s.id ? "on" : "") + '"><span class="dot"></span>' + esc(s.title) + "</a></li>").join("") + "</ol></details>";
  }).join("");
}
function learnShell(cur, inner) {
  view.innerHTML = '<div class="learn"><aside class="side" id="side">' + sideHTML(cur) + '</aside><article class="reader">' + inner + "</article></div>";
  const side = $("#side");
  const btn = $(".menubtn", view);
  if (btn) btn.addEventListener("click", () => side.classList.add("open"));
  side.addEventListener("click", (e) => { if (e.target.closest("a")) side.classList.remove("open"); });
  const on = $("a.on", side); if (on) on.scrollIntoView({ block: "center" });
}

// ---------------- related labs per section ----------------
FG.labFor = (secId) => FG.labs.filter((l) => l.sec === secId);

// ---------------- views ----------------
function renderLearnIndex() {
  const total = ORDER.length, read = ORDER.filter((id) => S.read[id]).length;
  const nl = (FG.lessons || []).find((l) => !FG.lessonDone(l.id));
  learnShell("", '<div class="crumb"><button class="btn sm menubtn">Contents</button></div><div class="partintro"><h1>Learn</h1><p class="lead">Choose a lesson to work through an example. If you already know what you need, jump to a reference section for a formula, command or worked solution.</p></div><div class="hubles"><div class="row" style="justify-content:space-between"><h2>Guided lessons</h2><a class="btn sm" href="#lessons">All ' + (FG.lessons || []).length + " lessons</a></div>" + (FG.lessonPathHTML ? FG.lessonPathHTML() : "") + (nl ? '<p style="margin-top:14px"><a class="btn gold" href="#lesson-' + nl.id + '">Next lesson: ' + esc(nl.title) + "</a></p>" : "") + '</div><div class="partintro" style="margin-top:34px"><h2>Reference</h2><p class="muted">Five parts, ' + total + " sections. You have read " + read + ".</p>" +
    (S.last && SEC[S.last] ? '<p><a class="btn pri" href="#' + S.last + '">Continue: ' + esc(SEC[S.last].title) + "</a></p>" : "") + "</div>" +
    C.parts.map((p) => '<h2 style="margin-top:34px"><a href="#' + p.id + '" style="text-decoration:none;color:inherit">Part ' + PART_META[p.id].tag + " · " + esc(p.title) + '</a></h2><p class="muted">' + esc(p.subtitle) + '</p><div class="seclist">' +
      p.sections.map((s, i) => '<a href="#' + s.id + '" class="' + (S.read[s.id] ? "read" : "") + '"><span class="n">' + String(i + 1).padStart(2, "0") + "</span><span>" + esc(s.title) + (S.read[s.id] ? ' <span class="pill">read</span>' : "") + "</span></a>").join("") + "</div>").join(""));
}
function renderPart(pid) {
  const p = C.parts.find((x) => x.id === pid);
  const labs = FG.labs.filter((l) => l.part === pid || (pid === "ml" && l.part === "nn"));
  learnShell(pid, '<div class="crumb"><button class="btn sm menubtn">Contents</button><a href="#learn">Reference</a></div><div class="partintro"><div class="pkick">Part ' + PART_META[pid].tag + "</div><h1>" + esc(p.title) + '</h1><p class="lead">' + esc(p.subtitle) + "</p>" + p.intro.map((t) => "<p>" + md(t) + "</p>").join("") +
    '<div class="row"><a class="btn pri" href="#' + p.sections[0].id + '">Start reading</a>' + (pid === "ml" ? '<a class="btn" href="#model-map">Interactive model map</a>' : '') + '<a class="btn" href="#quiz" data-quizpart="' + pid + '">Quiz this part</a></div></div>' +
    '<h2 style="margin-top:30px">Sections</h2><div class="seclist">' + p.sections.map((s, i) => '<a href="#' + s.id + '" class="' + (S.read[s.id] ? "read" : "") + '"><span class="n">' + String(i + 1).padStart(2, "0") + "</span><span>" + esc(s.title) + (s.summary ? '<small class="section-summary">' + esc(s.summary) + "</small>" : "") + "</span></a>").join("") + "</div>" +
    (labs.length ? '<h2 style="margin-top:30px">Labs for this part</h2><div class="cards">' + labs.map(labTile).join("") + "</div>" : ""));
  $$("[data-quizpart]", view).forEach((a) => a.addEventListener("click", () => (FG.quizPreset = { part: a.dataset.quizpart })));
}
function renderSection(id) {
  const s = SEC[id]; const i = ORDER.indexOf(id);
  const prev = SEC[ORDER[i - 1]], next = SEC[ORDER[i + 1]];
  const labs = FG.labFor(id);
  const nq = FG.quizCount ? FG.quizCount(id) : 0;
  S.last = id; S.lastTs = Date.now(); FG.save();
  learnShell(id,
    '<div class="crumb"><button class="btn sm menubtn">Contents</button><a href="#' + s.part + '">Part ' + PART_META[s.part].tag + " · " + esc(PART_META[s.part].short) + "</a><span>" + (s.idx + 1) + " of " + s.count + "</span></div>" +
    '<div class="sechead"><h1>' + esc(s.title) + '</h1><div class="toolsrow">' +
    (nq ? '<a class="btn sm" href="#quiz" id="secquiz">Quiz me (' + nq + ")</a>" : "") +
    '<button class="btn sm ai-only" id="secask">Ask Claude</button></div></div>' +
    labs.map((l) => '<div class="labcall"><div><b>Try it:</b> ' + esc(l.title) + '<div class="muted small">' + esc(l.blurb) + '</div></div><a class="btn gold sm" href="#lab-' + l.id + '">Open lab</a></div>').join("") +
    '<div class="blocks" style="margin-top:18px">' + s.blocks.map(blockHTML).join("") + "</div>" +
    '<div class="readmark" id="readmark"><span id="readstate">' + (S.read[id] ? "Marked as read." : "Reach the end to mark this section read.") + '</span><button class="btn sm" id="readtoggle">' + (S.read[id] ? "Mark unread" : "Mark as read") + "</button></div>" +
    '<div class="pager">' + (prev ? '<a href="#' + prev.id + '"><small>Previous</small>' + esc(prev.title) + "</a>" : "<span></span>") + (next ? '<a class="nx" href="#' + next.id + '"><small>Next</small>' + esc(next.title) + "</a>" : "<span></span>") + "</div>");
  const setRead = (v) => {
    if (v) S.read[id] = S.read[id] || Date.now(); else delete S.read[id];
    FG.save();
    $("#readstate").textContent = v ? "Marked as read." : "Reach the end to mark this section read.";
    $("#readtoggle").textContent = v ? "Mark unread" : "Mark as read";
    const a = $('#side a[href="#' + id + '"]'); if (a) a.classList.toggle("read", v);
  };
  $("#readtoggle").addEventListener("click", () => setRead(!S.read[id]));
  const t0 = Date.now();
  const readObs = new IntersectionObserver((ents) => { if (ents[0].isIntersecting && Date.now() - t0 > 4000 && !S.read[id]) { setRead(true); FG.toast("Section marked as read"); readObs.disconnect(); } });
  readObs.observe($("#readmark"));
  const sq = $("#secquiz"); if (sq) sq.addEventListener("click", () => (FG.quizPreset = { sec: id }));
  $("#secask").addEventListener("click", () => FG.ask({ title: s.title, context: FG.sectionText(id), starter: "Explain the most important idea in this section with a fresh example." }));
  if (FG.pendingHit) {
    const term = FG.pendingHit.toLowerCase(); FG.pendingHit = null;
    const el = $$(".blocks p, .blocks li, .blocks td, .blocks pre, .blocks dd, .blocks dt, .blocks figcaption", view).find((x) => x.textContent.toLowerCase().includes(term));
    if (el) { const row = el.closest("tr") || el; setTimeout(() => { row.scrollIntoView({ block: "center" }); row.style.outline = "3px solid var(--gold)"; setTimeout(() => (row.style.outline = ""), 2200); }, 60); return; }
  }
  window.scrollTo(0, 0);
}
function labTile(l) {
  if (l.guided) return FG.studio.card(l);
  return '<a class="tile" href="#lab-' + l.id + '"><div class="thumb">' + l.thumb + "</div><span class=\"pill\">" + esc(PART_META[l.part].short) + "</span><h3>" + esc(l.title) + "</h3><p>" + esc(l.blurb) + "</p></a>";
}
FG.labTile = labTile;
function renderLabs() {
  FG.studio.catalog(view);
}
function renderLab(id) {
  const l = FG.labs.find((x) => x.id === id);
  if (!l) return renderLabs();
  if (l.guided) {
    view.innerHTML = '<div class="wrap exp-lab" id="labroot"></div>';
    FG.studio.render($("#labroot", view), l);
    window.scrollTo(0, 0);
    return;
  }
  const sec = SEC[l.sec];
  view.innerHTML = '<div class="wrap"><div class="crumb"><a href="#labs">Labs</a><span>' + esc(PART_META[l.part].short) + '</span></div><div class="labhead"><div><h1>' + esc(l.title) + "</h1><p>" + esc(l.intro || l.blurb) + '</p></div><div class="row">' +
    (sec ? '<a class="btn sm" href="#' + sec.id + '">Read: ' + esc(sec.title) + "</a>" : "") + '<button class="btn sm ai-only" id="labask">Ask Claude</button></div></div><div id="labroot"></div></div>';
  try { l.render($("#labroot")); FG.studio.mountGuide({ lab: l, root: $("#labroot") }); } catch (e) { console.error(e); $("#labroot").innerHTML = '<div class="msg bad">This lab hit an error: ' + esc(e.message) + "</div>"; }
  $("#labask").addEventListener("click", () => FG.ask({ title: l.title, context: l.blurb + "\n\n" + (sec ? FG.sectionText(sec.id).slice(0, 5000) : ""), starter: "What should I try in this lab to understand the idea best?" }));
  window.scrollTo(0, 0);
}
function partStats(pid) {
  const p = C.parts.find((x) => x.id === pid);
  const read = p.sections.filter((s) => S.read[s.id]).length;
  return { read, total: p.sections.length, pct: Math.round((100 * read) / p.sections.length) };
}
FG.partStats = partStats;
function renderHome() {
  const total = ORDER.length, read = ORDER.filter((id) => S.read[id]).length;
  const cont = S.last && SEC[S.last] ? S.last : ORDER.find((id) => !S.read[id]) || ORDER[0];
  const L = FG.lessons || [], CS = FG.cases || [];
  const nl = L.find((l) => !FG.lessonDone(l.id)) || L[0];
  const ld = L.filter((l) => FG.lessonDone(l.id)).length, cd = CS.filter((c) => S.cases[c.id]?.done).length;
  FG.studio.start(view, { total, read, cont, L, CS, nl, ld, cd });
}
function renderProgress() {
  const qs = FG.quizBank || [];
  const byPart = {};
  qs.forEach((q) => { const r = S.quiz[q.id]; const b = (byPart[q.part] = byPart[q.part] || { c: 0, w: 0, seen: 0, n: 0 }); b.n++; if (r) { b.c += r.c; b.w += r.w; b.seen++; } });
  const weak = {};
  qs.forEach((q) => { const r = S.quiz[q.id]; if (r && r.w > r.c) weak[q.sec] = (weak[q.sec] || 0) + (r.w - r.c); });
  const weakList = Object.entries(weak).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const cs = FG.cardStats ? FG.cardStats() : { total: 0, boxes: [0, 0, 0, 0, 0], due: 0 };
  const days = Object.keys(S.days).sort();
  let streak = 0; { const d = new Date(); for (;;) { const k = d.toISOString().slice(0, 10); if (S.days[k]) { streak++; d.setDate(d.getDate() - 1); } else break; } }
  const sqlN = FG.sqlExerciseCount || 0, pyN = FG.pyExerciseCount || 0;
  view.innerHTML = '<div class="wrap"><div class="labhead"><div><h1>Progress</h1><p>' + (FG.synced ? "Saved to your Claude account, so it follows you across devices." : "Saved in this browser.") + " " + streak + " day streak, active on " + days.length + ' days.</p></div><button class="btn sm" id="reset">Reset progress</button></div>' +
    '<div class="two"><div class="panel"><h2>Reading</h2><div class="bars">' + C.parts.map((p) => { const st = partStats(p.id); return '<div class="br"><span>' + esc(PART_META[p.id].short) + '</span><span class="tr"><i style="width:' + st.pct + '%"></i></span><span class="val">' + st.read + "/" + st.total + "</span></div>"; }).join("") + "</div></div>" +
    '<div class="panel"><h2>Quiz accuracy</h2><div class="bars">' + C.parts.map((p) => { const b = byPart[p.id] || { c: 0, w: 0, seen: 0, n: 0 }; const acc = b.c + b.w ? Math.round((100 * b.c) / (b.c + b.w)) : 0; return '<div class="br"><span>' + esc(PART_META[p.id].short) + '</span><span class="tr"><i class="g" style="width:' + acc + '%"></i></span><span class="val">' + (b.c + b.w ? acc + "%" : "none") + "</span></div>"; }).join("") + '</div><p class="muted small">' + Object.keys(S.quiz).length + " of " + qs.length + " questions answered at least once.</p></div>" +
    '<div class="panel"><h2>Flashcards</h2><p class="muted small">' + cs.total + " cards started, " + cs.due + ' due now. Box 5 means mastered.</p><div class="bars">' + cs.boxes.map((n, i) => '<div class="br"><span>Box ' + (i + 1) + '</span><span class="tr"><i class="g" style="width:' + (cs.total ? (100 * n) / cs.total : 0) + '%"></i></span><span class="val">' + n + "</span></div>").join("") + '</div><a class="btn sm" href="#flashcards">Review cards</a></div>' +
    '<div class="panel"><h2>Exercises</h2><div class="bars"><div class="br"><span>SQL</span><span class="tr"><i style="width:' + (sqlN ? (100 * Object.keys(S.sql).length) / sqlN : 0) + '%"></i></span><span class="val">' + Object.keys(S.sql).length + "/" + sqlN + '</span></div><div class="br"><span>Python</span><span class="tr"><i style="width:' + (pyN ? (100 * Object.keys(S.py).length) / pyN : 0) + '%"></i></span><span class="val">' + Object.keys(S.py).length + "/" + pyN + "</span></div></div>" +
    '<h3 style="margin-top:18px">Sections to revisit</h3><div class="weak">' + (weakList.length ? weakList.map(([sid, n]) => '<a href="#' + sid + '"><span>' + esc(SEC[sid]?.title || sid) + '</span><span class="pill">' + n + " missed</span></a>").join("") : '<p class="muted small">Missed quiz questions show up here with a link back to the section.</p>') + "</div></div></div>" +
    '<div class="two" style="margin-top:18px"><div class="panel"><h2>Guided work</h2><div class="bars">' + [["Guided labs", FG.studio.checked(), FG.studio.labs.length], ["Lessons", (FG.lessons || []).filter((l) => FG.lessonDone(l.id)).length, (FG.lessons || []).length], ["Case studies", (FG.cases || []).filter((c) => S.cases[c.id]?.done).length, (FG.cases || []).length]].map(([n, d, t]) => '<div class="br"><span>' + n + '</span><span class="tr"><i class="g" style="width:' + (t ? (100 * d) / t : 0) + '%"></i></span><span class="val">' + d + "/" + t + "</span></div>").join("") + '</div></div><div class="panel"><h2>Interview readiness</h2><p class="small muted">' + Object.keys(S.iv).length + " of " + (FG.ivBank || []).length + ' questions practised.</p><a class="btn sm" href="#interview">Open interview prep</a></div></div>' +
    '<div id="resetconfirm"></div></div>';
  $("#reset").addEventListener("click", () => {
    $("#resetconfirm").innerHTML = '<div class="msg bad" style="margin-top:16px">Reset clears labs, lessons, cases, reading, quizzes, cards and exercise progress everywhere. <button class="btn sm" id="reset2">Yes, reset</button> <button class="btn sm" id="reset3">Cancel</button></div>';
    $("#reset2").addEventListener("click", () => { FG.resetProgress(); renderProgress(); FG.toast("Progress reset"); });
    $("#reset3").addEventListener("click", () => ($("#resetconfirm").innerHTML = ""));
  });
}

// ---------------- Ask Claude drawer ----------------
const drawer = $("#drawer"), dbody = $("#drawer-body");
$("#drawer-close").addEventListener("click", () => (drawer.hidden = true));
drawer.addEventListener("click", (e) => { if (e.target === drawer) drawer.hidden = true; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drawer.hidden) drawer.hidden = true; });
function aiFormat(t) {
  const parts = String(t).split("```");
  return parts.map((seg, i) => (i % 2 ? "<pre>" + esc(seg.replace(/^[a-z]*\n/, "")) + "</pre>" : md(seg).replace(/\n/g, "<br>"))).join("");
}
FG.aiFormat = aiFormat;
FG.ask = (ctx) => {
  if (!FG.sample) { FG.toast("Ask Claude isn't available in this view"); return; }
  $("#drawer-title").textContent = "Ask Claude: " + ctx.title;
  dbody.innerHTML = '<div class="chat" id="chat"><div class="bubble ai">Ask anything about <b>' + esc(ctx.title) + '</b>. I have the section open.</div></div><form class="ask" id="askf"><textarea id="askq" placeholder="Ask a question…"></textarea><button class="btn pri" type="submit">Send</button></form>' +
    (ctx.starter ? '<button class="btn sm" id="starter">' + esc(ctx.starter) + "</button>" : "");
  drawer.hidden = false;
  const hist = [];
  const chat = $("#chat");
  let ctrl = null;
  async function send(q) {
    if (!q.trim()) return;
    chat.insertAdjacentHTML("beforeend", '<div class="bubble me"></div>'); chat.lastElementChild.textContent = q;
    chat.insertAdjacentHTML("beforeend", '<div class="bubble ai">Thinking…</div>'); const out = chat.lastElementChild;
    const sys = "You are a patient tutor inside a study site for a senior data scientist (SQL/Snowflake, Python/pandas, Excel, machine learning). Answer in plain, direct language with short examples. Use Markdown code fences for code. Do not use em dashes. Keep answers under 250 words unless asked for more.\n\nReference material the learner is reading:\n<<<\n" + String(ctx.context).slice(0, 7000) + "\n>>>";
    const msgs = hist.length ? [{ role: "user", content: sys + "\n\nQuestion: " + hist[0].content }, ...hist.slice(1), { role: "user", content: q }] : [{ role: "user", content: sys + "\n\nQuestion: " + q }];
    ctrl = new AbortController();
    try {
      const r = await FG.sample(msgs, { signal: ctrl.signal, cache: false, onText: ({ text }) => { out.innerHTML = aiFormat(text); out.scrollIntoView({ block: "end" }); } });
      out.innerHTML = aiFormat(r.text);
      hist.push({ role: "user", content: q }, { role: "assistant", content: r.text });
    } catch (e) {
      out.textContent = e && e.code === "rate_limited" ? "Too many questions at once. Wait a minute and try again." : e && e.code === "not_granted" ? "Ask Claude needs your permission, which wasn't granted." : "Couldn't get an answer: " + (e && e.message ? e.message : "unknown error");
    }
  }
  $("#askf").addEventListener("submit", (e) => { e.preventDefault(); const q = $("#askq").value; $("#askq").value = ""; send(q); });
  $("#askq").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#askf").requestSubmit(); } });
  const st = $("#starter"); if (st) st.addEventListener("click", () => { st.remove(); send(ctx.starter); });
  setTimeout(() => $("#askq").focus(), 50);
};

// ---------------- routing ----------------
function setTab(t) { $$("[data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === t)); }
const siteTitle = document.title;
const description = $('meta[name="description"]');
const siteDescription = description.content;
function route() {
  if (!C) return;
  FG.studio?.dispose?.();
  let h;
  try { h = decodeURIComponent(location.hash.slice(1)); } catch { h = "home"; }
  if (Object.hasOwn(Object.prototype, h)) h = "home";
  drawer.hidden = true;
  if (!h || h === "home") { setTab("home"); renderHome(); window.scrollTo(0, 0); }
  else if (h === "learn") { setTab("learn"); renderLearnIndex(); window.scrollTo(0, 0); }
  else if (h === "guide") { setTab("guide"); FG.GM.renderIndex(view); window.scrollTo(0, 0); }
  else if (h.startsWith("guide-")) { setTab("guide"); FG.GM.render(view, h.slice(6)); window.scrollTo(0, 0); }
  else if (h.startsWith("model-") && FG.routes[h]) { setTab("learn"); FG.routes[h](view); window.scrollTo(0, 0); }
  else if (PART_META[h]) { setTab("learn"); renderPart(h); window.scrollTo(0, 0); }
  else if (SEC[h]) { setTab("learn"); renderSection(h); }
  else if (["start","build","layers","scale","visual"].includes(h) || (h.startsWith("visual-") && FG.routes[h])) { setTab("labs"); FG.routes[h](view); window.scrollTo(0, 0); }
  else if (h === "labs") { setTab("labs"); renderLabs(); window.scrollTo(0, 0); }
  else if (h.startsWith("lab-")) { setTab("labs"); renderLab(h.slice(4)); }
  else if (h === "progress") { setTab("progress"); renderProgress(); window.scrollTo(0, 0); }
  else if (h === "lessons") { setTab("learn"); FG.renderLessons(view); window.scrollTo(0, 0); }
  else if (h.startsWith("lesson-")) { setTab("learn"); FG.renderLesson(view, h.slice(7)); window.scrollTo(0, 0); }
  else if (h === "cases") { setTab("cases"); FG.renderCases(view); window.scrollTo(0, 0); }
  else if (h.startsWith("case-")) { setTab("cases"); FG.renderCase(view, h.slice(5)); window.scrollTo(0, 0); }
  else if (FG.routes[h]) { setTab(h === "interview" || h.startsWith("iv-") ? "interview" : "practice"); FG.routes[h](view); window.scrollTo(0, 0); }
  else { setTab("home"); renderHome(); }
  // Use the specific page when someone bookmarks a lesson or opens several tabs.
  const home = !h || h === "home";
  const heading = !home && $("h1", view)?.textContent.trim();
  document.title = heading ? heading + " · Data Field Guide" : siteTitle;
  const lab = h.startsWith("lab-") && FG.labs.find(l => l.id === h.slice(4));
  const lesson = h.startsWith("lesson-") && FG.lessons.find(l => l.id === h.slice(7));
  const example = h.startsWith("case-") && FG.cases.find(c => c.id === h.slice(5));
  const pageLead = $(".partintro .lead, .labhead p, .learn-start > p, .exp-banner p, .ds-lead, .vx-lead, .mm-lead", view);
  description.content = lab?.blurb || lesson?.blurb || example?.blurb || SEC[h]?.summary || pageLead?.textContent.trim() || siteDescription;
  view.focus({ preventScroll: true });
}
FG.route = route;
window.addEventListener("hashchange", route);

// ---------------- boot ----------------
async function boot() {
  try {
    const [c, q] = await Promise.all([fetch("data/content.json").then((r) => r.json()), fetch("data/quiz.json").then((r) => r.json())]);
    C = c; FG.quizBank = q;
    C.parts.forEach((p) => p.sections.forEach((s, i) => { s.part = p.id; s.idx = i; s.count = p.sections.length; SEC[s.id] = s; ORDER.push(s.id); }));
    if (FG.initPractice) FG.initPractice();
    if (FG.initInterview) FG.initInterview();
    buildIndex();
    route();
  } catch (e) {
    console.error(e);
    view.innerHTML = '<div class="wrap"><div class="msg bad">The guide could not load: ' + esc(e.message) + "</div></div>";
  }
  connectRemote();
  connectAI();
}
window.addEventListener("DOMContentLoaded", boot);
}
