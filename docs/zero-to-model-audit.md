# Zero to Model: coverage audit

This audit was written before the track was built. For each topic, it records what the guide already had, so the new track could link to existing material instead of repeating it.

**Status key**
- **Covered:** existing material teaches it well. The new track links to it.
- **Partly covered:** it appears, but too briefly or at too high a level for a learner starting from nothing.
- **Missing:** nothing existing covers it.

## Module 1: Describing data

| Topic | Status | Existing material | Gap the track fills |
|---|---|---|---|
| Rows, columns, target | Partly covered | `ml-framing` lesson, "Machine learning in one page" | Never defined in plain words for a first-time learner |
| Distribution, histogram | Partly covered | `st-dists` lesson | Starts at named distributions, not at "what is a distribution" |
| Mean vs median, outliers | Covered | `st-describe` lesson (install days 2, 3, 3, 4, 48) | Linked. The new lesson uses the income column that runs through the whole track |
| Variance and SD, step by step | Partly covered | `st-spread` lesson, variance lab | Gives the formula, not the why of squaring and of the square root |
| Variance vs SD (square analogy, variances add) | Missing | None | New lesson |
| Effect of spread (bunched vs spread vs constant) | Missing | None | New steps |
| Percentiles, quartiles, IQR | Covered | `st-describe` | Linked. Adds IQR vs SD under one outlier |
| Skew and the tail-direction rule | Partly covered | `st-describe` (mean > median means right tail) | Tail naming, left skew, real examples |
| Bell curve, 68-95-99.7 | Covered | `st-spread` (zarea visual) | Linked |
| Z-score | Covered | `st-spread`, variance lab | Linked. Reused in scaling |
| Logarithms | Missing | Only used inside `studio/inference.js` | New steps in the scaling module |

## Module 2: Preparing features

| Topic | Status | Existing material | Gap the track fills |
|---|---|---|---|
| Converting types (number, yes/no, ordered, one-hot, missing + flag, dates) | Partly covered | `ml-features` triage, builder roles (number / category / formula only) | No step that says "why not 1, 2, 3" for a beginner. No full row shown before and after |
| Each row keeps its own value (median only fills blanks) | Missing | None | New lesson, aimed at a real misconception |
| Constant and near-constant features | Partly covered | Builder drops zero-variance columns (`studio/models.js`) | Never explained as a lesson |
| Filter vs feature | Missing | None | New steps |
| Leakage and the snapshot moment | Covered | `validation` and `ml-split` lessons, builder "Recorded too late" role | Linked. Beginner framing added |
| Feature engineering around a bend (signed vs absolute distance, hinge) | Partly covered | Hinge appears in reference text only | New lesson with the temperature example |
| Choosing variables (ablation, permutation importance) | Partly covered | `ml-interpret` (permutation importance) | New beginner checklist; links `ml-interpret` |

## Module 3: Scaling

| Topic | Status | Existing material | Gap the track fills |
|---|---|---|---|
| Why scale (distance, gradient descent, regularization) | Partly covered | `ml-features` mc, `ml-regularize` mc | One-line answers only. No worked distance example |
| Min-max and z-score | Covered | `#scale` page (builder stage 3) | Linked |
| Robust, log, Box-Cox, Yeo-Johnson | Partly covered | Reference table in "Feature engineering & preprocessing" | No worked numbers, no comparison |
| Max-abs, quantile, clipping, L2 row normalization | Missing | None | New lesson, new reference section, new comparison panel on `#scale` |
| Which models need scaling | Covered | `ml-features` mc, reference table | Track adds the "why trees don't care" explanation and the leave-alone list |
| Fit on training only | Covered | Reference "Missing values" tips, `validation` | Linked, with the scikit-learn snippet |

## Module 4: A neural network by hand

| Topic | Status | Existing material | Gap the track fills |
|---|---|---|---|
| Single neuron, weights, bias | Covered | `neurons` lesson | Linked |
| Full forward pass, loss, backward pass, update on a 2-2-1 net | Partly covered | `ml-backprop` (one hidden unit), network builder | No complete worked example with every number shown |
| Why random initialization | Missing | None | New steps |
| Hidden layers: what, why, how many, parameter count | Partly covered | `neurons` (XOR needs a layer), `ml-backprop` (tabular note) | Sizing process and parameter counting |

## Module 5: Judging a model

| Topic | Status | Existing material | Gap the track fills |
|---|---|---|---|
| Supervised vs unsupervised, role of labels | Partly covered | Reference text | The misconception "train without labels and compare" |
| Confusion matrix, precision, recall | Covered | `thresholds` lesson | Linked. The track adds a hand-counted example |
| Accuracy trap under imbalance | Covered | `ml-imbalance` | Linked |
| Overfitting as a gap; a perfect score is suspicious | Partly covered | `bias-variance` | Train/test pattern table, leakage link |
| Precision vs recall by use case | Covered | `thresholds` | Linked, with the scouting vs scholarship framing |
| Cross-validation, time split | Covered | `validation` and `ml-split` lessons | Linked |

## Module 6: Capstone

| Topic | Status | Notes |
|---|---|---|
| Predicting college athletes (target, snapshot, relative age effect, missing drivers, race decision, imbalance, model order, leakage trap) | Missing | New lesson. It uses no simulated data, so no race column exists in any dataset |

## Engine

| Need | Before | Change |
|---|---|---|
| Per-choice feedback | `mc` had one shared `why` | Optional `whyNot` array |
| Hint ladder | `num` and `sql` had one `hint` | Optional `hints` array on `mc`, `num` and `explain` |
| Free-text answers graded against a rubric | Interview prep only | New `explain` step type, using the same `FG.sample` call with an offline self-check |
| Missed questions come back | Flashcards and quizzes only | Missed or partial lesson steps join a review queue (`#review-missed`) |
