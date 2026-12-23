# Data Field Guide

[![Open Full Guide](assets/open-full-guide.svg)](https://twheeler1442.github.io/data-science-ref/)

Data Field Guide is a browser-based data science and machine learning platform. Run SQL and Python, compare models on the same validation data, or import a CSV and trace a prediction through a neural network. The [model map](https://twheeler1442.github.io/data-science-ref/#model-map) connects **79 methods** to worked examples and knowledge checks.

The **7 tracks** cover Zero to Model, SQL, Python, Excel, statistics, machine learning and agentic AI. They contain **132 lessons** with **814 steps**, including **73 auto-graded SQL exercises**. Practice with **36 labs**, **10 simulated datasets**, **8 case studies** and **6 visual ML experiments**. The visual experiments are counted separately from the labs.

GitHub Pages serves the app without an application server. The question planner uses rules to select a learning path. Claude tutoring, rubric-based grading and mock interviews are optional features available when a host provides the Claude integration.

[Ask a question](https://twheeler1442.github.io/data-science-ref/#guide) · [Start from zero](https://twheeler1442.github.io/data-science-ref/#lesson-b-data-basics) · [Choose a question](https://twheeler1442.github.io/data-science-ref/#start) · [Bring a spreadsheet](https://twheeler1442.github.io/data-science-ref/#build) · [Learn agentic AI](https://twheeler1442.github.io/data-science-ref/#agents) · [Find a lab](LABS.md) · [Browse the reference](https://twheeler1442.github.io/data-science-ref/#learn)

## [Interactive model map](https://twheeler1442.github.io/data-science-ref/#model-map)

Explore 79 methods across 17 branches. Start with the four learning families, then browse neural architectures and applications. Expand a family, select a method and answer its worked question. Each method has a shareable link, such as [Q-learning](https://twheeler1442.github.io/data-science-ref/#model-q). The map keeps your checks until you reload the page.

## Explore [Visual ML](https://twheeler1442.github.io/data-science-ref/#visual)

Six short experiments pair live charts with worked calculations. Try [the optimizer race](https://twheeler1442.github.io/data-science-ref/#visual-optimizers) at a learning rate of 2. Step through the updates and see why a moving weight can leave the loss unchanged. Each experiment includes a quick check, a related lesson and a practice lab. The controls and checks reset when you leave.

## Start from your own question

Type the question you actually have into **[Guide me](https://twheeler1442.github.io/data-science-ref/#guide)** (also on the home page): "Which customers will cancel in the next 90 days?", "Did the reminder email increase orders?", "Why did conversion drop last month?", "What is a p-value?". The guide turns it into the path a careful data scientist would follow, one step at a time.

| Your question is about | The path |
|---|---|
| Predicting a yes/no outcome | frame, one row per unit, quality, explore, an honest split, a baseline, leak-free features, candidate models, evaluation at the business cutoff, trying to break the result, an interval, one look at the test set, the decision, monitoring |
| Predicting a number or forecasting | the same discipline with error in real units, rolling-origin backtests and naive baselines |
| Whether a change worked | hypothesis and metric first, sample size, randomization check, the comparison with an interval, guarding against false wins |
| Why something changed | confirm the number, decompose by segment and mix, competing explanations, causal designs |
| Segments, anomalies, SQL, cleaning data, agents | their own paths |
| What a concept means | the best-matching reference, lab, lesson and case on the site, then explain it back |

Every step says what to do, why, and why not the obvious alternative, links the lessons and labs that teach it, and ends with a quick check. A missed check is explained and listed for review; progress is saved per question. The guide reads your question's own outcome, row and time window into the steps ("one row per customer", "will cancel within 90 days"), and you can re-route a question it misread. When Claude is available on the page, it adds a note applying each step to your exact question and names the biggest trap, and each step gets its own coach. The planner is plain rules (`guide-me.js`, `FG.GM.plan`), so it works offline and is tested: `tests/guide.test.cjs` checks how 18 sample questions are routed and that every step and check is complete, and `tests/guide-browser.cjs` checks that every linked page exists.

## Follow one delivery through a neural network

1. Open [Start with a question](https://twheeler1442.github.io/data-science-ref/#start). Choose **Delivery routes**, **Predict a yes or no outcome** and **Neural network**. Select **Walk me through it**.
2. Find `late` in the sample row. A 1 means the route took over two hours. The dispatcher needs an estimate before the van leaves, so the model can use planned miles and stops. The actual trip time would give away the answer.
3. Select **+ Add variable**, choose **Divide**, then **Add miles_per_stop to this lab**. The first van averages 30 ÷ 5 = 6 miles per stop. The second averages 30 ÷ 15 = 2. The lab repeats that calculation for every route.
4. Choose **Next** to see how the model puts distances and counts on a comparable scale. Try **2 × 4** for two hidden layers with four neurons each. Pick a neuron and follow the number it sends to the next layer.
5. Select **Train one epoch** to let the network learn from each training row once. In **Try my numbers**, enter 30 miles and 5 stops. Select **Use my numbers**, then repeat with 15 stops. Which prediction changed, and by how much?

The extra column might help, or the model might already get everything it needs from miles and stops. The [dataset builder](https://twheeler1442.github.io/data-science-ref/#build) lets you compare the same validation rows with and without a calculated input in **Evidence**.

## New to all of this? Start with Zero to Model

[Zero to Model](https://twheeler1442.github.io/data-science-ref/#lessons) is an 18-lesson track for someone with no background. It starts with what a row and a column are and ends with you training a small neural network by hand and deciding whether to trust it. Every step says what to do, why, and why not the obvious alternative.

| Module | What you work through |
|---|---|
| Describing data | Mean vs median on an income column with one millionaire, variance and standard deviation built step by step, skew, IQR, z-scores |
| Preparing features | Turning categories and blanks into numbers, why a constant column can't help, leakage, finding where a trend bends |
| Scaling | Nine scaling methods on the same five incomes, which models need scaling, and fitting the scaler on training rows only |
| A network by hand | Every number in a forward pass, backward pass and weight update for one student, then 2,000 epochs of training |
| Judging a model | What the known answers are for, the confusion matrix, overfitting as a gap, precision vs recall by job |
| Capstone | Predicting college athletes: target, snapshot, relative age, the race decision, metrics and model order |

Wrong multiple-choice answers explain why that choice is wrong, and number questions give a hint after each miss. Each module ends with an "explain it in your own words" question. When a host supplies the Claude integration, Claude grades your answer against a checklist and asks a follow-up question. Anywhere else, you check your answer against the checklist yourself. Questions you miss come back in [Practice](https://twheeler1442.github.io/data-science-ref/#review-missed) the next day.

## Agentic AI

[Part VI of the reference](https://twheeler1442.github.io/data-science-ref/#agents) and a 13-lesson track cover agents from the first tool call to a swarm:

| Topic | What it covers |
|---|---|
| What an agent is | Workflows vs agents, the parts of every agent, the agent loop, why errors compound |
| Patterns and types | Prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer; agents by job, autonomy and trigger |
| Tools and standards | Tool design, MCP, A2A, Agent Skills and AGENTS.md, and how they fit together |
| Memory and context | Compaction, notes, subagents, checkpoints and durable state |
| Multi-agent systems | Supervisor, hierarchical, swarm, pipeline, fan-out and group chat designs, and how to build a swarm step by step |
| Frameworks and hosting | Claude Agent SDK, OpenAI Agents SDK, Google ADK, LangGraph, CrewAI, Microsoft Agent Framework; your own containers vs managed platforms |
| Checking AI-generated analysis | Verify generated SQL, challenge unsupported conclusions and reproduce calculations before using a result. |
| Building, testing, securing | A ten-step setup with a minimal agent loop, pass@k vs pass^k, trajectory checks, tracing, the OWASP agentic risks and least agency |

Product names, versions and prices were checked in December 2026 and are dated in the guide, because agent tooling changes every few months.

## Choose a starting point

| What you want to figure out | Where to begin |
|---|---|
| Why did my total double after a join? | [Join visualizer](https://twheeler1442.github.io/data-science-ref/#lab-joins) lets you add a second ticket to a customer and see where the bill appears twice. |
| Is an unusual value far from the average? | [Variance and z-scores](https://twheeler1442.github.io/data-science-ref/#lab-variance) shows how one row contributes to the spread of a whole column. |
| Did a promotion affect sales? | [Welch’s t-test](https://twheeler1442.github.io/data-science-ref/#lab-welch) compares the average in two groups. Move the decision cutoff and check whether the p-value moves too. |
| How does a raw number become an input? | [Normalization](https://twheeler1442.github.io/data-science-ref/#scale) works through the minimum, maximum, mean and standard deviation behind a single value. |
| Which model deserves another look? | [Model comparison](https://twheeler1442.github.io/data-science-ref/#lab-validation) gives four candidates the same practice rows and rotates which rows they have to predict. |
| Can I explain a decision to someone else? | [Case studies](https://twheeler1442.github.io/data-science-ref/#cases) put you in charge of decisions such as how to prioritize 300 customer calls. |

[![The two groups in the Welch lab and the shaded tails used to read the p-value](screenshots/desktop-welch.webp)](https://twheeler1442.github.io/data-science-ref/#lab-welch)

## Try your own spreadsheet

Open [From dataset to model](https://twheeler1442.github.io/data-science-ref/#build). Select **Open CSV** or expand **Type or paste rows from Excel, Sheets or CSV**. Include column names in the first row. You can also select **Fill with example rows** and edit a few cells before you import them.

In **Question**, choose the column that holds the answer. In **Inputs**, imported columns start switched off. Give each column a role based on what you would know at prediction time.

| If a column contains… | Choose… | What the model receives |
|---|---|---|
| A measurement such as hours studied | **Known · use number** | A number for each student |
| A label such as morning or evening class | **Known · use category** | A separate yes or no input for each class time seen during training |
| A date used to calculate elapsed days | **Known · formula only** | The result you create in **Formulas** |
| An ID or a result recorded afterward | **Identifier** or **Recorded too late** | No input from that column |

Use a de-identified sample with at least four labeled rows, up to 3,000 rows, 60 columns and 1 MB. A handful of rows is enough to check your arithmetic. You need more examples to judge whether a model will work on new data. Imported rows stay in the current tab and clear on reload.

## Keep practicing

- [Lessons](https://twheeler1442.github.io/data-science-ref/#lessons) break a topic into short questions. Try predicting the next result before revealing it.
- [SQL workbench](https://twheeler1442.github.io/data-science-ref/#workbench-sql) checks query results against sample tables. The [Python workbench](https://twheeler1442.github.io/data-science-ref/#workbench-python) lets you tackle similar problems with pandas.
- [Practice](https://twheeler1442.github.io/data-science-ref/#practice) brings missed questions back for review. [Interview prep](https://twheeler1442.github.io/data-science-ref/#interview) gives you follow-up questions and space to draft your own stories.

For a different problem each time you visit, use the [lab directory](LABS.md). To run the site locally, check the calculations or contribute a lesson, see the [development guide](DEVELOPMENT.md).

## License

The guide’s code and content use the [MIT license](LICENSE). The bundled SQLite engine comes from [sql.js](https://github.com/sql-js/sql.js) under its own MIT license.
