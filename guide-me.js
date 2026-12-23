{
// =====================================================================
// Guide me: type any question, get a guided path.
//
// A question ("which customers will cancel in the next 90 days?", "did
// the reminder email work?", "what is a p-value?") is matched to a
// journey: the ordered stages a careful data scientist works through for
// that kind of question. Every stage says what to do, why, and why not
// the obvious alternative; links to the lessons, labs and cases that
// teach it; and ends with a check. A wrong answer is explained and the
// stage is listed for review. Progress is saved per question.
//
// Works with no AI at all (rules below are the planner). When Claude is
// available on the page, it adds notes that apply each stage to the
// exact question, and every stage gets its own coach chat.
//
// FG.GM.plan(question) is pure, so tests can check the planner.
// =====================================================================
const FG = window.FG;
const esc = FG.esc || String, md = FG.md || String;
const GM = (FG.GM = {});

// ---------------- reading the question ----------------
// [pattern, the outcome as a noun, the outcome as a verb]
const TARGETS = [
  [/\b(cancel|churn|leave|quit|unsubscribe|attrit)/i, "cancellation (churn)", "cancel"],
  [/\b(buy|purchase|convert|sign ?up|subscribe|upgrade|upsell)/i, "conversion", "convert"],
  [/\b(default|repay|delinquen)/i, "default", "default"],
  [/\b(fraud|fake|scam)/i, "fraud", "turn out to be fraudulent"],
  [/\b(click|open|engage|respond)/i, "response", "respond"],
  [/\b(win|lose|beat)\b/i, "a win", "win"],
  [/\b(sell|sold)\b/i, "a sale", "sell"],
  [/\b(fail|break|outage|defect)/i, "failure", "fail"],
  [/\b(revenue|spend|sales|price|cost|value|income|amount|salary)/i, "the amount", "reach that amount"],
  [/\b(demand|volume|connects|installs|traffic|orders|calls)\b/i, "the volume", "reach that volume"],
];
const UNITS = /\b(customers?|accounts?|users?|subscribers?|shoppers?|members?|homes?|houses?|students?|players?|teams?|addresses|orders?|transactions?|tickets?|patients?|employees?|stores?|products?|campaigns?|sessions?|devices?|loans?|claims?)\b/i;
const HORIZON = /\b(?:within|in|over|for) (?:the )?(?:next )?(\d+|a|one|two|three|six|twelve) (day|week|month|quarter|year)s?\b|\bnext (day|week|month|quarter|year)\b/i;

GM.extract = (q) => {
  const t = TARGETS.find(([re]) => re.test(q));
  const u = q.match(UNITS);
  const h = q.match(HORIZON);
  let horizon = "by a date you fix in advance";
  if (h) horizon = h[3] ? "within the next " + h[3] : "within " + h[1] + " " + h[2] + (/^(1|a|one)$/i.test(h[1]) ? "" : "s");
  return { target: t ? t[1] : "the outcome", verb: t ? t[2] : "have the outcome", unit: u ? u[1].toLowerCase().replace(/s$/, "").replace(/addresse$/, "address") : "row", horizon };
};

// ---------------- stage library ----------------
// do / why / not use {target} {unit} {horizon}. links resolve to the site's own pages (a test checks every one).
const S = {
  frame: {
    h: "Frame the question",
    do: "Write one sentence: the decision this will change, the outcome as a column ({target}), what one row is (one {unit}), and when you would know the answer ({horizon}).",
    why: "The target, the row and the time window decide every later step: which data, which split, which metric.",
    not: "Starting from a model or a dataset (\"let's try XGBoost on the CRM table\") builds an answer to a question nobody asked.",
    links: ["lesson-ml-framing", "lesson-b-data-basics", "start"],
    check: { q: "Which framing is ready to build?", choices: ["Use AI to understand our customers", "For each active {unit}, predict whether it will {verb} {horizon}, so the retention team can call the top 500 each week", "Find patterns in the data", "Build the most accurate model possible"], a: 1, why: "It names the row, the outcome, the time window and the decision. The others can't be tested." },
  },
  pull: {
    h: "Get the data, one row per {unit}",
    do: "Write the query that returns exactly one row per {unit}, with features computed only from data available before the prediction date and the outcome measured after it.",
    why: "Point-in-time correctness is what makes the model work on next month's data, not just last year's.",
    not: "Joining everything you have and aggregating later causes fan-out (duplicated rows) and quietly lets future data into features.",
    links: ["lesson-sql-pit", "lesson-joins", "lab-sql-join-audit", "lesson-sql-cohort"],
    check: { q: "You join {unit}s to their support tickets and the row count jumps from 50,000 to 180,000. What happened?", choices: ["The database duplicated data", "A one-to-many join: each {unit} now appears once per ticket, so aggregate tickets first or count distinct", "Nothing: more rows means more data", "The tickets table has errors"], a: 1, why: "Check the grain after every join. Aggregate the many side to one row per key before joining." },
  },
  quality: {
    h: "Check quality before trusting anything",
    do: "Count rows and distinct keys, missing values per column, impossible values, duplicates, and the outcome rate. Write each check so it fails loudly.",
    why: "Every later number inherits these problems, and they are cheapest to find now.",
    not: "Eyeballing the first ten rows misses the duplicate keys and nulls that hide in the other 99.9%.",
    links: ["lesson-sql-quality", "lesson-py-clean", "lesson-nulls", "lesson-py-testing"],
    check: { q: "The outcome rate is 31% in your table but the business says about 4% of {unit}s {verb} each period. First move?", choices: ["Train anyway; the model will adjust", "Find the mismatch: wrong time window, duplicates, or a filter that kept mostly positive cases", "Rebalance the classes", "Ask for more data"], a: 1, why: "A base rate that disagrees with the business is a data bug until proven otherwise." },
  },
  explore: {
    h: "Explore: distributions and simple comparisons",
    do: "Look at each candidate input's distribution and its relationship with {target}: rates by bucket, medians not just means, and the outliers.",
    why: "It shows which inputs carry signal, which need transforming, and which look too good to be true.",
    not: "Jumping to a correlation matrix hides non-linear patterns and skew, and correlation alone says nothing about cause.",
    links: ["lesson-st-describe", "lesson-b-useful", "lab-association", "lesson-st-corr"],
    check: { q: "One input predicts {target} almost perfectly in exploration. What should you suspect first?", choices: ["You found the key driver", "Leakage: the input is recorded after, or because of, the outcome", "Overfitting", "A bug in the chart"], a: 1, why: "Near-perfect predictors are usually measured after the outcome (a cancellation reason, a save-desk call)." },
  },
  split: {
    h: "Split the way the model will be used",
    do: "Hold out a test set you won't look at until the end. If rows are snapshots over time, train on earlier periods and test on later ones; if a {unit} has several rows, keep all of them on one side.",
    why: "The test set has to look like the future the model will face, or its score is fiction.",
    not: "A random split on time-ordered or repeated rows lets the model peek at the future and inflates every metric.",
    links: ["lesson-ml-split", "lesson-validation", "lab-validation"],
    check: { q: "You have 24 monthly snapshots per {unit}. Which split is honest?", choices: ["Random 80/20 over all rows", "Train on months 1-18, validate on 19-21, test on 22-24, with each {unit}'s rows kept together", "Use all rows for training and test on a sample of them", "Whatever gives the highest score"], a: 1, why: "It mirrors deployment: learn from the past, predict the future, never see the same {unit} on both sides." },
  },
  baseline: {
    h: "Set a baseline before any model",
    do: "Score the simplest sensible rule on the validation data: the overall rate, last period's value, or a one-line business rule.",
    why: "A model is only worth its complexity if it beats this, and the gap is what you report.",
    not: "Reporting a model's accuracy alone: 96% accuracy is worthless when 96% of {unit}s never {verb}.",
    links: ["lesson-b-supervised", "lesson-thresholds"],
    check: { q: "Only 4% of {unit}s {verb}. A model scores 96% accuracy. What do you know?", choices: ["It's excellent", "Nothing yet: predicting \"no\" for everyone also scores 96%", "It's overfit", "It needs more layers"], a: 1, why: "Compare against the baseline, and use metrics that care about the rare class (precision, recall, average precision)." },
  },
  features: {
    h: "Build features without leaking",
    do: "Turn raw columns into inputs: counts and rates over windows before the prediction date, encodings for categories, and scaling inside the pipeline. Fit every transformation on training data only.",
    why: "Good features matter more than model choice, and fitting them on all the data quietly leaks test information.",
    not: "Scaling or imputing on the full dataset before splitting: the test set's statistics leak into training.",
    links: ["lesson-ml-features", "lesson-py-sklearn", "lesson-b-types", "lab-sql-features", "build"],
    check: { q: "Where should the scaler be fitted?", choices: ["On all the data, once", "Inside the pipeline, on the training folds only", "On the test set", "Scaling is never needed"], a: 1, why: "Fit on training data, apply to validation and test. A scikit-learn Pipeline does this for you inside cross-validation." },
  },
  modelClass: {
    h: "Train candidate models",
    do: "Start with logistic regression (interpretable, a strong baseline for ranking), then a tree ensemble such as gradient boosting. Tune with cross-validation on the training data.",
    why: "Two different model families tell you whether the signal is simple or interaction-heavy.",
    not: "Starting with a deep network on tabular data: it is rarely better here and is harder to explain and debug.",
    links: ["lesson-logistic", "lesson-ml-ensembles", "lab-logistic-fit", "lab-boosting", "lesson-ml-tuning"],
    check: { q: "Gradient boosting beats logistic regression by 0.002 AUC on validation. Which do you ship?", choices: ["Boosting: higher is better", "Probably logistic: a difference that small is within noise, and it is simpler to explain and maintain, unless the interval says otherwise", "Neither", "Average them"], a: 1, why: "Check the uncertainty of the difference before trading simplicity for a gain that may not be real." },
  },
  evalClass: {
    h: "Evaluate for the decision, not the leaderboard",
    do: "Report precision and recall at the cutoff the business will use (for example the top 500 {unit}s a week), average precision, and how well probabilities match observed rates (calibration).",
    why: "The team acts on a ranked list with limited capacity, so that is the slice that has to be good.",
    not: "AUC alone: it averages over cutoffs nobody will use and ignores calibration.",
    links: ["lesson-thresholds", "lab-threshold", "lesson-ml-imbalance"],
    check: { q: "The retention team can call 500 {unit}s a week. Which number matters most?", choices: ["Overall accuracy", "Precision in the top 500: how many of the {unit}s called would really {verb}", "Training loss", "Number of features"], a: 1, why: "Capacity sets the cutoff; precision at that cutoff is what the team experiences." },
  },
  validate: {
    h: "Try to break your own result",
    do: "Check for leakage (drop the suspicious feature and see what's left), compare train and validation scores for overfitting, check calibration, and look at performance by segment.",
    why: "A result you've tried hard to break is one you can defend in front of a skeptical reviewer.",
    not: "Moving straight to the test set: every look at it after choosing turns it into another validation set.",
    links: ["lesson-validation", "lesson-b-good-model", "lesson-bias-variance", "lab-overfit"],
    check: { q: "Train AUC 0.99, validation AUC 0.71. Diagnosis?", choices: ["Great model", "Overfitting: the model memorized training rows; simplify, regularize or add data", "Leakage in validation", "The validation set is wrong"], a: 1, why: "A large train-validation gap is the signature of overfitting." },
  },
  uncertainty: {
    h: "Put an interval on it",
    do: "Report the main metric with a bootstrap confidence interval, and the improvement over the baseline as a paired interval on the same rows.",
    why: "A point estimate hides whether a difference is real or noise; decision-makers need the range.",
    not: "Reporting \"AP improved from 0.16 to 0.17\" with no interval invites a decision based on noise.",
    links: ["lesson-st-boot", "lab-bootstrap-ci", "lesson-st-ci"],
    check: { q: "Your model beats the baseline by +0.03, 95% CI from -0.01 to +0.07. What do you say?", choices: ["It's better", "The improvement is not established: the interval includes zero", "It's worse", "Report +0.03 only"], a: 1, why: "If zero is a plausible value, you can't claim an improvement yet. More data narrows the interval." },
  },
  lockTest: {
    h: "Score the test set once",
    do: "Lock your choice (model, features, threshold), then score the held-out test set a single time and report it as-is, even if it is lower than validation.",
    why: "One honest look is the only unbiased estimate you have of real-world performance.",
    not: "Tuning again after seeing the test score: it stops being a test.",
    links: ["lesson-ml-split", "lesson-validation"],
    check: { q: "Test score comes in below validation. What now?", choices: ["Tune until it matches", "Report it; a small drop is expected after choosing among candidates on validation", "Pick a different test set", "Hide it"], a: 1, why: "Selecting the best of several candidates on validation makes validation optimistic. The test number is the honest one." },
  },
  decide: {
    h: "Turn it into a decision",
    do: "Translate the result into the business's units: how many {unit}s to act on, expected gain versus cost, and what you'd measure to confirm it worked (ideally a holdout group).",
    why: "A model creates value only through a decision, and a holdout is how you prove the value afterwards.",
    not: "Claiming the model caused the improvement without a control group: other changes happened at the same time.",
    links: ["lesson-abtest", "case-churn", "lesson-st-causal"],
    check: { q: "How do you show the retention calls actually reduced churn?", choices: ["Churn went down after launch", "Randomly hold out some high-risk {unit}s from calls and compare their outcome with the called group", "The model's AUC", "Ask the callers"], a: 1, why: "Only a randomized holdout separates the effect of the calls from everything else that changed." },
  },
  monitor: {
    h: "Watch it after launch",
    do: "Track input drift (PSI or KS tests on key features), the prediction distribution, and realized performance once outcomes arrive. Decide in advance what triggers a retrain.",
    why: "Data shifts (prices, products, seasons) and a model that was right in January can be wrong by June.",
    not: "Retraining on a fixed schedule with no checks: you may retrain on broken data or miss a sudden shift.",
    links: ["lesson-ml-mlops", "case-anomaly"],
    check: { q: "Feature PSI jumps to 0.4 after a pricing change. What does that tell you?", choices: ["The model is wrong", "The input distribution moved a lot; check performance and the data pipeline before trusting new scores", "Nothing", "Retrain immediately on whatever data you have"], a: 1, why: "PSI above about 0.25 signals a major shift. Investigate before acting." },
  },
  // regression
  evalReg: {
    h: "Evaluate the error in useful units",
    do: "Report MAE (typical miss, in the target's units) and RMSE (punishes big misses), compared with the baseline, and look at errors by segment and range.",
    why: "\"Off by $40 on average\" is something a stakeholder can act on; R² alone is not.",
    not: "R² by itself: it can look fine while big errors cluster in the segment that matters most.",
    links: ["lesson-ml-metrics-reg", "lesson-least-squares", "lab-ridge"],
    check: { q: "Large errors are very costly for you. Which metric should lead?", choices: ["MAE", "RMSE, because squaring makes large errors count more", "Accuracy", "R² only"], a: 1, why: "RMSE weights big misses heavily; MAE treats all misses alike." },
  },
  modelReg: {
    h: "Train candidate models",
    do: "Start with linear regression (with regularization if you have many inputs), then a tree ensemble. Consider predicting the log of skewed amounts.",
    why: "Linear models show direction and size of effects; ensembles capture interactions.",
    not: "Fitting raw, heavily skewed amounts with squared error: a few huge values dominate the fit.",
    links: ["lesson-least-squares", "lesson-ml-regularize", "lesson-ml-ensembles", "lab-ridge", "lab-forest"],
    check: { q: "The target (spend) is heavily right-skewed. A common fix?", choices: ["Drop the big spenders", "Model log(spend) or use a loss that is robust to large values", "Use accuracy", "Nothing"], a: 1, why: "A log transform makes errors relative and keeps a few large values from dominating." },
  },
  // forecasting
  exploreTime: {
    h: "Plot the series first",
    do: "Plot {target} over time: trend, seasonality (weekly, yearly), holidays, and breaks from launches or outages.",
    why: "The pattern you see decides the model and what a fair baseline is.",
    not: "Feeding dates into a generic model without looking: you'll miss the seasonality and the structural breaks.",
    links: ["lesson-ml-timeseries", "lesson-py-dates", "lesson-sql-laglead"],
    check: { q: "Every December drops 30%. What is that?", choices: ["Noise", "Yearly seasonality: the model or baseline must account for it", "A trend", "Leakage"], a: 1, why: "A repeating calendar pattern is seasonality." },
  },
  backtest: {
    h: "Backtest with rolling origins",
    do: "Simulate forecasting at several past dates: train on everything before each date, forecast the next period, and average the errors.",
    why: "One split can be lucky; several origins show how the method behaves across seasons.",
    not: "Random cross-validation on time series: it trains on the future to predict the past.",
    links: ["lesson-ml-timeseries", "lesson-ml-split", "case-forecast"],
    check: { q: "Which validation fits a weekly forecast?", choices: ["Shuffled K-fold", "Rolling-origin backtests: train up to week t, forecast t+1, repeat", "Leave-one-out", "None"], a: 1, why: "Time order must be preserved in every fold." },
  },
  baselineTime: {
    h: "Beat the naive forecasts",
    do: "Score two baselines: last value, and the same period last season (seasonal naive). Your model has to beat both.",
    why: "Seasonal naive is surprisingly hard to beat and keeps you honest.",
    not: "Comparing only against the series mean: almost anything beats that.",
    links: ["lesson-ml-timeseries", "case-forecast"],
    check: { q: "Your model's error is 12% and seasonal naive's is 11%. Conclusion?", choices: ["Ship the model", "The model isn't adding value yet; seasonal naive wins", "Average them", "Use more features"], a: 1, why: "A forecast that can't beat seasonal naive shouldn't replace it." },
  },
  // experiments
  frameExp: {
    h: "Write the hypothesis and the metric first",
    do: "Before any data: the change being tested, the one primary metric ({target}), the smallest effect worth acting on, and the decision you'll make for each outcome.",
    why: "Fixing these in advance stops you from choosing the metric that happens to look good afterwards.",
    not: "Looking at ten metrics after the fact and reporting the significant one: that's how false wins happen.",
    links: ["lesson-abtest", "lesson-st-tests", "case-abtest"],
    check: { q: "Which is a pre-registered primary metric?", choices: ["Whatever moves", "30-day conversion rate per randomized {unit}, decided before launch", "All metrics", "Revenue, clicks and time on site together"], a: 1, why: "One metric, one unit of randomization, chosen in advance." },
  },
  power: {
    h: "Size the test before running it",
    do: "Use the baseline rate and the smallest effect worth detecting to compute how many {unit}s each group needs, and how long that takes.",
    why: "An underpowered test usually ends \"not significant\", which wastes the time and teaches nothing.",
    not: "Running until it looks significant: stopping early on a good day inflates false positives.",
    links: ["lesson-st-power", "lab-power"],
    check: { q: "You want to detect a smaller effect. What happens to the sample size?", choices: ["It shrinks", "It grows, roughly with 1 / effect²", "No change", "It depends on the p-value"], a: 1, why: "Halving the detectable effect needs about four times the sample." },
  },
  assign: {
    h: "Check the randomization worked",
    do: "Compare group sizes with the planned split (a sample ratio mismatch test) and check that pre-experiment traits look balanced.",
    why: "If assignment is broken, no analysis can rescue the comparison.",
    not: "Skipping this because the tool randomizes: bugs, bots and redirects break splits more often than people expect.",
    links: ["lesson-st-cuped", "lesson-abtest"],
    check: { q: "Planned 50/50, got 50,600 vs 49,400. Concern?", choices: ["No, close enough", "Possibly: test it; with 100,000 {unit}s that imbalance is unlikely by chance and points to a bug", "Only if p < 0.05 on the outcome", "Never"], a: 1, why: "A sample ratio mismatch test catches broken assignment; at this size a 1,200 gap is suspicious." },
  },
  analyze: {
    h: "Compare the groups",
    do: "Compute the difference in {target} between groups with a test that fits the metric (two-proportion test for rates, Welch's t-test for means) and report the confidence interval.",
    why: "The interval tells you both whether the effect is real and how big it plausibly is.",
    not: "Reporting only a p-value: it says nothing about size, and p = 0.04 vs 0.06 is not a meaningful line.",
    links: ["lab-rates", "lab-welch", "lesson-st-tests", "lab-permutation"],
    check: { q: "p = 0.03, lift +0.2%, interval +0.02% to +0.38%. Your smallest worthwhile lift was 1%. Decision?", choices: ["Ship: it's significant", "Probably don't: the effect is real but smaller than what's worth acting on", "Rerun forever", "Ignore the interval"], a: 1, why: "Statistical significance is not practical significance. Compare the interval with the effect you said mattered." },
  },
  multiple: {
    h: "Guard against false wins",
    do: "If you checked several metrics or segments, adjust for multiple comparisons, and don't stop early unless the plan used a sequential method.",
    why: "Test 20 things at 5% and you expect one false \"win\" by chance.",
    not: "Highlighting the one segment where p < 0.05 after slicing twenty ways.",
    links: ["lesson-st-multi", "lesson-st-cuped"],
    check: { q: "You tested 20 segments and one shows p = 0.04. What is it most likely?", choices: ["A real segment effect", "Chance: about one false positive is expected among 20 tests at 5%", "A data error", "Proof the feature works"], a: 1, why: "Adjust (Bonferroni or false discovery rate) or confirm it in a new test." },
  },
  // explaining a change
  defineMetric: {
    h: "Pin down exactly what changed",
    do: "Define the metric precisely (numerator, denominator, time window) and confirm the change is real: same definition, same data source, outside normal variation.",
    why: "Many \"drops\" are definition changes, late data or a broken pipeline.",
    not: "Brainstorming causes before confirming the number: you may be explaining a logging bug.",
    links: ["lesson-sql-quality", "lesson-st-describe", "lesson-sql-cohort"],
    check: { q: "Conversion \"dropped 20%\" yesterday. First step?", choices: ["Blame the new design", "Check the data: late-arriving events, tracking changes, definition changes", "Run an A/B test", "Retrain the model"], a: 1, why: "Confirm the measurement before explaining it." },
  },
  decompose: {
    h: "Break it down by segment and mix",
    do: "Split the change by segment (channel, region, product, cohort). Check whether rates changed within segments or the mix of segments changed.",
    why: "An overall drop can come entirely from more traffic in a low-converting segment.",
    not: "Reading only the overall rate: Simpson's paradox can reverse the story.",
    links: ["lesson-st-simpson", "lesson-groupby", "lesson-sql-groupby"],
    check: { q: "Every channel's conversion rose, but the total fell. How?", choices: ["Impossible", "Mix shift: more traffic moved to a lower-converting channel (Simpson's paradox)", "Rounding", "A bug, certainly"], a: 1, why: "Weighted averages can move opposite to every component when the weights change." },
  },
  hypotheses: {
    h: "List competing explanations, then try to kill each one",
    do: "Write every plausible cause (price, outage, season, competitor, a change in who you acquired) and what evidence would rule each one out. Look for that evidence.",
    why: "Trying to falsify explanations stops you from settling on the first story that fits.",
    not: "Confirming the favorite theory with a chart that agrees: almost any story finds one supporting chart.",
    links: ["lesson-st-corr", "lesson-st-simpson", "lesson-st-causal"],
    check: { q: "{unit}s with billing disputes {verb} 3x more often. Can you say disputes cause it?", choices: ["Yes, the ratio proves it", "Not yet: unhappy {unit}s may both dispute and leave; it's an association until confounders are ruled out or an experiment tests it", "Only if p < 0.05", "Yes, if the sample is large"], a: 1, why: "A strong association is a reason to investigate, not proof of cause." },
  },
  causal: {
    h: "Estimate the cause when you can't experiment",
    do: "If an experiment isn't possible, use a design that mimics one: difference-in-differences around a change, matching on pre-period traits, or a regression discontinuity, and state its assumptions.",
    why: "These designs make the assumption behind a causal claim explicit and testable.",
    not: "Adding every variable to a regression and calling the coefficient an effect: controlling for the wrong variable can create bias.",
    links: ["lesson-st-causal", "lesson-st-regress"],
    check: { q: "A policy started in one region only. A good design?", choices: ["Compare that region before and after", "Difference-in-differences: compare its before/after change with a similar region's change", "Correlation over time", "Ask customers"], a: 1, why: "The comparison region absorbs changes that would have happened anyway." },
  },
  // segmentation
  segFeatures: {
    h: "Choose and scale the inputs",
    do: "Pick behaviors that matter for the decision (usage, tenure, spend), transform skewed ones, and scale them so no single unit dominates the distance.",
    why: "Clustering groups by distance, so the inputs and their scales define what \"similar\" means.",
    not: "Clustering raw columns: the one measured in dollars swamps the one measured in days.",
    links: ["lesson-b-scale-rules", "lesson-b-scalers", "scale"],
    check: { q: "Spend ranges 0 to 50,000; tenure 0 to 60. Without scaling, k-means groups mostly by…", choices: ["Tenure", "Spend, because its numbers are far larger", "Both equally", "Neither"], a: 1, why: "Distances are dominated by the widest-ranging input until you scale." },
  },
  cluster: {
    h: "Cluster and pick the number of groups",
    do: "Run k-means for several k, use the elbow and silhouette to narrow the range, and pick the k that gives stable, distinct, actionable groups.",
    why: "Statistics narrow the choice; usefulness to the business makes it.",
    not: "Taking the k with the best silhouette even if two groups would get the same treatment.",
    links: ["lesson-kmeans", "lab-kmeans", "lab-segments", "case-segments"],
    check: { q: "k = 7 scores slightly better than k = 4, but marketing can run 4 programs. Choose?", choices: ["7", "4, if the groups are stable and distinct: segments must be actionable", "10", "2"], a: 1, why: "A segmentation is a tool for a decision." },
  },
  profile: {
    h: "Profile the segments and test their stability",
    do: "Describe each group by its averages versus the overall population, name it, and rerun on a different sample or month to see if the groups hold.",
    why: "Groups that change every run are noise, not segments.",
    not: "Naming clusters from one run and building programs on them.",
    links: ["case-segments", "lesson-ml-pca"],
    check: { q: "Rerunning on next month's data reshuffles half the members. Meaning?", choices: ["Normal, ignore it", "The segments are unstable: revisit inputs, k or the method before using them", "Customers changed", "Use the first run"], a: 1, why: "Stability is a requirement for an actionable segmentation." },
  },
  // anomalies
  normal: {
    h: "Describe what normal looks like",
    do: "Model the expected value and its usual variation (by hour, day and season) so an alert means \"unusual for this time\".",
    why: "Without a seasonal baseline every Monday morning looks like an anomaly.",
    not: "A single fixed threshold: it either floods the team or misses real problems.",
    links: ["lesson-ml-anomaly", "lesson-st-spread", "case-anomaly"],
    check: { q: "Traffic always spikes at 9 a.m. A fixed threshold alerts daily. Fix?", choices: ["Raise the threshold", "Compare each hour to its own expected value and spread", "Ignore 9 a.m.", "Delete the alert"], a: 1, why: "Seasonal baselines make alerts mean something." },
  },
  alerting: {
    h: "Tune alerts with labeled incidents",
    do: "Score the detector on past incidents: how many it catches (recall) and how many alerts are real (precision). Set the threshold for the alert volume the team can handle.",
    why: "An alert nobody trusts gets ignored, which is worse than no alert.",
    not: "Tuning on how the chart looks: you need labeled incidents to measure it.",
    links: ["lesson-thresholds", "case-anomaly", "case-fraud"],
    check: { q: "The detector catches every incident but 90% of alerts are false. Problem?", choices: ["None, recall is perfect", "Precision is 10%: the team will stop trusting it; raise the threshold or add context", "It's overfit", "Use accuracy"], a: 1, why: "Balance recall with an alert volume people will act on." },
  },
  // SQL questions
  sqlGrain: {
    h: "Decide the shape of the answer",
    do: "Write what one row of the result is (one {unit}? one day per region?) and which columns it has, before writing any SQL.",
    why: "Knowing the output grain tells you which tables to join and where to aggregate.",
    not: "Writing SELECT * and reshaping later: fan-out and double counting creep in.",
    links: ["lesson-sql-select", "lesson-sql-order", "lab-exec-order"],
    check: { q: "\"Revenue per region per month\". One result row is…", choices: ["One order", "One region-month", "One customer", "One region"], a: 1, why: "Name the grain first; GROUP BY follows from it." },
  },
  sqlBuild: {
    h: "Filter, join and aggregate in the right order",
    do: "Filter early with WHERE, join on keys at a matching grain, aggregate with GROUP BY, and filter groups with HAVING.",
    why: "SQL runs FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY; writing in that order avoids most bugs.",
    not: "Filtering aggregates in WHERE, or joining before aggregating a one-to-many table.",
    links: ["lesson-sql-where", "lesson-sql-groupby", "lesson-sql-having", "lesson-joins", "lab-sql-summary", "lab-joins"],
    check: { q: "To keep only regions with more than 100 orders, you use…", choices: ["WHERE COUNT(*) > 100", "HAVING COUNT(*) > 100", "ORDER BY", "LIMIT 100"], a: 1, why: "WHERE filters rows before grouping; HAVING filters groups after." },
  },
  sqlAdvanced: {
    h: "Reach for windows and CTEs when needed",
    do: "Use CTEs to name steps, window functions for rankings, running totals and period-over-period, and NULL-aware logic everywhere.",
    why: "They keep each step readable and avoid self-joins that are slow and error-prone.",
    not: "Nesting five subqueries: nobody, including you next month, can check it.",
    links: ["lesson-sql-cte", "lesson-windows", "lesson-sql-rank", "lab-windows", "lesson-nulls"],
    check: { q: "Top 3 products per category: the cleanest tool?", choices: ["GROUP BY with LIMIT 3", "ROW_NUMBER() OVER (PARTITION BY category ORDER BY sales DESC), then keep rank <= 3", "A self-join", "DISTINCT"], a: 1, why: "LIMIT applies to the whole result; a window ranks within each group." },
  },
  sqlVerify: {
    h: "Verify the result before sharing it",
    do: "Reconcile totals against a known number, count distinct keys versus rows, spot-check a few rows by hand, and look for NULLs where values should be.",
    why: "A query that runs is not a query that's right.",
    not: "Sending the first result that looks plausible.",
    links: ["lesson-sql-quality", "lab-null-logic", "lab-sql-join-audit"],
    check: { q: "Your revenue total is 12% higher than finance's. Most likely cause?", choices: ["Finance is wrong", "Double counting from a join (fan-out) or a different definition, such as including refunds", "Rounding", "Time zones only"], a: 1, why: "Reconcile definitions and grain before trusting either number." },
  },
  // cleaning
  profileData: {
    h: "Profile every column",
    do: "Check types, missing counts, distinct values, ranges and duplicates for each column; write down what each column means.",
    why: "You can't clean what you haven't measured.",
    not: "Fixing problems as you stumble on them: you'll miss the ones you don't happen to see.",
    links: ["lesson-py-frames", "lesson-py-clean", "lesson-b-types"],
    check: { q: "A numeric column loads as text (object). Likely cause?", choices: ["pandas bug", "Some values aren't numbers (\"N/A\", \"$1,200\", blanks); find and convert them", "It's fine", "The file is corrupt"], a: 1, why: "One bad value turns the whole column into text." },
  },
  fixData: {
    h: "Fix missing values, duplicates and joins deliberately",
    do: "Decide per column whether missing means unknown, zero or not applicable; deduplicate on a defined key; merge with validation that keys match as expected.",
    why: "Each choice changes the numbers downstream, so it must be explicit and documented.",
    not: "Filling every gap with the mean or dropping every row with a missing value.",
    links: ["lesson-py-clean", "lesson-py-merge", "lesson-nulls", "lesson-xl-lookup"],
    check: { q: "After a merge, rows went from 10,000 to 10,840. What do you check?", choices: ["Nothing", "Duplicate keys on the right table: validate=\"one_to_one\" or \"many_to_one\" catches it", "Missing values", "Column types"], a: 1, why: "Unexpected row growth after a merge means duplicate keys." },
  },
  reshape: {
    h: "Reshape for the question",
    do: "Pivot to wide for reports, melt to long for analysis and plotting, and aggregate with groupby at the grain you decided.",
    why: "The right shape makes the analysis one line instead of twenty.",
    not: "Looping over rows to build summaries: slow and easy to get wrong.",
    links: ["lesson-py-reshape", "lesson-groupby", "lesson-xl-pivot", "lesson-py-apply"],
    check: { q: "Monthly sales are in 12 columns. To plot a trend line you…", choices: ["Loop over columns", "Melt to long format: one row per month", "Transpose", "Pivot wider"], a: 1, why: "Long format gives one column for time and one for value." },
  },
  contracts: {
    h: "Lock it in with checks",
    do: "Add assertions for the rules the data must follow (unique keys, no negative amounts, expected row counts) and run them on every refresh.",
    why: "Tomorrow's file will break in a new way; checks catch it before your numbers do.",
    not: "Manual spot checks each time: they don't scale and they get skipped.",
    links: ["lesson-py-testing", "lesson-sql-quality"],
    check: { q: "Which check catches a duplicated daily file load?", choices: ["Column types", "Uniqueness of (date, id) and the daily row count against its usual range", "Mean of amounts", "File name"], a: 1, why: "Key uniqueness and row-count bounds catch double loads." },
  },
  // agents
  agentDone: {
    h: "Define done before choosing a design",
    do: "Write a measurable definition of done: inputs, the output, time and cost limits, and what the system must never do.",
    why: "It decides the tools, the level of autonomy and the tests.",
    not: "Picking a framework first: you'll build what it makes easy, not what you need.",
    links: ["lesson-a-what", "lesson-a-capstone"],
    check: { q: "Which definition is testable?", choices: ["Be helpful", "For each ticket, return a category and draft reply within 30 seconds, without sending anything", "Automate support", "Use the best model"], a: 1, why: "Scoped, measurable and safe." },
  },
  agentDesign: {
    h: "Start with the least autonomy that works",
    do: "Try one prompt with retrieval, then a fixed workflow, and only then an agent loop with tools; step up only when tests fail.",
    why: "Each step up adds cost, latency and new ways to fail.",
    not: "Starting with a multi-agent swarm.",
    links: ["lesson-a-patterns", "lesson-a-loop", "lesson-a-multi"],
    check: { q: "A single prompt with retrieved documents passes all your tests. Next?", choices: ["Add agents anyway", "Ship it; add autonomy only when a test fails", "Use a swarm", "Fine-tune a model"], a: 1, why: "The simplest design that passes is the right one." },
  },
  agentTools: {
    h: "Give it tools and context, least privilege first",
    do: "Design a few clear tools with typed inputs, read-only where possible, and give the model only the context it needs for the step.",
    why: "Tool design and context matter more to reliability than the model choice.",
    not: "Exposing a raw SQL tool with write access \"for flexibility\".",
    links: ["lesson-a-tools", "lesson-a-context", "lesson-a-protocols"],
    check: { q: "Which tool is safest for a reporting agent?", choices: ["run_any_sql", "get_monthly_revenue(region, month), read-only", "drop_table", "shell"], a: 1, why: "Narrow, typed, read-only tools limit what can go wrong." },
  },
  agentEval: {
    h: "Evaluate the outcome and the path",
    do: "Build a set of real cases, score both the final answer and the steps taken, measure reliability over repeated runs (pass^k), cost and latency, and trace every run.",
    why: "Agents fail intermittently; one passing run proves little.",
    not: "Judging from a demo, or trusting a model grader you haven't checked against human labels.",
    links: ["lesson-a-evals", "lesson-a-check-ai"],
    check: { q: "A run succeeds 90% of the time. A user makes 3 requests. Chance all 3 succeed?", choices: ["90%", "About 73% (0.9³)", "99.9%", "30%"], a: 1, why: "pass^k falls fast; report it for user-facing systems." },
  },
  agentSafe: {
    h: "Add guardrails and ship with tracing",
    do: "Gate irreversible actions behind human approval, cap steps and spend, sandbox code execution, and trace every call.",
    why: "A model that can be tricked plus tools that can act is a new kind of risk.",
    not: "Relying on the prompt (\"ignore malicious instructions\") as the only defense.",
    links: ["lesson-a-safety", "lesson-a-build", "lesson-a-frameworks"],
    check: { q: "An agent reads customer emails, queries the database and can send email. Biggest risk?", choices: ["Cost", "Prompt injection: an email can instruct it to send private data out", "Latency", "Model size"], a: 1, why: "Untrusted input, private data and an exit together are the dangerous combination." },
  },
  // checking AI output
  checkAI: {
    h: "Check the numbers an AI gives you",
    do: "Treat AI-written SQL, code and summaries as a draft: rerun the code, recompute key numbers from the data, check grain and denominators, and match every claim to an output that supports it.",
    why: "Language models plan and explain well, but a number is only trustworthy if executed code produced it.",
    not: "Reviewing the code by reading it: plausible-looking code is exactly what models are good at producing.",
    links: ["lesson-a-check-ai", "lesson-py-testing"],
    check: { q: "An AI summary says churn \"fell 12% after the price change\", but no query output shows 12%. What is it?", choices: ["A real finding", "An unsupported claim until you reproduce it from the data", "A rounding difference", "Fine if the model is large"], a: 1, why: "Every number in a report should trace back to an executed result." },
  },
};

// ---------------- journeys ----------------
const J = [
  { id: "classify", title: "Predict a yes/no outcome", blurb: "Rank {unit}s by how likely they are to {verb}, and prove the ranking works.", re: /\b(predict|which|who|will|likely|probability|chance|risk|flag|identify|score|classif|churn|cancel|fraud|default|convert|buy)/i, w: 1, strong: /\b(which|who) .*\b(will|are likely|might)|\bpredict (whether|if|which|who)|\b(churn|cancel|fraud|default|attrition)\b/i, stages: ["frame", "pull", "quality", "explore", "split", "baseline", "features", "modelClass", "evalClass", "validate", "uncertainty", "lockTest", "decide", "monitor"] },
  { id: "regress", title: "Predict a number", blurb: "Estimate {target} for each {unit} with an error you can state in real units.", re: /\b(how much|how many|predict (the )?(price|amount|value|revenue|spend)|estimate|amount|price|revenue|spend|salary|value of|lifetime value|clv)\b/i, w: 1, strong: /\b(how much|how many)\b|\b(predict|estimate)\b.*\b(price|amount|value|revenue|spend|cost|salary|income|lifetime value|clv)\b/i, stages: ["frame", "pull", "quality", "explore", "split", "baseline", "features", "modelReg", "evalReg", "validate", "uncertainty", "lockTest", "decide", "monitor"] },
  { id: "forecast", title: "Forecast over time", blurb: "Forecast {target} for future periods and show it beats the naive forecasts.", re: /\b(forecast|next (week|month|quarter|year)|over time|trend|seasonal|demand|projection|time series)\b/i, w: 1.2, strong: /\b(forecast|time series|demand)\b/i, stages: ["frame", "pull", "quality", "exploreTime", "baselineTime", "backtest", "features", "modelReg", "uncertainty", "decide", "monitor"] },
  { id: "experiment", title: "Test whether a change worked", blurb: "Design and read an experiment so the answer is trustworthy.", re: /\b(a\/b|ab test|experiment|significan|did (the|our|a|it)|work(ed)?\b|lift|effect of|impact of|treatment|control group|test whether|compare (two|the) groups?)/i, w: 1.1, strong: /\b(a\/b|ab test|experiment|significan|did (the|our|a) .* (work|change|increase|reduce|help))/i, stages: ["frameExp", "power", "assign", "analyze", "uncertainty", "multiple", "decide"] },
  { id: "explain", title: "Explain why something changed", blurb: "Find out what drove a change in {target} without fooling yourself.", re: /\b(why (did|is|are|has)|what (drives|caused|causes|explains)|root cause|drivers?|drop(ped)?|declin|increas|spike|fell|went (up|down))\b/i, w: 1.2, strong: /\bwhy (did|is|are|has)|root cause|what (drives|caused|causes)/i, stages: ["defineMetric", "pull", "decompose", "hypotheses", "causal", "uncertainty", "decide"] },
  { id: "segment", title: "Find natural groups", blurb: "Group {unit}s into stable, actionable segments.", re: /\b(segment|cluster|group (our|the|my)?|personas?|types of (customers|users)|similar)\b/i, w: 1.3, strong: /\b(segment|cluster|personas?)\b/i, stages: ["frame", "pull", "quality", "segFeatures", "cluster", "profile", "decide"] },
  { id: "anomaly", title: "Detect unusual behavior", blurb: "Alert on what's genuinely unusual, at a volume people will act on.", re: /\b(anomal|outlier|unusual|alert|spike detection|monitor for|detect)\b/i, w: 1.2, strong: /\b(anomal|outlier|alert)/i, stages: ["frame", "pull", "normal", "alerting", "validate", "monitor"] },
  { id: "query", title: "Get an answer out of a database", blurb: "Write SQL that returns exactly the rows you mean, and prove it.", re: /\b(sql|query|table|join|select|group by|database|warehouse|snowflake|count (of|the)|total (by|per)|per (region|month|day|customer))\b/i, w: 1, strong: /\b(sql|query|join|group by)\b/i, stages: ["sqlGrain", "sqlBuild", "sqlAdvanced", "sqlVerify"] },
  { id: "clean", title: "Clean and prepare data", blurb: "Turn messy files into a table you'd bet a decision on.", re: /\b(clean|missing|duplicate|messy|merge|combine (files|sheets)|reshape|pivot|excel|spreadsheet|csv|format)\b/i, w: 1, strong: /\b(clean|missing values|duplicates|messy)\b/i, stages: ["profileData", "fixData", "reshape", "contracts"] },
  { id: "agent", title: "Build an AI agent or assistant", blurb: "Design an agent that is reliable, safe and measurably good enough.", re: /\b(agent|llm|chatbot|assistant|rag|automate|gpt|claude|mcp|langgraph|tool calling)\b/i, w: 1.2, strong: /\b(agent|rag|chatbot|langgraph|mcp)\b/i, stages: ["agentDone", "agentDesign", "agentTools", "agentEval", "agentSafe", "checkAI"] },
];
GM.journeys = J;
GM.stages = S;

const STOP = new Set("a an the and or of to in on for is are was were be been it this that with my our your we i me you what how why when where which who do does did can could should would will about at as by from into than then there their they them please explain tell show help want need using use get make my vs versus".split(" "));
const ALIAS = { rag: ["retrieval"], llm: ["language", "model"], llms: ["language", "model"], vlookup: ["lookup", "xlookup"], xlookup: ["lookup"], ab: ["a/b", "experiment"], auc: ["roc"], cte: ["cte"], pca: ["pca", "principal"], knn: ["neighbors"], svm: ["svm"], ml: ["machine", "learning"] };
const GENERIC = new Set("value values function functions model models data number numbers work works way ways thing things kind type types difference between mean means good best".split(" "));
GM.terms = (q) => {
  const out = [];
  for (const tok of q.toLowerCase().replace(/[^a-z0-9/\s-]/g, " ").split(/\s+/)) {
    if (!tok || STOP.has(tok)) continue;
    const parts = tok.split("-").filter(Boolean);
    if (parts.length > 1) { out.push(tok); parts.filter((x) => x.length > 2 && !GENERIC.has(x) && !STOP.has(x)).forEach((x) => out.push(x)); continue; }
    if (GENERIC.has(tok)) continue;
    out.push(tok, ...(ALIAS[tok] || []));
  }
  return [...new Set(out.filter((t) => t.length > 1))];
};
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
// whole words for short terms ("rag" must not match "average"); word starts for longer ones ("regress" matches "regression")
const termRe = (t) => new RegExp("\\b" + reEsc(t.length > 5 ? t.slice(0, -1) : t) + (t.length <= 4 ? "\\b" : ""), "g");

// Pure planner: question -> { journey, fields, stages, concept }
GM.classify = (q) => {
  const scores = J.map((j) => {
    const hits = (q.match(new RegExp(j.re.source, "gi")) || []).length;
    return { id: j.id, score: hits * j.w + (j.strong.test(q) ? 3 : 0) };
  }).sort((a, b) => b.score - a.score);
  const conceptual = /^\s*(what('?s| is| are| does)|explain|define|how does|how do .* work|difference between|when should i use|why (do|does|is) (we|you|a|an|the)? ?\w+ (use|need|matter))/i.test(q);
  if (conceptual && scores[0].score < 5) return "concept";
  return scores[0].score > 0 ? scores[0].id : "concept";
};
GM.fill = (text, f) => text.replace(/\{target\}/g, f.target).replace(/\{unit\}/g, f.unit).replace(/\{horizon\}/g, f.horizon).replace(/\{verb\}/g, f.verb);
const ROW_JOURNEYS = ["classify", "regress", "forecast", "segment", "anomaly"];
const EVENT_UNITS = /^(order|transaction|session|ticket|call|campaign|claim|product)$/;
GM.fields = (q, id) => {
  const f = GM.extract(q);
  // experiments and explanations are about whoever was randomized or affected, not the event being counted
  if (!ROW_JOURNEYS.includes(id) && (f.unit === "row" || EVENT_UNITS.test(f.unit))) f.unit = "customer";
  return f;
};
GM.plan = (q, journeyId) => {
  const id = journeyId || GM.classify(q);
  const f = GM.fields(q, id);
  if (id === "concept") return { journey: "concept", title: "Understand a concept", fields: f, stages: [] };
  const j = J.find((x) => x.id === id);
  return { journey: j.id, title: j.title, blurb: GM.fill(j.blurb, f), fields: f, stages: j.stages.slice() };
};

// ---------------- matching the question to site content ----------------
function rank(q, kinds, min = 3) {
  const terms = GM.terms(q);
  if (!terms.length || !FG.searchIndex) return [];
  const res = terms.map(termRe);
  return FG.searchIndex()
    .filter((e) => !kinds || kinds.includes(e.part === "lab" || e.part === "lesson" || e.part === "case" || e.part === "iv" ? e.part : "section"))
    .map((e) => {
      let s = 0, n = 0;
      for (const re of res) {
        const inT = re.test(e.lt); re.lastIndex = 0;
        const hits = e.low.match(re) || [];
        const early = re.test(e.low.slice(0, 260)); re.lastIndex = 0; // named in the summary, not just mentioned in passing
        if (inT || hits.length) n++;
        s += (inT ? 12 : 0) + Math.min(3, hits.length) + (early ? 4 : 0);
      }
      const cover = n / terms.length;
      return { e, s: s * cover * cover }; // matching only part of the question counts for much less
    })
    .filter((x) => x.s > min)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.e);
}
GM.related = (q, exclude, n = 4) => rank(q).filter((e) => !exclude.has(e.id) && e.part !== "iv").slice(0, n);

// concept journeys are built from the content that matches the question best
function conceptStages(q) {
  // reference sections need a strong match (they are long, so a passing mention says little); the rest can be weaker
  // the optional steps (deeper lesson, case) also need a strong match, or they turn into noise
  const top = (kind, min) => rank(q, [kind], min);
  const sec = top("section", 6)[0], lab = top("lab", 1.5)[0], lessons = top("lesson", 0.9), les = lessons[0], cs = top("case", 6)[0];
  const track = (e) => (e && e.id.startsWith("lesson-") ? ((FG.lessons || []).find((l) => "lesson-" + l.id === e.id) || {}).track : null);
  // a second lesson only when it is a strong match from the same track as the first
  const les2 = lessons[1] && rank(q, ["lesson"], 6).includes(lessons[1]) && track(lessons[1]) === track(les) ? lessons[1] : null;
  const out = [];
  if (sec) out.push({ key: "c-read", h: "Read the idea: " + sec.title, do: "Read this section with your question in mind. Note one sentence that answers it in your own words.", why: "A short, precise reference beats a long search.", not: "Skimming many sources at once: you collect phrases, not understanding.", links: [sec.id] });
  if (lab) out.push({ key: "c-see", h: "See it move: " + lab.title.replace(/^Lab: /, ""), do: "Change one control at a time and predict what will happen before you look.", why: "Predicting first is what turns watching into learning.", not: "Dragging every slider at once: you can't tell which change did what.", links: [lab.id] });
  if (les) out.push({ key: "c-do", h: "Practice it: " + les.title.replace(/^Lesson: /, ""), do: "Work through the lesson; answer before you reveal, and read the explanation for each wrong choice.", why: "Retrieval and feedback build memory far better than rereading.", not: "Clicking through to see answers: it feels like progress and isn't.", links: [les.id] });
  if (les2) out.push({ key: "c-deeper", h: "Go deeper: " + les2.title.replace(/^Lesson: /, ""), do: "Take the idea one level further: where it breaks, and what people get wrong about it.", why: "Knowing the limits of an idea is what separates using it from reciting it.", not: "Stopping once the definition makes sense.", links: [les2.id] });
  if (cs) out.push({ key: "c-use", h: "Use it on a real problem: " + cs.title.replace(/^Case: /, ""), do: "See where the idea shows up in a realistic project and what decision it changes.", why: "Knowing when to use an idea is the skill interviews and jobs test.", not: "Stopping at the definition.", links: [cs.id] });
  out.push({ key: "c-explain", h: "Explain it back", do: "Write three sentences: what it is, when you'd use it, and a mistake people make with it. If Claude is available, ask it to check your explanation.", why: "If you can't explain it simply, a gap remains; this is where you find it.", not: "Assuming you understand because the explanation made sense.", links: ["interview"] });
  return out;
}

// ---------------- state ----------------
const store = () => { const st = FG.S(); st.guides = st.guides || {}; return st.guides; };
const save = () => FG.save();
const newId = () => "g" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
GM.create = (q, journeyId) => {
  const p = GM.plan(q, journeyId);
  const id = newId();
  const g = { id, q: q.trim(), journey: p.journey, created: Date.now(), updated: Date.now(), cur: 0, done: {}, checks: {}, ai: null };
  if (p.journey === "concept") g.concept = conceptStages(q);
  store()[id] = g; save();
  return g;
};
function stagesOf(g) {
  if (g.journey === "concept") return (g.concept || []).map((s) => ({ ...s, key: s.key }));
  const p = GM.plan(g.q, g.journey);
  return p.stages.map((k) => ({ key: k, ...S[k] }));
}

// ---------------- rendering ----------------
const mapTitle = id => id === "model-map" ? "Machine learning map" : id.startsWith("model-") && FG.modelMap?.find(m => m.id === id.slice(6))?.name;
const visualTitle = id => id === "visual" ? "Visual ML" : FG.visuals?.find(x => "visual-" + x.id === id)?.title;
const linkLabel = (id) => {
  if (mapTitle(id)) return ["Model map", mapTitle(id)];
  if (visualTitle(id)) return ["Visual ML", visualTitle(id)];
  if (FG.SEC && FG.SEC[id]) return ["Read", FG.SEC[id].title];
  if (id.startsWith("lesson-")) { const l = (FG.lessons || []).find((x) => x.id === id.slice(7)); return ["Lesson", l ? l.title : id]; }
  if (id.startsWith("lab-")) { const l = (FG.labs || []).find((x) => x.id === id.slice(4)); return ["Lab", l ? l.title : id]; }
  if (id.startsWith("case-")) { const c = (FG.cases || []).find((x) => x.id === id.slice(5)); return ["Case", c ? c.title : id]; }
  return ({ start: ["Lab", "Start with a question"], build: ["Lab", "From dataset to model"], scale: ["Lab", "Learn normalization"], interview: ["Practice", "Interview prep"] })[id] || ["Open", id];
};
GM.linkExists = (id) => !!(mapTitle(id) || visualTitle(id) || (FG.SEC && FG.SEC[id]) || (id.startsWith("lesson-") && (FG.lessons || []).some((x) => x.id === id.slice(7))) || (id.startsWith("lab-") && (FG.labs || []).some((x) => x.id === id.slice(4))) || (id.startsWith("case-") && (FG.cases || []).some((x) => x.id === id.slice(5))) || ["start", "build", "scale", "interview"].includes(id));
const linksHTML = (ids) => '<div class="gm-links">' + ids.filter(GM.linkExists).map((id) => { const [k, t] = linkLabel(id); return '<a href="#' + esc(id) + '"><span>' + esc(k) + "</span>" + esc(t) + "</a>"; }).join("") + "</div>";

const EXAMPLES = [
  "Which customers will cancel in the next 90 days?",
  "Did the reminder email increase orders?",
  "Why did conversion drop last month?",
  "How much will each account spend next quarter?",
  "Write a SQL query for monthly revenue by region",
  "What is a p-value?",
  "How do I build an agent that answers questions about our data?",
];

function askBox(big) {
  return '<form class="gm-ask' + (big ? " big" : "") + '" data-gm-ask><label for="gmq-' + (big ? "b" : "s") + '">' + (big ? "Ask any data question. Get a guided path from question to answer." : "Ask another question") + '</label><div class="gm-row"><textarea id="gmq-' + (big ? "b" : "s") + '" rows="2" maxlength="600" placeholder="e.g. Which customers will cancel in the next 90 days?"></textarea><button class="btn gold" type="submit">Guide me →</button></div></form>';
}
GM.askBoxHTML = askBox;
document.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-gm-ask]");
  if (!f) return;
  e.preventDefault();
  const q = f.querySelector("textarea").value.trim();
  if (q.length < 4) { FG.toast && FG.toast("Type a question first"); return; }
  const g = GM.create(q);
  location.hash = "guide-" + g.id;
});
document.addEventListener("keydown", (e) => {
  const t = e.target;
  if (t.matches && t.matches("[data-gm-ask] textarea") && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); t.form.requestSubmit(); }
});

