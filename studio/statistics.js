{
  const F = window.FG,
    L = F.studio;
  const {
    select,
    range,
    hint,
    detail,
    mean,
    variance,
    sd,
    ss,
    sum,
    fmt: f,
    pct,
    prob,
    histogram,
    scatter,
    density,
    bars,
    sequence,
  } = L;
  const { quantile } = F.ml;
  const add = (spec) => L.register({ part: "stats", ...spec });
  const field = ({ s, d }, options = d.numeric) => select(s, "v", "Measurement", options, d.fields[s.v]);
  const alpha = (s) =>
    select(
      s,
      "alpha",
      "Significance level α",
      [
        [0.1, "10%"],
        [0.05, "5%"],
        [0.01, "1%"],
      ],
      "Choose the false positive rate before looking at results.",
    );
  const reps = (s) => select(s, "reps", "Repeated samples", [100, 500, 2000]);
  const values = ({ s, d }) => d.rows.map((r) => r[s.v]);
  const arms = ({ d, s }) => [0, 1].map((i) => d.rows.filter((r) => r.variant === i).map((r) => r[s.v]));
  const outcomes = (d) => d.numeric.filter((k) => k !== "variant" && k !== d.label);
  const setup = (d) => ({ v: d.amount, alpha: 0.05 });
  const source = (v) => `import numpy as np
import pandas as pd
from scipy import stats

df = pd.read_csv("observations.csv")
x = df["${v}"].to_numpy()`;
  const groups = (v) => `${source(v)}
a = x[df.variant == 0]
b = x[df.variant == 1]`;
  const groupInfo = ({ d }) =>
    hint(
      `**A** is the control. **B** receives ${d.treatment}. Only the outcomes can respond to treatment. Earlier measurements are useful placebo checks.`,
    );
  const groupTable = (a, b) =>
    F.tableMini(
      ["Arm", "Rows", "Mean", "Variance", "SD"],
      [a, b].map((x, i) => [i ? "B" : "A", x.length, f(mean(x)), f(variance(x)), f(sd(x))]),
    );
  const constant = { warning: "These observations have no usable spread. Choose another variable or resample." };
  const decision = (p, a) =>
    p < a
      ? "Reject the equal-means null at this α."
      : "There is insufficient evidence to reject equal means at this α.";
  const interval = (lo, hi) => `[${f(lo, 3)}, ${f(hi, 3)}]`;

  add({
    id: "variance",
    art: "spread",
    lesson: "st-spread",
    title: "Variance and z-scores",
    keywords: "standard deviation SD denominator sample population outlier center mean median",
    blurb: "One extreme value can make ordinary observations look closer to average. See why the scale changes.",
    intro: "Pick a measurement and move one row away from the center. Follow its squared distance into the variance, then read its z-score in units of standard deviation.",
    init: (d) => ({ v: d.amount, ddof: 1, row: 1, move: 0 }),
    controls: (c) =>
      field(c) +
      select(c.s, "ddof", "Treat these rows as", [
        [1, "A sample · divide by n − 1"],
        [0, "A population · divide by n"],
      ]) +
      range(c.s, "row", "Inspect row", 1, c.d.n) +
      range(c.s, "move", "Move this row by", -8, 8, 0.5, (v) => v + " SD") +
      hint(
        "The shift uses the original sample SD. It only affects this calculation. Set it to zero to recover the original data.",
      ),
    change: (_, k) => k === "v",
    compute(c) {
      const { v, ddof, row, move } = c.s;
      const x = values(c),
        i = row - 1,
        n = x.length;
      const change = move * sd(x);
      x[i] += change;
      const avg = mean(x),
        median = quantile(x, 0.5),
        total = ss(x),
        denom = n - ddof,
        s2 = total / denom,
        s = Math.sqrt(s2),
        delta = x[i] - avg;
      if (!s) return constant;
      const z = delta / s;
      return {
        title: `Distribution of ${v}`,
        stats: [
          ["Mean", f(avg)],
          ["Variance", f(s2)],
          ["Std. deviation", f(s)],
          ["Row z-score", f(z)],
        ],
        chart: histogram(x, v, [
          [avg, "Mean"],
          [x[i], `Row ${row}`],
        ]),
        insight: `Row ${row} is **${f(Math.abs(z))} standard deviations ${delta >= 0 ? "above" : "below"}** the mean. It accounts for ${pct(delta ** 2 / total)} of the sum of squares. The median is ${f(median)}.`,
        extra: detail(
          "Inspect the squared deviations",
          F.tableMini(
            ["ID", v, "x − mean", "(x − mean)²"],
            [
              i,
              ...sequence(n, (j) => j)
                .filter((j) => j !== i)
                .slice(0, 7),
            ].map((j) => [j + 1, f(x[j]), f(x[j] - avg), f((x[j] - avg) ** 2)]),
          ) + hint("Selected row first, followed by seven others. The total uses every row."),
        ),
        walk: [
          [
            "Find the balance point",
            "The mean is the sum of all observations divided by the number of rows.",
            `x̄ = ${f(sum(x))} / ${n} = ${f(avg)}`,
          ],
          [
            "Square the distances",
            "Signed differences cancel. Squaring keeps both directions and makes a distant point count more.",
            `Row ${row} → (${f(x[i])} − ${f(avg)})² ≈ ${f(delta ** 2)}\nAll ${n} rows → Σ(xᵢ − x̄)² = ${f(total)}`,
          ],
          [
            "Choose the denominator",
            ddof
              ? "Estimating the mean from this sample forces the deviations to sum to zero. Only n − 1 are free. Dividing by n − 1 corrects the downward bias in the variance estimate for independent draws."
              : "Here the rows are the entire population you want to describe. Average the squared distances over all n rows.",
            `${ddof ? "s²" : "σ²"} = ${f(total)} / ${denom} ≈ ${f(s2)}`,
          ],
          [
            "Return to the original units",
            "Variance is in squared units. The standard deviation takes its square root. Divide a deviation by this scale to get a unitless z-score.",
            `SD = √${f(s2)} ≈ ${f(s)}\nz = ${f(delta)} / ${f(s)} ≈ ${f(z)}`,
          ],
        ],
        tryIt:
          "Move the row by +8 SD. Compare the mean and median. Then switch denominators while leaving every observation fixed.",
        python: `${source(v)}.astype(float)
x[${i}] += ${move} * x.std(ddof=1)
print(x.mean(), x.var(ddof=${ddof}), x.std(ddof=${ddof}))
print(stats.zscore(x, ddof=${ddof})[${i}])`,
        quiz: [
          "If every value doubles, what happens to variance?",
          ["It doubles", "It quadruples", "It stays the same"],
          1,
          "Every deviation doubles. Squaring multiplies its contribution by four.",
        ],
      };
    },
  });

  add({
    id: "association",
    art: "scatter",
    lesson: "st-corr",
    title: "Correlation and a fitted line",
    keywords: "Pearson regression covariance association scatterplot slope r squared",
    blurb: "Do two measurements rise together? Check whether the relationship survives a closer look at one group.",
    intro: "Each dot represents a pair of values from the same row. Pick a point above the line to see how much the line underestimated its value.",
    init: (d) => ({ v: d.features[0], y: d.amount, group: "All", row: 1 }),
    controls: (c) =>
      select(c.s, "v", "Horizontal variable x", c.d.numeric, c.d.fields[c.s.v]) +
      select(
        c.s,
        "y",
        "Vertical variable y",
        c.d.numeric.filter((k) => k !== c.s.v),
        c.d.fields[c.s.y],
      ) +
      select(c.s, "group", "Segment", ["All", ...c.d.groups]) +
      range(
        c.s,
        "row",
        "Point in this subset",
        1,
        c.d.rows.filter((r) => c.s.group === "All" || c.s.group === r.segment).length,
      ),
    change({ s, d }, k, _, old) {
      if (s.v === s.y) s.y = old;
      if (k === "group") s.row = 1;
      return k !== "row";
    },
    compute({ s, d }) {
      const rows = d.rows.filter((r) => s.group === "All" || r.segment === s.group);
      const x = rows.map((r) => r[s.v]),
        y = rows.map((r) => r[s.y]),
        i = s.row - 1;
      const model = L.correlation(x, y);
      if (!model) return constant;
      const { mx, my, xy, xx, yy, cov, r, slope, intercept } = model,
        pred = (a) => a * slope + intercept;
      return {
        title: `${s.y} against ${s.v}`,
        stats: [
          ["Rows", x.length],
          ["Pearson r", f(r, 3)],
          ["Slope", f(slope, 3)],
          ["R²", pct(r * r)],
        ],
        chart: scatter(
          x.map((a, j) => [a, y[j], 0, rows[j].id]),
          s.v,
          s.y,
          ["Observed", "Least squares"],
          [Math.min(...x), Math.max(...x)].map((a) => [a, pred(a)]),
          i,
        ),
        insight: `A one-unit rise in ${s.v} corresponds to a fitted change of **${f(slope, 3)}** in ${s.y}. This line explains ${pct(r * r)} of the variation in this subset. Association alone cannot establish causality.`,
        walk: [
          [
            "Center both variables",
            "A row above both means contributes a positive product. A row above one mean and below the other contributes a negative product.",
            `ID ${rows[i].id} → (${f(x[i])} − ${f(mx)}) × (${f(y[i])} − ${f(my)}) ≈ ${f((x[i] - mx) * (y[i] - my))}`,
          ],
          [
            "Normalize the cross-products",
            "Sample covariance retains both measurement units. Dividing it by the two standard deviations gives a correlation between −1 and 1.",
            `cov = ${f(xy)} / ${x.length - 1} ≈ ${f(cov)}\nr = ${f(xy)} / √(${f(xx)} × ${f(yy)}) ≈ ${f(r, 3)}`,
          ],
          [
            "Fit the line and inspect the miss",
            "The slope divides the sum of cross-products by the x sum of squares. The intercept makes the line pass through both means.",
            `ŷ = ${f(intercept)} + (${f(slope, 4)} × ${f(x[i])}) ≈ ${f(pred(x[i]))}\nresidual = ${f(y[i])} − ${f(pred(x[i]))} ≈ ${f(y[i] - pred(x[i]))}`,
          ],
        ],
        tryIt:
          "Compare all rows with a single segment. A different mix of segments can change the apparent relationship. Look for curves even when r is near zero.",
        python: `${source(s.v)}
${s.group === "All" ? "" : `df = df[df.segment == "${s.group}"]\n`}print(stats.linregress(df["${s.v}"], df["${s.y}"]))`,
        quiz: [
          "What can a near-zero Pearson r hide?",
          [
            "A strong curved relationship",
            "A perfect increasing straight line",
            "A large positive linear slope with zero scatter",
          ],
          0,
          "A U-shaped pattern can have positive and negative contributions that cancel.",
        ],
      };
    },
  });

  add({
    id: "sampling",
    art: "bell",
    lesson: "st-clt",
    title: "Sampling and standard error",
    keywords: "central limit theorem CLT mean sampling distribution precision",
    blurb: "Draw several samples from one population and find out why their averages disagree.",
    intro: "Imagine repeating a survey with different respondents each time. Each mark in the distribution represents the average from one whole sample.",
    init: (d) => ({ v: d.amount, reps: 500, n: 30 }),
    controls: (c) =>
      field(c) +
      range(c.s, "n", "Draws per sample", 2, 200) +
      reps(c.s) +
      hint(
        "Rows sets the size of the source population. Draws per sample controls how many rows go into each mean.",
      ),
    change: (_, k) => k === "v",
    compute(c) {
      const x = values(c),
        { n, reps, v } = c.s,
        m = mean(x),
        sigma = Math.sqrt(variance(x, 0)),
        se = sigma / Math.sqrt(n);
      const avgs = L.resample(x, n, reps, c.d.seed + 15);
      return {
        title: "Repeated sample means",
        stats: [
          ["Population SD", f(sigma)],
          ["Predicted SE", f(se)],
          ["Simulated SE", f(sd(avgs))],
          ["Mean of means", f(mean(avgs))],
        ],
        chart: histogram(avgs, `Mean ${v} across ${n} draws`, [[m, "Population mean"]]),
        insight: `Individual values vary by about ${f(sigma)}. Means of ${n} independent draws vary by about **${f(se)}**. Increasing repetitions improves the simulation’s precision.`,
        walk: [
          [
            "Fix the population",
            "Treat all displayed rows as the entire population. Its mean and SD are known here.",
            `μ = ${f(m)}     σ = ${f(sigma)}`,
          ],
          [
            "Take one sample",
            "Draw with replacement so the same row can appear more than once. Average the draws, then repeat.",
            `First three means → ${avgs
              .slice(0, 3)
              .map((v) => f(v))
              .join(", ")}`,
          ],
          [
            "Predict the spread",
            "Variances of independent observations add. Dividing a sum by n divides its variance by n². The central limit theorem explains why the means approach a bell shape with enough draws.",
            `Var(x̄) = nσ² / n² = ${f(sigma ** 2 / n)}\nSE = ${f(sigma)} / √${n} ≈ ${f(se)}. Across ${reps} means, SD ≈ ${f(sd(avgs))}.`,
          ],
        ],
        tryIt:
          "Select a binary outcome, start with two draws, then increase to 100. Compare the shapes and the units on the horizontal axis.",
        python: `${source(v)}
rng = np.random.default_rng(${c.d.seed})
means = rng.choice(x, size=(${reps}, ${n}), replace=True).mean(axis=1)
print(x.std() / np.sqrt(${n}), means.std(ddof=1))`,
        quiz: [
          "How many draws would halve the standard error?",
          [`${n * 2}`, `${n * 4}`, `${n}`],
          1,
          "The denominator is √n. Quadrupling n doubles that denominator.",
        ],
      };
    },
  });

  add({
    id: "welch",
    art: "tails",
    lesson: "st-tests",
    title: "P-values and the Welch t-test",
    keywords:
      "p value p-value significance two sample hypothesis test confidence intervals null degrees of freedom",
    blurb: "A large gap between two averages can still be hard to distinguish from chance. Measure it against the noise.",
    intro: "Start with the difference between groups B and A. The t statistic puts that gap on a scale that accounts for the spread and size of both groups.",
    init: (d) => ({ ...setup(d), shift: 0 }),
    controls: (c) =>
      field(c, outcomes(c.d)) +
      alpha(c.s) +
      range(c.s, "shift", "Extra shift in B", -1, 1, 0.05, (v) => v + " SD") +
      hint("This what-if shift adds a fixed amount to every B value in this lab only.") +
      groupInfo(c),
    change: (_, k) => k === "v",
    compute(c) {
      const { v, alpha: a, shift } = c.s,
        [x, raw] = arms(c),
        offset = sd(values(c)) * shift,
        y = raw.map((z) => z + offset);
      const result = L.welch(x, y, a);
      if (!result) return constant;
      const { diff, se, df, t, p, c: cut, low, high } = result;
      return {
        title: "How unusual is the difference?",
        stats: [
          ["B − A", f(diff, 3)],
          ["t statistic", f(t, 3)],
          ["p-value", prob(p)],
          [`${pct(1 - a)} interval`, interval(low, high)],
        ],
        chart: density((z) => L.tDensity(z, df), t),
        insight: `**${decision(p, a)}** If the means were equal and our assumptions held, the chance of a |t| this large or larger would be ${p < 0.0001 ? "below 0.01%" : pct(p, 2)}. This probability describes possible data under H₀.`,
        extra: groupTable(x, y),
        walk: [
          [
            "State the question before testing",
            "H₀ says the population means are equal. H₁ allows a difference in either direction. Use independent observations, with roughly normal means or enough rows for the approximation. Welch allows unequal variances.",
            `B − A = ${f(mean(y), 3)} − ${f(mean(x), 3)} ≈ ${f(diff, 3)}   (B shift = ${f(offset)})`,
          ],
          [
            "Combine the two sampling variances",
            "Divide each sample variance by its group size. Independent means contribute separately to the uncertainty in their difference.",
            `SE = √(${f(variance(x))}/${x.length} + ${f(variance(y))}/${y.length}) ≈ ${f(se, 4)}`,
          ],
          [
            "Measure distance from zero",
            "The t statistic counts standard errors from the null. With u = s²A/nA and v = s²B/nB, Welch’s correction estimates the degrees of freedom.",
            `t = (${f(diff, 4)} − 0) / ${f(se, 4)} ≈ ${f(t, 3)}\ndf = (u + v)² / [u²/(nA − 1) + v²/(nB − 1)] ≈ ${f(df)}`,
          ],
          [
            "Read both tails",
            "The curve assumes H₀. Add the area at or beyond both dashed lines. Alpha sets the cutoff for a decision. Changing alpha leaves the p-value fixed.",
            `p = P(|T| ≥ ${f(Math.abs(t), 3)}) ${p < 0.0001 ? "" : "≈ "}${prob(p)}     α = ${a}`,
          ],
          [
            "Check the effect size",
            "Compare the interval with the smallest effect that would justify a decision. Repeatedly constructed intervals at this level would cover the true difference at about the stated rate.",
            `${pct(1 - a)} CI = ${f(diff, 3)} ± ${f(cut, 3)} × ${f(se, 4)} ≈ ${interval(low, high)}`,
          ],
        ],
        tryIt:
          "Set the shift to 0 and change α. Then try a small shift and double the sample size. Resampling after seeing the answer is for learning only. Preselect one analysis in a real test.",
        python: `${groups(v)}
b = b + ${shift} * x.std(ddof=1)
test = stats.ttest_ind(b, a, equal_var=False)
print(test, test.confidence_interval(confidence_level=${1 - a}))`,
        quiz: [
          "If p = 0.03, which interpretation is justified?",
          [
            "H₀ has a 3% chance of being true.",
            "There is a 97% chance B is better.",
            "Under H₀, about 3% of repeats are at least this extreme.",
          ],
          2,
          "The reference distribution already assumes the null. A p-value cannot assign a probability to the hypothesis.",
        ],
      };
    },
  });
  add({
    id: "bootstrap-ci",
    art: "spread",
    lesson: "st-boot",
    title: "Bootstrap confidence intervals",
    keywords: "resampling with replacement percentile median standard error CI",
    blurb: "How precise is the median you just calculated? Reuse your sample to estimate a range.",
    intro: "Draw a new sample from the rows you have, allowing repeats. Calculate the same statistic in every draw and look for the middle portion of those results.",
    init: (d) => ({ ...setup(d), stat: "mean", reps: 500 }),
    controls: (c) =>
      field(c) +
      select(c.s, "stat", "Statistic", ["mean", "median", "standard deviation"]) +
      reps(c.s) +
      select(c.s, "alpha", "Confidence", [
        [0.1, "90%"],
        [0.05, "95%"],
        [0.01, "99%"],
      ]),
    change: (_, k) => k === "v",
    compute(c) {
      const { v, stat, reps, alpha: a } = c.s,
        x = values(c);
      const fn = stat === "mean" ? mean : stat === "median" ? (a) => quantile(a, 0.5) : sd;
      const draws = L.resample(x, x.length, reps, c.d.seed + 21, fn),
        low = quantile(draws, a / 2),
        high = quantile(draws, 1 - a / 2);
      return {
        title: `Bootstrap ${stat} of ${v}`,
        stats: [
          ["Original", f(fn(x))],
          ["Bootstrap SE", f(sd(draws))],
          ["Lower end", f(low)],
          ["Upper end", f(high)],
        ],
        chart: histogram(draws, `Resampled ${stat}`, [
          [low, "Lower limit"],
          [high, "Upper limit"],
        ]),
        insight: `The ${pct(1 - a)} percentile interval is **${interval(low, high)}**. ${low === high ? "Repeated or discrete values collapse both endpoints here. That does not imply perfect certainty." : "This describes uncertainty in the statistic. Individual observations can fall well outside it."}`,
        walk: [
          [
            "Use the sample as a stand-in",
            "Assume independent, representative rows. Linked observations would require a different sampling unit, such as customers or blocks of time.",
            `Observed ${stat} = ${f(fn(x), 3)}`,
          ],
          [
            "Draw with replacement",
            "Sample as many rows as the original contains. Some IDs will appear multiple times. Recompute the statistic on each draw.",
            `${reps} repetitions × ${x.length} rows\nFirst three estimates → ${draws
              .slice(0, 3)
              .map((a) => f(a, 3))
              .join(", ")}`,
          ],
          [
            "Sort and trim the tails",
            "Use equal tails. Estimates near the ends are sensitive to the number of repetitions. Percentile intervals can miss their nominal coverage with bias, small samples or ties.",
            `Quantiles ${pct(a / 2)} and ${pct(1 - a / 2)} → ${interval(low, high)}`,
          ],
        ],
        tryIt:
          "Change from the mean to the median of shopper spend. Many zero purchases can put a spike in the bootstrap distribution.",
        python: `${source(v)}
rng = np.random.default_rng(${c.d.seed})
draws = rng.choice(x, size=(${reps}, len(x)), replace=True)
estimates = ${stat === "median" ? "np.median(draws, axis=1)" : stat === "mean" ? "draws.mean(axis=1)" : "draws.std(axis=1, ddof=1)"}
print(np.quantile(estimates, [${a / 2}, ${1 - a / 2}]))`,
        pythonNote: "NumPy uses a different random stream. Expect similar estimates with some simulation noise.",
        quiz: [
          "Why draw with replacement?",
          [
            "To eliminate all outliers",
            "To let equally sized samples contain different mixes of rows",
            "To collect additional independent evidence",
          ],
          1,
          "Drawing all n rows without replacement would only reorder them, leaving these statistics unchanged.",
        ],
      };
    },
  });

  add({
    id: "permutation",
    art: "tails",
    lesson: "st-boot",
    title: "Permutation tests",
    keywords: "randomization null p value resampling shuffle exact",
    blurb: "Keep every outcome fixed and reshuffle the group labels. Count how often chance produces a gap this large.",
    intro: "Assume the treatment changed nobody’s result. A new assignment then shows one difference you could have seen under that assumption.",
    init: (d) => ({ ...setup(d), reps: 500 }),
    controls: (c) =>
      field(
        c,
        c.d.numeric.filter((v) => v !== "variant"),
      ) +
      reps(c.s) +
      alpha(c.s) +
      groupInfo(c),
    change: (_, k) => k === "v",
    compute(c) {
      const { v, reps, alpha: a } = c.s,
        [x, y] = arms(c);
      const { diffs, obs, extreme, p } = L.permutation(x, y, reps, c.d.seed + 62);
      return {
        title: "Differences under reassignment",
        stats: [
          ["Observed B − A", f(obs, 3)],
          ["As extreme", `${extreme} / ${reps}`],
          ["Monte Carlo p", prob(p)],
          ["Minimum p", f(1 / (reps + 1), 5)],
        ],
        chart: histogram(
          diffs,
          "Difference in means",
          [[obs, "Observed"]],
          22,
          (v) => Math.abs(v) >= Math.abs(obs) - 1e-10,
        ),
        insight: `Under the sharp null of no individual treatment effect, ${extreme} of ${reps} reassignments were at least as extreme. **${p < a ? "Reject" : "Do not reject"} at α = ${a}.**`,
        walk: [
          [
            "Measure the original difference",
            "Keep the sign to describe the effect. The two-sided test uses its magnitude.",
            `B − A = ${f(mean(y), 3)} − ${f(mean(x), 3)} ≈ ${f(obs, 3)}`,
          ],
          [
            "Reassign without replacement",
            "Under the sharp null, outcomes stay fixed under any allowable assignment. Keep the original arm sizes. This unrestricted shuffle is appropriate for these randomized, independent units.",
            `Arm sizes ${x.length} and ${y.length}\nFirst shuffled gaps → ${diffs
              .slice(0, 3)
              .map((v) => f(v, 3))
              .join(", ")}`,
          ],
          [
            "Count both tails",
            "Include ties. Count the original arrangement once as well, so a finite simulation cannot claim zero probability.",
            `p = (${extreme} + 1) / (${reps} + 1) ≈ ${f(p, 5)}`,
          ],
        ],
        tryIt:
          "Raise repetitions from 100 to 2,000. See how much the estimate moves near your decision threshold. Compare it with the Welch lab on the same measurement.",
        python: `${groups(v)}
rng = np.random.default_rng(${c.d.seed})
def gap(sample):
    return sample[len(a):].mean() - sample[:len(a)].mean()
obs = abs(b.mean() - a.mean())
hits = sum(abs(gap(rng.permutation(x))) >= obs - 1e-10 for _ in range(${reps}))
print((hits + 1) / ${reps + 1})`,
        pythonNote: "NumPy’s independent shuffle stream can produce a slightly different estimate.",
        quiz: [
          "What stays fixed in every reassignment?",
          ["The observed group means", "Which rows got treatment", "The outcomes and the two group sizes"],
          2,
          "A shuffle moves labels between the original outcomes while preserving the treatment allocation counts.",
        ],
      };
    },
  });

  add({
    id: "rates",
    art: "bars",
    lesson: "abtest",
    title: "A/B tests for conversion rates",
    keywords: "two proportion z test p value binary uplift confidence interval significance",
    blurb: "Two groups can have the same number of successes and very different success rates. Check the denominators.",
    intro: "Choose which event counts as success. Divide the number of successes by the number of rows in each group, then subtract the rates in percentage points.",
    init: (d) => ({ v: d.label, alpha: 0.05, positive: 1 }),
    controls: (c) =>
      select(c.s, "positive", "Count this outcome", [
        [1, c.d.event],
        [0, `No event · ${c.d.label} = 0`],
      ]) +
      alpha(c.s) +
      groupInfo(c),
    compute(c) {
      const { alpha: a, positive, v } = c.s;
      const [x, y] = arms(c).map((arm) => arm.map((z) => +(z === positive)));
      const m = L.rates(x, y, a);
      if (!m) return constant;
      const pp = (z) => f(z * 100, 2) + " pp";
      return {
        title: `Rate of ${v} = ${positive}`,
        stats: [
          ["A", pct(m.x)],
          ["B", pct(m.y)],
          ["Change", pp(m.diff)],
          ["Approx. p", prob(m.p)],
        ],
        chart: bars(["A · control", "B · treatment"], [m.x * 100, m.y * 100], "%"),
        insight: m.small
          ? "**Sparse counts.** At least one observed or expected cell is below 10. Treat the z-test and Wald interval as rough approximations. Use the permutation lab for this randomized experiment."
          : `**${m.p < a ? "Reject equal rates" : "Insufficient evidence of unequal rates"}** at α = ${a}. The approximate ${pct(1 - a)} interval runs from ${pp(m.low)} to ${pp(m.high)}. Decide whether an increase in this event would help or hurt.`,
        extra: F.tableMini(
          ["Group", "Event", "No event", "Total"],
          [x, y].map((z, i) => [i ? "B" : "A", sum(z), z.length - sum(z), z.length]),
        ),
        walk: [
          [
            "Count the events",
            "Use one independent observation per unit. The absolute difference is measured in percentage points.",
            `A = ${sum(x)}/${x.length}   B = ${sum(y)}/${y.length}\nB − A = ${pp(m.diff)}`,
          ],
          [
            "Pool rates under the null",
            "H₀ assumes both groups share one event probability. Estimate it with all events divided by all observations.",
            `p̂ = ${sum(x) + sum(y)}/${x.length + y.length} ≈ ${f(m.pool, 4)}\nSE₀ = √[p̂(1 − p̂)(1/${x.length} + 1/${y.length})] ≈ ${f(m.se, 4)}`,
          ],
          [
            "Test equality and estimate magnitude",
            "Use two standard normal tails for the p-value. For a Wald interval, use each arm’s own rate in its variance term. Both approximations need enough events and non-events.",
            `z = ${f(m.diff, 4)} / ${f(m.se, 4)} ≈ ${f(m.z, 3)}\nCI = difference ± ${f(L.zCritical(a), 3)} × SE(unpooled) → ${pp(m.low)} to ${pp(m.high)}`,
          ],
        ],
        tryIt:
          "Reverse which event counts as success. Check what happens to the sign, the confidence interval and the two-sided p-value.",
        python: `${groups(v)}
a, b = a == ${positive}, b == ${positive}
p = (a.sum() + b.sum()) / len(x)
se = np.sqrt(p*(1-p)*(1/len(a)+1/len(b)))
z = (b.mean()-a.mean()) / se
print(z, 2*stats.norm.sf(abs(z)))`,
        quiz: [
          "A rate rises from 10% to 12%. What changed?",
          ["2 percentage points, or 20% relative", "2% relative", "20 percentage points"],
          0,
          "Subtract to get the point change. Divide that change by the starting rate to get relative lift.",
        ],
      };
    },
  });

  add({
    id: "power",
    art: "bell",
    lesson: "st-power",
    title: "Power and sample size",
    keywords: "type I type II errors alpha beta MDE minimum detectable effect design",
    blurb: "How many observations will you need to spot a small improvement? Plan the study before collecting data.",
    intro: "First decide the smallest difference worth acting on. Power is the chance that your test will detect a difference of that size under the assumptions shown.",
    init: (d) => ({ ...setup(d), effect: 0.25, n: 200 }),
    controls: (c) =>
      field(c, outcomes(c.d)) +
      range(c.s, "effect", "True difference", 0, 0.8, 0.025, (v) => v + " SD") +
      range(c.s, "n", "Planned rows per arm", 10, 1000, 10) +
      alpha(c.s),
    change: (_, k) => k === "v",
    compute(c) {
      const { alpha: a, n, effect, v } = c.s,
        sigma = sd(values(c)),
        delta = effect * sigma;
      if (!sigma) return constant;
      const m = L.power(delta, sigma, n, a);
      return {
        title: "Chance of detecting an effect",
        stats: [
          ["Effect", f(delta, 3)],
          [effect ? "Power" : "Type I rate", pct(m.power)],
          [effect ? "Type II rate" : "No rejection", pct(1 - m.power)],
          ["n/arm for 80%", m.needed ?? "No effect"],
        ],
        chart: density((x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI), m.cutoff, m.shift),
        insight: `With ${n} rows per arm, a true gap of ${f(delta)} in ${v} gives a **${pct(m.power)} chance of rejection**. ${effect ? "Use a minimum worthwhile change when planning." : "With no true gap, that rejection is a false positive."}`,
        walk: [
          [
            "Estimate the noise",
            "Use the sample SD as a planning estimate of a common, known population SD. Assume independent arms of equal size and a normal approximation.",
            `σ ≈ ${f(sigma)}     SE = σ√(2/n) ≈ ${f(m.se, 3)}`,
          ],
          [
            "Set the rejection region",
            "A two-sided z-test puts half the false positive probability in each tail. The alternative curve is shifted by the effect in SE units.",
            `Reject if |z| > ${f(m.cutoff, 3)}\nShift = ${f(delta, 3)} / ${f(m.se, 3)} ≈ ${f(m.shift, 3)}`,
          ],
          [
            "Integrate the alternative tails",
            "Power is the probability of rejection when the specified alternative holds. Search for the smallest equal arm size that gives at least 80% under this model.",
            `P(Z < −${f(m.cutoff, 3)} or Z > ${f(m.cutoff, 3)} | shift = ${f(m.shift, 3)}) ≈ ${pct(m.power)}`,
          ],
        ],
        tryIt:
          "Halve a nonzero effect size. The required sample size grows by about four. Changing the measurement scales both the effect and its SD here.",
        python: `${source(v)}
delta = ${effect} * x.std(ddof=1)
shift = delta / (x.std(ddof=1) * np.sqrt(2/${n}))
critical = stats.norm.isf(${a / 2})
print(stats.norm.sf(critical-shift) + stats.norm.cdf(-critical-shift))`,
        quiz: [
          "At fixed n and effect, lowering α usually does what?",
          ["Increases power", "Decreases power", "Eliminates false negatives"],
          1,
          "A stricter rejection threshold places less of the alternative distribution in the rejection region.",
        ],
      };
    },
  });

  add({
    id: "anova",
    art: "bars",
    lesson: "st-tests",
    title: "One-way ANOVA",
    keywords: "F test between within sum of squares variance p value eta squared multiple groups",
    blurb: "Look for differences across three groups by comparing the gaps between their averages with the spread inside each group.",
    intro: "Start with the average across all rows. Give each group credit for the number of observations it contributes, then see how much variation is left inside the groups.",
    init: setup,
    controls: (c) =>
      field(c, outcomes(c.d)) +
      alpha(c.s) +
      hint("Segments are observational. A significant difference can reflect other variables."),
    change: (_, k) => k === "v",
    compute(c) {
      const { d, s } = c,
        x = d.groups.map((g) => d.rows.filter((r) => r.segment === g).map((r) => r[s.v]));
      const m = L.anova(x);
      if (!m) return constant;
      const { between, within, df1, df2, f: ratio, p, eta } = m;
      return {
        title: `Mean ${s.v} by segment`,
        stats: [
          ["Grand mean", f(m.m)],
          ["F statistic", f(ratio, 3)],
          ["p-value", prob(p)],
          ["η²", pct(eta)],
        ],
        chart: bars(d.groups, x.map(mean)),
        insight: `${decision(p, s.alpha)} Differences in segment means account for **${pct(eta)}** of this sample’s total variation. A global test cannot identify which pairs differ.`,
        extra: F.tableMini(
          ["Segment", "Rows", "Mean", "SD", "Within SS"],
          x.map((a, i) => [d.groups[i], a.length, f(mean(a)), f(sd(a)), f(ss(a))]),
        ),
        walk: [
          [
            "Measure separation",
            "Under H₀ all three population means coincide. Weight each squared distance from the grand mean by its group size.",
            `SS between = Σ nⱼ(x̄ⱼ − x̄)² ≈ ${f(between)}`,
          ],
          [
            "Measure background spread",
            "Within each group, sum squared deviations from its own mean. The two sums of squares partition total variation.",
            `SS within = ${f(within)}\nη² = ${f(between)} / ${f(between + within)} ≈ ${f(eta, 4)}`,
          ],
          [
            "Compare mean squares",
            "Divide each by its degrees of freedom, then take the ratio. Use the upper tail of the F distribution. Classical ANOVA assumes independent observations, similar variances and approximately normal within-group errors.",
            `F = (${f(between)}/${df1}) / (${f(within)}/${df2}) ≈ ${f(ratio, 3)}\np = P(F ≥ ${f(ratio, 3)}) ${p < 0.0001 ? "" : "≈ "}${prob(p)}`,
          ],
        ],
        tryIt:
          "Compare segment SDs for home prices and shopper spend. Large discrepancies invite a Welch ANOVA. Use a multiple-comparison adjustment before naming pairs.",
        python: `${source(s.v)}
groups = [g["${s.v}"] for _, g in df.groupby("segment")]
print(stats.f_oneway(*groups))`,
        quiz: [
          "A small global ANOVA p-value supports which conclusion?",
          [
            "Every pair of means differs.",
            "The segment caused the result.",
            "At least one population mean differs.",
          ],
          2,
          "The null is that all means are identical. Rejecting it leaves the individual pairwise comparisons open.",
        ],
      };
    },
  });
}
