# Data Field Guide

[![Open Full Guide](assets/open-full-guide.svg)](https://twheeler1442.github.io/data-science-ref/)

[Start with a question](https://twheeler1442.github.io/data-science-ref/#start) · [Enter your own data](https://twheeler1442.github.io/data-science-ref/#build) · [Learn normalization](https://twheeler1442.github.io/data-science-ref/#scale) · [Browse all labs](https://twheeler1442.github.io/data-science-ref/#labs)

Learn data science by running experiments in your browser. Start with a SQL query, use its output in a model and check what changed on unseen rows. The guide runs as a static site with no build step, API key or application server.

[![Interactive home page with a noise slider and fitted regression line](screenshots/desktop-home.webp)](https://twheeler1442.github.io/data-science-ref/)

## Your first experiment

Open [Start with a question](https://twheeler1442.github.io/data-science-ref/#start) and choose **Fiber customers**, **Predict a yes or no outcome** and **Neural network**. The question is which accounts will cancel within 90 days. Select **Walk me through it**.

1. Read a single customer’s row. The column `churn` tells you the answer later. Select **+ Add variable** to build a clue you could have known in advance.
2. Choose **Divide**, then **Add cost_per_mbps to this lab**. Two people pay $60. The first gets 100 Mbps and pays $0.60 per Mbps. The second gets 300 Mbps and pays $0.20 per Mbps. Check the math for the customer in your row.
3. Select **Next**. Compare the raw value, normalization and standardization. Open the calculation to see where the average and spread come from.
4. Choose **2 × 4**. Follow your value into the first layer, pick a neuron and see its contribution in the second layer. Follow the signals to the final probability.
5. Train one epoch. Then try your own numbers. Change the bill and speed to test the two $60 examples while keeping the trained weights fixed.

To investigate whether a credit **caused a change** in cancellations, choose **Test a change in event rates**. Compare the randomly assigned groups. The guide shows what counts as evidence, how to interpret the size of a gap and what a p-value can tell you.

## Build a model from a dataset

[Open the eight-step dataset walkthrough](https://twheeler1442.github.io/data-science-ref/#build) · [Go straight to the layer diagram](https://twheeler1442.github.io/data-science-ref/#layers)

Start with **Fiber customers** and ask which accounts will leave in the next 90 days. Try the following experiment.

1. In **Question**, decide what one row means, when you predict, and what answer you will eventually observe. Choose a random, grouped or chronological split to match how new rows will arrive.
2. In **Inputs**, look for clues available at that moment. Read the reason to include each measurement. Inspect missing values, identifiers, future information and fields that copy the answer.
3. In **Formulas**, add `cost_per_mbps`. Divide the monthly bill by download speed to compare what accounts pay for the same unit of service. Try a threshold for repeat tickets or a mean over earlier events.
4. In **Matrix**, pick the new value. Follow one row from the original bill and speed through the ratio, filled values, variance and standardization. Try calculating it yourself. Explore how a category creates multiple input columns.
5. In **Evidence**, compare validation loss with and without the ratio. Its two sources might already explain the same variation. The comparison holds other fields and training settings fixed.
6. In **Layers**, trace one connection from the raw record to a neuron. Change the number of hidden layers, units and activation functions. Inspect products, biases, errors and derivatives for individual neurons.
7. In **Training**, compare three architectures on the same rows and watch a weight change after a batch. Use validation error to choose how complex a model you need.
8. In **Prediction**, change one value with the weights fixed and score the reserved test rows. Save `model_matrix.csv` and `predict.py` together and run `python3 predict.py` to reproduce the traced row’s forward pass. The export uses the original row and current weights.

**Your own data** works in this walkthrough. Select **Open CSV** or paste a range from Excel or Sheets, including the header. You can also choose **Fill with example rows** and edit the numbers. Use de-identified data, up to 1 MB, 3,000 records and 60 columns. Rows stay in the active browser tab and clear on reload. Set the target and mark which columns were known at prediction time. Imported columns begin excluded. In **Inputs**, choose **Known · use number** for a measurement or **Known · use category** for a label. Use **Known · formula only** if the column is needed only to calculate another variable. The app can flag suspicious names and exact target copies. You still need to check when each field was created. Aggregate any separate event log before import. The built-in samples include their own event tables.

The builder fits preprocessing on training rows, supports up to 64 encoded inputs and 20 levels per categorical field, and trains dense networks with zero to four hidden layers. Choose a numeric target for regression or 2–12 classes for classification. The layer reference also explains when to consider convolutions, embeddings, recurrent layers and attention. Use fresh data to evaluate a model once you have tuned it against a test score.

## Follow a walkthrough

Every lab starts with **Learn by doing**, a short series of interactive steps. The 22 experiments in statistics, SQL, machine learning and neural networks can switch between ten simulated datasets. The other 14 quick simulations use their own examples. In labs with an **Add variable** button, try a suggested calculation or select **My own formula** to combine columns. Calculated variables stay within the current lab. Use the eight-step builder for uploaded files.

Choose **Full walkthrough** for the longer guide with a question to investigate, a setting to change and a worked example tied to your current results. Use **All steps** to jump to a topic or **Hide** to explore on your own. Example buttons change the real lab controls. **Find control** takes you to a setting and **↑ Walkthrough** brings you back.

Start with [one neuron](https://twheeler1442.github.io/data-science-ref/#lab-neuron-step) or open the [17-step network builder](https://twheeler1442.github.io/data-science-ref/#lab-network-builder).

- In step 2, toggle the input variables. Compare the reasons to include each one. The simulated noise column gives you a way to test whether a new variable actually helps.
- In step 7, choose any layer and neuron. Multiply each input by its weight, add the bias and check the activation. Switch to the output layer to see how the network gets its probability.
- In step 15, train one epoch. Check the last mini-batch’s gradient and the exact weight change. Compare Adam with SGD using the same starting settings. Changing the model setup resets training.
- In steps 16 and 17, use validation loss to decide when to stop, then score the reserved test rows.

## Try one experiment

Open [the live lab catalog](https://twheeler1442.github.io/data-science-ref/#labs) and follow these steps.

1. Open [P-values and the Welch t-test](https://twheeler1442.github.io/data-science-ref/#lab-welch). Choose **Fiber customers**, 320 rows, seed 42 and revenue. The simulated loyalty-credit group earns about $14.78 less per account over the next quarter. The two-sided p-value is about 0.0922.
2. **Pin result** and change α from 5% to 10%. The decision changes while the p-value stays fixed. Use the worked calculation to see which terms depend on α. In a real experiment, set α before observing the data.
3. Open [Build a feature with SQL](https://twheeler1442.github.io/data-science-ref/#lab-sql-features). Use the same cohort. Aggregate prior events, left join them to the original observations and replace missing history with zero. Each step checks a real SQLite result.
4. Open [Linear and ridge regression](https://twheeler1442.github.io/data-science-ref/#lab-ridge). Pin the result and deselect `prior_avg`. Compare test RMSE against both the pinned run and a constant prediction. Expand **Predict a custom row** to edit inputs while keeping the fitted weights fixed.
5. For a binary outcome, try [model comparison](https://twheeler1442.github.io/data-science-ref/#lab-validation) or [the neural network builder](https://twheeler1442.github.io/data-science-ref/#lab-network-builder). Train one epoch at a time, inspect the two loss curves and stop before scoring the separate test set.

On a phone, **Data** opens the cohort controls and **Edit** opens variables and settings. A seed reproduces the synthetic rows. Changing the dataset starts a fresh setup. Resampling keeps compatible choices and clears fitted state. The SQL feature applies to the last verified dataset, seed and row count.

## The 36 labs

| Track | Guided labs | What you can change |
|---|---:|---|
| Statistics | 9 | Inspect a row’s squared deviation, fit a line, simulate sampling error, compare two means with Welch’s t-test, bootstrap intervals, permute assignments, compare event rates, plan power and run one-way ANOVA. |
| SQL | 5 | Work through 15 checked queries on `observations` and `events`. Choose fields and cutoffs, build groups, audit joins, rank within groups and build a pre-period feature. |
| Machine learning | 6 | Set inputs, task, split and hyperparameters for linear or ridge regression, logistic regression, trees and forests, nearest neighbors and k-means. Compare four candidates on the same cross-validation folds. |
| Neural networks | 2 | Trace one sigmoid neuron’s forward pass and gradient. Train a dense binary classifier with 1–3 hidden layers, 1–10 units per layer, three activations, Adam or SGD, mini-batches and L2 regularization. |
| Quick simulations | 14 | Explore SQL execution order, joins, NULL logic, windows, Excel references and XLOOKUP, overfitting, gradient descent, ROC, k-means, trees, neighbors, boosting and a two-moons neural network. |

| | |
|---|---|
| ![Welch test with shaded tails and confidence interval](screenshots/desktop-welch.webp) | ![SQLite feature exercise](screenshots/desktop-sql-features.webp) |
| ![Tracing the input products, bias and activation of a neuron](screenshots/desktop-network-builder.webp) | ![Original two-moons simulation](screenshots/desktop-lab-neural-net.webp) |

## Data and interpretation

The ten generators create 80–1,200 independent simulated observations, a randomized assignment (`variant`), an observed segment, numeric inputs and zero to five earlier events per ID. Each includes a noise feature you can deliberately add. All figures and relationships are invented for teaching.

| Dataset | Row | Numeric outcome | Binary event | Earlier event value |
|---|---|---|---|---|
| Fiber customers | Account | Quarterly revenue ($) | Churn within 90 days | Monthly GB used |
| Online shoppers | Shopper | 30-day spend ($) | Purchase | Basket value ($) |
| Hockey matchups | Independent game | Goals scored | Win | Prior shot count |
| Home listings | Listing | Sale price ($1,000s) | Sale within 30 days | Nearby sale ($1,000s) |
| Students and exams | Student | Score out of 100 | Score of at least 70 | Previous quiz score |
| Marketing campaigns | Campaign | Orders next week | At least 20 orders | Weekly leads |
| Delivery routes | Planned route | Trip time in minutes | Over two hours | Earlier trip duration |
| Factory equipment | Machine | Idle minutes next shift | At least 25 minutes lost | Earlier idle minutes |
| Coffee shop sales | Shop | Sales today ($) | At least $1,000 in sales | Previous daily sales |
| Race car qualifying | Qualifying run | Lap time in seconds | Under 92 seconds | Previous lap time |

- **View data** opens a paginated preview and dictionary. Choose a table to download its CSV. The statistics, ML and neural-network walkthroughs include copyable Python examples for the current configuration. Run them in a local Python environment with the listed libraries. Python solvers and random streams can give different estimates.
- The guided SQL editor runs a single read-only SELECT or WITH query in a disposable worker with an eight-second limit. It checks column positions, values and row order, ignoring aliases and rounding numeric comparisons to four decimal places. The result limit is 2,500 rows.
- Supervised models exclude the ID, outcomes and prediction target from inputs. Standardization uses training rows only. The table of custom predictions shows sensitivity to input values, which by itself cannot establish causality.
- Cross-validation keeps the test rows separate until you reveal the score. The network uses 20% of the remaining rows for validation, runs up to 200 epochs and scores the current weights. If you keep changing a model based on its test score, use fresh data for a final estimate.
- Completion checks and cohort choices are saved in browser progress. Pins, SQL edits and trained weights are temporary. For full experiment reproducibility, record the seed, row count and settings before switching labs.

## More ways to study

| Section | Contents |
|---|---|
| Guided lessons | 101 visual lessons across SQL, Python, Excel, statistics and machine learning, from beginner to expert |
| Reference | 68 sections across shortcuts, SQL, Python, Excel and ML. Press `/` to search the guide |
| Case studies | 8 problems covering churn, installation dates, forecasting, segmentation, latency, retention, support and fraud |
| Practice | 26 SQL exercises including 12 interview problems, 14 pandas exercises, 109 quiz questions and spaced-repetition flashcards |
| Interview prep | 60 questions with model answers and a STAR story builder |

## Run locally

From the repository root, run `python -m http.server 8000` and open `http://localhost:8000/`.
Use a local server so the guide can fetch the lesson data and load the SQLite worker.

The SQL exercises use SQLite, so a few Snowflake features differ (no `QUALIFY`, dates are text; the workbench notes
the workarounds). The Python workbench downloads Pyodide from jsDelivr the first time you press Run.

### Features that need Claude

The guide was built as a Claude artifact. When it is opened inside Claude, extra buttons appear: Ask Claude on any
lesson or lab, Claude grading of interview answers, mock interviews, STAR-story tightening, and progress synced to
the Claude account. Hosted anywhere else those buttons stay hidden and everything else works the same; progress is
kept in the browser's local storage.

## How it is built

Plain HTML, CSS and JavaScript with no framework and no bundler.

```
index.html            shell, navigation, script order
app.css               core styling (desktop and mobile)
app.js                router, state, search, home, reference reader, progress
engine.js             lesson player: steps, visuals, predict / compute / fill / SQL step types
lessons*.js           the 101 guided lessons, one file per track (SQL split across four)
labs.js               14 quick simulations
studio/core.js        seeded datasets and event history
studio/start.js       questions, method choices and reasons
studio/coach*.js      beginner steps, live calculations and editable inputs
studio/coach.css      responsive beginner lessons
studio/inference.js   distributions, tests and resampling
studio/fit.js         fitting, evaluation and cross-validation
studio/workspace.js   shared controls, data preview, comparisons and checkpoints
studio/catalog.js     home and lab discovery
studio/charts.js      SVG plots and scales
studio/statistics.js  statistics walkthroughs
studio/sql.js         staged SQL problems and editor
studio/query-worker.js isolated SQLite execution
studio/models.js      model walkthroughs and custom predictions
studio/network.js     backpropagation, optimization and training controls
studio/pipeline.js    CSV parsing, splits, transformations and model evaluation
studio/builder*.js    dataset, feature, layer and prediction walkthrough
studio/builder.css    responsive dataset walkthrough styles
studio/studio.css     responsive workspace, catalog and chart styling
tests/                numerical, data, SQLite and browser checks
cases.js              the 8 case studies and their tables
practice.js           SQL and Python workbenches, quiz, flashcards
interview.js          interview question bank, mock interview, STAR builder
data/content.json     the 68 reference sections
data/quiz.json        quiz and flashcard bank
figs/*.webp           reference figures
vendor/sql-asm.js     sql.js (SQLite compiled to JavaScript, MIT licensed)
```

The sample data (fiber-internet accounts, plans, tickets, monthly recurring revenue and the case tables) is invented
for teaching.

## Checks

From the repository root, run the numerical and SQLite suite with Node.js 20 or later and Python 3. The export checks run the generated script with the Python standard library.

```bash
node --test tests/*.test.cjs
```

For the optional browser suite, start the HTTP server above and run these commands in a second terminal. Playwright is only a test dependency. Set `GUIDE_URL` for a different server or `CHROMIUM_PATH` for an existing browser binary.

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
node tests/walkthroughs.cjs
node tests/dataset-browser.cjs
node tests/coach-browser.cjs
```

## License

MIT for the guide's code and content. `vendor/sql-asm.js` is [sql.js](https://github.com/sql-js/sql.js) under its
own MIT license.