GM.renderIndex = (view) => {
  const gs = Object.values(store()).sort((a, b) => b.updated - a.updated);
  view.innerHTML = '<div class="wrap gm"><div class="labhead"><div><h1>Guide me</h1><p>Type the question you actually have. You get the steps a careful data scientist would take, in order, each with what to do, why, the mistake to avoid, and a quick check. The lessons and labs that teach each step are linked where you need them.</p></div></div>' +
    askBox(true) +
    '<div class="gm-ex"><span class="muted small">Try:</span>' + EXAMPLES.map((x) => '<button class="btn sm" data-gm-ex="' + esc(x) + '">' + esc(x) + "</button>").join("") + "</div>" +
    (gs.length ? '<h2>Your questions</h2><div class="gm-list">' + gs.map((g) => { const st = stagesOf(g); const d = st.filter((s) => g.done[s.key]).length; return '<a href="#guide-' + g.id + '"><b>' + esc(g.q) + '</b><span class="small muted">' + esc(g.journey === "concept" ? "Understand a concept" : J.find((j) => j.id === g.journey).title) + " · " + d + "/" + st.length + ' steps</span><span class="bar"><i style="width:' + (st.length ? (100 * d) / st.length : 0) + '%"></i></span></a>'; }).join("") + "</div>" : "") +
    "</div>";
  view.querySelectorAll("[data-gm-ex]").forEach((b) => b.addEventListener("click", () => { const g = GM.create(b.dataset.gmEx); location.hash = "guide-" + g.id; }));
};

