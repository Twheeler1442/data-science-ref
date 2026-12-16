// Checks the "Guide me" planner: questions map to the right journey, the question's own words are picked up,
// every stage is complete and every check has a valid answer, and Claude's tailoring reply is parsed defensively.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const F = { labs: [], routes: {}, S: () => ({}), save() {}, esc: String, md: String };
const context = { window: { FG: F }, document: { addEventListener() {} }, location: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "guide-me.js"), "utf8"), context, { filename: "guide-me" });
const GM = F.GM;

test("questions map to the journey a data scientist would take", () => {
  const cases = {
    "Which customers will cancel in the next 90 days?": "classify",
    "Can we predict which subscribers are likely to churn?": "classify",
    "Flag fraudulent sign-ups before approval": "classify",
    "How much will each account spend next quarter?": "regress",
    "Predict the sale price of a home": "regress",
    "Forecast weekly install demand for next month": "forecast",
    "Did the reminder email increase orders?": "experiment",
    "Is the difference between the two landing pages significant?": "experiment",
    "Why did conversion drop last month?": "explain",
    "What drives upsell conversion?": "explain",
    "Segment our customers into groups for marketing": "segment",
    "Alert me when network latency is unusual": "anomaly",
    "Write a SQL query for monthly revenue by region": "query",
    "How do I clean a CSV with missing values and duplicates?": "clean",
    "How do I build an agent that answers questions about our data?": "agent",
    "What is a p-value?": "concept",
    "What is churn?": "concept",
    "Explain the bias-variance tradeoff": "concept",
  };
  for (const [q, want] of Object.entries(cases)) assert.equal(GM.classify(q), want, q);
});

test("the question's own outcome, row and time window are picked up", () => {
  const f = GM.extract("Which customers will cancel in the next 90 days?");
  assert.deepEqual([f.unit, f.verb, f.horizon], ["customer", "cancel", "within 90 days"]);
  assert.equal(GM.extract("How much will each account spend next quarter?").horizon, "within the next quarter");
  assert.equal(GM.extract("Rank service addresses for fiber expansion").unit, "address");
  const g = GM.extract("something vague");
  assert.deepEqual([g.target, g.unit], ["the outcome", "row"]);
});

test("every stage is complete, every check is answerable, and no placeholder is left unfilled", () => {
  const f = GM.extract("Which customers will cancel in the next 90 days?");
  for (const j of GM.journeys) {
    assert.ok(j.stages.length >= 4, j.id);
    for (const k of j.stages) {
      const s = GM.stages[k];
      assert.ok(s, j.id + ": unknown stage " + k);
      for (const field of ["h", "do", "why", "not"]) assert.ok(s[field] && s[field].length > 10, k + "." + field);
      assert.ok(s.links.length >= 1, k + " links");
      assert.ok(s.check && s.check.choices[s.check.a] && s.check.why, k + " check");
      const all = [s.h, s.do, s.why, s.not, s.check.q, s.check.why, ...s.check.choices].map((t) => GM.fill(t, f)).join(" ");
      assert.ok(!/\{[a-z]+\}/.test(all), k + " has an unfilled placeholder");
      assert.ok(!all.includes("—"), k + " has an em dash");
    }
  }
});

test("every journey starts by framing the question and ends with a decision or a check of the work", () => {
  const first = { classify: "frame", regress: "frame", forecast: "frame", experiment: "frameExp", explain: "defineMetric", segment: "frame", anomaly: "frame", query: "sqlGrain", clean: "profileData", agent: "agentDone" };
  for (const j of GM.journeys) assert.equal(j.stages[0], first[j.id], j.id);
  for (const id of ["classify", "regress"]) {
    const st = GM.journeys.find((j) => j.id === id).stages;
    assert.ok(st.indexOf("split") < st.indexOf("features") && st.indexOf("features") < st.indexOf("lockTest"), id + ": split before features before the test set");
    assert.ok(st.indexOf("baseline") < st.indexOf(id === "classify" ? "modelClass" : "modelReg"), id + ": baseline before models");
  }
});

test("Claude's tailoring reply is parsed defensively", () => {
  const keys = ["frame", "pull"];
  const ok = GM.parseTailor('Sure! {"stages": {"frame": "Use the subscriptions table — one row per account.", "pull": "Join billing", "bogus": "x"}, "trap": "Using cancel_reason as a feature."} Done.', keys);
  assert.deepEqual(Object.keys(ok.stages), ["frame", "pull"]);
  assert.ok(!ok.stages.frame.includes("—"));
  assert.equal(ok.trap, "Using cancel_reason as a feature.");
  assert.equal(GM.parseTailor("no json here", keys), null);
  assert.equal(GM.parseTailor('{"stages": {"other": "x"}}', keys), null);
  assert.equal(GM.parseTailor('{"stages": broken', keys), null);
});

test("experiments are about who was randomized, not the event counted", () => {
  assert.equal(GM.fields("Did the reminder email increase orders?", "experiment").unit, "customer");
  assert.equal(GM.fields("Did the new pricing page change signups for accounts?", "experiment").unit, "account");
  assert.equal(GM.fields("Which orders will be returned?", "classify").unit, "order");
});
