# Running and extending Data Field Guide

The site uses plain HTML, CSS and JavaScript. GitHub Pages serves the same files you can run locally. There is no bundle to regenerate.

## Run a local copy

From the repository root, start a static server with Python 3.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local guide](http://127.0.0.1:8000/). Serving the folder over HTTP lets the browser load the JSON files and start the SQLite worker. For a quick check, open [the question picker](http://127.0.0.1:8000/#start) and switch from a prediction to a comparison of two groups. The available methods should change.

## Find the code behind a page

| Change | Files to start with |
|---|---|
| Navigation, search or a new route | `index.html` loads scripts in order. `app.js` matches URL fragments, builds the search index and stores progress. `app.css` contains the shared layout. |
| A reference section or quiz answer | `data/content.json` holds the reference and `data/quiz.json` holds the question bank. Keep section IDs stable so existing links still work. |
| A guided lesson | `engine.js` displays each step. `lessons.js` assembles the curriculum from the subject files, including the four SQL files. The Zero to Model track lives in `lessons-basics.js`, with its math in `FG.ZM` so tests can check every quoted number. The Agentic AI track lives in `lessons-agents.js`, with its arithmetic in `FG.AG`; its reference text is Part VI (`agents`) of `data/content.json`. |
| The home page or lab catalog | `studio/catalog.js` draws the home experiment and filters the lab cards. `studio/start.js` connects questions to methods and datasets. |
| Model map | `studio/map-data.js` lists the methods and worked checks. `studio/map.js` handles filtering, navigation and feedback. `studio/map.css` styles the chart. |
| Visual ML | `studio/visual-math.js` computes the examples. `studio/visuals.js` registers the directory and topic routes, figures and checks. `studio/visuals.css` styles them. Test with `tests/visuals.test.cjs` and `tests/browser.cjs`. |
| A simulated table | `studio/core.js` defines the columns, units, outcome rules and earlier events. `studio/coach.js` turns raw columns into editable inputs. |
| A lab introduction | Edit the lab’s `blurb` for its catalog card and `intro` for the first instruction on the lab page. The quick simulations live in `labs.js`. The other labs live in `studio/statistics.js`, `studio/sql.js`, `studio/models.js` and `studio/network.js`. |
| A worked calculation | `studio/coach-lessons.js` contains the short lessons. The `studio/guide-*.js` files supply the detailed steps and actions. `studio/guide.js` connects them to the live controls. |
| A statistical result or model score | `studio/inference.js` handles tests and resampling. `studio/fit.js` handles fitting and validation. `studio/network.js` computes activations, gradients and training updates. |
| A chart, setting or saved comparison | `studio/charts.js` draws SVG plots. `studio/workspace.js` creates the controls, exports records and compares runs. |
| An imported table or network diagram | `studio/pipeline.js` parses input and fits transformations. `studio/builder.js` manages the eight stages. `studio/builder-data.js` and `studio/builder-layers.js` display the calculations. |
| Cases, practice or interview questions | `cases.js` owns the case tables. `practice.js` runs the coding exercises and review decks. `interview.js` holds interview prompts and scoring rubrics. |

## Lesson step types

Each step in a lesson's `steps` array has a type `t`:

- `info` and `task`: explanation and hands-on visuals.
- `mc`: multiple choice. Optional `whyNot` is an array aligned with `choices` (use `null` for the right answer) that explains each wrong choice. Optional `hints` is a two-item array: the first wrong answer shows hint 1 and allows a second try.
- `num`: a number with tolerance `tol`. Optional `hints` shows one hint per wrong try.
- `fill`, `order`, `triage`, `sql`: as before.
- `explain`: a free-text answer with `q`, `rubric` (the points a full answer covers), `traps` (common misconceptions), `model` (a model answer) and optional `hints`. When `FG.sample` is available, Claude grades the answer against the rubric and holds back the model answer until a second try. Otherwise, the learner checks their answer against the rubric and rates it.

A gradable step missed on the first try joins the review queue in `FG.S().lreview`. It comes back at `#review-missed` after 1 day, then 3, 7, 16 and 35 days as the learner gets it right. Background on why the track was structured this way is in [the coverage audit](docs/zero-to-model-audit.md).

## Check a change

Use Node.js 20 or newer and Python 3 for the numerical tests. These include known statistical results, SQLite queries, network gradients and a Python reproduction of the browser’s prediction.

```bash
node --test tests/*.test.cjs
```

For the browser checks, leave the local server running. In another terminal, install Playwright as a test dependency and run the suites from the repository root.

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
node tests/coach-browser.cjs
node tests/walkthroughs.cjs
node tests/dataset-browser.cjs
node tests/basics-browser.cjs
node tests/agents-browser.cjs
node tests/guide-browser.cjs
```

Set `GUIDE_URL` to test a different server or `CHROMIUM_PATH` to use an existing Chromium executable.

- **Browser** checks every lesson card, lab introduction and directory link. It flags duplicate descriptions and exercises navigation, SQL, exports, training and saved progress.
- **Coach** follows a calculated feature through the network, edits the source values and checks the beginner steps on a phone-sized screen.
- **Walkthroughs** exercises the detailed examples, including the controls they change.
- **Dataset** covers pasted data, file import, transformations, network diagrams and downloaded predictions.
- **Agents** opens every Agentic AI step, then checks the topology switcher, the agent-loop stepper, the reference part, the quiz topic and phone-width layout.
- **Guide** asks from the home page, checks that every link in every guided path opens a real page, answers a check wrong then right, reloads to confirm saved progress, re-routes a question and builds concept paths from on-topic content only.
- **Basics** opens every Zero to Model step, then checks per-choice feedback, hints, both kinds of free-text grading, the review queue, the scaling comparison and phone-width layout.

`tests/agents.test.cjs` checks the Agentic AI arithmetic, links and dated facts, including every number in the lesson on checking AI-generated analysis. `tests/guide.test.cjs` checks the Guide me planner. CI (`.github/workflows/tests.yml`) runs the Node tests and all seven browser suites on every push. `tests/basics.test.cjs` recomputes every number the Zero to Model track quotes and checks it against the lesson text and the reference table.

## Check the published guide

The **Open Full Guide** button points to the site root. A server can return a successful status there even when the response is empty or a lesson file is out of date. After GitHub Pages finishes publishing, run `python3 tests/published.py` from the matching commit. It compares both home page URLs, the scripts, stylesheets and data files with the local copy. It only reads the site. Set `GUIDE_URL` to check a different deployment.

## Reproduce a result

Record the dataset, row count, seed, inputs, target and model settings. The same seed recreates the same simulated rows. To reuse `prior_avg`, finish all three SQL feature tasks on that exact dataset, size and seed. A different draw needs its own calculation.

For a numerical check, set **Fiber customers** to 320 rows with seed 42 in [Welch’s t-test](http://127.0.0.1:8000/#lab-welch). Choose revenue and leave the extra shift at zero. Group B should average about $14.78 less than group A, with a two-sided p-value near 0.0922.

For a network check, use **Prediction** in the dataset builder. Save `model_matrix.csv` and `predict.py` in the same directory and run `python3 predict.py`. The script reproduces the traced original row with the current weights. Temporary changes to the what-if form stay in the browser.

## Runtime details

- The guided SQL labs run a single read-only `SELECT` or `WITH` statement in `studio/query-worker.js`. The worker allows eight seconds and up to 2,500 result rows. Checks compare column positions, values and row order, rounding numbers to four decimal places.
- The practice workbench runs SQLite through `vendor/sql-asm.js`. Dates use text. For queries that use Snowflake’s `QUALIFY`, filter a window result in an outer query instead.
- The Python workbench downloads Pyodide from jsDelivr on first use. Internet access is needed for that download.
- The dataset builder learns transformations from training rows. It accepts up to 64 encoded inputs, 20 levels per category and 2–12 classes or one numeric outcome. Networks can have zero to four hidden layers.
- GitHub Pages stores progress in the current browser. Reloading clears imported records, pins, SQL drafts and fitted weights. A host that supplies the Claude integrations can also enable tutoring, interview feedback and account sync.

[Return to the project overview](README.md) · [Browse the lab directory](LABS.md)
