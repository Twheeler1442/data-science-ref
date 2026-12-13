{
  const F = window.FG,
    L = F.studio,
    { esc, $ } = F;
  const prompts = {
    fiber: [
      "Which accounts will cancel within 90 days?",
      "How much revenue will each account bring in next quarter?",
      "Did a loyalty credit change cancellations?",
      "Did the credit change average revenue?",
    ],
    hockey: [
      "Which team will win?",
      "How many goals will the team score?",
      "Did an aggressive forecheck change the win rate?",
      "Did the forecheck change average goals scored?",
    ],
    retail: [
      "Which shoppers will buy?",
      "How much will a shopper spend in 30 days?",
      "Did a reminder change the order rate?",
      "Did a reminder change average spending?",
    ],
    homes: [
      "Which homes will sell within 30 days?",
      "What price will a home sell for?",
      "Did staging change the quick-sale rate?",
      "Did staging change average sale price?",
    ],
    students: [
      "Who will pass the exam?",
      "What score will a student get?",
      "Did a review packet change the pass rate?",
      "Did the packet change average scores?",
    ],
    ads: [
      "Which campaigns will hit the order goal?",
      "How many orders will an ad campaign get?",
      "Did the new design change the share hitting the goal?",
      "Did the new design change average orders?",
    ],
    routes: [
      "Which routes will take over two hours?",
      "How many minutes will a route take?",
      "Did the new planner change the late rate?",
      "Did the planner change average trip time?",
    ],
    machines: [
      "Which machines will lose at least 25 minutes?",
      "How long will a machine be idle?",
      "Did an inspection change the long-stop rate?",
      "Did an inspection change average downtime?",
    ],
    cafes: [
      "Which shops will make at least $1,000 today?",
      "How much will a shop sell today?",
      "Did a pastry promotion change the busy-day rate?",
      "Did the promotion change average sales?",
    ],
    racing: [
      "Which runs will finish in under 92 seconds?",
      "How fast will the qualifying lap be?",
      "Did the tire strategy change the fast-lap rate?",
      "Did the strategy change average lap times?",
    ],
  };
  const reasons = {
    "network-builder": [
      "Neural network",
      "Try this when the answer may depend on clues working together. The first hidden layer mixes inputs. Later layers mix those patterns. Compare it with a simple model because extra layers can also learn coincidences.",
    ],
    "neuron-step": [
      "One neuron",
      "Start with one calculation to see exactly how a mistake changes a weight. This is a small binary classifier.",
    ],
    "logistic-fit": [
      "Logistic regression",
      "Start here for a yes or no question. It turns a weighted score into an estimated chance. Use it as a simple comparison before adding hidden layers.",
    ],
    ridge: [
      "Linear regression",
      "Start here for an amount. It adds a contribution from each input. Ridge limits very large weights when two columns carry similar information.",
    ],
    forest: [
      "Decision tree or forest",
      "Use if one question changes which question matters next. A tree learns cutoffs you can read as rules. A forest averages many trees to reduce the impact of one unusual sample.",
    ],
    neighbors: [
      "Nearest neighbors",
      "Use when similar past cases should have similar answers. It compares distances, so scale the inputs first. Many irrelevant columns can hide good matches.",
    ],
    validation: [
      "Compare four models",
      "Use when you are unsure which pattern fits. Give the models the same examples, hide a different group each round and compare their average errors.",
    ],
    segments: [
      "K-means clustering",
      "Use when there is no answer column. Measurements define what counts as similar. You choose how many groups to try and check whether the groups make practical sense.",
    ],
    rates: [
      "Compare event rates",
      "Count how many events occurred out of everyone in each randomly assigned group. Comparing rates handles unequal group sizes.",
    ],
    welch: [
      "Compare averages",
      "Use Welch’s test for an amount measured in two independent groups. It compares the gap with the random variation expected even if the underlying averages match.",
    ],
    permutation: [
      "Shuffle group labels",
      "Try the experiment again under a no-effect assumption. Count how often shuffled groups have a gap this large in either direction.",
    ],
    anova: [
      "Compare several groups",
      "Compare differences among group averages with variation inside each group. The result alone cannot tell you which group pairs differ or why.",
    ],
    variance: [
      "Measure spread",
      "Find the center and measure how far individual rows sit from it. This is the starting point for understanding standardization.",
    ],
    association: [
      "Compare two columns",
      "Look at measurements in pairs to see whether they rise or fall together. A relationship does not establish that changing one causes the other to change.",
    ],
    sampling: [
      "Draw samples",
      "Take smaller groups from a simulated population to see how sample size changes the stability of the average.",
    ],
    "bootstrap-ci": [
      "Estimate a range",
      "Use repeated draws from your sample to estimate how much a calculated average or median could vary.",
    ],
    power: [
      "Plan an experiment",
      "Set the smallest change worth detecting. Work out how many observations you would need to have a good chance of detecting it.",
    ],
    "sql-features": [
      "Build a variable in SQL",
      "Use this when the fact you need lives in a separate history table. Calculate it for each ID, then bring the result back to the original rows.",
    ],
    "sql-filter": [
      "Select rows",
      "Pick the columns and the records you need. Filtering keeps the observations that meet a condition.",
    ],
    "sql-join-audit": [
      "Check a join",
      "Count matches and restore one row per ID before repeated rows distort the answer.",
    ],
    "sql-summary": [
      "Summarize a table",
      "Combine rows by a shared label to calculate one count or average for each group.",
    ],
    "sql-rank": ["Rank within groups", "Give each row a position without collapsing the original rows."],
  };
  L.reasons = reasons;
  L.prompts = prompts;
  const goals = (key) => [
    ...prompts[key],
    "Which rows are similar, without an answer to predict?",
    "Do two measurements move together?",
    "How much do the values vary?",
    "Do the three group averages differ?",
    "How many observations should I collect?",
    "How do I get an input from raw records?",
  ];
  const paths = [
    ["network-builder", "logistic-fit", "forest", "neighbors", "neuron-step", "validation"],
    ["ridge", "network-builder", "forest", "neighbors", "validation"],
    ["rates", "permutation"],
    ["welch", "permutation"],
    ["segments"],
    ["association"],
    ["variance", "sampling", "bootstrap-ci"],
    ["anova"],
    ["power"],
    ["sql-features", "sql-filter", "sql-summary", "sql-join-audit", "sql-rank"],
  ];
  const tasks = [
    "Predict a yes or no outcome",
    "Estimate an amount",
    "Test a change in event rates",
    "Test a change in averages",
    "Find similar rows",
    "Look for a relationship",
    "Measure spread",
    "Compare three groups",
    "Plan a sample size",
    "Create an input with SQL",
  ];
  const pick = (label, id, options, value) =>
    `<label class="teach-field"><span>${esc(label)}</span><select id="${id}">${L.options(options, value)}</select></label>`;
  F.routes.start = (view) => {
    let key = F.S().cohort?.key ?? "fiber";
    let task = 0,
      method = paths[task][0];
    if (!Object.hasOwn(L.datasets, key)) key = "fiber";
    function show(focus) {
      const d = L.datasets[key],
        binary = task === 0 || task === 2;
      const target = binary ? d.label : d.amount,
        warning = task === 2 || task === 3;
      const decision = warning
        ? `Use the random assignment column <b>variant</b> to separate group A (0) and group B (1). Compare <b>${esc(target)}</b> after assignment. A prediction by itself cannot tell you whether the treatment helped. These simulated results only apply to this exercise.`
        : task < 2
          ? `Use <b>${esc(target)}</b> as the answer. ${binary ? `1 means yes (${esc(d.event.toLowerCase())}), 0 means no.` : `Record ${esc(d.value.toLowerCase())} for each row.`}`
          : task === 4
            ? "No answer column is required. Compare rows using measurements you choose."
            : ({
                5: "Pair two measurements from each row. See whether larger values in one column tend to go with larger or smaller values in the other.",
                6: "Pick one column. Study how its values differ, how sample averages move or how precisely you can estimate its center.",
                7: "Compare the averages for " + d.groups.map(esc).join(", ") + ". A difference between these groups alone cannot tell you what caused it.",
                8: "Choose the smallest improvement worth detecting. The more your measurements vary, the more rows you may need to see it.",
                9: "Use observations for one row per ID and events for earlier records. Decide what the finished table should contain before writing a query."
              })[task];
      const example = L.lessonRecipes[key][0],
        exampleKeys = [...example.keys, ...(warning ? ["variant"] : []), ...(task < 4 ? [target] : [])];
      view.innerHTML = `<div class="wrap learn-start">
      <div class="exp-kicker">Data Field Guide / Start here</div>
      <h1>What do you want to find out?</h1>
      <p>Pick a practice table and a goal. You’ll see which methods fit and why.</p>
      <section class="question-guide"><div class="question-body">
      ${pick(
        "1. Choose a dataset",
        "start-data",
        Object.entries(L.datasets).map(([k, s]) => [k, s.name]),
        key,
      )}
      ${pick(
        "2. Pick the question",
        "start-task",
        tasks.map((q, i) => [i, q]),
        task,
      )}
      <p class="teach-explain"><b class="teach-question">${esc(goals(key)[task])}</b>${decision}</p>
      ${pick(
        "3. Choose a method",
        "start-method",
        paths[task].map((x) => [x, reasons[x][0]]),
        method,
      )}
      <div class="teach-actions"><button class="btn pri" id="start-open">Walk me through it →</button><a href="#build">Use my own CSV</a></div>
      <p><b>Why this method?</b> ${esc(reasons[method][1])}</p>
      </div></section>
      <section class="question-guide"><div class="question-body"><h2>How to read the data</h2>
      <p>Think of a spreadsheet. One row describes one ${esc(d.unit)}. A column is one fact, called a variable. An input is a fact you let the model use. A target is the answer you use to check its guess.</p>
      ${F.tableMini(
        ["Row", ...exampleKeys.map((k) => (k === target ? k + " · answer" : k))],
        L.generate({ key, n: 3, seed: 42 }).rows.map((r) => [r.id, ...exampleKeys.map((k) => r[k])]),
      )}
      <p>For example, <b>${esc(example.keys[0])}</b> means ${esc(d.vars[example.keys[0]].toLowerCase())}. ${esc(example.why)}</p>
      <p class="teach-math">${esc(example.check)}</p>
      ${task < 2 ? "<p><b>How learning works</b> · Train on examples with known answers. Use different rows to compare ideas. Save a final group for one last test.</p>" : warning ? `<p><b>State your claim first.</b> Suppose ${esc(d.treatment)} makes no difference to ${esc(target)}. Compare the groups and ask how surprising the observed gap would be under that assumption. Also check how large it is. A small effect may have little practical value.</p>` : ""}
      <div class="teach-actions"><a href="#scale">Learn normalization</a><a href="#labs">All 36 labs</a></div>
      </div></section></div>`;
      $("#start-data", view).onchange = (e) => {
        key = e.target.value;
        show("start-data");
      };
      $("#start-task", view).onchange = (e) => {
        task = +e.target.value;
        method = paths[task][0];
        show("start-task");
      };
      $("#start-method", view).onchange = (e) => {
        method = e.target.value;
        show("start-method");
      };
      $("#start-open", view).onclick = () => {
        const cohort = { key, n: 320, seed: 42 };
        F.S().cohort = cohort;
        F.save();
        // The flexible builder supports continuous outputs. The illustrated
        // classifier in the lab catalog is intentionally binary.
        if (method === "network-builder" && task === 1) {
          L.openBuild = { cohort, target };
          location.hash = "build";
        } else {
          L.plan = { method, target, task, question: goals(key)[task], key };
          location.hash = "lab-" + method;
        }
      };
      if (focus) $("#" + focus, view).focus({ preventScroll: true });
    }
    show();
  };
}