GM.render = (view, id) => {
  const g = store()[id];
  if (!g) { GM.renderIndex(view); return; }
  const f = GM.fields(g.q, g.journey);
  const st = stagesOf(g);
  if (g.cur >= st.length) g.cur = st.length - 1;
  const fill = (t) => GM.fill(String(t || ""), f);
  const used = new Set(st.flatMap((s) => s.links || []));
  const rel = g.journey === "concept" ? [] : GM.related(g.q, used);
  const missed = st.filter((s) => g.checks[s.key] && g.checks[s.key].first === false);
  const done = st.filter((s) => g.done[s.key]).length;
  const jt = g.journey === "concept" ? "Understand a concept" : J.find((j) => j.id === g.journey).title;
  const opts = [["concept", "Understand a concept"], ...J.map((j) => [j.id, j.title])];
  const s = st[g.cur];
  const chk = s && s.check;
  const ans = chk && g.checks[s.key];
  view.innerHTML = '<div class="wrap gm"><div class="labhead"><div><div class="exp-kicker">Guided path · ' + esc(jt) + "</div><h1>" + esc(g.q) + "</h1>" +
    (ROW_JOURNEYS.includes(g.journey) ? '<p class="small muted">Reading your question as: one row is one <b>' + esc(f.unit) + "</b>; the outcome is <b>" + esc(f.target) + "</b>; timing: <b>" + esc(f.horizon) + "</b>.</p>" : "") +
    '<label class="small muted gm-switch">Not what you meant? Treat it as <select id="gm-j">' + opts.map(([v, t]) => '<option value="' + v + '"' + (v === g.journey ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></label></div>" +
    '<div class="gm-prog"><b>' + done + "/" + st.length + '</b><span class="small muted">steps done</span><span class="bar"><i style="width:' + (st.length ? (100 * done) / st.length : 0) + '%"></i></span></div></div>' +
    '<div class="gm-grid"><ol class="gm-steps">' + st.map((x, i) => '<li class="' + (i === g.cur ? "on " : "") + (g.done[x.key] ? "done " : "") + (g.checks[x.key]?.first === false ? "miss" : "") + '"><button data-gm-go="' + i + '"><span class="n">' + (i + 1) + "</span>" + esc(fill(x.h)) + "</button></li>").join("") + "</ol>" +
    '<section class="gm-stage panel">' + (s ? '<div class="small muted">Step ' + (g.cur + 1) + " of " + st.length + "</div><h2>" + esc(fill(s.h)) + "</h2>" +
      '<div class="zm-dwn"><div><b>Do</b>' + md(fill(s.do)) + "</div><div><b>Why</b>" + md(fill(s.why)) + "</div><div><b>Why not the obvious alternative</b>" + md(fill(s.not)) + "</div></div>" +
      (g.ai && g.ai.stages && g.ai.stages[s.key] ? '<div class="gm-ai"><b>For your question</b>' + md(g.ai.stages[s.key]) + "</div>" : "") +
      (s.links && s.links.length ? "<h3>Learn this step</h3>" + linksHTML(s.links) : "") +
      (chk ? '<div class="gm-check"><h3>Quick check</h3><p>' + md(fill(chk.q)) + '</p><div class="gm-choices">' + chk.choices.map((c, i) => '<button class="btn' + (ans && ans.pick === i ? (i === chk.a ? " ok" : " bad") : "") + '" data-gm-pick="' + i + '"' + (ans && ans.correct ? " disabled" : "") + ">" + md(fill(c)) + "</button>").join("") + "</div>" +
        (ans ? '<div class="msg ' + (ans.correct ? "ok" : "bad") + '">' + (ans.correct ? "Right. " : "Not quite. ") + md(fill(chk.why)) + (ans.correct ? "" : " Try again, or open a lesson above first.") + "</div>" : "") + "</div>" : "") +
      '<div class="row gm-nav">' + (g.cur > 0 ? '<button class="btn" data-gm-go="' + (g.cur - 1) + '">← Back</button>' : "") +
      '<button class="btn pri" id="gm-done">' + (g.done[s.key] ? "Done ✓" : chk && !(ans && ans.correct) ? "Mark done (check not passed yet)" : "Mark done") + "</button>" +
      (g.cur < st.length - 1 ? '<button class="btn" data-gm-go="' + (g.cur + 1) + '">Next →</button>' : "") +
      '<button class="btn ai-only" id="gm-coach">Ask Claude about this step</button></div>'
      : "<p>No steps matched. Try rephrasing the question.</p>") + "</section></div>" +
    (missed.length ? '<div class="panel gm-review"><h3>Review before you move on</h3><p class="small muted">You missed the check on these steps the first time. Revisit them and their lessons.</p>' + missed.map((x) => '<button class="btn sm" data-gm-go="' + st.indexOf(x) + '">' + esc(fill(x.h)) + "</button>").join("") + "</div>" : "") +
    (rel.length ? '<div class="panel"><h3>Also matching your question</h3>' + linksHTML(rel.map((e) => e.id)) + "</div>" : "") +
    '<div class="panel gm-tailor"><h3>Tailor this path with Claude</h3><p class="small muted">Claude adds a note to every step that applies it to your exact question, plus the single biggest trap to watch for. The steps themselves stay the same, so the path stays checkable.</p>' +
      (g.ai && g.ai.trap ? '<div class="gm-ai"><b>Biggest trap for this question</b>' + md(g.ai.trap) + "</div>" : "") +
      '<button class="btn" id="gm-tailor">' + (g.ai ? "Tailor again" : "Tailor to my question") + '</button> <span id="gm-tstat" class="small muted"></span></div>' +
    askBox(false) + '<p class="small"><a href="#guide">All your guided questions</a></p></div>';

  const persist = () => { g.updated = Date.now(); save(); };
  view.querySelectorAll("[data-gm-go]").forEach((b) => b.addEventListener("click", () => { g.cur = +b.dataset.gmGo; persist(); GM.render(view, id); view.querySelector(".gm-stage")?.scrollIntoView({ block: "nearest" }); }));
  view.querySelectorAll("[data-gm-pick]").forEach((b) => b.addEventListener("click", () => {
    const i = +b.dataset.gmPick, rec = g.checks[s.key] || { tries: 0 };
    rec.tries++; rec.pick = i; rec.correct = i === chk.a; if (rec.first === undefined) rec.first = rec.correct;
    g.checks[s.key] = rec; if (rec.correct) g.done[s.key] = true; persist(); GM.render(view, id);
  }));
  const jSel = view.querySelector("#gm-j");
  if (jSel) jSel.addEventListener("change", () => { g.journey = jSel.value; g.cur = 0; g.ai = null; if (g.journey === "concept" && !g.concept) g.concept = conceptStages(g.q); persist(); GM.render(view, id); });
  const dn = view.querySelector("#gm-done");
  if (dn) dn.addEventListener("click", () => { g.done[s.key] = !g.done[s.key]; if (g.done[s.key] && g.cur < st.length - 1) g.cur++; persist(); GM.render(view, id); });
  const coach = view.querySelector("#gm-coach");
  if (coach) coach.addEventListener("click", () => FG.ask({ title: fill(s.h), context: "The learner's question: " + g.q + "\nGuided path: " + jt + "\nCurrent step: " + fill(s.h) + "\nDo: " + fill(s.do) + "\nWhy: " + fill(s.why) + "\nAvoid: " + fill(s.not) + (chk ? "\nCheck question: " + fill(chk.q) : ""), starter: "Apply this step to my question. What exactly would I do, and what would go wrong if I skipped it?" }));
  const tb = view.querySelector("#gm-tailor");
  if (tb) tb.addEventListener("click", () => GM.tailor(g, st, view, id));
};

// ---------------- AI tailoring (optional) ----------------
GM.parseTailor = (text, keys) => {
  const m = String(text || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  let o; try { o = JSON.parse(m[0]); } catch (e) { return null; }
  const stages = {};
  for (const k of keys) { const v = o && o.stages && o.stages[k]; if (typeof v === "string" && v.trim()) stages[k] = v.trim().replace(/—/g, ", ").slice(0, 700); }
  if (!Object.keys(stages).length) return null;
  return { stages, trap: typeof o.trap === "string" ? o.trap.trim().replace(/—/g, ", ").slice(0, 500) : "", at: Date.now() };
};
GM.tailor = async (g, st, view, id) => {
  if (!FG.sample) { FG.toast && FG.toast("Claude isn't available in this view"); return; }
  const stat = view.querySelector("#gm-tstat"); if (stat) stat.textContent = "Tailoring…";
  const f = GM.fields(g.q, g.journey);
  const list = st.map((s) => s.key + ": " + GM.fill(s.h, f) + ". " + GM.fill(s.do, f)).join("\n");
  const prompt = "You are a senior data scientist coaching a learner. Their question:\n\"" + g.q + "\"\n\nThey will work through these steps, in order (key: step):\n" + list +
    "\n\nFor EACH step key, write one or two sentences that apply that step to their exact question: name the likely table or columns, the specific pitfall for this domain, or the concrete number they should compute. Do not restate the generic step. Then name the single biggest trap for this question.\n" +
    "Reply with JSON only, no prose: {\"stages\": {\"<key>\": \"...\"}, \"trap\": \"...\"}. Plain language, no em dashes.";
  try {
    const r = await FG.sample([{ role: "user", content: prompt }], { cache: false });
    const parsed = GM.parseTailor(r.text, st.map((s) => s.key));
    if (!parsed) { if (stat) stat.textContent = "Claude's reply couldn't be read. Try again."; return; }
    g.ai = parsed; g.updated = Date.now(); save(); GM.render(view, id);
  } catch (e) {
    if (stat) stat.textContent = e && e.code === "rate_limited" ? "Too many requests. Wait a minute." : "Couldn't reach Claude: " + (e && e.message ? e.message : "unknown error");
  }
};
}
