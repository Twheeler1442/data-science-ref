{
  const F = window.FG,
    L = F.studio,
    { step, fmt: f, pct } = L;
  // The short simulations expose their controls directly. Text is escaped by
  // the walkthrough renderer, including editable formulas and CSV values.
  const lab = (id, build) => {
    L.guides[id] = ({ root }) => {
      const get = (q) => F.$(q, root),
        all = (q) => F.$$(q, root);
      const val = (id) => get("#" + id).value,
        text = (id) => get("#" + id).textContent.trim();
      return build({ get, all, val, text, data: root.readGuide?.() });
    };
  };
  const seg = (id, ...modes) => modes.map((m) => [m, { [`#${id} [data-v="${m}"]`]: null }]);
  lab("exec-order", ({ all, text }) => {
    const picked = all("#slots [data-rm]").length;
    const progress = `${picked} of 10 placed · ${10 - picked} remaining.\n${
      all("#slots b.mono")
        .map((e) => e.textContent)
        .join(" → ") || "Select a clause in the pool to place it."
    }`;
    return [
      step(
        "Identify the data source",
        "Think about when information becomes available. Logical processing order explains how to reason about a query. The database can optimize its physical plan differently.",
        "Place FROM first, then JOIN … ON. Decide what a row represents after the join. Multiple matches may have already duplicated a row before a filter runs.",
        progress,
        "#pool",
      ),
      step(
        "Filter rows before grouping",
        "WHERE sees individual joined rows. GROUP BY collapses those surviving rows into one per key. A count or total exists only once a group has been formed.",
        "Place WHERE then GROUP BY. Imagine filtering this year’s orders and counting them for each customer.",
        progress,
        "#pool",
      ),
      step(
        "Filter groups and compute outputs",
        "HAVING tests group totals, such as COUNT(*) ≥ 5. SELECT computes the output expressions and aliases. Window functions can now rank the surviving groups.",
        "Place HAVING then SELECT. Explain why filtering customers with five orders requires a different stage from filtering by order date.",
        progress,
        "#pool",
      ),
      step(
        "Filter ranks and remove duplicates",
        "In dialects supporting QUALIFY, it filters computed window values. SQLite uses an outer query for this task. DISTINCT then removes duplicate projected rows.",
        "Place QUALIFY before DISTINCT. Picture keeping only the first ranked row within each region before dropping duplicate results.",
        progress,
        "#pool",
      ),
      step(
        "Sort before choosing a limit",
        "ORDER BY can reference a projected alias. LIMIT keeps the first part of that ordered output. Without a unique tie-breaker, tied rows can swap near the cutoff.",
        "Place ORDER BY and LIMIT. Check the sequence, remove misplaced chips, then shuffle and explain the order without looking.",
        text("fb") || progress,
        "#check",
        [["Check order", null]],
      ),
    ];
  });
  lab("joins", ({ all, get, text }) => {
    const tickets = all("#bt select").map((e) => +e.value);
    const totals = `${get("#jt .on").dataset.v} · ${text("j-rows")} rows\nRevenue sum ${text("j-sum")} · once per included account ${text("j-true")}.`;
    return [
      step(
        "Establish the unit of analysis",
        "Table A stores monthly revenue once per account. Table B has one row per ticket. The shared account key can occur many times on the ticket side. Matching on that key creates account-ticket pairs.",
        "Count matches for each account before choosing a join. Account 4 exists only on the ticket side when the lab opens.",
        `3 accounts · revenue 80 + 65 + 120 = 265\n${tickets.length} tickets · ${[1, 2, 3, 4].map((i) => `ID ${i} × ${tickets.filter((t) => t === i).length}`).join(" · ")}`,
        "#bt",
      ),
      step(
        "Choose which rows survive",
        "INNER keeps matched pairs. LEFT also keeps each unmatched account with a NULL ticket. With a LEFT join, an account with two tickets still appears twice.",
        "Switch between INNER and LEFT. Locate an account that disappeared and explain why its revenue changed the total.",
        totals,
        "#jt .on",
        seg("jt", "INNER", "LEFT"),
      ),
      step(
        "Inspect unmatched records",
        "RIGHT preserves unmatched tickets and FULL preserves unmatched rows on both sides. CROSS pairs every account with every ticket without using the key.",
        "Find the missing account information on an unmatched ticket. Then predict the row count from a CROSS join.",
        `${totals}\nA CROSS join produces 3 × ${tickets.length} = ${3 * tickets.length} rows.`,
        "#jt .on",
        seg("jt", "RIGHT", "FULL", "CROSS"),
      ),
      step(
        "Diagnose duplicate revenue",
        "Repeating account revenue for every ticket inflates a sum. Pre-aggregate tickets to one row per account before joining if the report needs both a ticket count and revenue.",
        "Choose LEFT. Add a ticket, then change its account key in B. Compare the sum against the once-per-account total. SUM(DISTINCT revenue) can also remove legitimate equal amounts.",
        `${totals}\nExtra revenue counted · ${Number(text("j-sum")) - Number(text("j-true"))}.`,
        "#addb",
        [...seg("jt", "LEFT"), ["Add ticket", null]],
      ),
      step(
        "Ask whether a match exists",
        "A semi join keeps each account with a matching ticket once. An anti join keeps accounts with none. EXISTS and NOT EXISTS express these questions without adding ticket rows.",
        "Compare the two account lists. Their counts should sum to three even when the ticket table contains repeated keys.",
        `${totals}\nAccounts with tickets · ${[1, 2, 3].filter((i) => tickets.includes(i)).length} of 3.`,
        "#jt .on",
        seg("jt", "SEMI", "ANTI"),
      ),
    ];
  });
  lab("null-logic", ({ val, all }) => {
    const tests = all("#nres tr").map((r) => Array.from(r.cells, (c) => c.textContent).join(" · "));
    const [n, known, total, avg, zero, missing] = all("#ares b").map((el) => el.textContent);
    return [
      step(
        "Reason with three truth values",
        "A comparison with NULL can be UNKNOWN because a value is missing. WHERE keeps only TRUE. FALSE AND UNKNOWN is already false. TRUE OR UNKNOWN is already true.",
        "Try x = NULL, then x = 1, with a list containing 1, 2 and NULL. Use IS NULL when absence itself is the condition.",
        `x = ${val("nx")} · list (${val("nl")})\n${tests[0]}`,
        "#nx",
        [
          ["x = NULL", "NULL"],
          ["x = 1", 1],
        ],
      ),
      step(
        "Expand IN as a series of ORs",
        "An exact match makes IN true even when another comparison is unknown. Without a match, a NULL in the list prevents a definite false answer.",
        "Compare a matching and missing x against the same list. Ask whether the missing comparison could still change the answer.",
        tests[0],
        "#nx",
        [
          ["Known match", { "#nl": "1, 2, NULL", "#nx": 2 }],
          ["No match", { "#nl": "1, 2, NULL", "#nx": 5 }],
        ],
      ),
      step(
        "Compare NOT IN and NOT EXISTS",
        "NOT IN combines inequalities with AND. One UNKNOWN can prevent a true result. NOT EXISTS asks whether any row actually matched, so a NULL equality cannot establish a match.",
        "Hold x at 5. Add and remove NULL from the list. Compare which rows survive. Decide explicitly how a missing x should be treated.",
        tests.slice(1).join("\n"),
        "#nl",
        [
          ["With NULL", { "#nx": 5, "#nl": "1, 2, NULL" }],
          ["Without NULL", { "#nx": 5, "#nl": "1, 2" }],
        ],
      ),
      step(
        "Choose a denominator",
        "COUNT(*) counts rows, COUNT(column) counts known measurements, and AVG divides the known sum by the known count. Missing values and measured zeros have different meanings.",
        "Compare 10, NULL, 20 with 10, 0, 20. The sum is the same. Which denominator matches the question you are answering?",
        `${n} rows − ${known} known = ${missing} missing\nSUM = ${total} · AVG = ${avg}`,
        "#av",
        [
          ["Unknown", "10, NULL, 20"],
          ["Zero", "10, 0, 20"],
        ],
      ),
      step(
        "Handle an entirely empty measurement",
        "When all measurements are NULL, SQL SUM and AVG are NULL. COALESCE before averaging treats missing observations as real zeros. This is a modeling assumption.",
        "Try all missing values, then a mix. Compare a survey answer that was skipped with a recorded purchase count of zero.",
        `AVG(column) · ${avg}\nAVG(COALESCE(column, 0)) · ${zero}`,
        "#av",
        [
          ["All NULL", "NULL, NULL"],
          ["Mixed", "10, NULL, 20, NULL, 30"],
        ],
      ),
    ];
  });
  lab("windows", ({ get, all }) => {
    const rows = all("#wout tbody tr");
    const active = all("#wfn .on").map((el) => el.textContent);
    const windowButton = (key, label) => [label, { [`#wfn [data-k="${key}"]`]: null }];
    const live = (keys) => {
      const buttons = all("#wfn .on"),
        head = buttons.map((b, i) => ({ key: b.dataset.k, j: i + 3 })).filter((o) => keys.includes(o.key));
      return head.length
        ? head
            .map(
              ({ key, j }) =>
                `${key.toUpperCase()} · ${rows
                  .slice(0, 5)
                  .map((r) => r.cells[j]?.textContent)
                  .join(", ")}`,
            )
            .join("\n")
        : "Turn on a function below to see its first five displayed values.";
    };
    return [
      step(
        "Read the row format",
        "Each line contains a group, a sortable date and a numeric value. Window calculations add values to rows while retaining each input row. The screen is ordered by group and date.",
        "Find the repeated February date. Keep it for the frame comparison. Edit one value and watch every active calculation update.",
        `${rows.length} rows · ${active.length} visible functions.\n${active.join(" · ") || "No functions selected."}`,
        "#wrows",
      ),
      step(
        "Choose when to restart",
        "PARTITION BY grp starts a new calculation for each group. Without it, all rows share the same window. Ranking uses descending values here, while running totals use ascending dates.",
        "Toggle the partition and find the first row in the second group. Determine whether its row number and running sum restarted.",
        `${get("#wpart").checked ? "Separate group windows" : "One shared window"}\n${live(["rn", "sr"])}`,
        "#wpart",
        [
          ["By group", true],
          ["Together", false],
        ],
      ),
      step(
        "Choose a tie policy",
        "ROW_NUMBER assigns unique positions. RANK gives tied values the same position and leaves a gap. DENSE_RANK skips the gap. NTILE(2) divides rows into two size-balanced buckets and can split ties.",
        "Find the two 90s in the original CO rows. Check the rank of 80 below them. In a real query add an ID tie-breaker for reproducible row numbers.",
        live(["rn", "rk", "dr", "nt"]),
        '#wfn [data-k="rk"]',
        [windowButton("nt", "Toggle NTILE"), windowButton("dr", "Toggle dense rank")],
      ),
      step(
        "Compare ROWS and RANGE",
        "A running ROWS frame advances one physical row at a time. RANGE through the current date includes all peers sharing that date. This simulation uses entered order to break date ties for ROWS.",
        "Compare the February running totals. With 100, 90 and 90, ROWS reaches 190 then 280. Both February peers see 280 with RANGE.",
        live(["sr", "sg"]),
        '#wfn [data-k="sg"]',
        [windowButton("sr", "Toggle ROWS"), windowButton("sg", "Toggle RANGE")],
      ),
      step(
        "Look backward and forward",
        "LAG retrieves the previous value. LEAD retrieves the next. At a partition edge the neighbor is missing. A three-row moving mean here includes the current value and up to two preceding values.",
        "Turn on LAG, LEAD and the moving average. Predict the first two moving averages and check how the partition boundary affects each.",
        live(["lag", "lead", "ma"]),
        '#wfn [data-k="lag"]',
        [
          windowButton("lag", "Toggle LAG"),
          windowButton("lead", "Toggle LEAD"),
          windowButton("ma", "Toggle mean"),
        ],
      ),
      step(
        "Choose where a frame ends",
        "LAST_VALUE returns the last value visible in the frame. A default ordered frame ends at the current peer group. An explicit frame ending at UNBOUNDED FOLLOWING reaches the partition’s final row.",
        "Turn on both LAST_VALUE columns. Change the final value of one group. Check which earlier results change.",
        live(["lv", "lvf"]),
        '#wfn [data-k="lv"]',
        [windowButton("lv", "Toggle default"), windowButton("lvf", "Toggle full")],
      ),
    ];
  });
  lab("excel-refs", ({ get, val }) => {
    const live = `Source ${val("xs")} · ${val("xf")}\nBottom right · ${get("#xg tbody tr:last-child td:last-child")?.textContent}\nOffset +${val("xr") - 1} rows, +${val("xc") - 1} columns.`;
    const preset = (i, name) => [name, { [`#xp [data-i="${i}"]`]: null }];
    return [
      step(
        "Set the source and fill area",
        "The source cell is where the original formula lives. The grid shows how references change under copying. Its first row and column already include the source position.",
        "Start with a 3 × 3 fill. Look at the bottom-right formula. It has moved two rows and two columns. The grid rewrites references without computing cell values.",
        live,
        "#xs",
        [
          ["3 × 3", { "#xr": 3, "#xc": 3 }],
          ["2 × 4", { "#xr": 2, "#xc": 4 }],
        ],
      ),
      step(
        "Move relative references",
        "Without a dollar sign, both the row and column move by the copy offset. A reference keeps the same position relative to the formula cell.",
        "Load All relative. From C2, copying =A2+B2 to D3 gives =B3+C3. Try changing the fill width and verify the far corner.",
        live,
        "#xc",
        [preset(3, "All relative"), ["4 columns", 4]],
      ),
      step(
        "Lock only one direction",
        "$A2 locks column A while the row moves. B$1 locks row 1 while the column moves. Mixed references are useful when each result combines a row label and a column header.",
        "Load Times table. Predict the formula one row down and one column right from B2. You should find =$A3*C$1.",
        live,
        "#xr",
        [preset(1, "Times table"), ["4 rows", 4]],
      ),
      step(
        "Anchor a shared constant",
        "A dollar sign before both coordinates fixes a reference. A rate stored in $G$1 can be reused while the price changes down the sheet and the discount changes across it.",
        "Load Price grid. Find the factor that never moves. Remove one dollar sign from $G$1 and compare a horizontal copy with a vertical one.",
        live,
        "#xf",
        [preset(0, "Price grid")],
      ),
      step(
        "Grow a running total",
        "A range has two references. Fix the starting corner and leave the ending corner relative. Copying down now grows the range by one row at a time.",
        "Load Running total and fill five rows. Check that $B$2 stays fixed and that the end advances to B6. Then copy right and inspect which column moved.",
        live,
        "#xf",
        [preset(2, "Running total"), ["Five rows", { "#xr": 5, "#xc": 1 }]],
      ),
    ];
  });
  lab("lookup-tiers", ({ text }) => {
    const result = `${text("lt-f")}\nReturned tier · **${text("lt-res")}**`;
    const mode = (m, a, label) => [label, { "#lt-a": a, [`#lt-m [data-v="${m}"]`]: null }];
    return [
      step(
        "Map keys to results",
        "XLOOKUP takes a sale amount, a lookup range and a parallel return range. F2:F5 contains thresholds and G2:G5 contains tier names. Position links each threshold with its tier.",
        "Start at 5,000. Read the highlighted row and check that the threshold and tier are aligned. The empty fourth argument leaves the default missing-match result.",
        result,
        "#lt-a",
        [
          ["5,000", 5000],
          ["7,400", 7400],
        ],
      ),
      step(
        "Require an exact match",
        "Mode 0 needs an equal key. It works for identifiers and exact thresholds. A value between keys produces #N/A, even when it is very close to a threshold.",
        "Compare 5,000 with 5,100. Only the first is listed. Decide whether requiring an exact sale amount makes sense for this lookup.",
        result,
        "#lt-m .on",
        [mode(0, 5000, "Exact 5,000"), mode(0, 5100, "Exact 5,100")],
      ),
      step(
        "Use inclusive lower bounds",
        "Mode −1 accepts an exact key or the next smaller one. Each threshold starts a new tier, so an amount keeps that tier until it reaches the following threshold.",
        "Try 4,900, 5,000 and 7,400. Gold begins at 5,000 and remains valid below 10,000.",
        result,
        "#lt-m .on",
        [mode(-1, 4900, "4,900"), mode(-1, 5000, "5,000"), mode(-1, 7400, "7,400")],
      ),
      step(
        "Use upper bounds deliberately",
        "Mode 1 accepts an exact key or the next larger one. This fits a table of maximum limits such as shipping weight ceilings. Lower bounds give misleading results with this policy.",
        "Try 7,400 with both approximate modes. Explain why one chooses the row at 5,000 and the other chooses 10,000.",
        result,
        "#lt-m .on",
        [mode(-1, 7400, "Next smaller"), mode(1, 7400, "Next larger")],
      ),
      step(
        "Test the ends of the table",
        "Above the largest key there is no next larger threshold. A lower-bound schedule can still return the last tier. Decide what should happen before adding an error fallback.",
        "Try 10,100 in both modes. Then test zero and an exact breakpoint. A useful boundary test checks just below, exactly at and just above each key.",
        result,
        "#lt-a",
        [mode(1, 10100, "Above · up"), mode(-1, 10100, "Above · down"), mode(-1, 0, "Zero")],
      ),
    ];
  });
  lab("overfit", ({ data: a, val, text }) => {
    const d = +val("of-d"),
      errors = `Train RMSE ${text("of-tr")} · test ${text("of-te")}\nGap ${text("of-gap")} · degree ${d} · λ ${f(a.lambda, 6)}.`;
    return [
      step(
        "Separate signal from noise",
        "The hidden relationship is sin(πx). Each y also contains random noise. Fit 24 training points and evaluate 80 separate points. The dashed curve is the signal you would usually have to infer.",
        "Set noise to zero and then 0.4. Observe the first test point at the same x. A perfect fit to noisy observations need not follow the underlying curve.",
        `x = ${f(a.x, 3)} · signal ${f(Math.sin(Math.PI * a.x), 3)}\nObserved y ${f(a.y, 3)} · noise SD ${val("of-n")}.`,
        "#of-n",
        [
          ["No noise", 0],
          ["SD 0.25", 0.25],
          ["SD 0.4", 0.4],
        ],
      ),
      step(
        "Expand the input into powers",
        "Polynomial regression builds a column for x, x² and each higher power through degree d. It learns a coefficient for each and an intercept. A straight line lacks the flexibility to follow this sine wave.",
        "Compare degrees 1, 3 and 12. Look near the edges where training points are sparse. A high-degree curve can bend sharply between observations.",
        `Degree ${d} → ${d + 1} coefficients including the intercept.\nFirst test prediction ${f(a.prediction, 4)} · residual ${f(a.y - a.prediction, 4)}.`,
        "#of-d",
        [
          ["Line", 1],
          ["Cubic", 3],
          ["Degree 12", 12],
        ],
      ),
      step(
        "Compare errors on unseen data",
        "Root mean squared error squares the misses, averages them and returns to the original scale with a square root. A few unstable predictions can dominate test error.",
        "Follow both curves as degree rises. Look for the point where the training curve falls while the test curve rises. The readout keeps the full test error when the chart caps it at 2.",
        errors,
        "#of-d",
        [
          ["Degree 4", 4],
          ["Degree 10", 10],
          ["Degree 15", 15],
        ],
      ),
      step(
        "Penalize large weights",
        "Ridge adds λ times the sum of squared non-intercept coefficients to the residual sum of squares. Large opposing coefficients can create sharp bends. Shrinkage discourages them. The slider uses powers of ten.",
        "Keep degree high and compare λ = 0, 0.001 and 1. Look for a smoother fit that reduces test error without flattening the signal.",
        errors,
        "#of-l",
        [
          ["Off", 0],
          ["0.001", 3],
          ["1", 6],
        ],
      ),
      step(
        "Test sensitivity to a new sample",
        "High variance means different training samples produce very different fits. High bias means the average fit systematically misses the pattern. A single train–test gap alone cannot separate both sources.",
        "Generate several new samples at the same degree. Compare changes near the edges. Repeat with a penalty. In practice tune on validation rows before opening the test set.",
        errors,
        "#of-new",
        [["New sample", null]],
      ),
    ];
  });
  lab("gradient-descent", ({ data: { w, gradient: g, vel }, val, text }) => {
    const lr = +val("gd-lr"),
      m = +val("gd-m"),
      ratio = +val("gd-c");
    const vector = (x) => `(${x.map((v) => f(v, 4)).join(", ")})`;
    const v = vel.map((n, i) => m * n - lr * g[i]),
      next = w.map((x, i) => x + v[i]);
    const move = ["One step", { "#gd-step": null }];
    return [
      step(
        "Set the starting weights",
        "Treat the horizontal and vertical coordinates as two adjustable weights. The loss L = x² + c y² is smallest at (0, 0). Every point along one contour has the same loss.",
        "Tap a starting point on the contour plot. Predict which coordinate will move faster. Reset returns to the chosen start and zeroes velocity.",
        `w = ${vector(w)} · c = ${ratio}\nL = ${f(w[0] ** 2, 4)} + ${f(ratio * w[1] ** 2, 4)} ≈ ${text("gd-loss")}.`,
        "#gds",
        [["Reset", { "#gd-reset": null }]],
      ),
      step(
        "Differentiate both coordinates",
        "The slope in x is 2x. The slope in y is 2cy. Together they form the gradient, which points toward steepest local increase. Subtracting a small multiple moves downhill.",
        "Set momentum to zero. Compare the signs of the coordinates and gradients. Check whether the steep direction crosses zero in one step.",
        `Gradient = (2x, 2cy) = ${vector(g)}\nCurrent weights ${vector(w)}.`,
        "#gd-step",
        [["No momentum", { "#gd-m": 0 }], move],
      ),
      step(
        "Preview the next update",
        "The learning rate η sets the step scale. The velocity update is v = momentum × previous velocity − η × gradient. New weights equal current weights plus v.",
        "Calculate the next coordinates here, press One step and compare. Increase the rate to see a longer jump. Parameter edits return to the same start.",
        `η ${lr} · previous v ${vector(vel)}\nNext v ${vector(v)}\n${vector(w)} → **${vector(next)}**`,
        "#gd-lr",
        [["η = 0.02", 0.02], ["η = 0.1", 0.1], move],
      ),
      step(
        "Explain a zigzag or divergence",
        "With no momentum, y is multiplied each step by 1 − 2ηc. A negative factor flips sides. Its magnitude must be below 1 to shrink. A steeper valley limits the learning rate.",
        "Try the same rate and zero momentum at ratios 3 and 15. Take a few steps. Predict whether the loss will grow or shrink.",
        `No-momentum factor ${f(1 - 2 * lr * ratio, 3)}\nConvergence needs 0 < η < ${f(1 / ratio, 4)}.\nCurrent loss ${text("gd-loss")}.`,
        "#gd-c",
        [
          ["c = 3", { "#gd-m": 0, "#gd-lr": 0.1, "#gd-c": 3 }],
          ["c = 15", { "#gd-m": 0, "#gd-lr": 0.1, "#gd-c": 15 }],
          move,
        ],
      ),
      step(
        "Add momentum",
        "Momentum carries a fraction of the previous velocity forward. Repeated slopes in one direction build speed. Opposing slopes can cancel some motion, but high momentum can carry the trajectory past the minimum.",
        "Use c = 6 and η = 0.08. Compare zero and 0.8 momentum with Run. Watch both the path and the loss, since a longer path can still converge faster.",
        `Momentum ${m} · velocity ${vector(vel)}\nStep ${text("gd-i")} · loss ${text("gd-loss")}.`,
        "#gd-run",
        [
          ["Plain", { "#gd-c": 6, "#gd-lr": 0.08, "#gd-m": 0 }],
          ["Momentum 0.8", { "#gd-c": 6, "#gd-lr": 0.08, "#gd-m": 0.8 }],
          ["Run", null],
        ],
      ),
    ];
  });
  lab("threshold", ({ val, text, data: q }) => {
    const counts = `TP ${f(q.TP, 0)} · FP ${f(q.FP, 0)}\nFN ${f(q.FN, 0)} · TN ${f(q.TN, 0)}.`;
    const base = +val("th-p");
    return [
      step(
        "Set the base rate",
        "Imagine 10,000 customers scored for churn. Prevalence is the share who really churn. A rule that predicts nobody churns can have high accuracy when positives are rare.",
        "Compare an 8% event rate with 40%. Keep the threshold and score separation fixed. Check how precision changes even with the same conditional score distributions.",
        `${f(10000 * base, 0)} expected churners.\nAlways predict no churn · ${pct(1 - base)} accuracy.\nModel accuracy ${text("th-acc")} · precision ${text("th-pr")}.`,
        "#th-p",
        [
          ["2%", 0.02],
          ["8%", 0.08],
          ["40%", 0.4],
        ],
      ),
      step(
        "Control score separation",
        "The two curves represent scores for actual negatives and positives. Larger separation makes it easier to rank a churner above a non-churner. ROC AUC is the chance that a random positive outranks a random negative here.",
        "Compare almost overlapping scores with well-separated scores. Watch the ROC curve move toward the upper left as ranking improves.",
        `Separation ${val("th-s")} · ROC AUC ${text("th-auc")}\nTrue-positive rate ${pct(q.tpr)} · false-positive rate ${pct(q.fpr)}.`,
        "#th-s",
        [
          ["0.2", 0.2],
          ["1.8", 1.8],
          ["3.5", 3.5],
        ],
      ),
      step(
        "Build the confusion matrix",
        "Flag scores above the threshold. A true positive is a flagged churner and a false positive is a flagged non-churner. Missed churners are false negatives. Remaining non-churners are true negatives.",
        "Lower the cutoff. Which two counts increase? Check that the sum stays near 10,000. The simulation rounds expected counts for display.",
        `Cutoff ${val("th-t")}\n${counts}`,
        "#th-t",
        [
          ["0.2", 0.2],
          ["0.5", 0.5],
          ["0.8", 0.8],
        ],
      ),
      step(
        "Choose precision or recall",
        "Precision = TP / (TP + FP) asks how useful each flag is. Recall = TP / (TP + FN) asks how many churners you caught. F1 is their harmonic mean. Moving the threshold changes one operating point on a fixed ROC curve.",
        "Try a low threshold when missing churners is costly. Try a high threshold when contacting customers is costly. Compare F1 with the business objective.",
        `Precision ${text("th-pr")} · recall ${text("th-re")}\nF1 ${text("th-f1")} · ROC AUC ${text("th-auc")}.`,
        "#th-t",
        [
          ["Low", 0.1],
          ["Middle", 0.5],
          ["High", 0.9],
        ],
      ),
      step(
        "Price each decision",
        "The simulation credits value for each true positive and charges cost for every flag. Expected profit = TP × value − (TP + FP) × cost. Real retention value also depends on whether outreach actually changes behavior.",
        "Set the value per true positive. Raise the cost per contact. Check whether the profit-maximizing threshold moves toward fewer flags.",
        `Value $${val("th-v")} · cost $${val("th-c")}\n${f(q.TP, 0)} true positives · ${f(q.TP + q.FP, 0)} contacts.\nProfit ${text("th-profit")}.`,
        "#th-v",
        [
          ["$40 cost", { "#th-c": 40 }],
          ["$150 cost", { "#th-c": 150 }],
        ],
      ),
      step(
        "Check the proposed cutoff",
        "The lab searches a grid of cutoffs and reports the best estimated profit. The displayed cutoff is rounded. Treat it as a candidate and validate the policy on a new population.",
        "Apply the best cutoff. Compare contact volume, missed events and profit with a cutoff of 0.5. Recheck after a change in prevalence.",
        `Grid best · ${text("th-best")}\nCurrent cutoff ${val("th-t")} · ${text("th-profit")}.`,
        "#th-go",
        [
          ["Best cutoff", null],
          ["Use 0.5", { "#th-t": 0.5 }],
        ],
      ),
    ];
  });
  lab("kmeans", ({ data: a, val, text }) => {
    const status = `${a.count} points · ${val("km-k")} centers · ${text("km-it")} moves\nInertia ${text("km-in")} · next action ${text("km-step")}.`;
    const advance = [text("km-step"), { "#km-step": null }];
    return [
      step(
        "Initialize k centers",
        "Each dot has an x and y coordinate and no class label. Choose how many groups to request. Crosses mark initial centers sampled near data points. Different starts can settle into different groupings.",
        "Compare k = 2, 4 and 6. The generator starts with four clouds that can overlap. Decide which groups look distinct before assigning any colors.",
        status,
        "#km-k",
        [
          ["2", 2],
          ["4", 4],
          ["6", 6],
        ],
      ),
      step(
        "Assign to the nearest center",
        "For every point, subtract a center’s coordinates, square both differences and add. The smallest sum wins. Taking square roots would preserve the ordering.",
        "Use Assign points. Check the first point’s closest center below. At this stage colors change while centers stay still.",
        `First point (${f(a.p.x, 3)}, ${f(a.p.y, 3)})\nNearest center ${a.j + 1} · (${f(a.center.x, 3)}, ${f(a.center.y, 3)})\nSquared distance ${f(a.distance, 5)}.`,
        "#km-step",
        [advance],
      ),
      step(
        "Update the group means",
        "With assignments fixed, move each center to the average x and average y of its members. This minimizes the within-group sum of squared distances. An empty center stays in place here.",
        "If needed, assign first. Read the mean x below and then move the centroids. Look for a point that is now closer to a different center.",
        `Center ${a.j + 1} · x = ${f(a.center.x, 4)}\n${a.members} assigned points · ${a.members ? `mean x ${f(a.meanX, 4)}` : "no mean yet"}.`,
        "#km-step",
        [advance],
      ),
      step(
        "Repeat until assignments settle",
        "Inertia sums the squared distances to assigned centers. Alternating assignment and movement should never increase it for fixed points and k. Stable assignments imply a local solution.",
        "Run until no colors change. Reinitialize and run again on the same points. The lowest inertia among these starts gives the tightest grouping for this k.",
        status,
        "#km-run",
        [
          ["New start", { "#km-init": null }],
          ["Run", null],
        ],
      ),
      step(
        "Test sensitivity to a new point",
        "A mean can be pulled toward a distant observation. Squared distance makes faraway points especially influential. Increasing k often lowers inertia simply by adding more centers.",
        "Tap far from the main clouds. Advance the algorithm and watch the nearest center. Generate new data to compare another sample.",
        status,
        "#kms",
        [advance, ["New data", { "#km-data": null }]],
      ),
    ];
  });
  lab("decision-tree", ({ data: t, text, val, get }) => {
    const metrics = `${text("dt-lv")} leaves · train ${text("dt-tr")} · test ${text("dt-te")}.`;
    const gini = (n) => 2 * n.p * (1 - n.p);
    return [
      step(
        "Define the classification problem",
        "Each point has x and y coordinates and one of two class colors. Fit on 200 points and measure accuracy on 300 new ones. A tree partitions the plane with one coordinate threshold at a time.",
        "Start at depth 1. Locate the horizontal or vertical decision boundary. The background shows the class predicted for a point at that position.",
        `${metrics}\nGold fraction at root ${pct(t.p)}.`,
        "#dt-d",
        [["One split", 1]],
      ),
      step(
        "Find a purer split",
        "For gold share p, Gini impurity is 2p(1 − p). It is zero for a pure group and 0.5 for an even split. The tree searches thresholds on both coordinates to minimize the size-weighted child impurity.",
        "Read the root rule. Compare the two child sizes and calculate how much impurity this split removed.",
        t.leaf
          ? "The root is a terminal leaf."
          : `${t.f} ≤ ${f(t.t, 4)} · ${t.l.n} left and ${t.r.n} right.\nParent Gini ${f(gini(t), 4)} · weighted children ${f((t.l.n * gini(t.l) + t.r.n * gini(t.r)) / t.n, 4)}.`,
        "#dts",
      ),
      step(
        "Follow a prediction rule",
        "Every yes or no answer narrows the relevant training group. At the final leaf, predict gold when at least half the training points are gold. Purity describes the training composition of that leaf.",
        "Select depth 2 or 3 and follow one printed rule across the map. Repeated straight cuts approximate a curved boundary.",
        get("#dt-rules li")?.textContent || "Use depth 1–3 to display all decision rules.",
        "#dt-d",
        [
          ["Depth 2", 2],
          ["Depth 3", 3],
        ],
      ),
      step(
        "Limit tiny leaves",
        "Maximum depth caps the number of tests on a path. Minimum leaf size blocks splits that would leave too few examples on either side. Both settings can prevent a tree from memorizing outliers.",
        "Try a depth-10 tree with one point per leaf allowed. Then require 20. Compare leaf count and the gap between training and test accuracy.",
        `At least ${val("dt-m")} per child · depth ≤ ${val("dt-d")}.\n${metrics}`,
        "#dt-m",
        [
          ["Deep, 1", { "#dt-d": 10, "#dt-m": 1 }],
          ["Deep, 20", { "#dt-d": 10, "#dt-m": 20 }],
        ],
      ),
      step(
        "Challenge the boundary",
        "Noise perturbs both coordinates. When class clouds overlap, some errors persist even with many leaves. A tree that chases every training point may create isolated regions that fail on new data.",
        "Compare noise 0.1 and 0.4. Generate another sample at the same settings. See which small rectangles disappear.",
        `Noise SD ${val("dt-n")}\n${metrics}`,
        "#dt-n",
        [
          ["0.1", 0.1],
          ["0.4", 0.4],
          ["New sample", { "#dt-new": null }],
        ],
      ),
    ];
  });
  lab("knn", ({ val, text }) => {
    const k = +val("kn-k"),
      metrics = `k = ${k} · train ${text("kn-tr")} · test ${text("kn-te")}.`;
    const vote = text("kn-vote") || "Tap a location to see its neighbors.";
    return [
      step(
        "Store labeled points",
        "The training set contains 200 examples with two coordinates and a class. The model remembers them. Each location in the shaded map is classified using nearby training labels.",
        "Start with k = 1. Tap near the boundary. Find the single training point responsible for the color at that location.",
        metrics,
        "#kns",
        [["Use k = 1", { "#kn-k": 1 }]],
      ),
      step(
        "Measure closeness",
        "Square the horizontal and vertical offsets and add them. Smaller sums identify closer points. An offset of 3 and 4 gives distance √(9 + 16) = 5. Features with incompatible units need scaling before this comparison.",
        "Tap in a dense region and then outside the cloud. With k fixed, compare the lengths of the neighbor lines.",
        vote,
        "#kns",
      ),
      step(
        "Count the votes",
        "Each neighbor has an equal vote. Divide gold votes by k to estimate a local probability. More than half makes the prediction gold. Odd k avoids a two-class tie.",
        "Keep the same probe and change k. Count the smallest number of votes that flips the decision.",
        `${vote}\nGold needs ${Math.floor(k / 2) + 1} of ${k} votes. One vote changes the share by ${pct(1 / k, 2)}.`,
        "#kn-k",
        [
          ["3", 3],
          ["7", 7],
          ["15", 15],
        ],
      ),
      step(
        "Balance locality and smoothing",
        "A small neighborhood reacts strongly to individual points. A large one can mix the two classes across a bend. With k = 1, each training point can count itself, making training accuracy misleading.",
        "Compare the jagged boundary at 1 with 15 and 75. Use test accuracy to describe the cost of averaging across a wider area.",
        metrics,
        "#kn-k",
        [
          ["1", 1],
          ["15", 15],
          ["75", 75],
        ],
      ),
      step(
        "Check an uncertain prediction",
        "A narrow vote margin signals disagreement in the selected neighborhood. Even a unanimous vote can be unreliable far away from training examples, because every query is forced to find k neighbors.",
        "Tap the edge of a moon and a distant empty corner. Compare the vote fraction with the distance to the supporting points. Consider when to defer a decision.",
        `${metrics}\n${vote}`,
        "#kns",
      ),
    ];
  });
  lab("boosting", ({ data: a, val, text }) => {
    const m = +val("bs-m"),
      lr = +val("bs-lr");
    const scores = `${m} trees · train RMSE ${text("bs-tr")} · validation ${text("bs-va")}\nLowest validation RMSE at tree ${text("bs-best")}.`;
    return [
      step(
        "Start with a constant prediction",
        "The input is a single x coordinate and y is a noisy numeric response. The mean of 90 training outcomes minimizes squared error for a constant. Keep 200 validation points separate to judge progress.",
        "Select one tree. First compute how far the training mean misses the first row. That residual is the correction the first tree tries to learn.",
        `First row · x = ${f(a.x, 3)} · y = ${f(a.y, 3)}\nBase prediction ${f(a.base, 4)} · initial residual ${f(a.y - a.base, 4)}.`,
        "#bs-m",
        [["First tree", 1]],
      ),
      step(
        "Fit the next residual",
        "At each stage, recompute actual minus current prediction. A regression tree learns those residuals, averaging the needed corrections inside leaves. For half squared error, the residual is the negative gradient.",
        "Move from tree 1 to 2 to 10. Compare the first row’s desired correction with the tree’s predicted correction. Other rows share its leaf.",
        `Before tree ${m} · ${f(a.y, 4)} − ${f(a.previous, 4)} ≈ ${f(a.y - a.previous, 4)}\nTree output ${f(a.correction, 4)}.`,
        "#bs-m",
        [
          ["1", 1],
          ["2", 2],
          ["10", 10],
        ],
      ),
      step(
        "Scale the correction",
        "The learning rate η determines how much of the new tree to add. A rate of 0.1 takes one tenth of its prediction. Small corrections usually require more stages. Large corrections can start fitting noise quickly.",
        "Hold tree count fixed. Compare η = 0.05 and 0.5. Changing η retrains the sequence because every later residual depends on earlier corrections.",
        `Tree ${m} · previous + η × correction\n${f(a.previous, 4)} + ${lr} × (${f(a.correction, 4)}) ≈ **${f(a.current, 4)}**.`,
        "#bs-lr",
        [
          ["0.05", 0.05],
          ["0.1", 0.1],
          ["0.5", 0.5],
        ],
      ),
      step(
        "Choose each tree’s depth",
        "A depth-one stump makes one cut. A deeper tree can correct several regions differently during one stage. This speeds fitting but can let a single stage follow random variation.",
        "Compare shallow and deep trees at the same rate. Look at how quickly the curves separate and where the validation minimum occurs.",
        `Depth ${val("bs-d")} · at most ${2 ** val("bs-d")} leaves per tree.\n${scores}`,
        "#bs-d",
        [
          ["Stump", 1],
          ["Depth 2", 2],
          ["Depth 4", 4],
        ],
      ),
      step(
        "Select a stopping point",
        "Each iteration adds one tree to the previous sum. The lab fits all 300 stages and displays the prefix you choose. The smallest validation RMSE identifies a candidate stopping point for this sample.",
        "Jump to the best stage, then compare 300 trees. Repeat with new data. Reserve a separate test sample for an unbiased estimate after tuning.",
        scores,
        "#bs-m",
        [
          ["Best stage", +text("bs-best")],
          ["All 300", 300],
          ["New sample", { "#bs-new": null }],
        ],
      ),
    ];
  });
  lab("neural-net", ({ data: { p, values, weights: w, bias, act, running }, val, text }) => {
    const h = +val("nn-h"),
      depth = +val("nn-l"),
      sizes = values.map((v) => v.length);
    const counts = sizes.slice(1).map((n, i) => n * (sizes[i] + 1));
    const z = p.x * w[0] + p.y * w[1] + bias,
      prob = values.at(-1)[0];
    const status = `Epoch ${text("nn-ep")} · log loss ${text("nn-loss")} · test accuracy ${text("nn-te")}.`;
    const stepEpoch = ["One epoch", { "#nn-step": null }],
      reset = ["Reset", { "#nn-reset": null }];
    return [
      step(
        "Define inputs and a target",
        "Two curved clouds of points form the classes. Each training example has horizontal x and vertical y coordinates. Its color supplies the label. The network learns a probability for gold (1) versus navy (0).",
        "Reset to freeze the initial random weights. Inspect the first of 200 training examples below. A separate 300 examples estimate test accuracy.",
        `First row · (${f(p.x, 4)}, ${f(p.y, 4)}) → label ${p.c}\n${status}`,
        "#nn-reset",
        [reset],
      ),
      step(
        "Build a dense layer",
        "A neuron multiplies each input by its own weight, adds a bias and applies a nonlinear function. Two coordinates mean two weights plus one bias per unit in layer one. Random weights break symmetry and biases start at zero.",
        "Set one hidden layer with one unit, then try eight. Each additional neuron can learn a different direction. Changing the architecture starts fresh weights.",
        `Shape ${sizes.join(" → ")}\nFirst layer · (2 + 1) × ${h} = ${3 * h} parameters.`,
        "#nn-h",
        [
          ["1 unit", { "#nn-l": 1, "#nn-h": 1 }],
          ["8 units", { "#nn-l": 1, "#nn-h": 8 }],
        ],
      ),
      step(
        "Stack hidden layers",
        "Each hidden layer can combine the features computed by the preceding layer. Depth adds transformations. Width determines how many values each transformation returns. The final neuron needs one weight per last hidden unit and one bias.",
        "Compare one, two and three layers at fixed width. Count all incoming weights and one bias per unit. A larger network has more ways to fit noise.",
        `${depth} hidden layers · ${sizes.join(" → ")}\n${counts.join(" + ")} = **${L.sum(counts)} parameters**.`,
        "#nn-l",
        [
          ["1 layer", 1],
          ["2 layers", 2],
          ["3 layers", 3],
        ],
      ),
      step(
        "Trace the first neuron",
        "Tanh gives outputs between −1 and 1. ReLU clips negative scores to zero. Sigmoid squashes to 0…1. Without a nonlinear activation the layers could only form one linear score, which cannot follow both curves.",
        "Compare all three on the first training row. At fixed width and depth, changing the function resets the same initial weights. Look for a zero ReLU or a saturated sigmoid.",
        `z = (${f(p.x, 3)} × ${f(w[0], 3)}) + (${f(p.y, 3)} × ${f(w[1], 3)}) + ${f(bias, 3)}\n${act}(${f(z, 4)}) ≈ ${f(values[1][0], 5)}.`,
        "#nn-a .on",
        seg("nn-a", "tanh", "relu", "sigmoid"),
      ),
      step(
        "Score the forward pass",
        "The output sigmoid maps the last weighted sum to the probability of gold. The true class receives p for gold and 1 − p for navy. Negative log probability rewards confident correct predictions and penalizes confident errors.",
        "Check the first row’s label and class probability. Compare this individual loss with the training average reported for the last epoch.",
        `p(gold) ${pct(prob, 2)} → class ${+(prob >= 0.5)} · label ${p.c}\nCurrent row loss ≈ ${f(-Math.log((p.c ? prob : 1 - prob) + 1e-9), 5)}.`,
        "#nn-step",
        [reset, stepEpoch],
      ),
      step(
        "Backpropagate through the network",
        "The output error is p minus the actual label. Multiply it by a hidden activation to get the corresponding output weight gradient. Each preceding layer receives weighted errors times its activation slope through the chain rule.",
        "Follow the first row’s contribution to the first output weight. One epoch averages the gradients over all 200 training rows before updating.",
        `δ = ${f(prob, 5)} − ${p.c} ≈ ${f(prob - p.c, 5)}\nWeight gradient = δ × ${f(values.at(-2)[0], 4)} ≈ ${f((prob - p.c) * values.at(-2)[0], 5)}.`,
        "#nn-step",
        [reset, stepEpoch],
      ),
      step(
        "Set the Adam learning rate",
        "Adam tracks the moving mean and mean square of each gradient, then scales the step using both. The learning rate multiplies that direction. A larger rate can speed progress but can also destabilize it.",
        "Reset before each comparison. Try 0.006 and 0.06 for the same number of epochs. Changing the rate alone keeps the weights. Watch the loss curve for oscillation.",
        `η = ${val("nn-lr")} · first weight ${f(w[0], 5)}\n${status}`,
        "#nn-lr",
        [["0.006", 0.006], ["0.06", 0.06], stepEpoch, reset],
      ),
      step(
        "Evaluate the learned boundary",
        "Each epoch processes the entire training set once. Training loss measures confidence before the update. Test accuracy counts correct decisions after it. The colored map shows how the model classifies new coordinates.",
        "Train and pause. Compare a one-unit model to a wider model at similar epoch counts. Use the larger network builder for validation-based stopping and a separate final test.",
        `${status}\n${running ? "Training now. Pause to inspect the boundary." : "Paused. Use one epoch to advance precisely."}`,
        "#nn-go",
        [[running ? "Pause" : "Train", null], stepEpoch, reset],
      ),
    ];
  });
}
