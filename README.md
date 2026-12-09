# Data Field Guide

An interactive learning site for SQL, Python, Excel, statistics and machine learning, from first SELECT to
transformers. Everything runs in the browser: a real SQLite database for the SQL exercises, pandas through Pyodide
for the Python exercises, and live canvas visuals for the labs. No build step and no server code.

![Home](screenshots/desktop-home.webp)

## What is in it

| Section | Contents |
|---|---|
| **Guided lessons** | 101 step-by-step visual lessons, each ending in something to predict, compute or build: SQL 29, Python 16, Excel 13, Statistics 16, Machine learning 27, tagged beginner to expert |
| **Reference** | 68 sections across keyboard shortcuts, SQL, Python, Excel and machine learning, with full-text search (press `/`) |
| **Labs** | 14 hands-on simulations: SQL execution order, join fan-out, NULL logic, window functions, Excel `$` anchoring, XLOOKUP match modes, overfitting and regularization, gradient descent, thresholds and ROC, k-means, decision trees, k-nearest neighbors, gradient boosting, training a neural network |
| **Case studies** | 8 end-to-end business problems with their own data tables: churn early warning, install date quoting, weekly connects forecast, customer usage segments, network latency alerts, retention offer experiment, support ticket routing, fraudulent sign-ups |
| **Practice** | SQL workbench (14 core exercises + 12 interview problems, auto-checked against the expected result), Python workbench (14 pandas exercises), a 109-question quiz bank and spaced-repetition flashcards |
| **Interview prep** | 60 questions across rounds and levels with model answers, a STAR story builder for behavioral rounds |
| **Progress** | Lessons, sections, exercises and streaks, saved in your browser |

| | |
|---|---|
| ![Learn](screenshots/desktop-learn.webp) | ![Neural network lab](screenshots/desktop-lab-neural-net.webp) |
| ![SQL workbench](screenshots/desktop-workbench-sql.webp) | ![Case studies](screenshots/desktop-cases.webp) |

It is built for phones too: the top tabs become a bottom bar and every lesson, lab and workbench reflows.

<img src="screenshots/mobile-home.webp" width="260" alt="Mobile home">

## Run it

From a clone:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

To host it, turn on GitHub Pages for this repository (Settings, Pages, deploy from the `main` branch, root folder).
The repo is already set up for it, including the `.nojekyll` file.

It has to be served over HTTP (not opened as a file) because the lessons load `data/content.json` and the SQL engine
with `fetch`.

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
app.css               all styling (desktop and mobile)
app.js                router, state, search, home, reference reader, progress
engine.js             lesson player: steps, visuals, predict / compute / fill / SQL step types
lessons*.js           the 101 guided lessons, one file per track (SQL split across four)
labs.js               the 14 interactive labs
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

## License

MIT for the guide's code and content. `vendor/sql-asm.js` is [sql.js](https://github.com/sql-js/sql.js) under its
own MIT license.
