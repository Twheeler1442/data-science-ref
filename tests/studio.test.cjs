const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const initSqlJs = require("../vendor/sql-asm.js");
// No browser dependencies. Only the engine's color probe needs a DOM at load time.
const S = { labChecks: {} };
const F = { labs: [], S: () => S, esc: String, md: String, hl: String };
const context = {
  window: { FG: F, innerWidth: 1200 },
  document: { createElement: () => ({ style: {} }), documentElement: { appendChild() {} } },
};
for (const module of [
  "engine",
  "studio/core",
  "studio/fit",
  "studio/inference",
  "studio/charts",
  "studio/workspace",
  "studio/catalog",
  "studio/statistics",
  "studio/sql",
  "studio/models",
  "studio/network",
]) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", module + ".js"), "utf8"), context, {
    filename: module,
  });
}
const L = F.studio;
function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} vs ${expected}`);
}
const dataset = (key = "fiber", n = 160, seed = 42) => L.generate({ key, n, seed });
test("four seeded datasets have stable row prefixes, outcomes and history keys", () => {
  for (const key of Object.keys(L.datasets)) {
    const a = dataset(key),
      b = dataset(key, 320);
    assert.deepEqual(a.rows, b.rows.slice(0, a.n));
    assert.notDeepEqual(a.rows, dataset(key, 160, 301).rows);
    assert.equal(new Set(a.rows.map((r) => r.id)).size, a.n);
    assert.ok(a.events.every((e) => e.period < 0 && a.rows[e.id - 1].id === e.id));
    assert.ok(!a.features.includes(a.amount) && !a.features.includes(a.label));
    assert.ok(a.rows.every((r) => [0, 1].includes(r[a.label]) && a.numeric.every((k) => Number.isFinite(r[k]))));
  }
});
test("known values for population and sample variance, correlation and resampling", () => {
  close(L.variance([2, 4, 6]), 4);
  close(L.variance([2, 4, 6], 0), 8 / 3);
  close(L.correlation([1, 2, 3], [5, 3, 1]).r, -1);
  assert.equal(L.correlation([1, 1], [1, 2]), null);
  assert.equal(L.permutation([0, 1], [0, 1], 499, 1).p, 1);
  assert.ok(L.permutation([1, 1, 1], [7, 7, 7], 499, 1).p >= 1 / 500);
  assert.deepEqual(L.resample([1, 3, 4], 3, 20, 42), L.resample([1, 3, 4], 3, 20, 42));
});
test("Welch test and one-way F test match SciPy fixtures, including asymmetric sizes", () => {
  const a = [1, 2, 4, 6, 7],
    b = [5, 6, 8, 8, 9, 10, 11];
  const w = L.welch(a, b);
  close(w.df, 7.666328354487866);
  close(w.t, 2.9748153693861674);
  close(w.p, 0.01861457974221321);
  close(w.low, 0.9069222691724921);
  close(w.high, 7.378792016541793);
  close(L.welch(b, a, 0.01).p, w.p);
  close(L.welch(b, a).low, -w.high);
  close(L.tTail(0, 50), 1);
  close(L.critical(0.05, 1), 12.70620473617, 1e-7);
  const groups = [a, b, [3, 6, 6, 7]],
    f = L.anova(groups);
  close(f.f, 5.525187644341801);
  close(f.p, 0.018337482631534036);
  close(f.between + f.within, L.ss(groups.flat()));
  assert.equal(L.welch([1, 1], [2, 2]), null);
});
test("rates, power, and type I error", () => {
  const a = [1, 0, 1, 0],
    b = [0, 0, 0, 1];
  const m = L.rates(a, b, 0.05);
  close(m.diff, -0.25);
  assert.equal(m.small, true);
  close(m.p, L.rates(b, a, 0.05).p);
  close(L.power(0, 10, 20, 0.05).power, 0.05, 1e-6);
  assert.equal(L.power(2.5, 10, 100, 0.05).needed, 252);
});
test("every guided lab produces results with each dataset", () => {
  assert.equal(new Set(L.labs.map((l) => l.id)).size, 22);
  for (const key of Object.keys(L.datasets)) {
    const d = dataset(key, 80);
    for (const lab of L.labs) {
      const c = { d, lab, s: lab.init(d) };
      assert.ok(lab.controls(c).length);
      if (!lab.compute) continue;
      const result = lab.compute(c);
      assert.ok(result.quiz && result.walk.length >= 3, lab.id);
      assert.doesNotMatch(JSON.stringify(result), /NaN|undefined|Infinity/, lab.id);
    }
  }
});
test("split, scaler and cross-validation use only training rows", () => {
  const d = dataset(),
    s = L.settings(d, true),
    a = L.design(d, s);
  const idx = a.idx;
  assert.equal(new Set([...idx.train, ...idx.test]).size, d.n);
  assert.ok(idx.test.every((id) => !idx.train.includes(id)));
  const parts = L.folds(idx.train, 5);
  assert.deepEqual(parts.flatMap((p) => p.test).sort(), idx.train.slice().sort());
  assert.ok(parts.every((p) => p.train.every((i) => !p.test.includes(i) && !idx.test.includes(i))));
  const result = L.compare(d, s);
  idx.test.forEach((i) => {
    d.rows[i][s.features[0]] += 1e6;
    d.rows[i][s.target] ^= 1;
  });
  assert.deepEqual(L.design(d, s).encoder.spec, a.encoder.spec);
  assert.deepEqual(L.compare(d, s), result);
});
test("linear fit, nearest neighbor and CART make actual predictions", () => {
  const X = [[1], [2], [3], [4]],
    y = [0, 0, 1, 1];
  const s = { depth: 3, leaf: 1, k: 1, count: 15, penalty: 0 };
  const reg = L.fit("ridge", X, [3, 5, 7, 9], s, 42);
  close(reg.predict([5]), 11);
  for (const method of ["tree", "knn", "forest", "logit"]) {
    const model = L.fit(method, X, y, s, 42);
    assert.ok(model.predict([1]) < 0.5 && model.predict([4]) > 0.5, method);
  }
  const m = L.quality([0, 0], [1, 0], true);
  assert.equal(m.precision, null);
  close(m.recall, 0);
  assert.equal(L.quality([1, 0], [0, 0], true).auc, null);
});
test("analytical gradients match finite differences in every layer", () => {
  for (const activation of ["tanh", "relu", "sigmoid"]) {
    const net = L.network([3, 4, 2, 1], activation, 70),
      x = [0.35, 0.7, -0.4],
      y = 1,
      h = 1e-5;
    net.accumulate(x, y);
    for (const layer of net.layers)
      for (const u of layer)
        u.w.forEach((w, j) => {
          u.w[j] = w + h;
          const plus = L.loss(net.predict(x), y);
          u.w[j] = w - h;
          const minus = L.loss(net.predict(x), y);
          u.w[j] = w;
          close((plus - minus) / (2 * h), u.grad[j], 1e-6);
        });
  }
});
test("training is reproducible and validation and test never enter batches", () => {
  const d = dataset(),
    lab = L.labs.find((l) => l.id === "network-builder"),
    s = lab.init(d);
  for (const optimizer of ["adam", "sgd"]) {
    const run = L.training(d, { ...s, optimizer });
    const copy = L.training(d, { ...s, optimizer });
    assert.equal(new Set([...run.a.idx.train, ...run.a.idx.test, ...run.idx.test]).size, d.n);
    for (let i = 0; i < 15; i++) {
      run.epoch();
      copy.epoch();
    }
    assert.ok(run.history.at(-1).train < run.history[0].train);
    assert.deepEqual(run.history, copy.history);
    assert.ok(Number.isFinite(run.final().bce));
  }
});
test("every SQL step runs in the bundled SQLite worker and features match ID joins", async () => {
  let response;
  const worker = { initSqlJs, importScripts() {}, self: { postMessage: (v) => (response = v) } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../studio/query-worker.js"), "utf8"), worker);
  for (const key of Object.keys(L.datasets)) {
    const d = dataset(key, 80),
      data = { rows: d.rows, events: d.events };
    for (const lab of L.labs.filter((l) => l.tasks)) {
      const tasks = lab.tasks({ d, s: lab.init(d) });
      assert.equal(tasks.length, 3);
      for (const [, , , sql] of tasks) {
        await worker.self.onmessage({ data: { ...data, sql, solution: sql } });
        assert.ok(!response.error, `${sql} gave ${response.error}`);
        assert.deepEqual(response.result.rows, response.expected.rows);
      }
      if (lab.id === "sql-features") {
        assert.equal(response.result.rows.length, d.n);
        const pairs = response.result.rows.slice().reverse();
        L.attachFeature(d, pairs);
        L.attachFeature(d, pairs);
        assert.equal(d.features.filter((v) => v === "prior_avg").length, 1);
        for (const r of d.rows) {
          const values = d.events.filter((e) => e.id === r.id).map((e) => e.value);
          close(r.prior_avg, values.length ? L.mean(values) : 0);
        }
      }
    }
    await worker.self.onmessage({ data: { ...data, sql: "SELECT id FROM observations WHERE 0" } });
    assert.equal(response.result.cols.length, 1);
    assert.equal(response.result.rows.length, 0);
    await worker.self.onmessage({ data: { ...data, sql: "DELETE FROM observations" } });
    assert.match(response.error, /read-only/);
  }
});
test("the walkthrough reports the applied gradient, L2 term and Adam or SGD step", () => {
  for (const optimizer of ["adam", "sgd"]) {
    const net = L.network([2, 2, 1], "tanh", 41),
      unit = net.layers[0][0],
      before = unit.w[0],
      bias = unit.w.at(-1);
    net.accumulate([0.8, 1], 1);
    net.accumulate([-0.5, 0.4], 0);
    const raw = unit.grad[0] / 2,
      lr = 0.03,
      penalty = 0.1;
    const direction = (g) => (optimizer === "adam" ? g / (Math.abs(g) + 1e-8) : g);
    const biasChange = lr * direction(unit.grad.at(-1) / 2);
    net.apply(2, { optimizer, lr, penalty });
    const u = net.lastUpdate;
    assert.equal(u.t, 1);
    assert.equal(u.n, 2);
    close(u.dataGrad, raw);
    close(u.before, before);
    close(u.direction, direction(raw + penalty * before));
    close(u.after, before - lr * u.direction);
    close(u.after, unit.w[0]);
    close(unit.w.at(-1), bias - biasChange);
  }
});
