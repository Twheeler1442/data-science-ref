{
  const F = window.FG,
    L = F.studio,
    M = F.ml;
  const { sequence, mean, sum, shuffle } = L;
  const distance2 = (x, y) => sum(x.map((v, j) => (v - y[j]) ** 2));
  // The test set stays outside both fitting and model selection. The same IDs
  // are held back across all models, including the network.
  function split(d, s) {
    const ids = shuffle(
      sequence(d.n, (i) => i),
      F.rng(d.seed + 704),
    );
    const n = Math.round(d.n * s.holdout);
    return { train: ids.slice(n), test: ids.slice(0, n) };
  }
  function design(d, s, idx = split(d, s)) {
    const train = idx.train.map((i) => d.rows[i]),
      test = idx.test.map((i) => d.rows[i]);
    const encoder = M.encoder(train, s.features, {});
    const x = (rows) => (s.scale ? encoder.X(rows) : rows.map((r) => s.features.map((k) => r[k])));
    const y = (rows) => rows.map((r) => r[s.target]);
    return { train, test, encoder, X: x(train), y: y(train), Z: x(test), actual: y(test), idx };
  }
  function neighbors(X, y, k) {
    const nearest = (x) =>
      X.map((r, i) => ({ i, d: Math.sqrt(distance2(x, r)) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, k);
    return { nearest, predict: (x) => mean(nearest(x).map((p) => y[p.i])) };
  }
  // Squared-error reduction is proportional to Gini reduction for binary y.
  // Each split scans sorted features once after sorting, using prefix sums.
  function trees(X, y, s, random, forest) {
    const columns = sequence(X[0].length, (i) => i);
    const importance = columns.map(() => 0);
    function grow(ids, depth) {
      const n = ids.length,
        total = sum(ids.map((i) => y[i])),
        value = total / n;
      const node = { n, value };
      if (depth >= s.depth || n < 2 * s.leaf || ids.every((i) => y[i] === y[ids[0]])) return node;
      const subset = forest
        ? shuffle(columns, random).slice(0, Math.max(1, Math.floor(Math.sqrt(columns.length))))
        : columns;
      let gain = 1e-9,
        best;
      for (const j of subset) {
        const sorted = ids.slice().sort((a, b) => X[a][j] - X[b][j]);
        let a = 0;
        for (let i = 1; i < n; i++) {
          a += y[sorted[i - 1]];
          const low = X[sorted[i - 1]][j],
            high = X[sorted[i]][j];
          if (i < s.leaf || n - i < s.leaf || low === high) continue;
          const g = (a * a) / i + (total - a) ** 2 / (n - i) - (total * total) / n;
          if (g > gain) {
            gain = g;
            best = { j, cut: (low + high) / 2 };
          }
        }
      }
      if (!best) return node;
      const { j, cut } = best;
      importance[j] += gain;
      const left = ids.filter((i) => X[i][j] <= cut),
        right = ids.filter((i) => X[i][j] > cut);
      return { ...node, j, cut, gain, left: grow(left, depth + 1), right: grow(right, depth + 1) };
    }
    function trace(x, tree = roots[0]) {
      const route = [tree];
      while (tree.left) {
        tree = x[tree.j] <= tree.cut ? tree.left : tree.right;
        route.push(tree);
      }
      return route;
    }
    const roots = sequence(forest ? s.count : 1, () =>
      grow(
        sequence(X.length, (i) => (forest ? Math.floor(random() * X.length) : i)),
        0,
      ),
    );
    const scores = (x) => roots.map((tree) => trace(x, tree).at(-1).value);
    return {
      roots,
      scores,
      trace,
      predict: (x) => mean(scores(x)),
      importance: importance.map((v) => v / (sum(importance) || 1)),
    };
  }
  function fit(method, X, y, s, seed) {
    switch (method) {
      case "ridge":
        return M.linreg(X, y, s.penalty);
      case "logit":
        return M.logreg(X, y, { l2: s.penalty, iters: 180 });
      case "knn":
        return neighbors(X, y, s.k);
      case "tree":
      case "forest":
        return trees(X, y, s, F.rng(seed), method === "forest");
      default:
        throw Error("Unknown model " + method);
    }
  }
  function quality(p, y, binary, threshold = 0.5) {
    if (binary) {
      const m = M.confusion(p, y, threshold);
      const both = y.some(Boolean) && y.some((v) => !v);
      return {
        ...m,
        auc: both ? M.auc(p, y) : null,
        precision: m.TP + m.FP ? m.precision : null,
        recall: m.TP + m.FN ? m.recall : null,
        score: mean(p.map((v, i) => (v - y[i]) ** 2)),
      };
    }
    return { score: M.rmse(p, y), mae: M.mae(p, y), r2: y.some((v) => v !== y[0]) ? M.r2(p, y) : null };
  }
  function evaluate(d, s, method) {
    const data = design(d, s);
    const { X, y, Z, actual } = data;
    const model = fit(method, X, y, s, d.seed + 119);
    const predictions = Z.map((x) => model.predict(x));
    const assess = (p, y) => quality(p, y, s.binary, s.threshold);
    const baseline = assess(
      actual.map(() => mean(y)),
      actual,
    );
    return {
      ...data,
      model,
      predictions,
      baseline,
      testScore: assess(predictions, actual),
      trainScore: assess(
        X.map((x) => model.predict(x)),
        y,
      ),
    };
  }
  function folds(ids, k) {
    return sequence(k, (j) => ({
      train: ids.filter((_, i) => i % k !== j),
      test: ids.filter((_, i) => i % k === j),
    }));
  }
  function compare(d, s) {
    const { train } = split(d, s),
      parts = folds(train, s.folds);
    const methods = [s.binary ? "logit" : "ridge", "knn", "tree", "forest"];
    return methods
      .map((method) => {
        const scores = parts.map((idx, i) => {
          const { X, y, Z, actual } = design(d, s, idx);
          const model = fit(method, X, y, s, d.seed + 119 + i);
          return quality(
            Z.map((x) => model.predict(x)),
            actual,
            s.binary,
          ).score;
        });
        return { method, scores, avg: mean(scores), spread: L.sd(scores) };
      })
      .sort((a, b) => a.avg - b.avg);
  }
  Object.assign(L, { distance2, split, design, fit, quality, evaluate, folds, compare });
}
