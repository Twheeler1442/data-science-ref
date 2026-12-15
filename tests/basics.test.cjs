// Checks every number the Zero to Model track quotes against the math that produces it,
// so the lesson text can never drift from the calculations.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const S = { labChecks: {} };
const F = { labs: [], routes: {}, S: () => S, save() {}, esc: String, md: String, hl: String, CURRICULUM: {} };
const context = {
  window: { FG: F, innerWidth: 1200 },
  document: { createElement: () => ({ style: {} }), documentElement: { appendChild() {} } },
};
for (const module of ["engine", "lessons-basics"]) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", module + ".js"), "utf8"), context, { filename: module });
}
const ZM = F.ZM;
const lessons = F.basicsLessons;
const content = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "content.json"), "utf8"));
const quiz = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "quiz.json"), "utf8"));
const lesson = (id) => lessons.find((l) => l.id === id);
const text = (id) => {
  const l = lesson(id);
  return [l.blurb, ...l.steps.flatMap((s) => [s.h, s.q, s.why, s.model, s.html, ...[].concat(s.body || []), ...(s.choices || []), ...(s.hints || []), ...(s.whyNot || []).filter(Boolean)])].filter(Boolean).join("\n");
};
const num = (id, fragment) => {
  const s = lesson(id).steps.find((x) => x.t === "num" && x.q.includes(fragment));
  assert.ok(s, id + ": no number step containing " + fragment);
  return s;
};
const plain = (x) => JSON.parse(JSON.stringify(x));
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + " vs " + b);
const has = (id, ...strings) => { const t = text(id); for (const s of strings) assert.ok(t.includes(s), id + " should mention " + s); };
const comma = (v) => Math.round(v).toLocaleString("en-US");
const signed = (v, d = 2) => (v > 0.005 ? "+" : v < -0.005 ? "−" : "") + Math.abs(v).toFixed(d);
const section = (id) => content.parts.flatMap((p) => p.sections).find((s) => s.id === id);

test("module 1: center and spread of the income and score columns", () => {
  const inc = ZM.INCOME;
  assert.equal(ZM.mean(inc), 437000);
  assert.equal(num("b-center", "mean").ans, ZM.mean(inc));
  assert.equal(ZM.median(inc), 50000);
  assert.equal(num("b-center", "median").ans, ZM.median(inc));
  has("b-center", comma(ZM.mean(inc)), "$50,000", "2,185,000");
  assert.equal(ZM.quantile(inc, 0.25), 45000);
  assert.equal(ZM.quantile(inc, 0.75), 60000);
  assert.equal(num("b-shape", "IQR").ans, ZM.quantile(inc, 0.75) - ZM.quantile(inc, 0.25));
  has("b-shape", comma(ZM.sd(inc)));

  const A = ZM.SCORES_A, B = ZM.SCORES_B;
  assert.equal(ZM.variance(A), 200);
  close(num("b-spread", "square root of the variance").ans, ZM.sd(A), 0.05);
  assert.equal(num("b-spread", "Class B").ans, ZM.variance(B));
  has("b-spread", "1000 ÷ 5 = **200**", ZM.sd(B).toFixed(2));
  assert.equal(num("b-spread", "Add up the five deviations").ans, A.reduce((s, v) => s + v - ZM.mean(A), 0));
  close(num("b-shape", "z-score").ans, (100 - ZM.mean(A)) / 14.14, 0.005);
  close(num("b-var-vs-sd", "combined score").ans, Math.sqrt(9 + 9), 0.005);
  assert.equal(num("b-var-vs-sd", "variance of 25").ans, 5);
  has("b-var-vs-sd", ZM.sd(A).toFixed(1), (ZM.variance(A) / ZM.variance(B)).toFixed(0) + " times");
});

test("module 3: distance, logs and all nine scaling methods", () => {
  close(num("b-why-scale", "Distance").ans, Math.sqrt(30 ** 2 + 1000 ** 2), 0.05);
  assert.equal(num("b-why-scale", "log").ans, Math.log10(1e6));
  const rows = section("scaling-methods-compared").blocks[1].rows;
  const fmt = {
    minmax: (v) => ZM.round(v, 3), maxabs: (v) => ZM.round(v, 3), log: (v) => v.toFixed(2), rank: (v) => v.toFixed(2),
    z: (v) => signed(v), robust: (v) => (Math.abs(v) >= 100 ? signed(v, 0) : signed(v)), logz: (v) => signed(v), boxcox: (v) => signed(v), clip: (v) => signed(v),
  };
  const order = ["minmax", "z", "robust", "maxabs", "log", "logz", "boxcox", "rank", "clip"];
  order.forEach((key, r) => {
    const got = ZM.scale(key, ZM.INCOME).map(fmt[key]);
    assert.deepEqual(plain(rows[r].slice(2)), plain(got), "reference row for " + key);
  });
  close(ZM.boxcox(ZM.INCOME).lambda, -0.82, 0.005);
  has("b-scalers", "λ ≈ −0.82", ...ZM.scale("boxcox", ZM.INCOME).map((v) => signed(v)));
  has("b-scalers", ...ZM.scale("z", ZM.INCOME).map((v) => signed(v)), ...ZM.scale("logz", ZM.INCOME).map((v) => signed(v)));
  has("b-scalers", "−1.33, −0.33, 0.00, +0.67 and +130");
  assert.equal(num("b-scalers", "80 become").ans, (80 - 60) / (100 - 60));
  close(num("b-scalers", "Robust scaling").ans, (30000 - 50000) / 15000, 0.005);
  assert.equal(num("b-scalers", "[3, 4]").ans, 3 / Math.hypot(3, 4));
});

