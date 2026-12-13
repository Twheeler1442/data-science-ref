{
  const F = window.FG,
    L = F.studio,
    M = F.ml;
  const { esc, tableMini } = F;
  const { select, range, hint, detail, mean, sd, sum, fmt: f, pct, scatter, bars, sequence, btn } = L;
  const names = {
    ridge: "Linear / ridge",
    logit: "Logistic",
    knn: "Nearest neighbors",
    tree: "Decision tree",
    forest: "Random forest",
  };
  const add = (spec) => L.register({ part: "ml", ...spec });
  function settings(d, binary = false) {
    return {
      binary,
      target: binary ? d.label : d.amount,
      features: [...d.features.slice(0, 4), "variant", ...(d.fields.prior_avg ? ["prior_avg"] : [])],
      holdout: 0.2,
      scale: true,
      penalty: 0.01,
      threshold: 0.5,
      row: 1,
      depth: 4,
      leaf: 4,
      count: 15,
      k: 7,
      method: "tree",
      folds: 5,
    };
  }
  const pickTarget = ({ d, s }) =>
    select(s, "target", "Predict", s.binary ? [d.label] : [d.amount, ...Object.keys(d.vars)], d.fields[s.target]);
  const task = ({ d, s }) =>
    select(
      s,
      "target",
      "Target and task",
      [
        [d.label, `Classify · ${d.label}`],
        [d.amount, `Predict · ${d.amount}`],
      ],
      d.fields[s.target],
    );
  function features({ s, d }) {
    return (
      `<fieldset class="exp-fields"><legend>Input variables · ${s.features.length}</legend>${d.features
        .filter((k) => k !== s.target && !d.derived?.[k]?.keys.includes(s.target))
        .map(
          (k) => `<label>
      <input type="checkbox" data-field="use_${k}" ${s.features.includes(k) ? "checked" : ""} ${s.features.includes(k) && s.features.length === 1 ? "disabled" : ""}>
      <span><b>${k}</b><small>${esc(d.fields[k])}</small></span></label>`,
        )
        .join("")}</fieldset>` +
      (!d.fields.prior_avg ? `<a class="exp-link" href="#lab-sql-features">Build an input with SQL →</a>` : "")
    );
  }
  const holdout = (c) =>
    select(
      c.s,
      "holdout",
      "Held-out test rows",
      [
        [0.15, "15%"],
        [0.2, "20%"],
        [0.3, "30%"],
        [0.4, "40%"],
      ],
      "Shuffled once by seed. Both outcome columns and the ID stay out of X.",
    );
  const cutoff = (s) => range(s, "threshold", "Positive cutoff", 0.05, 0.95, 0.05, (v) => pct(v, 0));
  const penalty = (s) =>
    select(
      s,
      "penalty",
      "L2 penalty λ",
      [[0, "0 · unpenalized"], 0.001, 0.01, 0.1, 1, 10],
      "Larger values shrink coefficients toward zero.",
    );
  const testRow = (c) => range(c.s, "row", "Inspect test row", 1, Math.round(c.d.n * c.s.holdout));
  function change({ s, d }, key, value, old) {
    if (key === "target") {
      s.binary = s.target === d.label;
      s.features = s.features.filter((k) => k !== s.target && !d.derived?.[k]?.keys.includes(s.target));
      if (!s.features.length) s.features = [d.features.find((k) => k !== s.target)];
    }
    if (key.startsWith("use_")) {
      const feature = key.slice(4);
      s.features = d.features.filter((k) => (k === feature ? value : s.features.includes(k)));
    }
    if (key === "holdout") s.row = 1;
    return key.startsWith("use_") || ["holdout", "target", "method", "scale"].includes(key);
  }

  const inputTable = (s, data) =>
    detail(
      "See how one row becomes model inputs",
      hint(
        "Learn the center and population SD on training rows only. A constant column uses a divisor of one. Then transform the test row with those same values.",
      ) +
        tableMini(
          ["Input", "Raw", "Train mean", "Divisor", "Model input"],
          data.encoder.spec.map(({ f: k, mu, sd }, j) => [
            k,
            f(data.test[s.row - 1][k]),
            f(mu),
            f(sd),
            f(data.Z[s.row - 1][j], 3),
          ]),
        ),
    );
  function pythonData(s, data) {
    return `import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn import linear_model, ensemble, tree, neighbors, metrics

df = pd.read_csv("observations.csv")
cols = ${JSON.stringify(s.features)}
y = df["${s.target}"].to_numpy()
# Positions are zero-based, in the original CSV order.
test = np.array([${data.idx.test.join(", ")}])
train = np.setdiff1d(np.arange(len(df)), test)
X = df[cols].to_numpy(dtype=float)
${s.scale ? "scale = StandardScaler().fit(X[train])\nX = scale.transform(X)" : "# Keep the original units."}`;
  }
  function pythonModel(s, data, method, d) {
    const type = s.binary ? "Classifier" : "Regressor";
    const constructor = {
      ridge: `linear_model.Ridge(alpha=${s.penalty} * len(train))`,
      logit: `linear_model.LogisticRegression(${s.penalty ? `C=1/(${s.penalty} * len(train))` : "C=1e10"}, max_iter=1000)`,
      tree: `tree.DecisionTree${type}(max_depth=${s.depth}, min_samples_leaf=${s.leaf}, random_state=${d.seed})`,
      forest: `ensemble.RandomForest${type}(n_estimators=${s.count}, max_features="sqrt", max_depth=${s.depth}, min_samples_leaf=${s.leaf}, random_state=${d.seed})`,
      knn: `neighbors.KNeighbors${type}(n_neighbors=${s.k})`,
    }[method];
    return `${pythonData(s, data)}
model = ${constructor}
model.fit(X[train], y[train])
${
  s.binary
    ? `p = model.predict_proba(X[test])[:, list(model.classes_).index(1)]
print(metrics.confusion_matrix(y[test], p >= ${s.threshold}, labels=[0, 1]))
print("Brier score", np.mean((p-y[test])**2))`
    : `pred = model.predict(X[test])
print("RMSE", np.sqrt(metrics.mean_squared_error(y[test], pred)))
print("MAE", metrics.mean_absolute_error(y[test], pred))`
}`;
  }
  const pythonNote =
    "Install pandas, NumPy and scikit-learn. This uses the same holdout positions. Solvers, tie handling and random trees can differ.";
  const scoreName = (s) => (s.binary ? "Brier score" : "RMSE");
  function stats(s, a) {
    const q = a.testScore;
    return s.binary
      ? [
          ["Test accuracy", pct(q.accuracy)],
          ["Precision", pct(q.precision)],
          ["Recall", pct(q.recall)],
          ["ROC AUC", f(q.auc, 3)],
        ]
      : [
          ["Train RMSE", f(a.trainScore.score)],
          ["Test RMSE", f(q.score)],
          ["Test MAE", f(q.mae)],
          ["Test R²", f(q.r2, 3)],
        ];
  }
  function comparison(s, a) {
    const { testScore: q, baseline: b, trainScore: t } = a;
    return `Test ${scoreName(s)} is **${f(q.score, 4)}** versus ${f(b.score, 4)} for always reporting the training mean. ${q.score < b.score ? "The model improves on that baseline." : "The simple baseline does at least as well."} Training ${scoreName(s)} is ${f(t.score, 4)}.`;
  }
  const firstStep = (s, a) => [
    "Define X and y, then split",
    `Predict **${s.target}** from ${s.features.join(", ")}. Keep ${a.test.length} rows separate. ${s.scale ? "Fit the scaler using only the training set so holdout values cannot influence it." : "Use the original input units."}`,
    `X train = ${a.train.length} × ${s.features.length}     X test = ${a.test.length} × ${s.features.length}`,
  ];
  const lastStep = (s, a) => [
    "Compare with a simple baseline",
    s.binary
      ? "The Brier score averages squared probability errors before thresholding. Lower is better. A dash means precision or recall has a zero denominator."
      : "MAE averages absolute misses. RMSE squares each miss before averaging and taking a square root, so a few large misses matter more. R² can be negative when a constant test mean beats the model.",
    `${scoreName(s)} on test = ${f(a.testScore.score, 4)}     baseline = ${f(a.baseline.score, 4)}`,
  ];
  const rowTxt = (s, a) =>
    `ID ${a.test[s.row - 1].id} · ${s.binary ? "p" : "ŷ"} = ${f(a.predictions[s.row - 1], 4)} · actual = ${f(a.actual[s.row - 1])}`;
  function predictions(s, a) {
    const i = s.row - 1;
    const rows = [
      i,
      ...a.test
        .map((r, j) => j)
        .filter((j) => i !== j)
        .slice(0, 7),
    ];
    return detail(
      "Inspect test predictions",
      tableMini(
        ["ID", "Actual", s.binary ? "Probability" : "Prediction", s.binary ? "Decision" : "Residual"],
        rows.map((j) => [
          a.test[j].id,
          a.actual[j],
          f(a.predictions[j], 4),
          s.binary ? +(a.predictions[j] >= s.threshold) : f(a.actual[j] - a.predictions[j], 3),
        ]),
      ),
    );
  }
  const matrix = (q) =>
    tableMini(
      ["Actual ↓", "Predict 0", "Predict 1"],
      [
        ["0", q.TN + " true negatives", q.FP + " false positives"],
        ["1", q.FN + " false negatives", q.TP + " true positives"],
      ],
    );
  function roc(a) {
    const { predictions: p, actual: y, testScore: q } = a;
    if (q.auc == null)
      return hint("Only one class appears in this holdout. Resample before interpreting the ROC.");
    const cuts = [Infinity, ...new Set(p.slice().sort((a, b) => b - a))];
    const pairs = cuts.map((t) => {
      const h = M.confusion(p, y, t);
      return [h.FP / (h.TN + h.FP), h.recall];
    });
    return L.plot({
      x: [0, 1],
      y: [0, 1],
      xLabel: "False positive rate",
      yLabel: "True positive rate",
      keys: ["ROC curve", "Chance", "Current cutoff"],
      draw: ({ X, Y, path }) =>
        path(
          [
            [0, 0],
            [1, 1],
          ],
          1,
          "5 4",
        ) +
        path(pairs, 0) +
        L.dot(X(q.FP / (q.TN + q.FP)), Y(q.recall), 2, 6, "At selected cutoff"),
    });
  }
  function residuals(s, a) {
    const pts = a.actual.map((v, i) => [a.predictions[i], v - a.predictions[i], 0, a.test[i].id]);
    return scatter(
      pts,
      "Predicted " + s.target,
      "Actual − predicted",
      ["Test row", "Zero error"],
      L.bounds(a.predictions, 0).map((x) => [x, 0]),
      s.row - 1,
    );
  }
  const linear = (binary) => ({
    id: binary ? "logistic-fit" : "ridge",
    sec: binary ? "classification-models" : "regression-models",
    lesson: binary ? "logistic" : "least-squares",
    title: binary ? "Logistic regression and cutoffs" : "Linear and ridge regression",
    art: binary ? "roc" : "scatter",
    keywords:
      "regularization L2 coefficients slope features predict residuals train test " +
      (binary ? "sigmoid probability precision recall binary ROC" : "OLS multiple regression RMSE MAE R squared"),
    blurb: binary
      ? "A 60% estimate can lead to two different decisions. See how a cutoff turns a chance into a yes or no."
      : "Break one numeric prediction into the amount each input adds or subtracts.",
    intro: binary
      ? "The model combines the inputs into one score and converts it to a probability. Pick a row, then change the cutoff and look for false alarms and missed events."
      : "A model can give two related columns large weights that partly cancel out. A ridge penalty discourages large weights. See whether that helps on fresh rows.",
    init: (d) => settings(d, binary),
    change,
    controls: (c) =>
      (binary ? hint(`Predict **${c.d.label}** · ${c.d.event}.`) : pickTarget(c)) +
      features(c) +
      holdout(c) +
      penalty(c.s) +
      (binary ? cutoff(c.s) : "") +
      testRow(c),
    compute({ s, d }) {
      const method = binary ? "logit" : "ridge",
        a = L.evaluate(d, s, method),
        { model: m, testScore: q } = a;
      const contrib = m.w.map((w, j) => w * a.Z[s.row - 1][j]),
        z = sum(contrib) + m.b;
      return {
        title: binary ? "Test ROC curve" : "Residuals on unseen rows",
        scenario: a,
        stats: stats(s, a),
        chart: binary ? roc(a) : residuals(s, a),
        insight:
          comparison(s, a) +
          (binary
            ? ` At ${pct(s.threshold)}, the model flags ${q.TP + q.FP} rows and misses ${q.FN} events.`
            : " Look for a curve or a widening fan in the residuals."),
        extra:
          (binary ? matrix(q) : "") +
          detail(
            "Trace the prediction · ID " + a.test[s.row - 1].id,
            tableMini(
              ["Term", "Input", "Weight", "Contribution"],
              [
                ["Intercept", 1, f(m.b, 4), f(m.b, 4)],
                ...s.features.map((k, j) => [k, f(a.Z[s.row - 1][j], 3), f(m.w[j], 4), f(contrib[j], 4)]),
              ],
            ) + hint(rowTxt(s, a)),
            true,
          ) +
          inputTable(s, a) +
          predictions(s, a),
        walk: [
          firstStep(s, a),
          [
            binary ? "Fit the log odds" : "Fit an intercept and weights",
            binary
              ? "Minimize average binary cross-entropy with 180 full-batch Adam updates. The intercept is unpenalized. Holding other features fixed, a one-SD increase in a feature adds its coefficient to log odds."
              : "Minimize mean squared error plus λ times the squared weights. The intercept stays unpenalized. At λ = 0 this becomes ordinary least squares. A coefficient measures the fitted change per input SD with other inputs fixed.",
            `λ = ${s.penalty}     intercept = ${f(m.b, 4)}\nFirst term = ${f(m.w[0], 4)} × ${f(a.Z[s.row - 1][0], 3)} ≈ ${f(contrib[0], 4)}`,
          ],
          [
            binary ? "Convert the score to a decision" : "Explain one prediction",
            binary
              ? "Pass the weighted sum through the sigmoid. Predict 1 when the probability reaches the cutoff. Changing the cutoff changes decisions while preserving the ranking."
              : "Add all contributions, including the intercept. A positive residual means the prediction was too low.",
            `z = ${f(m.b, 4)} + (${f(sum(contrib), 4)}) ≈ ${f(z, 4)}\n${binary ? `p = 1 / (1 + exp(−z)) ≈ ${f(a.predictions[s.row - 1], 4)} → class ${+(a.predictions[s.row - 1] >= s.threshold)}\n` : ""}${rowTxt(s, a)}`,
          ],
          ...(binary
            ? [
                [
                  "Understand the tradeoff",
                  "Precision asks what fraction of flags were correct. Recall asks what fraction of actual positives were found. The ROC curve repeats the calculation at all score thresholds.",
                  `Precision = ${q.TP} / ${q.TP + q.FP} → ${pct(q.precision)}     Recall = ${q.TP} / ${q.TP + q.FN} → ${pct(q.recall)}`,
                ],
              ]
            : []),
          lastStep(s, a),
        ],
        tryIt: binary
          ? "Move the cutoff from 80% to 20%. Track false positives and recall. In a real project, choose this threshold on validation data and check it once on untouched test rows."
          : "Remove all but one input. Then add predictors and increase λ. Look for a smaller gap between training and test errors. Use cross-validation to choose the final configuration.",
        python: pythonModel(s, a, method, d),
        pythonNote,
        quiz: binary
          ? [
              "What changes when you lower only the cutoff?",
              ["The learned weights", "The number of positive flags can rise", "The ROC AUC must rise"],
              1,
              "The scores and their ranking stay the same. The cutoff only controls which scores count as positive.",
            ]
          : [
              "A residual equals +12. What happened?",
              ["The prediction was 12 too low.", "The prediction was 12 too high.", "The model is unbiased."],
              0,
              "Residual = actual − prediction. A positive value means actual exceeded the prediction.",
            ],
      };
    },
  });
  add(linear(false));
  add(linear(true));
  Object.assign(L, {
    settings,
    features,
    holdout,
    cutoff,
    modelChange: change,
    inputTable,
    pythonData,
    matrix,
    firstStep,
    pythonNote,
  });
  add({
    id: "forest",
    art: "tree",
    lesson: "ml-ensembles",
    sec: "tree-based-models",
    title: "Decision trees and random forests",
    keywords: "CART classification regression splits bootstrap ensemble random forest importance",
    blurb: "Follow a row down a decision tree, then compare that one answer with the average from a forest.",
    intro: "A split sends similar training rows down the same branch. Read the conditions your row satisfies and see which training outcomes contribute to its prediction.",
    init: (d) => ({ ...settings(d, true), scale: false }),
    change,
    controls: (c) =>
      task(c) +
      select(c.s, "method", "Estimator", [
        ["tree", "One decision tree"],
        ["forest", "Random forest"],
      ]) +
      range(c.s, "depth", "Maximum depth", 1, 8) +
      range(c.s, "leaf", "Minimum rows per leaf", 1, 20) +
      (c.s.method === "forest" ? select(c.s, "count", "Trees", [5, 15, 30]) : "") +
      features(c) +
      holdout(c) +
      (c.s.binary ? cutoff(c.s) : "") +
      testRow(c),
    compute({ d, s }) {
      const a = L.evaluate(d, s, s.method),
        model = a.model,
        x = a.Z[s.row - 1],
        trace = model.trace(x),
        votes = model.scores(x);
      const forest = s.method === "forest",
        root = trace[0],
        leaf = trace.at(-1);
      const path = trace.map((node, i) => [
        i,
        node.n,
        f(node.value, 3),
        node.left
          ? `${s.features[node.j]} = ${f(x[node.j])} ${x[node.j] <= node.cut ? "≤" : ">"} ${f(node.cut, 4)}`
          : "Leaf",
      ]);
      return {
        title: "Share of split improvement",
        scenario: a,
        stats: stats(s, a),
        chart: bars(
          s.features,
          model.importance.map((x) => x * 100),
          "%",
        ),
        insight:
          comparison(s, a) +
          " Split gains reward useful partitions, but can favor inputs with many possible cut points. They cannot establish a causal effect.",
        extra:
          detail(
            `ID ${a.test[s.row - 1].id} · ${forest ? "first tree" : "decision path"}`,
            tableMini(["Depth", "Rows", "Mean y", "Branch taken"], path) +
              hint(rowTxt(s, a)) +
              (forest ? hint(`Tree predictions → ${votes.map((x) => f(x, 2)).join(", ")}`) : ""),
            true,
          ) +
          (s.binary ? matrix(a.testScore) : "") +
          predictions(s, a),
        walk: [
          firstStep(s, a),
          [
            "Find a split",
            `Try cut points between distinct values. Choose the largest decrease in squared error. ${s.binary ? "With a binary target this gives the same ordering as Gini improvement." : ""} Each child needs at least ${s.leaf} rows.`,
            root.left
              ? `First split → ${s.features[root.j]} ≤ ${f(root.cut, 4)}\n${root.left.n} left + ${root.right.n} right = ${root.n} training rows`
              : "No split improved the fit under these constraints.",
          ],
          [
            "Follow a single observation",
            "At every node compare the chosen input with the cut point. Predict the training outcome mean at the last node. With a binary label this is the fraction of events.",
            `Depth ${trace.length - 1} · ${leaf.n} rows in leaf · ${f(leaf.value, 4)} prediction`,
          ],
          [
            forest ? "Average the trees" : "Control complexity",
            forest
              ? `Each of the ${s.count} trees draws rows with replacement. Every split considers a random subset of ${Math.floor(Math.sqrt(s.features.length))} inputs. Averaging reduces sensitivity to any one draw.`
              : "Deep trees can fit highly specific groups. A larger minimum leaf size prevents tiny leaves. Try the forest to average different partitions.",
            rowTxt(s, a),
          ],
          lastStep(s, a),
        ],
        tryIt:
          "Set depth to 8 and minimum leaf size to 1. Compare train and test errors. Keep the same rows and switch to a forest.",
        python: pythonModel(s, a, s.method, d),
        pythonNote,
        quiz: [
          "Why randomize the features available at each split?",
          [
            "To remove the need for a test set",
            "To guarantee identical trees",
            "To reduce correlation among the trees",
          ],
          2,
          "Averaging helps most when individual errors differ. Random feature subsets encourage different splits.",
        ],
      };
    },
  });

  add({
    id: "neighbors",
    art: "scatter",
    lesson: "ml-knn-svm",
    sec: "classification-models",
    title: "Nearest neighbors and scaling",
    keywords: "KNN Euclidean distance classification regression scaling standardization neighbors",
    blurb: "Which past examples count as similar? A change of units can rearrange the entire list.",
    intro: "Choose two measurements with different ranges. Compare distances in their original units and after scaling, then see which rows get a vote.",
    init: (d) => settings(d, true),
    change,
    controls: (c) =>
      task(c) +
      range(c.s, "k", "Neighbors k", 1, 25) +
      `<label class="exp-tick"><input type="checkbox" data-field="scale" ${c.s.scale ? "checked" : ""}> Standardize inputs</label>` +
      features(c) +
      holdout(c) +
      (c.s.binary ? cutoff(c.s) : "") +
      testRow(c),
    compute({ d, s }) {
      const a = L.evaluate(d, s, "knn"),
        x = a.Z[s.row - 1],
        nearest = a.model.nearest(x),
        one = nearest[0],
        outcomes = nearest.map((n) => a.y[n.i]);
      const terms = x.map((v, j) => (v - a.X[one.i][j]) ** 2);
      return {
        title: "Distance to each selected neighbor",
        scenario: a,
        stats: stats(s, a),
        chart: L.lines([nearest.map(({ d }, i) => [i + 1, d])], "Neighbor rank", "Euclidean distance", [
          "Distance from selected test row",
        ]),
        insight: `**${rowTxt(s, a)}**. ${comparison(s, a)}`,
        extra:
          detail(
            "Neighbors in order",
            tableMini(
              ["Rank", "ID", "Distance", s.target, ...s.features],
              nearest.map(({ i, d }, j) => [
                j + 1,
                a.train[i].id,
                f(d, 4),
                a.y[i],
                ...s.features.map((k) => f(a.train[i][k])),
              ]),
            ),
            true,
          ) +
          (s.scale ? inputTable(s, a) : "") +
          (s.binary ? matrix(a.testScore) : ""),
        walk: [
          firstStep(s, a),
          [
            "Compute distance to a training row",
            "Subtract each coordinate, square it, add the terms and take a square root. Raw variables with large units can dominate the sum.",
            `Distance to ID ${a.train[one.i].id} = √(${terms.map((x) => f(x, 3)).join(" + ")}) ≈ ${f(one.d, 4)}`,
          ],
          [
            "Select the closest k",
            "The algorithm stores training rows. At prediction time, it ranks them by distance. All selected neighbors have equal weight here.",
            `Largest selected distance = ${f(nearest.at(-1).d, 4)}`,
          ],
          [
            "Average the outcomes",
            s.binary
              ? "The share of positive neighbors estimates an event probability. Apply your cutoff to make a decision."
              : "Take the mean numeric outcome of the selected neighbors.",
            `Prediction = ${f(sum(outcomes))} / ${s.k} ≈ ${f(mean(outcomes), 4)}`,
          ],
          lastStep(s, a),
        ],
        tryIt:
          "On fiber data, watch the first five neighbor IDs as you turn scaling off. Then change k from 1 to 25. Look for the cost of smoothing over dissimilar rows.",
        python: pythonModel(s, a, "knn", d),
        pythonNote,
        quiz: [
          "With k = 1 and no identical inputs, why might training error be zero?",
          [
            "Every training point is its own nearest neighbor.",
            "All future points have a perfect match.",
            "Scaling removes noise.",
          ],
          0,
          "A training point is distance zero from itself. Its unseen neighbors can have very different outcomes.",
        ],
      };
    },
  });

  add({
    id: "segments",
    art: "cluster",
    lesson: "kmeans",
    sec: "unsupervised-learning",
    title: "Cluster real columns with k-means",
    keywords: "centroids K means unsupervised inertia elbow cluster segmentation",
    blurb: "Build groups from measurements you choose and write a plain-language description of each one.",
    intro: "Leave the answer column aside. Decide which differences should count when grouping two rows, then inspect the typical values in each cluster.",
    init: (d) => ({ ...settings(d), target: "", features: d.features.slice(0, 3), k: 3, start: 1 }),
    controls: (c) =>
      range(c.s, "k", "Clusters k", 2, 7) +
      range(c.s, "start", "Initialization seed", 1, 30) +
      features(c) +
      hint(
        "The first two selected inputs set the axes. With one input, the vertical axis is row ID. Outcomes are excluded from fitting.",
      ),
    change,
    compute({ s, d }) {
      const enc = M.encoder(d.rows, s.features, {}),
        X = enc.X(d.rows),
        { labels, centers, inertia } = M.kmeans(X, s.k, s.start, 80);
      const clusters = centers.map((_, j) => d.rows.filter((r, i) => labels[i] === j));
      const elbows = sequence(7, (i) => [i + 1, M.kmeans(X, i + 1, s.start, 80).inertia]);
      const [x, y] = s.features;
      const names = clusters.map((_, j) => "Group " + (j + 1));
      return {
        title: "Projection of standardized clusters",
        stats: [
          ["Inputs", s.features.length],
          ["Clusters", s.k],
          ["Inertia", f(inertia)],
          ["Smallest group", Math.min(...clusters.map((a) => a.length))],
        ],
        chart: scatter(
          d.rows.map((r, i) => [r[x], y ? r[y] : r.id, labels[i], r.id]),
          x,
          y || "Row ID",
          names,
        ),
        insight: `The algorithm assigns each row using all ${s.features.length} standardized inputs. The plot displays original units. ${clusters.some((a) => a.length === 0) ? "Some clusters are empty. Reduce k or select a more varied input." : "Overlapping colors can reflect separation on a hidden dimension."}`,
        extra:
          detail(
            "Cluster profiles in original units",
            tableMini(
              ["Cluster", "Rows", ...s.features, "Event rate"],
              clusters.map((a, i) => [
                i + 1,
                a.length,
                ...s.features.map((k) => (a.length ? f(mean(a.map((r) => r[k]))) : "—")),
                a.length ? pct(mean(a.map((r) => r[d.label]))) : "—",
              ]),
            ),
            true,
          ) +
          detail(
            "Compare k from 1 to 7",
            L.lines([elbows], "Number of clusters", "Within-cluster sum of squares", [
              "One initialization per k",
            ]) +
              hint(
                "Look for diminishing improvements. A local optimum can create a bump. Repeat with different initializations.",
              ),
            true,
          ),
        walk: [
          [
            "Choose a definition of similarity",
            "Every selected column contributes squared distance. Standardization puts them on comparable scales. Group numbers are arbitrary.",
            `Matrix = ${d.n} × ${s.features.length}`,
          ],
          [
            "Assign and update",
            "Initialize centers with k-means++. Assign rows to the nearest center, replace each center by the mean of its assigned inputs and repeat until stable or 80 iterations.",
            `ID 1 → group ${labels[0] + 1} · squared distance ${f(L.distance2(X[0], centers[labels[0]]), 3)}`,
          ],
          [
            "Measure compactness",
            "Inertia adds squared distances to assigned centers. Small values alone favor more groups. Use the profiles to judge whether the distinctions would change an action.",
            `Σ ||xᵢ − centerᵢ||² = ${f(inertia)}`,
          ],
        ],
        tryIt:
          "Add the random-noise variable, then change the initialization seed. Compare profiles and sizes instead of relying on group numbers.",
        python: `import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
df = pd.read_csv("observations.csv")
cols = ${JSON.stringify(s.features)}
X = StandardScaler().fit_transform(df[cols])
km = KMeans(n_clusters=${s.k}, n_init=1, random_state=${s.start}).fit(X)
print(km.inertia_)
print(df.groupby(km.labels_)[cols + ["${d.label}"]].mean())`,
        pythonNote: "Install pandas and scikit-learn. Initial centers and label numbers may differ.",
        quiz: [
          "Which variable was used only to profile clusters afterward?",
          [s.features[0], d.label, "Every selected input"],
          1,
          "Clustering uses X alone. Event rate helps describe the resulting groups.",
        ],
      };
    },
  });

  add({
    id: "validation",
    art: "bars",
    lesson: "validation",
    sec: "hyperparameter-tuning",
    title: "Compare models with cross-validation",
    keywords: "k-fold validation leaderboard hyperparameters train test leakage model selection",
    blurb: "Give four models the same practice tests. Check whether the winner depends on which rows you held back.",
    intro: "Each round sets aside a different group of examples. Compare average errors across rounds before you look at the separate final test set.",
    init: (d) => ({ ...settings(d, true), reveal: false }),
    controls: (c) =>
      task(c) +
      select(c.s, "folds", "Validation folds", [3, 5]) +
      features(c) +
      holdout(c) +
      hint(
        "Compare ridge or logistic regression (λ = 0.01), 7 neighbors, a depth-4 tree and 15 trees of depth 4. Minimum leaf size is 4.",
      ),
    change(c, ...args) {
      c.s.reveal = false;
      c.ranking = null;
      return change(c, ...args);
    },
    action(c, key) {
      if (key === "reveal") {
        c.s.reveal = true;
        c.draw();
      }
    },
    compute(c) {
      const { s, d } = c,
        ranking = (c.ranking ??= L.compare(d, s)),
        best = ranking[0],
        { train, test } = L.split(d, s);
      const fitted = s.reveal ? L.evaluate(d, s, best.method) : null;
      const gain = ranking[1].avg - best.avg;
      return {
        title: `Validation ${scoreName(s)} · lower is better`,
        stats: [
          ["Development", train.length],
          ["Test", test.length],
          ["Best mean", f(best.avg, 4)],
          ["Fold SD", f(best.spread, 4)],
        ],
        chart: bars(
          ranking.map((r) => names[r.method]),
          ranking.map((r) => r.avg),
        ),
        insight: `**${names[best.method]}** has the lowest average error. Its margin over ${names[ranking[1].method]} is ${f(gain, 4)}. Compare the fold-to-fold variation before declaring a clear winner.`,
        extra:
          tableMini(
            ["Model", ...sequence(s.folds, (i) => "Fold " + (i + 1)), "Mean", "SD"],
            ranking.map((r) => [names[r.method], ...r.scores.map((a) => f(a, 4)), f(r.avg, 4), f(r.spread, 4)]),
          ) +
          (fitted
            ? L.note(
                `**Final holdout · ${names[best.method]}**. ` +
                  comparison(s, fitted) +
                  " Once you use this score to change your choices, these rows become validation data. Use fresh data for a final estimate.",
              )
            : `<div class="row">${btn("reveal", "Refit winner and reveal test score", "pri")}</div>`),
        walk: [
          [
            "Set the test set aside",
            "The shuffled split stays fixed by seed. Do all model selection on the remaining development rows.",
            `${d.n} − ${test.length} = ${train.length} development rows`,
          ],
          [
            "Rotate the validation fold",
            "Fit every transform and model from scratch on the other folds. Each development row is scored once per algorithm. Identical fold IDs make comparison fair.",
            `${s.folds} folds × ${ranking.length} algorithms = ${s.folds * ranking.length} fits`,
          ],
          [
            "Choose using the mean error",
            s.binary
              ? "The Brier score averages squared differences between predicted event probabilities and actual 0/1 outcomes. Lower scores are better."
              : "Compute RMSE for each fold. Average these errors, weighting each fold equally.",
            `${names[best.method]} → (${best.scores.map((v) => f(v, 4)).join(" + ")}) / ${s.folds} ≈ ${f(best.avg, 4)}`,
          ],
          [
            "Refit and test once",
            "Fit the chosen pipeline on the entire development set. Use the separate test set to estimate generalization. Fold SD describes variation across folds. It does not estimate a confidence interval.",
            fitted ? lastStep(s, fitted)[2] : `${test.length} untouched test rows`,
          ],
        ],
        tryIt:
          "Compare three versus five folds before revealing the test score. Look for a winner that changes with the split. This exercise assumes independent rows. Use grouped or time-ordered folds for dependent data.",
        python: `import numpy as np
import pandas as pd
from sklearn import linear_model, neighbors, tree, ensemble
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import cross_val_score

df = pd.read_csv("observations.csv")
# These IDs are zero-based row positions in the shuffled development set.
dev = np.array([${train.join(", ")}])
X = df[${JSON.stringify(s.features)}].to_numpy()[dev]
y = df["${s.target}"].to_numpy()[dev]
k = ${s.folds}
# Use the same round-robin fold membership as the browser.
parts = [(np.delete(np.arange(len(y)), test), test)
         for test in (np.arange(j, len(y), k)
                      for j in range(k))]
models = [
    ${s.binary ? "linear_model.LogisticRegression(max_iter=1000)" : "linear_model.Ridge(alpha=0.01 * len(y))"},
    neighbors.KNeighbors${s.binary ? "Classifier" : "Regressor"}(n_neighbors=7),
    tree.DecisionTree${s.binary ? "Classifier" : "Regressor"}(max_depth=4, min_samples_leaf=4, random_state=${d.seed}),
    ensemble.RandomForest${s.binary ? "Classifier" : "Regressor"}(n_estimators=15, max_depth=4,
        min_samples_leaf=4, max_features="sqrt", random_state=${d.seed})
]
for model in models:
    scores = -cross_val_score(make_pipeline(StandardScaler(), model),
        X, y, cv=parts, scoring="${s.binary ? "neg_brier_score" : "neg_root_mean_squared_error"}")
    print(type(model).__name__, scores.mean(), scores.std(ddof=1))`,
        pythonNote:
          "Use pandas, NumPy and scikit-learn. This version uses library estimators with their own optimizer and penalty conventions. Expect small differences.",
        quiz: [
          "When should a scaler learn its mean and standard deviation?",
          ["Once from the complete dataset", "From the test rows", "Inside every training fold"],
          2,
          "Every statistic learned before splitting leaks information from the validation fold into training.",
        ],
      };
    },
  });
}
{
  const F = window.FG,
    L = F.studio;
  // Keep a fitted model fixed and let the learner score an edited observation.
  // None of these edits mutate the data used for training or evaluation.
  L.predictForm = ({ out, s, d }, data) => {
    const row = data.test[s.row - 1];
    const form = F.$(".exp-predict", out);
    const rawKeys = L.rawKeys(d, s.features);
    form.innerHTML =
      L.hint(
        `Start from ID ${row.id}. Edit a value in its original units. Calculated inputs update with their sources. The fitted model and reported scores stay fixed. These predictions describe associations, so a change here does not prove a causal effect.`,
      ) +
      `<div>${rawKeys
        .map((k) => {
          const column = d.rows.map((r) => r[k]);
          const bounds = [Math.min(...column), Math.max(...column)];
          return `<label class="exp-input"><span>${k}</span>
          <input type="number" name="${k}" step="${column.every(Number.isInteger) ? 1 : "any"}" min="${bounds[0]}" max="${bounds[1]}" value="${row[k]}" required>
          <small>${L.fmt(bounds[0])} to ${L.fmt(bounds[1])}</small></label>`;
        })
        .join(
          "",
        )}</div><output aria-live="polite"></output><button class="btn sm" type="reset">Restore row</button>`;
    function predict() {
      const output = F.$("output", form);
      if (!form.checkValidity()) {
        output.textContent = "Enter values inside the shown ranges. Whole-number columns require integers.";
        return;
      }
      const obs = L.withDerived(d, s.features, Object.fromEntries(rawKeys.map((k) => [k, form.elements.namedItem(k).valueAsNumber])));
      const X = s.scale ? data.encoder.row(obs) : s.features.map((k) => obs[k]);
      const score = data.model.predict(X),
        original = data.predictions[s.row - 1];
      const show = (v) => (s.binary ? L.pct(v, 2) : L.fmt(v, 3));
      output.textContent =
        `${s.target} · ${show(original)} → ${show(score)}` +
        (s.binary
          ? ` · predicted class ${+(score >= s.threshold)} at ${L.pct(s.threshold)}`
          : ` · change ${L.fmt(score - original, 3)}`);
    }
    form.onsubmit = (e) => e.preventDefault();
    form.oninput = predict;
    form.onreset = () => queueMicrotask(predict);
    predict();
  };
}
