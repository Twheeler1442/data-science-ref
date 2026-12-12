{
  const F = window.FG,
    L = F.studio,
    { step, fmt: f, pct } = L;
  const eq = (c, i) => c.result.walk[i][2];
  const rows = [
    ["Row 1", 1],
    ["Row 2", 2],
    ["Row 3", 3],
  ];
  const splits = [
    ["15% test", 0.15],
    ["20% test", 0.2],
    ["40% test", 0.4],
  ];
  const score = (s) => (s.binary ? "Brier score" : "RMSE");
  function outcome({ d, s, lab }) {
    const fixed = lab.id === "logistic-fit",
      numericOnly = lab.id === "ridge";
    return step(
      "Define the prediction target",
      `One row is one ${d.unit}. Your target y is **${s.target}**. ${s.binary ? `For a binary event, estimate the probability that y = 1. You can decide later what score should trigger action.` : `For a numeric outcome, estimate its conditional mean given the selected inputs. A prediction is in the same units as y.`}`,
      fixed
        ? `Inspect the first rows. Compare ${d.label} with ${d.amount}. Which one can be coded as a single yes or no?`
        : numericOnly
          ? "Choose a target before selecting predictors. Changing it removes that column from the available inputs."
          : "Switch between a numeric and a binary outcome. Check how the question, output and error measure change.",
      `${d.fields[s.target]}\nFirst three y values · ${d.rows
        .slice(0, 3)
        .map((r) => r[s.target])
        .join(", ")}\nEvaluate with ${score(s)}. Lower is better.`,
      fixed ? '[data-action="preview"]' : "target",
      fixed
        ? []
        : [[d.amount, d.amount], ...(numericOnly ? [[d.features[0], d.features[0]]] : [[d.label, d.label]])],
    );
  }
  function predictors({ s, d, lab }) {
    const noise = d.features[4],
      on = s.features.includes(noise),
      test = noise !== s.target && (!on || s.features.length > 1);
    return step(
      "Build the feature matrix",
      lab.id === "segments"
        ? "Each checked measurement becomes an axis used to define distance. Even a random feature contributes to that distance. Duplicating a signal in two related columns effectively gives it more influence."
        : `Each selected column becomes an input in X. Ask whether it is recorded before prediction. The ID identifies a row but can accidentally encode collection order. Both outcomes stay outside the inputs.`,
      test
        ? `Compare the same setup with and without **${noise}**. It was generated at random. A small improvement on one split can occur by chance.`
        : `Remove a redundant variable, keeping at least one input. Check whether the result changes enough to justify collecting the extra column.`,
      `${d.n} rows × ${s.features.length} inputs\n${s.features.join(", ")}\nFirst row · [${s.features.map((k) => d.rows[0][k]).join(", ")}]`,
      ".exp-fields input:not(:disabled)",
      test ? [[on ? "Remove noise" : "Add noise", { ["use_" + noise]: !on }]] : [],
      L.explainInputs({ s, d }),
    );
  }
  function split(c) {
    return step(
      "Separate fitting from evaluation",
      "Shuffle the rows using the seed, then reserve a test fraction. The model sees only training outcomes when fitting. A larger test fraction trades training examples for a more stable estimate of future error.",
      "Start at 20%. Keep the same seed and split when comparing models. Use the validation lab for tuning so test rows stay independent of your choices.",
      eq(c, 0),
      "holdout",
      splits,
    );
  }
  function scale(c, editable = false) {
    const {
        s,
        result: { scenario: a },
      } = c,
      i = s.row - 1;
    const { f: key, mu, sd } = a.encoder.spec[0];
    return step(
      "Put inputs on a common scale",
      `Subtract each training mean and divide by the training population SD. Apply the same conversion to test rows. A constant input gets divisor 1. ${editable ? "Raw distances can be dominated by columns with large numbers." : "Comparable units make a common weight penalty meaningful."}`,
      editable
        ? "Switch scaling off. Inspect the nearest IDs and see which coordinate now contributes most to distance. Restore scaling."
        : "Choose a second test row. The raw input changes while the center and divisor stay fixed. A standardized input of 1 is one training SD above the mean.",
      `ID ${a.test[i].id} · ${key}\n${s.scale ? `(${f(a.test[i][key], 3)} − ${f(mu, 3)}) / ${f(sd, 3)} ≈ ${f(a.Z[i][0], 4)}` : `Raw input = ${a.Z[i][0]}`}`,
      editable ? "scale" : "row",
      editable
        ? [
            ["Standardized", true],
            ["Raw units", false],
          ]
        : rows,
    );
  }
  function threshold(c) {
    const {
        s,
        result: { scenario: a },
      } = c,
      q = a.testScore;
    return step(
      "Turn a probability into an action",
      "Predict 1 when p reaches the cutoff. Lowering it includes more cases and cannot reduce recall on the same scores. Raising it can reduce false alarms but may miss valuable positives.",
      "Try 0.25 and 0.75. Compare false positives with false negatives. Precision is correct flags divided by all flags. Recall is correct flags divided by all true positives.",
      `At ${pct(s.threshold)} · ${q.TP} correct flags, ${q.FP} false alarms, ${q.FN} missed events.\nPrecision ${pct(q.precision)} · recall ${pct(q.recall)}\nROC AUC ${f(q.auc, 3)} uses the ranking across cutoffs.`,
      "threshold",
      [
        ["0.25", 0.25],
        ["0.50", 0.5],
        ["0.75", 0.75],
      ],
    );
  }
  function assess({ s, result: { scenario: a } }) {
    return step(
      "Beat a simple baseline",
      `Start with the training mean as a constant prediction. ${s.binary ? "Brier score averages (probability − label)². A forecast of 0.8 for an actual 1 costs 0.04. A wrong 0 costs 0.64." : "RMSE squares each miss, averages the squares and takes a square root. MAE averages absolute misses directly. A few very large misses affect RMSE more."}`,
      "Pin this result, change one setting, then compare errors. If training improves while test performance worsens, the added complexity may be learning noise. Use fresh rows for confirmation.",
      `${score(s)} · lower is better\nTrain ${f(a.trainScore.score, 4)} · test ${f(a.testScore.score, 4)}\nConstant baseline ${f(a.baseline.score, 4)} · ${a.testScore.score < a.baseline.score ? "model wins" : "baseline matches or wins"}.`,
      '[data-action="pin"]',
    );
  }
  function custom({ s, result: { scenario: a }, root }) {
    return step(
      "Predict a custom row",
      `To isolate sensitivity, keep the fitted model and other inputs fixed. Editing the row only changes its prediction. Associations in this model cannot tell you what an intervention would cause.`,
      `Open the custom row, edit **${s.features[0]}** in its original units, then restore the row. Think about whether that combination of features is realistic.`,
      `Reference ID ${a.test[s.row - 1].id}\n${F.$(".exp-predict output", root)?.textContent || ""}`,
      ".exp-predict input",
    );
  }
  for (const id of ["ridge", "logistic-fit"])
    L.guides[id] = (c) => {
      const {
          s,
          result: { scenario: a },
        } = c,
        m = a.model,
        b = s.binary;
      return [
        outcome(c),
        predictors(c),
        split(c),
        scale(c),
        step(
          b ? "Fit log odds" : "Fit the regression line",
          b
            ? "Add an intercept and one weighted term per input. This sum models log(p / (1 − p)). The lab uses 180 full-batch Adam updates to reduce cross-entropy. A positive coefficient increases log odds, holding other inputs fixed."
            : "The intercept predicts y at the training input means. Each weight adds a fitted change per input SD, holding the rest fixed. With λ = 0, ordinary least squares chooses coefficients to minimize total squared residuals.",
          `Read the first coefficient for ${s.features[0]}. Move across test rows. The coefficient stays fixed while its contribution changes with the input.`,
          `${eq(c, 1)}${b ? `\nOdds multiplier for +1 SD ≈ exp(${f(m.w[0], 3)}) = ${f(Math.exp(m.w[0]), 3)}.` : ""}`,
          "row",
          rows,
        ),
        step(
          "Shrink unstable coefficients",
          "L2 regularization penalizes large squared weights and leaves the intercept alone. This can reduce sensitivity to noise and correlated inputs. Too much shrinkage pushes predictions toward a constant.",
          "Compare λ = 0 with 0.1 and 10. Inspect the first weight and training error together. Pick λ using validation data, keeping test results for final evaluation.",
          `λ = ${s.penalty} · ${s.features[0]} weight ${f(m.w[0], 4)}\nTrain ${score(s)} ${f(a.trainScore.score, 4)} · test ${f(a.testScore.score, 4)}.`,
          "penalty",
          [
            ["Off", 0],
            ["0.1", 0.1],
            ["10", 10],
          ],
        ),
        step(
          b ? "Map log odds to probability" : "Explain one prediction",
          b
            ? "Adding the intercept and all products gives z. Sigmoid maps any real z into a probability. Zero maps to 0.5, positive scores to higher probabilities and negative scores to lower ones."
            : "Multiply each input by its weight and sum those contributions with the intercept. Subtract the prediction from the observed value. A positive residual means the prediction was too low.",
          b
            ? "Try several test rows. Check whether a negative logit can still produce a positive decision when the cutoff is below 0.5."
            : "Inspect several test rows. Look for curved residual patterns or a widening spread that suggests missing structure or unequal noise.",
          eq(c, 2),
          "row",
          rows,
        ),
        ...(b ? [threshold(c)] : []),
        assess(c),
        custom(c),
      ];
    };
  L.guides.forest = (c) => {
    const {
        s,
        result: { scenario: a },
      } = c,
      forest = s.method === "forest";
    const votes = a.model.scores(a.Z[s.row - 1]);
    return [
      outcome(c),
      predictors(c),
      split(c),
      step(
        "Choose the first split",
        "A tree tries thresholds between distinct feature values. It puts smaller or equal values on the left. It chooses the split with the largest reduction in squared error. For a binary label this ranks splits like Gini impurity reduction.",
        "Use one shallow tree. Check which variable wins the first split. Features remain in raw units because ordering determines which side a row enters.",
        eq(c, 1),
        "method",
        [["One shallow tree", { method: "tree", depth: 1 }]],
      ),
      step(
        "Limit depth",
        "Depth counts decisions along a path. A depth-one tree makes at most two terminal groups, called leaves. A depth-d binary tree has at most 2ᵈ leaves. More levels let later rules depend on earlier ones.",
        "Compare depths 1, 4 and 8. Check how many branches your selected row actually takes. Other stopping conditions can end a branch early.",
        `Depth limit ${s.depth} · at most ${2 ** s.depth} leaves per tree.\n${eq(c, 2)}`,
        "depth",
        [
          ["Depth 1", 1],
          ["Depth 4", 4],
          ["Depth 8", 8],
        ],
      ),
      step(
        "Set a minimum leaf size",
        `Reject a split if either child would contain fewer than the chosen number of training examples. A tiny leaf can memorize a rare case. A larger leaf stabilizes its ${s.binary ? "event rate" : "average outcome"} but may hide a small, real subgroup.`,
        "Compare 1 with 15. Follow the same test row in the path table. Which branch disappears and how does the prediction move?",
        `Minimum ${s.leaf} · a split needs at least ${2 * s.leaf} rows.\nFirst tree · ${eq(c, 2)}`,
        "leaf",
        [
          ["1 row", 1],
          ["4 rows", 4],
          ["15 rows", 15],
        ],
      ),
      step(
        "Trace a row to its leaf",
        "At each node, compare the row’s value to the rule and follow one branch. Predict the average training target in the final leaf. The path shown for an ensemble belongs to its first tree.",
        "Move the test row slider and trace the branch decisions. Two points in the same leaf receive the same single-tree prediction.",
        `${eq(c, 2)}\n${eq(c, 3)}`,
        "row",
        rows,
      ),
      step(
        "Average a random forest",
        `Each tree samples training rows with replacement. At every split it considers ${Math.floor(Math.sqrt(s.features.length))} randomly selected inputs. Averaging trees with different errors can reduce variance. More trees take longer and eventually bring small gains.`,
        "Switch to a forest and compare 5 versus 30 trees. The output averages numeric predictions, including probabilities for a binary target.",
        `${forest ? s.count + " trees" : "One tree"} · first predictions ${votes
          .slice(0, 4)
          .map((v) => f(v, 3))
          .join(", ")}\nAverage ${f(L.mean(votes), 4)}`,
        "method",
        [
          ["One tree", "tree"],
          ["5 trees", { method: "forest", count: 5 }],
          ["30 trees", { method: "forest", count: 30 }],
        ],
      ),
      s.binary ? threshold(c) : numericError(c),
      assess(c),
      custom(c),
    ];
  };
  function numericError({ s, result: { scenario: a } }) {
    const i = s.row - 1;
    return step(
      "Measure one miss",
      "For a numeric outcome, subtract the prediction from the actual value. The sign indicates underprediction or overprediction. Squaring the residual gives the contribution to squared error.",
      "Compare three different test rows. Look for large errors near extreme outcomes, where averaging tends to pull predictions toward the center.",
      `ID ${a.test[i].id} · ${f(a.actual[i])} − ${f(a.predictions[i])} ≈ ${f(a.actual[i] - a.predictions[i])}\nSquared error ${f((a.actual[i] - a.predictions[i]) ** 2)}`,
      "row",
      rows,
    );
  }
  L.guides.neighbors = (c) => {
    const { s } = c;
    return [
      outcome(c),
      predictors(c),
      split(c),
      scale(c, true),
      step(
        "Measure Euclidean distance",
        "Store the training rows. For a test example, subtract its coordinates from each training row, square each difference and take the square root of the sum. The closest row has the smallest distance.",
        "Switch the inspected row. Find the largest squared term for its closest neighbor. Match the term to the input list to see what separates them.",
        eq(c, 1),
        "row",
        rows,
      ),
      step(
        "Choose the neighborhood size",
        "Sort the training rows by distance and keep the closest k. A single neighbor can copy noise. More neighbors smooth predictions, potentially mixing cases from different groups.",
        "Compare k = 1, 7 and 25 on the same row. Check the farthest included distance. The neighborhood grows farther in sparse regions.",
        `k = ${s.k}\n${eq(c, 2)}\n${eq(c, 3)}`,
        "k",
        [
          ["1", 1],
          ["7", 7],
          ["25", 25],
        ],
      ),
      step(
        "Average the neighbors",
        s.binary
          ? "Every neighbor contributes a vote of 0 or 1 with equal weight. The positive fraction becomes a probability. With fewer neighbors there are fewer possible probabilities."
          : "The predicted value is the arithmetic mean of neighbor outcomes. With equal weights, a very close neighbor and the kth neighbor contribute equally. This average stays within the selected outcome range.",
        "Use the nearest-neighbor table to reconstruct the sum. Increase k by one and identify the new neighbor’s influence.",
        `${eq(c, 3)}\nEach row has weight ${pct(1 / s.k, 2)}.`,
        "k",
        [
          ["k = 4", 4],
          ["k = 5", 5],
        ],
      ),
      s.binary ? threshold(c) : numericError(c),
      assess(c),
      custom(c),
    ];
  };
  L.guides.segments = (c) => {
    const { d, s, result: r } = c;
    return [
      predictors(c),
      step(
        "Define similarity without labels",
        "There is no target to predict. Center and standardize each feature across the cohort. K-means uses every selected coordinate, even if the scatterplot can show only two. Group numbers are arbitrary.",
        "Compare rows that look close on screen. A third dimension may separate them. With only one input, row ID supplies a display axis and has no effect on distance.",
        `${eq(c, 0)}\nPlot · ${s.features[0]} vs ${s.features[1] || "row ID"}\nExcluded outcome · ${d.label}`,
        ".exp-fields input:not(:disabled)",
      ),
      step(
        "Choose starting centers",
        "k is the number of groups requested. K-means++ favors starting centers far from existing ones. The initialization seed controls that choice without changing the original observations.",
        "Set k = 3. Try two initialization seeds. A different starting point can converge to a different local solution, even on identical inputs.",
        `k = ${s.k} · initialization ${s.start} · dataset seed ${d.seed}\n${eq(c, 1)}`,
        "start",
        [
          ["Seed 1", 1],
          ["Seed 8", 8],
          ["Seed 20", 20],
        ],
      ),
      step(
        "Assign, average and repeat",
        "Send each row to its nearest center. Recompute each center as its members’ coordinate-wise mean. Repeat until assignments settle or the 80-iteration limit is reached.",
        "Check ID 1 after changing the starting seed. Compare distances and center profiles. A renamed cluster can still contain the same people or objects.",
        `${eq(c, 1)}\nSmallest group · ${r.stats[3][1]} rows.`,
        "start",
        [
          ["Seed 1", 1],
          ["Seed 2", 2],
        ],
      ),
      step(
        "Read the elbow curve",
        "Inertia is the total squared distance to assigned centers. Extra centers can lower this number even if the new groups are unhelpful. Look for diminishing gains and avoid treating the elbow as a formal test.",
        "Compare k = 2, 4 and 7 with fixed features. Check whether each extra group lowers inertia enough to justify a more complex description.",
        `${eq(c, 2)}\n${s.k} groups · smallest has ${r.stats[3][1]} rows.`,
        "k",
        [
          ["2 groups", 2],
          ["4 groups", 4],
          ["7 groups", 7],
        ],
      ),
      step(
        "Give the groups meaning",
        "Profile groups in the original units. Evaluate an outcome only after assigning groups. If two groups have similar profiles or one is tiny, a simpler grouping may be easier to use.",
        "Name two groups using their most distinctive measurements. Check whether those descriptions survive a seed change. Avoid inferring cause from different event rates.",
        `Compare ${s.features.join(", ")}. The ${d.label} rate describes the final groups and never enters the distance calculation.`,
        ".exp-results table",
      ),
    ];
  };
  L.guides.validation = (c) => {
    const { s, ranking, result } = c,
      n = result.stats[0][1],
      k = s.folds;
    return [
      outcome(c),
      predictors(c),
      step(
        "Lock away the test set",
        "Repeatedly selecting the lowest test error makes that score optimistic. Reserve independent rows first. Compare all alternatives on development rows only.",
        "Choose a test fraction and keep it fixed. For repeated people or chronological data, split by person or time to avoid leakage across partitions.",
        eq(c, 0),
        "holdout",
        splits,
      ),
      step(
        "Create rotating validation folds",
        "Divide the shuffled development rows into k folds. Set one aside, fit on the rest, score that fold, then rotate. Fit scaling from scratch on each training portion. Every candidate sees the same partitions.",
        "Compare 3 and 5 folds. Larger k trains on more rows per fit but takes more fits. The smaller validation folds can give noisier individual scores.",
        `First fold · ${n - Math.ceil(n / k)} fit + ${Math.ceil(n / k)} validate\n${eq(c, 1)}`,
        "folds",
        [
          ["3 folds", 3],
          ["5 folds", 5],
        ],
      ),
      step(
        "Compare four estimators",
        `The ${s.binary ? "logistic" : "ridge"} model uses λ = 0.01. Seven neighbors average nearby outcomes. The tree uses depth 4 with at least 4 rows per leaf. The forest averages 15 such trees. Each captures a different shape.`,
        "Read across one table row. A model that wins a single fold might lose on average. Check whether the strongest candidate changes with the folds.",
        result.insight,
        "folds",
        [
          ["3 folds", 3],
          ["5 folds", 5],
        ],
      ),
      step(
        "Choose by mean validation loss",
        s.binary
          ? "Score each row with (predicted probability − label)². Average within each fold to get its Brier score, then average those scores equally. Lower means better probability predictions."
          : "Compute root mean squared error for each fold. Use the unweighted mean of the fold errors to compare candidates. Lower is better. Fold SD shows variation across splits and is not a confidence interval.",
        "Compare the winning margin with variation across folds. If scores are close, consider whether a simpler model meets the goal at lower cost.",
        `${eq(c, 2)}\nFold SD ${f(ranking[0].spread, 4)} · lead ${f(ranking[1].avg - ranking[0].avg, 4)}.`,
        ".exp-results table",
      ),
      step(
        "Refit and evaluate once",
        "Train the selected pipeline on every development row. Relearn preprocessing on that set, then score the reserved test rows. A gap from validation can reflect sampling variability or selection bias.",
        "Reveal the test score when your choices are final. Compare it to the validation mean and constant baseline. If you tune again, plan a new untouched test set.",
        s.reveal
          ? eq(c, 3)
          : `${result.stats[1][1]} rows still held out.\nBest validation ${score(s)} ${f(ranking[0].avg, 4)}.`,
        s.reveal ? ".exp-results" : '[data-action="reveal"]',
      ),
    ];
  };
}