test("module 4: forward pass, backward pass and update for student 4", () => {
  const W = ZM.START(), x = ZM.scaled(ZM.EXAM[3]);
  assert.deepEqual(plain(x), [0.4, 0.7]);
  const g = ZM.grads(W, x, 1), f = g.f;
  close(num("b-nn-forward", "h1's weighted sum").ans, f.z1[0], 1e-9);
  close(num("b-nn-forward", "h2's weighted sum").ans, f.z1[1], 1e-9);
  close(num("b-nn-forward", "Output weighted sum").ans, f.z2, 0.00005);
  has("b-nn-forward", f.h[0].toFixed(4), f.h[1].toFixed(4), f.p.toFixed(4), ZM.loss(f.p, 1).toFixed(3));
  close(num("b-nn-backward", "Output error").ans, g.d2, 0.0005);
  close(num("b-nn-backward", "h2→out").ans, g.gW2[1], 0.0005);
  has("b-nn-backward", g.gW2[0].toFixed(3).replace("-", "−"), g.dh[0].toFixed(3).replace("-", "−"), "+" + g.dh[1].toFixed(4));
  has("b-nn-backward", ...g.gW1.flat().map((v) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(4)));
  const W2 = ZM.step(W, x, 1, 0.5);
  close(num("b-nn-backward", "new weight").ans, W2.W2[0], 0.0005);
  has("b-nn-backward", W2.W2[0].toFixed(3), W2.W2[1].toFixed(3), W2.b2.toFixed(3), W2.W1[0][0].toFixed(3), W2.W1[0][1].toFixed(3).replace("-", "−"));
  has("b-nn-backward", "**" + f.p.toFixed(3) + " to " + ZM.forward(W2, x).p.toFixed(3) + "**");
  assert.equal(num("b-nn-layers", "6 weights and 3 biases").ans, 6 + 3);
  assert.equal(num("b-nn-layers", "third hidden neuron").ans, 6 + 3 + 2 + 1 + 1);
});

test("module 4: training on 8 students classifies both held-out students", () => {
  const r = ZM.trainExam();
  assert.equal(r.losses.length, 2000);
  assert.ok(r.losses[1999] < r.losses[0] / 10, "loss falls");
  for (const t of r.test) assert.equal(t.p >= 0.5 ? 1 : 0, t.row[2], "student " + t.row);
  assert.deepEqual(plain(r), plain(ZM.trainExam()), "same seed, same result");
});

test("module 5: confusion matrix arithmetic", () => {
  const TP = 8, FN = 2, FP = 4, TN = 86;
  assert.equal(num("b-supervised", "Accuracy").ans, ((TP + TN) / 100) * 100);
  close(num("b-supervised", "Precision").ans, (TP / (TP + FP)) * 100, 0.5);
  assert.equal(num("b-supervised", "Recall").ans, (TP / (TP + FN)) * 100);
  assert.equal(num("b-supervised", "lazy model").ans, 93);
  assert.equal(num("b-engineer", "80°").ans, Math.max(0, 80 - 72));
  assert.equal(num("b-engineer", "60°").ans, Math.max(0, 60 - 72));
});

test("every lesson is complete, linked and free of em dashes", () => {
  const sections = new Set(content.parts.flatMap((p) => p.sections.map((s) => s.id)));
  assert.equal(lessons.length, F.CURRICULUM.basics.length);
  assert.deepEqual(plain(lessons.map((l) => l.id).sort()), plain(F.CURRICULUM.basics.map(([id]) => id).sort()));
  assert.equal(new Set(lessons.map((l) => l.blurb)).size, lessons.length);
  for (const l of lessons) {
    assert.ok(sections.has(l.sec), l.id + " links a missing section " + l.sec);
    for (const s of l.steps) {
      if (s.t === "mc") {
        assert.ok(s.a >= 0 && s.a < s.choices.length, l.id);
        if (s.whyNot) assert.equal(s.whyNot.length, s.choices.length, l.id + ": " + s.q);
        if (s.whyNot) assert.equal(s.whyNot[s.a], null, l.id + ": the right answer needs no why-not");
      }
      if (s.t === "explain") for (const k of ["q", "model"]) assert.ok(s[k] && s.rubric.length >= 3, l.id);
      if (s.t === "triage") for (const c of s.cols) assert.ok((s.opts || [["feature"], ["target"], ["id"], ["leak"]]).some((o) => o[0] === c.ans), l.id + " " + c.name);
    }
  }
  assert.ok(lessons.filter((l) => l.steps.some((s) => s.t === "explain")).length >= 6, "a checkpoint per module");
  const fresh = [
    fs.readFileSync(path.join(__dirname, "..", "lessons-basics.js"), "utf8"),
    fs.readFileSync(path.join(__dirname, "..", "docs", "zero-to-model-audit.md"), "utf8"),
    JSON.stringify(section("scaling-methods-compared")),
    JSON.stringify(section("zero-to-model-glossary")),
    JSON.stringify(quiz.filter((q) => ["scaling-methods-compared", "zero-to-model-glossary"].includes(q.sec))),
  ];
  for (const t of fresh) assert.ok(!t.includes("\u2014"), "em dash found");
});

test("review queue schedules missed lesson questions", () => {
  F.lessons = lessons;
  S.lreview = {};
  F.reviewAdd("b-center", 1);
  assert.equal(F.reviewItems(false).length, 0, "not due until tomorrow");
  assert.equal(F.reviewItems(true).length, 1);
  S.lreview["b-center:1"].due = Date.now() - 1;
  assert.equal(F.reviewItems(false)[0][0], "b-center:1");
  F.reviewAdd("missing-lesson", 0);
  assert.equal(F.reviewItems(true).length, 1, "unknown lessons are ignored");
  assert.equal(typeof F.routes["review-missed"], "function");
});
