{
  const L = window.FG.studio,
    { step, fmt: f, pct, mean, sd } = L;
  const guide = L.guides;
  // Reuse the exact unmodified estimates and equations from each simulation.
  const eq = (c, i) => c.result.walk?.[i]?.[2] ?? c.result.warning;
  const metrics = (c, ...indices) =>
    c.result.warning || indices.map((i) => c.result.stats[i].join(" · ")).join("\n");
  const alpha = [
    ["1%", 0.01],
    ["5%", 0.05],
    ["10%", 0.1],
  ];
  const reps = [
    ["100 repeats", 100],
    ["2,000 repeats", 2000],
  ];
  const rows = [
    ["Row 1", 1],
    ["Row 2", 2],
  ];
  const measure = (c, why, task) => {
    const { d, s } = c;
    return step(
      "Choose what to measure",
      why,
      task,
      `**${s.v}** · ${d.fields[s.v]}\n${d.n} rows · one ${d.unit} per row\nFirst three values · ${d.rows
        .slice(0, 3)
        .map((r) => r[s.v])
        .join(", ")}.`,
      "v",
      [
        [d.amount, d.amount],
        [d.features[0], d.features[0]],
      ],
    );
  };
  const armStep = (c) => {
    const { d, s } = c,
      a = d.rows.filter((r) => !r.variant).length;
    return step(
      "Identify the comparison groups",
      `Random assignment puts each ${d.unit} in A (control) or B (${d.treatment}). Compare B minus A, so the sign tells you which arm has the higher mean. Independence matters because repeated rows for one unit can exaggerate precision.`,
      `Start with ${d.amount}. Switch to ${d.features[0]}, measured before assignment. Any difference there could be random imbalance. Return to the outcome before interpreting treatment.`,
      `A · ${a} controls\nB · ${d.n - a} treated\n**${s.v}** · ${d.fields[s.v]}`,
      "v",
      [
        [d.amount, d.amount],
        [d.features[0], d.features[0]],
      ],
    );
  };
  function decision(c, which) {
    return step(
      "Make a decision at a chosen α",
      `Choose α before testing. At 5%, the procedure aims to reject about 5 in 100 times when the null and assumptions hold. Reject for p < α. Otherwise there is insufficient evidence against ${which}.`,
      "Compare 1%, 5% and 10%. Watch which results stay fixed. Exploring thresholds here teaches sensitivity. Reporting only the one that gives a desired decision would bias the analysis.",
      c.result.warning || `α = ${c.s.alpha} · ${metrics(c, c.lab.id === "rates" ? 3 : 2)}\n${c.result.insight}`,
      "alpha",
      alpha,
    );
  }
  guide.variance = (c) => {
    const { d, s } = c;
    const original = d.rows[s.row - 1][s.v],
      shift = sd(d.rows.map((r) => r[s.v])) * s.move;
    return [
      measure(
        c,
        "Variance answers how spread out individual observations are around their mean. Start with one numeric column. Its units determine the units of the answer.",
        "Compare two measurements. A larger variance in dollars than in months says little by itself because the scales differ.",
      ),
      step(
        "Locate the center",
        "The mean balances all signed distances. If you added the distances themselves, the positives and negatives would cancel even in a very spread-out dataset.",
        "Inspect a row, compare its value with the mean and predict the sign of its deviation.",
        `Inspected value ${f(original + shift)}\n${eq(c, 0)}`,
        "row",
        rows,
      ),
      step(
        "Build the sum of squares",
        "Subtract the same mean from every row and square each difference. Squaring removes the sign and gives four times as much influence to a deviation twice as large.",
        "Follow the highlighted observation in the chart. Switch rows and compare each contribution to the total.",
        eq(c, 1),
        "row",
        rows,
      ),
      step(
        "Choose n or n − 1",
        "For a full population, average over n. When estimating population variance from an independent sample, fitting its mean uses one degree of freedom. The deviations sum to zero, so only n − 1 can vary freely.",
        "Switch denominators. The sum of squares stays fixed. The sample estimate is larger by a factor of n / (n − 1).",
        eq(c, 2),
        "ddof",
        [
          ["Sample", 1],
          ["Population", 0],
        ],
      ),
      step(
        "Interpret SD and a z-score",
        "Variance has squared units. Take its square root for standard deviation (SD) in the original units. A z-score divides a row’s deviation by that SD. A value of −2 means two SDs below the mean.",
        "Find a point above the mean. Predict how its z-score would change if its value moved toward the mean.",
        eq(c, 3),
        "row",
        rows,
      ),
      step(
        "Stress-test an outlier",
        "The movement slider adds multiples of the original sample SD to one row. The mean and SD then both move, so the new z-score need not equal the number of SDs added.",
        "Compare the original, +4 SD and +8 SD. Watch the mean and variance. Restore zero before leaving.",
        `Row ${s.row} · ${f(original)} → ${f(original + shift)}\n${metrics(c, 0, 1, 3)}`,
        "move",
        [
          ["Original", 0],
          ["+4 SD", 4],
          ["+8 SD", 8],
        ],
      ),
    ];
  };
  guide.association = (c) => {
    const { d, s } = c;
    return [
      step(
        "Pair two measurements",
        `Each point represents the same ${d.unit} measured twice. Put the explanatory variable on x and the quantity you want to describe on y. Changing direction changes the fitted question.`,
        "Start with a plausible predictor. Then use the random feature as x. A small observed trend can arise by chance.",
        `x · ${s.v} — ${d.fields[s.v]}\ny · ${s.y} — ${d.fields[s.y]}`,
        "v",
        [
          [d.features[0], d.features[0]],
          [d.features[4], d.features[4]],
        ],
      ),
      step(
        "Center a pair",
        "Subtract each column’s mean. Points high on both axes or low on both contribute a positive product. Opposite signs pull covariance downward.",
        "Move the inspected point. Identify its quadrant relative to the two means before checking the product.",
        eq(c, 0),
        "row",
        rows,
      ),
      step(
        "Remove the measurement units",
        "Covariance averages the cross-products with n − 1. Pearson r divides by both sample SDs. Its sign gives direction and its absolute value measures how closely points follow a line.",
        "Choose a different y. Watch r move within −1 to 1. A curved relationship can have r near zero. Inspect the points too.",
        eq(c, 1),
        "y",
        d.numeric
          .filter((k) => k !== s.v)
          .slice(0, 2)
          .map((k) => [k, k]),
      ),
      step(
        "Fit a line and check residuals",
        "The slope is the change in fitted y per one-unit increase in x. The intercept puts the line through both means. A residual equals observed minus fitted y, so a positive residual means an underprediction.",
        "Find a point above the line. Check its prediction and residual. Large misses can reveal an outlier or a curve.",
        eq(c, 2),
        "row",
        rows,
      ),
      step(
        "Compare within a segment",
        "An overall pattern can mix group differences with within-group relationships. R² here is the fraction of y variation explained by this one fitted line with an intercept.",
        "Compare all rows with a single segment. Check how much the row count, slope and R² change. An association alone cannot establish cause.",
        `${s.group}\n${metrics(c, 0, 1, 2, 3)}`,
        "group",
        [
          ["All", "All"],
          [d.groups[0], d.groups[0]],
          [d.groups[1], d.groups[1]],
        ],
      ),
    ];
  };
  guide.sampling = (c) => [
    measure(
      c,
      "Treat the rows as a small population you can repeatedly study. An observation varies from unit to unit. A sample mean varies from sample to sample.",
      "Choose a skewed measurement or a binary indicator. For a 0/1 indicator the mean is the fraction of ones.",
    ),
    step(
      "Draw one sample",
      "Choose n independent draws with replacement. A row may appear twice. Average these n numbers to turn an entire sample into one point in the distribution of sample means.",
      "Use n = 5, then 50. The population is the same even though each mean uses a different amount of information.",
      eq(c, 0),
      "n",
      [
        ["n = 5", 5],
        ["n = 50", 50],
      ],
    ),
    step(
      "Repeat the experiment",
      "One sample yields one mean. Repetitions determine how many means are simulated. More repeats make the histogram smoother and the simulated spread more stable.",
      "Hold n fixed. Compare 100 and 2,000 repeats. The theoretical standard error stays the same.",
      eq(c, 1),
      "reps",
      reps,
    ),
    step(
      "Compute standard error",
      "Independent draws add variances. Averaging divides the variance of their sum by n². The SD of the sample mean, called standard error, therefore equals the population SD divided by √n.",
      "Increase n from 25 to 100. Predict which quantity halves, then compare the theoretical and simulated values.",
      eq(c, 2),
      "n",
      [
        ["n = 25", 25],
        ["n = 100", 100],
      ],
    ),
    step(
      "Check center and shape",
      "For independent draws from this finite population, averages tend toward a bell-shaped sampling distribution as n grows. The center stays at the population mean in expectation. Rare events can need much larger n.",
      "Compare n = 2 with n = 200. Look for skew, gaps and changing spread. The original observations themselves have not become more precise.",
      `Population mean ${f(mean(c.d.rows.map((r) => r[c.s.v])))}\n${metrics(c, 1, 2, 3)}`,
      "n",
      [
        ["n = 2", 2],
        ["n = 200", 200],
      ],
    ),
  ];
  guide.welch = (c) => [
    armStep(c),
    step(
      "State the null and alternative",
      "The null says the two population means are equal. The two-sided alternative allows either a positive or negative gap. Welch’s test lets each arm have its own variance.",
      "Set the extra shift to zero. Decide whether a positive gap would be an improvement for this measurement. Then inject a shift into every B observation.",
      eq(c, 0),
      "shift",
      [
        ["No shift", 0],
        ["+0.25 SD", 0.25],
        ["−0.25 SD", -0.25],
      ],
    ),
    step(
      "Estimate uncertainty in the gap",
      "Each sample variance measures individual spread. Divide it by the arm size to estimate the variance of that arm’s mean. Independence lets us add the two variances. Taking the square root returns to the original units.",
      "Change the B shift. Adding a constant changes the mean and preserves within-group variance. Compare the standard error before and after.",
      eq(c, 1),
      "shift",
      [
        ["No shift", 0],
        ["+0.5 SD", 0.5],
      ],
    ),
    step(
      "Convert the gap to a t statistic",
      "Divide the observed difference minus the null gap of zero by its standard error. Welch’s degrees of freedom account for uncertainty in both variance estimates. Smaller degrees of freedom give heavier reference tails.",
      "Find a shift that puts t near zero. A negative t says B is lower. The two-sided calculation uses its magnitude.",
      eq(c, 2),
      "shift",
      [
        ["−0.2 SD", -0.2],
        ["No shift", 0],
        ["+0.2 SD", 0.2],
      ],
    ),
    step(
      "Read a two-sided p-value",
      "Imagine equal population means and repeat the study under the test assumptions. The p-value is the probability of a t statistic at least as far from zero as yours. It does not give the probability that the null is true.",
      "Follow both shaded tails. Move the shift away from a zero gap. As |t| grows, less reference probability remains beyond it.",
      eq(c, 3),
      "shift",
      [
        ["No shift", 0],
        ["+0.4 SD", 0.4],
      ],
    ),
    decision(c, "equal means"),
    step(
      "Compare the interval with a useful effect",
      "The confidence interval takes the estimated gap plus or minus a critical t value times its SE. Across repeated studies, intervals made this way cover the true gap at approximately the chosen confidence level.",
      "Name the smallest change worth acting on. Does the interval include zero, trivial effects or meaningful ones? Raise confidence to 99% by choosing 1% α.",
      eq(c, 4),
      "alpha",
      [
        ["90% CI", 0.1],
        ["95% CI", 0.05],
        ["99% CI", 0.01],
      ],
    ),
  ];
  guide["bootstrap-ci"] = (c) => [
    measure(
      c,
      "Approximate sampling uncertainty when you only have one sample. Use independent units representative of the population. Repeated visits from one person would need resampling by person.",
      "Choose an outcome and decide which feature of its distribution would answer your question.",
    ),
    step(
      "Choose the statistic",
      "A mean describes the arithmetic average, a median the middle, and SD the spread. Extreme values can strongly influence the mean and SD. Ties can make bootstrapped medians jump in discrete steps.",
      "Compare the mean and median. You are changing the quantity estimated, so each needs its own interval.",
      eq(c, 0),
      "stat",
      [
        ["Mean", "mean"],
        ["Median", "median"],
        ["SD", "standard deviation"],
      ],
    ),
    step(
      "Resample complete units",
      "Draw n rows with replacement from the n observed rows. Some IDs repeat and others drop out. Without replacement you would get the same statistic on every full-size draw.",
      "Increase the repeat count. Look at the first three estimates and the SD across all estimates. This SD estimates the standard error of your statistic.",
      `${eq(c, 1)}\n${metrics(c, 1)}`,
      "reps",
      reps,
    ),
    step(
      "Use percentile endpoints",
      "Sort the repeated statistics. A 95% interval drops 2.5% at each end. A 99% interval keeps more of the distribution and relies on more extreme quantiles.",
      "Compare 90% with 99%. At 100 draws a 0.5% tail is less than a whole observation. Repeat with 2,000 draws.",
      eq(c, 2),
      "alpha",
      [
        ["90%", 0.1],
        ["95%", 0.05],
        ["99%", 0.01],
      ],
    ),
    step(
      "Check interval stability",
      "More bootstrap draws reduce simulation noise. They cannot repair an unrepresentative sample or create independent observations. Percentile intervals can under-cover with small samples or biased statistics.",
      "Pin the interval, increase the repeats, then resample the original dataset. Compare numerical stability with the variability from collecting new data.",
      `${pct(1 - c.s.alpha)} interval for ${c.s.stat}\n${metrics(c, 0, 2, 3)}`,
      "reps",
      reps,
    ),
  ];
  guide.permutation = (c) => [
    armStep(c),
    step(
      "Decide what can be shuffled",
      "Under the sharp null, no individual outcome would change under the other assignment. Random assignment lets us exchange labels while keeping arm sizes and measurements fixed.",
      "Calculate the observed gap before any shuffle. Try the binary outcome to make the same difference a difference of rates.",
      eq(c, 0),
      "v",
      [
        [c.d.label, c.d.label],
        [c.d.amount, c.d.amount],
      ],
    ),
    step(
      "Build the null distribution",
      "Shuffle without replacement for each trial, then recompute B minus A. Each unit appears once in each trial. This design assumes unrestricted assignment across independent units.",
      "Increase the repetitions. Locate the original gap against the shuffled gaps and see how much of the histogram is as far from zero.",
      eq(c, 1),
      "reps",
      reps,
    ),
    step(
      "Count equally extreme results",
      "Take absolute gaps to include both tails. Count ties too. Add one to numerator and denominator to include the observed arrangement and prevent an estimated p of zero.",
      "At 100 shuffles the smallest possible value is 1/101. Try 2,000 and check the new limit. A borderline answer can fluctuate with simulation noise.",
      `${eq(c, 2)}\n${metrics(c, 3)}`,
      "reps",
      reps,
    ),
    decision(c, "no individual effect"),
  ];
  guide.rates = (c) => [
    step(
      "Define a success",
      "An event rate is a count divided by the number of eligible units. Decide whether the event is desirable. A positive difference could mean more purchases or more churn.",
      "Count the event, then its complement. Each arm’s rate becomes one minus its old rate and the gap changes sign.",
      `**${c.d.label} = ${c.s.positive}**\n1 means ${c.d.event.toLowerCase()}.\nB receives ${c.d.treatment}.`,
      "positive",
      [
        ["Event", 1],
        ["No event", 0],
      ],
    ),
    step(
      "Compare the proportions",
      "Compute the event fraction separately for A and B. Subtract A from B and multiply by 100 to report percentage points. A rise from 10% to 15% is 5 points or a 50% relative increase.",
      "Use the group counts to reconstruct each fraction. Compare the absolute change with the baseline before describing its size.",
      `${eq(c, 0)}\n${metrics(c, 0, 1)}`,
      "positive",
      [
        ["Event", 1],
        ["No event", 0],
      ],
    ),
    step(
      "Pool under equal rates",
      "The null assumes one common probability. Estimate it using all events over all rows. Each mean contributes p(1 − p)/n to the variance of the difference under this assumption.",
      "Compare the pooled rate to the two arm rates. A larger arm has more influence. Check whether event and non-event counts are large enough for the approximation.",
      eq(c, 1),
      ".exp-results table",
    ),
    step(
      "Use z and an interval",
      "Divide the gap by the pooled standard error for a z statistic. Both tails of a standard normal give the approximate p-value. The interval instead estimates uncertainty with each arm’s own observed rate.",
      "Change α. Compare interval width and whether zero falls inside. Sparse counts make this approximation unreliable. A randomized experiment also allows a permutation test.",
      `${eq(c, 2)}\n${metrics(c, 3)}`,
      "alpha",
      alpha,
    ),
    decision(c, "equal event rates"),
  ];
  guide.power = (c) => [
    measure(
      c,
      "Plan a two-arm experiment before collecting observations. Use the current sample SD as an estimate of future noise. This calculation assumes independent groups of the same size with a common SD.",
      "Pick the outcome the experiment should improve. The cohort estimates the scale. Planned rows per arm control the proposed experiment.",
    ),
    step(
      "Set the smallest useful effect",
      "Express the gap in SD units, then multiply by the estimated SD to recover original units. A standardized gap of 0.25 means one quarter of an SD. Smaller effects take more data to separate from noise.",
      "Compare 0.25 and 0.5 SD. Set the effect to zero to see how often a false positive occurs.",
      `${c.s.effect} × ${f(sd(c.d.rows.map((r) => r[c.s.v])), 3)}\n${metrics(c, 0, 1)}`,
      "effect",
      [
        ["Zero", 0],
        ["0.25 SD", 0.25],
        ["0.5 SD", 0.5],
      ],
    ),
    step(
      "Budget rows per group",
      "Both means contribute noise. With equal group sizes the gap’s SE is σ√(2/n). Halving the standard error takes four times as many observations.",
      "Compare 50 with 200 per arm. Count both arms when calculating the total number of units needed.",
      `${2 * c.s.n} total planned rows\n${eq(c, 0)}`,
      "n",
      [
        ["50 each", 50],
        ["200 each", 200],
        ["800 each", 800],
      ],
    ),
    step(
      "Set the rejection boundaries",
      "A two-sided test spends half of α in each tail of the null distribution. A stricter cutoff lowers false positives and can make true effects harder to detect at fixed n.",
      "Reduce α from 10% to 1%. Watch the rejection boundaries move and the fraction of the shifted curve beyond them change.",
      eq(c, 1),
      "alpha",
      alpha,
    ),
    step(
      "Read power and missed effects",
      "With a real effect, power is the chance of rejecting the null. The remaining probability β is the risk of missing that effect. Under zero effect, rejection is a Type I error.",
      "Set a nonzero effect. Compare the suggested size for 80% power with your budget. If the size is infeasible, report the detectable effect at the available size.",
      metrics(c, 1, 2, 3),
      "effect",
      [
        ["0.1 SD", 0.1],
        ["0.25 SD", 0.25],
        ["0.5 SD", 0.5],
      ],
    ),
  ];
  guide.anova = (c) => [
    measure(
      c,
      "One-way ANOVA asks whether all segment population means are equal. It compares their separation to the noise within groups. Use independent rows and check for similar group spreads and approximately normal residuals.",
      "Pick a continuous outcome. Compare all three groups at once. Testing every pair separately without adjustment increases false alarms.",
    ),
    step(
      "Find the weighted center",
      "Compute one mean per group and one grand mean across rows. Larger groups contribute more to the grand mean. The average of the three group means is generally different when sizes vary.",
      "Locate the largest group. Compare its mean with the overall mean, then identify which group sits farthest from the center.",
      c.d.groups
        .map((g) => {
          const x = c.d.rows.filter((r) => r.segment === g);
          return `${g} · n = ${x.length} · mean ${f(mean(x.map((r) => r[c.s.v])))}`;
        })
        .join("\n") +
        "\n" +
        metrics(c, 0),
      ".exp-chart",
    ),
    step(
      "Measure between-group variation",
      "Square each group mean’s distance from the grand mean, then multiply by its row count. This is how much variation group membership accounts for in this sample.",
      "Compare the outcome with the noise variable. Ask whether segment means still look separated.",
      eq(c, 0),
      "v",
      [
        [c.d.amount, c.d.amount],
        [c.d.features[4], c.d.features[4]],
      ],
    ),
    step(
      "Measure within-group variation",
      "Each observation still differs from its group mean. Sum those squared deviations to measure residual variation. Eta squared divides between-group variation by total variation.",
      "Compare η² across measurements. It describes a share of variation in this sample. Segment assignment is observational, so avoid causal claims.",
      eq(c, 1),
      "v",
      [
        [c.d.amount, c.d.amount],
        [c.d.features[0], c.d.features[0]],
      ],
    ),
    step(
      "Form the F ratio",
      "Divide between-group variation by k − 1 and within-group variation by n − k. Their ratio compares separation with typical noise. Only a large F is evidence against equal means, so use the upper tail.",
      "Read the degrees of freedom in this calculation. An overall rejection says at least one mean differs. Use adjusted pairwise comparisons to learn which.",
      eq(c, 2),
      "alpha",
      alpha,
    ),
    decision(c, "equality of all segment means"),
  ];
}
