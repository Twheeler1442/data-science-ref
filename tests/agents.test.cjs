// Checks the Agentic AI track and reference part: quoted numbers match the arithmetic,
// every lesson links to a real section, and new text has no em dashes.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const F = { labs: [], routes: {}, S: () => ({}), save() {}, esc: String, md: String, hl: String, CURRICULUM: {} };
const context = { window: { FG: F, innerWidth: 1200 }, document: { createElement: () => ({ style: {} }), documentElement: { appendChild() {} } } };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "lessons-agents.js"), "utf8"), context, { filename: "lessons-agents" });
const AG = F.AG;
const lessons = F.agentLessons;
const content = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "content.json"), "utf8"));
const quiz = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "quiz.json"), "utf8"));
const part = content.parts.find((p) => p.id === "agents");
const lesson = (id) => lessons.find((l) => l.id === id);
const num = (id, fragment) => {
  const s = lesson(id).steps.find((x) => x.t === "num" && x.q.includes(fragment));
  assert.ok(s, id + ": no number step containing " + fragment);
  return s;
};
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + " vs " + b);
const sectionText = (id) => JSON.stringify(part.sections.find((s) => s.id === id));

test("reliability arithmetic matches the lessons and the reference", () => {
  close(num("a-what", "10-step run").ans, AG.chain(0.95, 10) * 100, 0.6);
  close(num("a-evals", "pass@3").ans, AG.passAt(0.9, 3) * 100, 0.05);
  close(num("a-evals", "pass^3").ans, AG.passAll(0.9, 3) * 100, 0.05);
  const ref = sectionText("ag-evals-observability");
  assert.ok(ref.includes((AG.passAt(0.9, 3) * 100).toFixed(1) + "%"));
  assert.ok(ref.includes((AG.passAll(0.9, 3) * 100).toFixed(1) + "%"));
  assert.ok(ref.includes(Math.round(AG.chain(0.95, 10) * 100) + "%"));
});

test("loop, multi-agent and cost arithmetic", () => {
  const toolCalls = AG.TRACE.filter((s) => s.tool).length;
  assert.equal(num("a-loop", "How many model calls").ans, toolCalls + 1);
  assert.equal(AG.TRACE.length, toolCalls + 1);
  assert.equal(num("a-multi", "whole run").ans, 20000 + 5 * 30000);
  close(num("a-frameworks", "runtime charge").ans, 2.5 * AG.MANAGED_RATE, 1e-9);
  close(num("a-frameworks", "total cost").ans, 3 * 3 + 2.5 * AG.MANAGED_RATE, 1e-9);
  assert.ok(sectionText("ag-hosting").includes("$" + AG.MANAGED_RATE.toFixed(2) + " per active session-hour"));
});

test("the track and reference part are complete and linked", () => {
  const ids = new Set(content.parts.flatMap((p) => p.sections.map((s) => s.id)));
  assert.equal(part.num, "VI");
  assert.ok(part.sections.length >= 12);
  for (const s of part.sections) assert.ok(s.id.startsWith("ag-") && s.summary && s.blocks.length >= 3, s.id);
  assert.equal(lessons.length, F.CURRICULUM.agents.length);
  assert.equal(new Set(lessons.map((l) => l.blurb)).size, lessons.length);
  for (const l of lessons) {
    assert.ok(ids.has(l.sec), l.id + " links a missing section " + l.sec);
    for (const s of l.steps) {
      if (s.t === "mc") {
        assert.ok(s.a >= 0 && s.a < s.choices.length, l.id);
        if (s.whyNot) assert.equal(s.whyNot.length, s.choices.length, l.id + ": " + s.q);
        if (s.whyNot) assert.equal(s.whyNot[s.a], null, l.id);
      }
      if (s.t === "explain") assert.ok(s.q && s.model && s.rubric.length >= 3, l.id);
      if (s.t === "triage") for (const c of s.cols) assert.ok(s.opts.some((o) => o[0] === c.ans), l.id + " " + c.name);
    }
  }
  const agentQuiz = quiz.filter((q) => q.part === "agents");
  assert.ok(agentQuiz.length >= 12);
  for (const q of agentQuiz) assert.ok(ids.has(q.sec) && q.a < q.choices.length, q.id);
  assert.equal(new Set(quiz.map((q) => q.id)).size, quiz.length, "quiz ids are unique");
});

test("new text has no em dashes and dated facts carry a date", () => {
  for (const t of [fs.readFileSync(path.join(__dirname, "..", "lessons-agents.js"), "utf8"), JSON.stringify(part), JSON.stringify(quiz.filter((q) => q.part === "agents"))]) assert.ok(!t.includes("—"));
  for (const id of ["ag-tools-protocols", "ag-frameworks", "ag-hosting"]) assert.match(sectionText(id), /December 2026/);
  assert.match(part.intro.join(" "), /December 2026/);
});

test("checking AI-generated analysis: every quoted number recomputes", () => {
  close(num("a-check-ai", "counted per customer").ans, (120 / 600) * 100, 0.05);
  close(num("a-check-ai", "How many times higher").ans, (120 / 600) / (450 / 7200), 0.05);
  const text = JSON.stringify(lesson("a-check-ai"));
  assert.ok(text.includes("525 / 1,500 = 35%") && Math.round((525 / 1500) * 100) === 35);
  assert.ok(text.includes("About 2 false positives") && 40 * 0.05 === 2);
  assert.ok(!text.includes("—"));
});
