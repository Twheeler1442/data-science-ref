{
  const F = window.FG,
    L = F.studio,
    { esc, $ } = F,
    { fmt: f, pct } = L;
  function page(short, title, why, jump, body, after) {
    return { short, title, why, jump, body, after };
  }
  // A small input → operation → result lesson uses the live lab and its
  // existing examples. A learner can always jump straight to the full math.
  function exercise(ui, short, title, why, index, read, choices) {
    return page(
      short,
      title,
      why,
      index,
      () => ui.examples(index, choices) + ui.live(index) + ui.explain(read),
      read,
    );
  }
  function quiz(ui, question, choices) {
    const selected = choices[ui.state.choice];
    return `<p><b>${esc(question)}</b></p>${ui.strip(...choices.map(([s], i) => ui.button("choice:" + i, s, i === ui.state.choice)))}${selected ? ui.explain(esc(selected[1])) : ""}`;
  }
  function variableStep(c, ui) {
    return {
      ...page(
        "Add a variable",
        c.s.features ? "Give the model a new clue" : "Calculate a new column",
        `A variable is one fact recorded for each ${c.d.unit}. Pick an existing column, or turn earlier measurements into a new one. Try the calculation below.`,
        c.s.features && c.lab.id !== "segments" ? 1 : 0,
        ui.variables,
      ),
      variables: true,
    };
  }
  const first = (c, ui) => {
    const { s, d, lab } = c;
    const row = ui.row(),
      y = s.target || s.v || d.label,
      feature = d.features.find((x) => x !== y);
    const isSegment = lab.id === "segments",
      later = y === d.label || y === d.amount;
    return page(
      "Read a row",
      isSegment
        ? "Which rows look alike?"
        : later
          ? L.prompts[d.key][y === d.label ? 0 : 1]
          : `Can we estimate ${y} from the other measurements?`,
      `This is a simulated spreadsheet. Each row is one ${d.unit}. Each column is one fact. ${isSegment ? "We will group similar rows without giving the model an answer." : `The answer column, **${y}**, is the value we want to estimate. Cover it with your hand. What can you still use?`}`,
      0,
      () =>
        ui.strip(
          ui.button("variables", "+ Add variable", true),
          ui.button("custom:data", "View the source rows ↓"),
          c.run || c.design || c.result?.scenario ? ui.button("predict", "Try my numbers →") : "",
        ) +
        `<div class="teach-values"><div><small>Row ID</small><strong>${row.id}</strong></div><div><small>${feature} · input</small><strong>${row[feature]}</strong></div><div><small>${y} · ${isSegment ? "set aside" : "answer"}</small><strong>${row[y]}</strong></div></div>` +
        `<p><b>${feature}</b> · ${esc(d.fields[feature])}. ${esc(ui.source(feature))}</p><p><b>${y}</b> · ${esc(d.fields[y])}. ${esc(ui.source(y))}</p>` +
        quiz(ui, `Which field would you use as a clue?`, [
          ["id", "An ID helps find a row. Two neighboring IDs can describe completely different examples."],
          [feature, `Yes. ${L.inputReasons[feature]} The column has a value before the outcome is known.`],
          [
            y,
            isSegment
              ? "Save this for describing the groups after fitting. Giving it to the model would change what similar means."
              : "That would give away the answer. Keep it separate so you can check the prediction later.",
          ],
        ]),
    );
  };
  function scaling(c, ui) {
    const { s, d, lab } = c;
    const a = c.run?.a ?? c.design ?? c.result?.scenario;
    const row = ui.row(),
      k = s.features.includes(ui.state.scaleKey) ? ui.state.scaleKey : s.features.at(-1);
    const train = a?.train ?? (lab.id === "segments" ? d.rows : L.split(d, s).train.map((i) => d.rows[i]));
    const numbers = train.map((r) => r[k]),
      mean = L.mean(numbers),
      sd = Math.sqrt(L.ss(numbers, mean) / numbers.length);
    const lo = Math.min(...numbers),
      hi = Math.max(...numbers),
      x = row[k];
    const mode = ui.state.norm ?? "standard";
    const scaled = mode === "raw" ? x : mode === "standard" ? (x - mean) / (sd || 1) : (x - lo) / (hi - lo || 1);
    const rule =
      mode === "raw"
        ? `Keep ${f(x, 5)} in its original units.`
        : mode === "standard"
          ? `(${f(x, 5)} − ${f(mean, 5)}) ÷ ${f(sd || 1, 5)} = ${f(scaled, 5)}`
          : `(${f(x, 5)} − ${f(lo, 5)}) ÷ (${f(hi, 5)} − ${f(lo, 5)}) = ${f(scaled, 5)}`;
    const desc =
      mode === "raw"
        ? "Use original units when you want a readable threshold, such as a bill over $70. A tree can split directly on it."
        : mode === "standard"
          ? `The mean is the average. Standard deviation describes a typical spread around it. Subtract the average and divide by that spread. Zero is average. This value is ${f(Math.abs(scaled), 3)} standard deviations ${scaled < 0 ? "below" : scaled > 0 ? "above" : "from"} average.`
          : "Subtract the smallest training value and divide by the distance from smallest to largest. Zero means the training minimum and one the maximum. A future value can go outside this range.";
    const actual =
      lab.id === "validation"
        ? "Each validation fold learns its own scale. This preview uses the development rows."
        : lab.id === "forest" || s.scale === false
          ? "This model uses the raw values."
          : "This model uses standardized values.";
    return page(
      "Scale the inputs",
      "Why change a perfectly good number?",
      "Imagine measuring a distance in miles and then in feet. The trip is identical, but a model comparing distances could give that column 5,280 times the influence. Scaling puts measurements on comparable terms.",
      lab.id === "network-builder" || ["ridge", "logistic-fit", "neighbors"].includes(lab.id)
        ? 3
        : lab.id === "segments"
          ? 1
          : 2,
      () =>
        ui.strip(
          ui.select("Column from this model", "scaleKey", s.features, k),
          ui.select(
            "Compare scales",
            "norm",
            [
              ["raw", "Raw measurement"],
              ["minmax", "Normalize to 0–1"],
              ["standard", "Standardize around 0"],
            ],
            mode,
          ),
        ) +
        ui.calc(
          `Row ${row.id} · ${k} = ${f(x, 5)}\n${sd === 0 && mode !== "raw" ? "Every fitting value is identical. Use a divisor of 1 to avoid dividing by zero." : rule}`,
        ) +
        ui.explain(
          sd === 0 && mode !== "raw" ? "A constant training column supplies no differences to learn from." : desc,
        ) +
        `<details><summary>Where did the numbers in this formula come from?</summary>
        <p>${lab.id === "segments" ? "Use all rows for this description." : "Use training rows only. Including future or evaluation rows would give the model a preview of data supposed to be new."} Keep these settings when a new row arrives.</p>
        ${ui.calc(`${numbers.length} values · smallest ${f(lo, 5)} · largest ${f(hi, 5)}\nAverage = ${f(L.sum(numbers), 4)} ÷ ${numbers.length} ≈ ${f(mean, 5)}\nFirst gap squared = (${f(numbers[0], 5)} − ${f(mean, 5)})² ≈ ${f((numbers[0] - mean) ** 2, 5)}\nVariance = ${f(L.ss(numbers, mean), 5)} ÷ ${numbers.length} ≈ ${f(sd ** 2, 6)}\nStandard deviation = √variance ≈ ${f(sd, 5)}`)}
        <p>Square every gap from the average, add them, then divide by the count. Here we describe the training values themselves. Taking the square root brings the spread back to the column’s original units.</p></details>` +
        `<small>${actual} The selector previews the other calculations. To train with a different scale, open <a href="#build">your dataset</a> and choose Matrix.</small>`,
    );
  }
  function networkPages(c, ui) {
    const { s, d, run } = c,
      { net, a, sizes } = run,
      i = s.row - 1,
      x = a.Z[i],
      values = net.forward(x),
      p = values.at(-1)[0];
    const focus = s.features.includes(ui.state.scaleKey) ? ui.state.scaleKey : s.features.at(-1);
    const chosen = (l) => Math.min(+ui.state["unit" + l] || 0, s.width - 1);
    const plan = [
      page(
        "Choose layers",
        "Why would you add a layer?",
        "An input is a fact you give the model. A neuron is a small calculation. A layer is a group of these calculations working side by side. Start small so you can follow the numbers.",
        4,
        () =>
          ui.examples(4) +
          ui.calc(`${s.features.length} inputs → ${sizes.slice(1, -1).join(" → ")} hidden units → 1 probability`) +
          ui.explain(
            `In the buttons, 2 × 4 means two layers of four neurons. You chose ${s.depth} hidden ${s.depth === 1 ? "layer" : "layers"} with ${s.width} calculations each. Each one can pick up a different pattern. More can help with complex patterns or memorize accidents in the training data. Changing this restarts learning.`,
          ) +
          `<p><b>What does the model learn?</b> Each of the ${s.width} first-layer neurons gets ${s.features.length} weights and one bias. That is ${s.width} × (${s.features.length} + 1) = ${s.width * (s.features.length + 1)} adjustable numbers in this layer alone. They are called parameters.</p>
      <details><summary>Count the weights and biases in every layer</summary>${ui.live(5)}</details>
      <p><b>Choose what a neuron sends onward</b> · This rule, called an activation, lets a network learn a relationship that bends. Try ReLU to block negative totals or tanh to keep their sign. Changing this also restarts training.</p>` +
          ui.examples(7) +
          ui.live(7),
      ),
    ];
    for (let l = 0; l < s.depth; l++) {
      const u = chosen(l),
        unit = net.layers[l][u],
        products = values[l].map((v, j) => v * unit.w[j]),
        bias = unit.w.at(-1),
        z = L.sum(products) + bias;
      const act =
        s.activation === "relu"
          ? "ReLU sends a negative total to zero and keeps a positive one."
          : s.activation === "tanh"
            ? "Tanh squeezes the total between −1 and 1. A negative signal can be passed on."
            : "Sigmoid squeezes the total between 0 and 1. Here it acts like a dimmer.";
      const first = l === 0;
      const incoming = values[l].map((v, j) => [
        first ? s.features[j] : `Unit ${j + 1}`,
        f(v, 4),
        f(unit.w[j], 4),
        f(products[j], 4),
      ]);
      const j = first ? s.features.indexOf(focus) : chosen(l - 1),
        piece = incoming[j];
      const from = first
        ? `On row ${a.test[i].id}, ${focus} starts at ${f(a.test[i][focus], 5)}. The network uses its standardized value, ${piece[1]}. It sends that same value to all ${s.width} neurons, each with its own weight.`
        : `Neuron ${j + 1} in hidden layer ${l} sent ${piece[1]}. Here is what neuron ${u + 1} does with it.`;
      plan.push(
        page(
          "Hidden " + (l + 1),
          `Hidden layer ${l + 1} · ${first ? "mix the inputs" : "combine earlier patterns"}`,
          first
            ? "Each neuron takes every input, multiplies it by a weight, adds those pieces, then adds a starting adjustment called a bias. Each weight sets the strength and direction of one connection. At the start we pick small random weights so neurons can learn different things."
            : `The original row has already been converted to ${values[l].length} signals. This layer combines signals from hidden layer ${l}. It can learn a pattern that depends on several earlier patterns happening together.`,
          6,
          () =>
            ui.select(
              `Inspect a neuron in layer ${l + 1}`,
              "unit" + l,
              net.layers[l].map((_, j) => [j, "Neuron " + (j + 1)]),
              u,
            ) +
            `<p>${esc(from)}</p>` +
            ui.calc(
              `${piece[0]} · ${piece[1]} × ${piece[2]} ≈ ${piece[3]}\nOther inputs together ≈ ${f(L.sum(products) - products[j], 4)}\nAll pieces ${f(L.sum(products), 4)} + bias (${f(bias, 4)}) ≈ ${f(z, 4)}\n${s.activation}(${f(z, 4)}) ≈ ${f(values[l + 1][u], 4)}`,
            ) +
            ui.explain(
              `${act} This rule is called the activation. Its result, ${f(values[l + 1][u], 4)}, goes to every neuron in the next layer.`,
            ) +
            `<details><summary>See every multiplication</summary>${F.tableMini(["From", "Value", "Weight", "Piece"], incoming)}</details>` +
            ui.calc(
              `All ${s.width} signals leaving layer ${l + 1}\n[${values[l + 1].map((v) => f(v, 3)).join(", ")}]`,
            ),
        ),
      );
    }
    const last = chosen(s.depth - 1),
      final = net.layers.at(-1)[0].w,
      terms = values.at(-2).map((v, k) => v * final[k]),
      score = L.sum(terms) + final.at(-1);
    plan.push(
      page(
        "Get a prediction",
        "How do signals become one answer?",
        `The last neuron combines those ${terms.length} signals into a score. Sigmoid turns that score into a number between 0 and 1, which we read as the model’s estimated chance of **${d.label} = 1**.`,
        8,
        () =>
          ui.calc(
            `From neuron ${last + 1} · ${f(values.at(-2)[last], 4)} × ${f(final[last], 4)} ≈ ${f(terms[last], 4)}\nAll ${terms.length} pieces ≈ ${f(L.sum(terms), 4)} + bias (${f(final.at(-1), 4)}) ≈ ${f(score, 4)}\nSigmoid → ${pct(p, 2)}\nActual answer on row ${a.test[i].id} · ${a.actual[i]}`,
          ) +
          `<details><summary>See every contribution to the final score</summary>${F.tableMini(
            ["Neuron", "Signal", "Weight", "Piece"],
            terms.map((term, j) => [j + 1, f(values.at(-2)[j], 4), f(final[j], 4), f(term, 4)]),
          )}</details>` +
          ui.explain(
            `${d.event} is coded 1. ${run.history.length === 1 ? "These are random starting weights. The next step teaches them using training examples." : "Compare the chance before and after training. One row can be wrong even when overall performance improves."}`,
          ) +
          ui.examples(8),
      ),
    );
    plan.push(
      page(
        "Train it",
        "What actually learns?",
        "A prediction is compared with the known answer. The network works backward to measure how each weight contributed to the error. It adjusts those weights a little. One trip through all training rows is an epoch.",
        14,
        () =>
          ui.strip(
            !c.final && run.history.length <= 200
              ? ui.button('use:[data-action="step"]:click', "Train one epoch", true)
              : "",
            ui.button('use:[data-action="reset-net"]:click', "Reset weights"),
          ) +
          ui.calc(
            `Epoch ${run.history.length - 1} · row ${a.test[i].id} now ${pct(p, 2)}\nValidation loss ${f(run.history[0].valid, 4)} → ${f(run.history.at(-1).valid, 4)}`,
          ) +
          ui.explain(
            "Validation rows are examples the network never uses for updates. Loss measures the cost of wrong predictions. Low loss means the model gave more probability to the right answers overall. If training improves while validation gets worse, try fewer layers or stop earlier.",
          ) +
          `<p><b>Watch one connection change</b> · ${esc(s.features[0])} into the first neuron. The model adjusts weights after each small group of ${s.batch} training rows, called a batch. The last group may be smaller.</p>` +
          ui.live(14) +
          `<details><summary>Why these training settings?</summary>
        <p>Try just one change and train again. Each choice resets the starting weights so you can compare the same number of epochs.</p>
        <p><b>Update rule</b> · The optimizer decides how to move. SGD uses the current group’s average slope. Adam also uses previous slopes to adapt each connection’s step size.</p>${ui.examples(10)}
        <p><b>Learning rate</b> · Start at 0.01. Try 0.001 if the loss jumps. A large step can skip over a useful setting. A tiny step may need more epochs.</p>${ui.examples(11)}${ui.live(11)}
        <p><b>Batch size</b> · Small groups let the model adjust more often. Larger groups smooth out unusual examples.</p>${ui.examples(12)}${ui.live(12)}
        <p><b>Weight penalty</b> · Add a small cost for large weights if the model fits the training examples too closely. Too much can erase useful patterns.</p>${ui.examples(13)}${ui.live(13)}</details>`,
      ),
    );
    return plan;
  }
  function model(c, ui) {
    const id = c.lab.id,
      ex = (...a) => exercise(ui, ...a);
    const pages = [first(c, ui), variableStep(c, ui), scaling(c, ui)];
    pages[0].act = (k, n, api) => {
      if (k === "data") {
        const sel = '[data-action="preview"]';
        api.show(sel);
        if ($(sel, c.root).getAttribute("aria-expanded") === "false") api.apply(sel, null);
      }
    };
    const plans = {
      ridge: () => [
        ex(
          "Fit a line",
          "How much does one input add?",
          "The model learns a multiplier for each input. Multiply each number by its multiplier, add those pieces, then add a starting amount. Pick a row to see its total.",
          6,
          "The gap between the recorded and predicted amount is the error for that row. A negative gap means the model guessed too high.",
        ),
        ex(
          "Compare",
          "Why shrink the multipliers?",
          "Large multipliers can react too strongly to unusual rows. Add a small penalty and compare errors. Try Off, then 0.1.",
          5,
          "RMSE summarizes the size of misses in the units of the answer. Compare with a simple average and validate on fresh rows.",
        ),
      ],
      "logistic-fit": () => [
        ex(
          "Find the chance",
          "How does a yes or no model work?",
          "The model multiplies each clue by a learned weight, adds the pieces and converts the total to a chance. Pick a row. A score of zero means a 50% chance.",
          6,
          "A higher score gives a higher estimated chance of the event. A probability of 0.7 means 70%.",
        ),
        ex(
          "Choose a cutoff",
          "When do you act?",
          "A cutoff converts a chance into a decision. Try 0.25 and 0.75. A case at 60% passes the first and fails the second.",
          7,
          "A low cutoff catches more cases and can generate more false alarms. Decide which mistake matters most.",
        ),
      ],
      forest: () => [
        ex(
          "Split rows",
          "Which question comes first?",
          "A tree asks a yes or no question about one variable at a time. Try one shallow tree. It chooses a cutoff that makes each side more alike.",
          3,
          "The left side contains values at or below the cutoff. Add both counts to check that every training example went somewhere.",
        ),
        ex(
          "Choose limits",
          "How big should a tree get?",
          "Depth limits how many questions a row can meet. More questions can pick out smaller groups and memorize accidents. Change the limit and compare the number of leaves.",
          4,
          "Try a shallow tree first. Set a minimum group size so a single unusual row cannot decide the answer.",
        ),
        ex(
          "Protect small groups",
          "How many examples back up one guess?",
          "Set a minimum leaf size. If you choose 15, a split that leaves only 14 rows on either side is forbidden.",
          5,
          "Compare one row with fifteen. Larger leaves average more answers but may hide a useful small group.",
        ),
        ex(
          "Follow a row",
          "How does a branch predict?",
          "Answer each question using the same row until no more questions remain. That final group is a leaf.",
          6,
          "For an event, the fraction of training examples in this leaf with a yes gives the predicted chance. For a number, use their average.",
        ),
        ex(
          "Combine trees",
          "Why use more than one tree?",
          "Try five trees and then thirty. Each tree sees a different sample and can ask different questions.",
          7,
          "A forest averages their guesses. Combining several trees can reduce the effect of an odd sample.",
        ),
      ],
      neighbors: () => [
        ex(
          "Find matches",
          "Who is most similar?",
          "Compare two rows one column at a time. Square each difference, add the squares and take a square root. Smaller distances mean closer matches.",
          4,
          "Squaring stops a positive difference from cancelling a negative one. A distance of zero means all selected inputs match.",
        ),
        ex(
          "Choose k",
          "How many matches count?",
          "The letter k means how many nearby examples get a say. Compare one neighbor with seven.",
          5,
          "One neighbor can be unusual. Too many can wash out the local pattern.",
        ),
        ex(
          "Predict",
          "How do their answers combine?",
          "Choose four neighbors. If three had the event, their average is (1 + 1 + 1 + 0) ÷ 4 = 0.75.",
          6,
          "Use the mean of the original amounts for a numeric prediction. For an event read the average as a share.",
        ),
      ],
      segments: () => [
        ex(
          "Make groups",
          "Where does a group start?",
          "Pick starting centers. Assign each row to the closest one. Each center moves to the average of its assigned rows. Repeat until membership settles.",
          3,
          "Different starting points can produce different groups. A group number is only a name.",
        ),
        ex(
          "Choose k",
          "How many groups are useful?",
          "Try two groups, then four. The sum of squared distances to the centers measures how spread out the groups are.",
          4,
          "More groups almost always reduce distances. Look for a point where adding another group helps very little.",
        ),
      ],
      validation: () => [
        ex(
          "Rotate rows",
          "How do we compare models fairly?",
          "Set three folds. Split the development data into three piles. Learn on two and score the third. Rotate until every pile has had a turn.",
          3,
          "All models get the same piles. Keep a separate test set untouched until the choice is made.",
        ),
        ex(
          "Compare",
          "Which model should you keep?",
          "Change the number of folds and compare the errors averaged over the held-back piles.",
          4,
          "Lower average error is better. A tiny difference that disappears when the folds change is weak evidence.",
        ),
      ],
      "neuron-step": () => [
        ex(
          "Mix inputs",
          "How does one neuron make a guess?",
          "The neuron multiplies each input by its weight, adds a bias and turns the total into a probability. Initially every weight is zero, so the prediction is 50%.",
          4,
          "The loss measures how surprised the neuron was by the true answer. Smaller is better.",
        ),
        ex(
          "Choose a step",
          "How big should a change be?",
          "The learning rate multiplies the direction of the correction. Try a smaller and a larger rate before updating.",
          6,
          "If the correction is 0.4 and the rate is 0.1, subtract 0.04 from that weight. A very large step could go past the best setting.",
        ),
        ex(
          "Teach it",
          "Which way should the weights move?",
          "Tap Apply one update. The difference between the prediction and the answer tells the model whether to raise or lower its score on this example.",
          7,
          "Try a second row. The weights carry over, so the next guess can use what the first row taught.",
        ),
      ],
      "network-builder": () => networkPages(c, ui),
    };
    const lesson = [...pages, ...plans[id]()];
    if (c.result?.scenario) {
      const {
        s,
        result: { scenario: a },
      } = c;
      const ref = L.mean(a.y),
        model = a.testScore.score,
        baseline = a.baseline.score,
        which = s.binary ? "Brier score" : "root mean squared error (RMSE)";
      const metric = s.binary
        ? "Take each prediction as a decimal and subtract the actual 0 or 1. Square each gap and average. For a 70% chance and an actual 1, the squared gap is (0.7 − 1)² = 0.09."
        : "Subtract the actual amount from each guess. Square those differences, average them, then take the square root. The result uses the same units as the answer. Big errors count more.";
      const j = s.row - 1,
        delta = a.predictions[j] - a.actual[j];
      lesson.push(
        page(
          "Check the result",
          "Did the model beat a simple guess?",
          `Suppose you ignore every input. For every row you could guess the training ${s.binary ? "event rate" : "average"}. That is your baseline. Compare the two on the same ${a.test.length} rows kept apart from training.`,
          ui.steps().length - 2,
          () =>
            `<p><b>How to read the ${which}</b> · ${metric}</p>` +
            ui.calc(
              `Row ${a.test[j].id} · predicted ${f(a.predictions[j], 4)} − actual ${f(a.actual[j])} ≈ ${f(delta, 4)}\nSquared gap ≈ ${f(delta * delta, 4)}\n\nConstant guess · ${s.binary ? pct(ref, 2) : f(ref, 3)}\nBaseline error · ${f(baseline, 5)}\nModel error · ${f(model, 5)}`,
            ) +
            ui.explain(
              `${model < baseline ? "The model made smaller errors by this measure." : "The constant guess matched or beat this model."} Lower is better. A result on one set of rows can depend on chance. Use validation data to compare input choices and save a fresh group for the final check.`,
            ) +
            `<a href="#lab-validation">Practice comparing four models on the same rows →</a>`,
        ),
      );
    }
    if (c.run || c.design || c.result?.scenario)
      lesson.push(
        page(
          "Try my numbers",
          "What changes if I enter different values?",
          "Start with a copy of one row. Type your numbers in the original units, then tap **Use my numbers**. Change one value at a time. We recalculate the inputs and prediction while keeping the model fixed. Your edits stay separate from the training rows.",
          id === "network-builder" ? 8 : id === "neuron-step" ? 4 : ui.steps().length - 1,
          () => L.previewRow(c, ui),
        ),
      );
    return lesson;
  }
  L.coachLessons = (c, ui) => {
    if (!c.lab.guided) return L.practiceSim(c, ui, { page, exercise, quiz });
    if (c.lab.part === "sql") return L.practiceSQL(c, ui, { page, variableStep, quiz });
    if (c.lab.part === "stats") return L.practiceStats(c, ui, { page, variableStep, exercise, quiz });
    return model(c, ui);
  };
}
{
  const F = window.FG,
    L = F.studio,
    { esc, $ } = F,
    { fmt: f, pct } = L;
  const percentRule =
    "Choose your cutoff before looking. A p-value below it counts as evidence against the no-difference assumption. A larger value leaves the question open.";
  L.practiceStats = (c, ui, { page, exercise, variableStep, quiz }) => {
    const { d, s, lab } = c,
      id = lab.id,
      k = s.v,
      ex = (...x) => exercise(ui, ...x);
    const goals = {
      variance: [
        "How different are the values?",
        "Choose one measurement. If everyone had the same value, the spread would be zero.",
      ],
      association: [
        "Do two facts move together?",
        "Choose a measurement for each axis. Keep the values from the same row together.",
      ],
      sampling: [
        "How much can an average wobble?",
        "Use this simulated table as the whole population. Draw a few rows to see what you might estimate from a smaller sample.",
      ],
      welch: [
        "Did the averages change?",
        `Group A is the comparison group. Group B received ${d.treatment}. Choose an outcome and compare the groups’ averages.`,
      ],
      "bootstrap-ci": [
        "How precise is your estimate?",
        "Treat these rows as your available evidence. Repeatedly draw from them to see how much a typical estimate moves.",
      ],
      permutation: [
        "Could random assignment explain the gap?",
        `Compare A with B, which received ${d.treatment}. Then shuffle group labels to imitate a world where treatment changes nobody’s outcome.`,
      ],
      rates: [
        "How often did the event happen?",
        `Count 1 when the event occurred and 0 otherwise. Group B received ${d.treatment}. Choose which outcome to count.`,
      ],
      power: [
        "How many examples should you collect?",
        "Use an existing measurement to estimate how much values usually vary. Plan a new experiment that can detect a difference you care about.",
      ],
      anova: [
        "Do any group averages differ?",
        `The groups are ${d.groups.join(", ")}. Choose one measurement. Compare each group’s average with the whole table’s average.`,
      ],
    };
    const [title, why] = goals[id];
    const question =
      ["rates", "permutation"].includes(id) && k === d.label
        ? L.prompts[d.key][2]
        : ["welch", "permutation"].includes(id) && k === d.amount
          ? L.prompts[d.key][3]
          : title;
    const intro = page(
      "Choose data",
      question,
      `Each row is one ${d.unit}. A column is the same type of measurement for every row. ${why}`,
      0,
      () =>
        ui.examples(0) +
        `<p><b>${esc(k)}</b> · ${esc(d.fields[k])}. ${esc(ui.source(k))}</p>` +
        ui.calc(
          d.rows
            .slice(0, 3)
            .map(
              (r) =>
                `ID ${r.id} · ${k} = ${f(r[k], 4)}${id === "association" ? ` · ${s.y} = ${f(r[s.y], 4)}` : ["welch", "permutation", "rates"].includes(id) ? ` · group ${r.variant ? "B" : "A"}` : id === "anova" ? ` · ${r.segment}` : ""}`,
            )
            .join("\n"),
        ) +
        (["welch", "permutation"].includes(id) && k !== d.amount && k !== d.label
          ? ui.explain(
              "Check timing. If your measurement came before treatment, its difference cannot be a treatment effect.",
            )
          : ""),
    );
    const pages = {
      variance: [
        ex(
          "Find the average",
          "Where is the center?",
          "Add the values and divide by the number of rows. This average is also called the mean. Tap two different rows.",
          1,
          "The inspected number changes. The overall average stays the same because you are still using the same rows.",
        ),
        ex(
          "Measure spread",
          "Why square the difference?",
          "If two values are 2 below and 2 above average, their differences add to zero. Squaring gives 4 + 4 instead. Try the same calculation on one row.",
          2,
          "The sum of squares adds up those squared distances across every row. Bigger misses contribute more.",
        ),
        ex(
          "Get variance",
          "Which number should you divide by?",
          "For a complete population, divide by the row count. To estimate spread in a larger population from a random sample, divide by one fewer. The result is variance.",
          3,
          "We used the sample itself to estimate its center. Using one fewer corrects the downward bias for independent samples.",
        ),
        ex(
          "Read the result",
          "How far from average is this row?",
          "Take the square root of variance to put spread back into the original units. This is the standard deviation, or SD. Divide a row’s difference from average by the SD to get its z-score.",
          4,
          "A z-score of −1 means one standard deviation below average. A score of 2 means two above.",
        ),
        ex(
          "Try an outlier",
          "What if you change one value?",
          "Tap +4 SD to raise one value by four standard deviations. Then restore Original.",
          5,
          "Squaring makes variance especially sensitive to a single unusual row.",
        ),
      ],
      association: [
        ex(
          "Compare a pair",
          "Are both values above average?",
          "Subtract each column’s average from its value in a single row. Multiply the two differences.",
          1,
          "Two values on the same side of their averages give a positive product. Opposite sides give a negative one.",
        ),
        ex(
          "Read correlation",
          "What does r mean?",
          "Choose the second measurement. Correlation puts the overall pattern on a scale from −1 to 1.",
          2,
          "Near 1 means they rise together in a line. Near −1 means one falls as the other rises. Near zero can still hide a curve.",
        ),
        ex(
          "Check groups",
          "Does the pattern hold within a group?",
          "Pick a single group, then show all rows again.",
          4,
          "A change in the pattern can indicate that the mix of groups matters. Correlation alone cannot tell you what caused a change.",
        ),
      ],
      sampling: [
        ex(
          "Draw again",
          "Why repeat a sample?",
          "Take different random sets of the same size. Add up each set’s values and divide by its row count. Each result is one sample average.",
          2,
          "Even though the original table stays the same, different samples generally produce different averages.",
        ),
        ex(
          "Reduce the noise",
          "Can more data help?",
          "Compare sets of 25 with sets of 100. The standard error, abbreviated SE, tells you how much sample averages typically move.",
          3,
          "Divide the population’s standard deviation by the square root of sample size. Four times the rows cuts this expected wobble in half.",
        ),
      ],
      welch: [
        ex(
          "Compare groups",
          "Which group averaged more?",
          "Start with No shift. Add the observations in each group and divide by that group’s size. Subtract A’s average from B’s. Shift adds a pretend change to B so you can experiment.",
          1,
          "A negative result means group B averaged less. Size matters even before asking whether a gap could be due to chance.",
        ),
        ex(
          "Compare with noise",
          "Is that gap unusually large?",
          "A gap of $10 matters more if random gaps usually run about $2 than if they run about $50. Divide the observed gap by its estimated typical noise, the standard error.",
          3,
          "The result is called t. A t of −2 means group B is two estimated standard errors below A.",
        ),
        ex(
          "Read a p-value",
          "What would happen if the true means were equal?",
          "Imagine repeating the experiment assuming equal means. A two-sided p-value estimates how often a gap this extreme in either direction would occur under that assumption and the test’s conditions. Try No shift, then +0.4 SD.",
          4,
          "For p = 0.09, about 9 in 100 such experiments would be at least this extreme. This gives no probability that the equal-means assumption itself is true.",
        ),
        ex(
          "Decide",
          "What counts as enough evidence?",
          "The symbol α is your decision cutoff. Switch from 5% to 10% and watch which number stays fixed.",
          5,
          percentRule,
        ),
      ],
      "bootstrap-ci": [
        ex(
          "Choose a summary",
          "What should each draw calculate?",
          "Mean adds everything and divides by count. Median sorts the numbers and finds the middle. Standard deviation measures spread.",
          1,
          "The median changes less when one unusually large number enters the sample.",
        ),
        ex(
          "Resample",
          "Can a row appear twice?",
          "Yes. After drawing a row, put it back. Draw as many rows as the original sample and record one summary. Repeat.",
          2,
          "The spread of those estimates approximates your estimate’s uncertainty for independent, representative observations.",
        ),
        ex(
          "Find the range",
          "What does 95% mean here?",
          "Sort the repeated estimates. For a 95% interval, take the middle 95% by trimming 2.5% from each end.",
          3,
          "Compare 90% with 99%. Higher coverage usually requires a wider interval. This range concerns a summary of a population, rather than individual observations.",
        ),
      ],
      permutation: [
        ex(
          "Shuffle labels",
          "What stays the same?",
          "Keep every outcome and both group sizes fixed. Reassign which observations belong to A or B at random and calculate B minus A again.",
          2,
          "Each shuffled difference shows one gap that chance alone could generate when the treatment changes nothing.",
        ),
        ex(
          "Count large gaps",
          "How is a p-value calculated?",
          "Count shuffles with an absolute difference at least as large as the observed one. Add one to the count and to the number of shuffles, then divide.",
          3,
          "The extra one accounts for the observed arrangement and keeps a simulated p-value from claiming zero. More shuffles make the estimate steadier.",
        ),
        ex(
          "Interpret",
          "Would this be surprising?",
          "Try a 5% cutoff. Check how many shuffles produced a gap at least this extreme.",
          4,
          percentRule,
        ),
      ],
      rates: [
        ex(
          "Divide by totals",
          "Why use a percentage?",
          "Five successes out of 10 is 50%. Five out of 100 is 5%. Divide each group’s event count by all rows in that group, then subtract A from B.",
          1,
          "The difference between 20% and 25% is 5 percentage points, abbreviated pp. Reversing the event reverses the sign.",
        ),
        ex(
          "Combine counts",
          "What if both groups have the same chance?",
          "Under this assumption, combine both groups’ event counts and divide by the combined number of rows. The result is called a pooled rate.",
          2,
          "This estimates one common chance. Use it to work out how much the rates could differ by chance alone.",
        ),
        ex(
          "Read the score",
          "How large is the difference compared with random variation?",
          "Divide the gap by the standard error. This gives a z-score. A score near zero means the rates are close compared with expected noise.",
          3,
          "The two-sided p-value counts both unusually positive and unusually negative scores under the equal-rates assumption. The interval estimates the size of the rate difference.",
        ),
        ex(
          "Check the gap",
          "Could sampling account for it?",
          "If both groups really had the same rate, random groups could still differ. Compare the measured gap with that expected variation and read the p-value.",
          4,
          percentRule,
        ),
      ],
      power: [
        ex(
          "Set a goal",
          "What improvement matters?",
          "The smallest worthwhile change can be expressed as a fraction of the usual spread. Try 0.25 SD and see how large that is in the original units.",
          1,
          "Power is the chance of detecting the specified effect if it really exists under the assumed model. A larger real effect is easier to spot.",
        ),
        ex(
          "Plan the sample",
          "How many rows per group?",
          "Compare 50 with 800 per group. Twice the number per group gives the total across both groups.",
          2,
          "More observations reduce uncertainty. Smaller meaningful changes usually need more data.",
        ),
        ex(
          "Check the risk",
          "What if we miss a real change?",
          "Read the power and subtract it from 100% to see the chance of missing the assumed change.",
          4,
          "For 80% power, about 20 in 100 repeats could miss that real change under this plan.",
        ),
      ],
      anova: [
        page(
          "Find centers",
          "Why do group sizes matter?",
          "Add every value and divide by the total row count. Larger groups contribute more observations to this overall average.",
          1,
          () =>
            ui.live(1) +
            quiz(ui, "If nine rows have value 10 and one has 30, what is the overall average?", [
              ["20", "That would weight both groups equally. Count all ten observations."],
              ["12", "Yes. (9 × 10 + 30) ÷ 10 = 12."],
            ]),
        ),
        ex(
          "Compare groups",
          "How separated are the centers?",
          "Subtract the overall average from each group average. Square that gap and multiply by the size of the group. Add the results.",
          2,
          "Compare a real measurement with the random noise column. Even random data can have different sample averages.",
        ),
        ex(
          "Find the noise",
          "How different are the rows inside each group?",
          "Measure how far each row sits from its own group average and square those differences. Sum them to measure variation within groups.",
          3,
          "More variation inside groups makes small differences between averages harder to distinguish.",
        ),
        ex(
          "Compare",
          "What does the F score compare?",
          "Divide the adjusted spread between groups by the adjusted spread within groups. Larger ratios are less expected if all true means are equal.",
          4,
          "For three groups, the between-group total is divided by 2. The within-group total is divided by the row count minus 3.",
        ),
        ex(
          "Read the test",
          "Do these data suggest different means?",
          "Choose the cutoff you would commit to before collecting data. Read the p-value next to it.",
          5,
          "A small p-value suggests a difference somewhere. Identifying which groups differ requires follow-up comparisons.",
        ),
      ],
    };
    return [intro, ...(id === "rates" ? [] : [variableStep(c, ui)]), ...pages[id]];
  };
  const sql = {
    "sql-filter": [
      "Pick the columns",
      "SELECT lists the facts you want to see. FROM names the table where they live. Keep the ID so you can find a row again.",
      "Keep matching rows",
      "WHERE tests one observation at a time. The ≥ rule keeps values equal to the cutoff as well as larger ones.",
      "Choose the top ten",
      "Sort largest first, break ties using the smaller ID and only then keep ten. Otherwise you could get any ten rows.",
    ],
    "sql-summary": [
      "Count the groups",
      "GROUP BY puts rows with the same label in one pile. COUNT(*) counts every row in that pile.",
      "Compute an average",
      "AVG adds the known values in a pile and divides by their count. ROUND keeps the displayed result readable.",
      "Filter group totals",
      "HAVING sees the completed count. WHERE would see individual rows before you had a count.",
    ],
    "sql-join-audit": [
      "Find repeated IDs",
      "One account with three events produces three matches. Compare total rows with the count of distinct original IDs.",
      "Find a missing match",
      "A LEFT JOIN keeps every original ID. A missing ID on the event side tells you there was no matching event.",
      "Get one row per ID",
      "Group by ID and outcome. Count the event ID so an empty match contributes zero. This prevents duplicate outcomes from distorting an average.",
    ],
    "sql-rank": [
      "Put rows in order",
      "Order each group from largest to smallest measurement. A second sort by ID breaks a tie consistently.",
      "Add a position",
      "ROW_NUMBER adds a number to each original record. PARTITION BY starts again at 1 inside each group.",
      "Keep the winners",
      "Name the ranked result first. The outer query can now filter the finished positions without losing rows before ranking.",
    ],
    "sql-features": [
      "Make a variable",
      "Keep events from before the prediction. Group them by ID and average the values. A history of 6, 8 and 10 produces (6 + 8 + 10) ÷ 3 = 8.",
      "Connect it to the right row",
      "LEFT JOIN uses the shared ID to put the earlier average beside the correct observation. IDs with no history stay in the table.",
      "Handle empty histories",
      "COALESCE replaces a missing average with zero for this exercise. A separate missing flag can tell an absent history from an actual zero. Check all three queries to unlock prior_avg in model labs.",
    ],
  };
  L.practiceSQL = (c, ui, { page, variableStep }) => {
    const { s, d, lab } = c,
      id = lab.id,
      past = id === "sql-features",
      v = past ? "value" : s.v,
      history = past ? d.events : d.rows;
    const plans = sql[id],
      intro = page(
        "Read a table",
        "Where do the numbers come from?",
        past
          ? "One row in events is a previous observation. Period −1 is the most recent earlier record. The ID connects it to the observations table."
          : `The observations table has one row per ${d.unit}. The ID identifies the row. Choose a column to ask a question about.`,
        0,
        () =>
          `<p><b>${esc(v)}</b> · ${esc(past ? d.history : ui.source(v))}</p>` +
          F.tableMini(
            ["id", past ? "period" : "segment", v],
            history.slice(0, 3).map((r) => [r.id, past ? r.period : r.segment, r[v]]),
          ) +
          ui.explain(
            `The editor below runs SQL against these rows. Each step gives you a goal and a query you can type or load. ${past ? "" : "Changing the measurement restarts these queries."}`,
          ),
      );
    const exercises = c.tasks.map(([name, goal, clue, solution, reason], i) => {
      const done = s.done[i],
        available = !i || s.done[i - 1],
        current = s.index === i;
      const control = () =>
        current
          ? ui.strip(
              ui.button("custom:editor", "Type it in the editor ↓", true),
              ui.button("custom:load", "Load worked query ↓"),
            )
          : available
            ? ui.strip(ui.button("custom:open", `Open query ${i + 1}`, true))
            : ui.explain(`First complete query ${i}. Tap Back and use Run & check in the editor.`);
      return {
        ...page(
          `Query ${i + 1}`,
          plans[2 * i],
          plans[2 * i + 1],
          (past ? 1 : 2) + i,
          () =>
            `<p><b>Your task</b> · ${esc(goal)}</p>` +
            ui.calc(solution) +
            `<p>${esc(clue)}</p>${control()}<small>Loading replaces the editor text. Tap <b>Run &amp; check</b> to compare your result and unlock the next task.</small>` +
            (done ? ui.explain(`✓ Checked. ${esc(reason)}`) : ""),
        ),
        act: (k, _, api) => {
          if (k === "open") $(`[data-step="${i}"]`, c.out).click();
          else {
            if (k === "load") $('[data-action="load-sql"]', c.out).click();
            api.show(".exp-editor textarea");
          }
        },
      };
    });
    return [intro, ...(past || id === "sql-join-audit" ? [] : [variableStep(c, ui)]), ...exercises];
  };
}
{
  const F = window.FG,
    L = F.studio,
    { $, $$, esc } = F;
  // Quick simulations have their own datasets. Invoke their controls directly.
  L.practiceSim = (c, ui, { page, exercise, quiz }) => {
    const { root, lab } = c;
    const ex = (...x) => exercise(ui, ...x);
    function order() {
      const names = [
        "FROM",
        "JOIN … ON",
        "WHERE",
        "GROUP BY",
        "HAVING",
        "SELECT",
        "QUALIFY",
        "DISTINCT",
        "ORDER BY",
        "LIMIT",
      ];
      const reasons = [
        "Pick the table containing your rows.",
        "Match related rows before using their columns.",
        "Filter individual rows while they still exist separately.",
        "Collect surviving rows by a shared key.",
        "Filter completed groups using a count or total.",
        "Choose which results to display and calculate window values.",
        "Filter the window results. In SQLite use an outer query.",
        "Remove duplicates from the chosen columns.",
        "Put the surviving rows in order.",
        "Keep only the requested number after sorting.",
      ];
      return {
        ...page(
          "Order clauses",
          "How does a database get an answer?",
          "Suppose you want the ten customers with the most orders this year. You write SELECT first, but the database needs a source table before it can count anything. Tap the next clause in logical order.",
          0,
          () => {
            const placed = $$("#slots b.mono", root).map((x) => x.textContent);
            const wrong = placed.findIndex((s, i) => s !== names[i]);
            const j = wrong >= 0 ? wrong : placed.length;
            return (
              ui.calc(placed.join(" → ") || "Your order is empty.") +
              ui.explain(
                j < 10
                  ? `${wrong >= 0 ? "An earlier choice needs fixing. " : ""}${reasons[j]}`
                  : "All ten are in order. Use Check order to review the explanations.",
              ) +
              ui.strip(
                ...$$("#pool [data-i]", root).map((el) =>
                  ui.button("custom:place:" + el.dataset.i, el.textContent),
                ),
                ui.button("custom:reset", "Start again"),
                ui.button("custom:check", "Check order", true),
              )
            );
          },
        ),
        act: (k, n) =>
          $(k === "place" ? `#pool [data-i="${n}"]` : k === "reset" ? "#shuf" : "#check", root)?.click(),
      };
    }
    const plans = {
      "exec-order": () => [
        order(),
        page(
          "Try a question",
          "Where would you filter?",
          "Keep orders from this year, then keep only customers with at least five orders.",
          2,
          () =>
            quiz(ui, "Where do you put the five-order rule?", [
              ["WHERE", "That checks one order at a time. You do not know the count yet."],
              ["HAVING", "Yes. First group orders by customer, then use HAVING COUNT(*) >= 5."],
            ]),
        ),
        ex(
          "Review",
          "Which ten rows survive?",
          "Check your order. Sorting by order count first lets LIMIT take the ten largest counts.",
          4,
          "Add a unique ID as a second sort key so ties are predictable.",
        ),
      ],
      joins: () => [
        ex(
          "Match rows",
          "Why did my revenue change?",
          "The first table holds one bill per account. The second holds one record per ticket. Match them by account ID. Try INNER and then LEFT.",
          1,
          "INNER keeps matches. LEFT also keeps accounts with no ticket. More than one ticket can repeat a bill.",
        ),
        ex(
          "Spot duplicates",
          "What if an account has two tickets?",
          "Add a ticket and compare the two revenue totals. A bill of $80 repeated twice looks like $160.",
          3,
          "The extra amount is double counting. Count tickets by account first, then join that result to bills.",
        ),
        ex(
          "Check existence",
          "Do you only need to know who called?",
          "Use SEMI to keep customers with at least one ticket. Try ANTI for the opposite.",
          4,
          "These filters preserve one row per original account.",
        ),
      ],
      "null-logic": () => [
        ex(
          "Test missing data",
          "What does a blank mean?",
          "NULL means the value is unknown. Comparing an unknown value with 1 cannot establish a match. Try a missing value and then 1.",
          0,
          "WHERE keeps only true results. A comparison with an unknown result drops the row.",
        ),
        ex(
          "Find absence",
          "Why can a missing value change the filter?",
          "Try a list with NULL. If the unknown entry might match, NOT IN cannot conclude that the item is absent.",
          2,
          "NOT EXISTS asks if any row actually matched. That is useful when checking for an absence of matches.",
        ),
        ex(
          "Average",
          "Should a blank count as zero?",
          "Compare 10, blank, 20 with 10, 0, 20. Add the known values, then divide by how many you know.",
          3,
          "Unknown gives 30 ÷ 2 = 15. Recorded zero gives 30 ÷ 3 = 10. Choose based on what the blank means.",
        ),
      ],
      windows: () => [
        ex(
          "Choose groups",
          "How can we rank rows without losing them?",
          "A window calculates across related rows while keeping every record. Switch between separate groups and one shared list.",
          1,
          "RN is the position in each list. Restarting at one for each group lets you compare within that group.",
        ),
        ex(
          "Handle ties",
          "What do we do with equal scores?",
          "Imagine scores of 100, 90, 90 and 80. Turn dense rank off and back on.",
          2,
          "Rank gives positions 1, 2, 2, 4. Dense rank gives 1, 2, 2, 3. Row number always gives four distinct positions.",
        ),
        ex(
          "Add a variable",
          "What happened one row earlier?",
          "Toggle LAG to add the previous row’s value as a new column. Check where the groups start.",
          4,
          "The first row of each window has no previous value. A blank there carries information.",
        ),
      ],
      "excel-refs": () => [
        ex(
          "Fill cells",
          "How does one formula fill a table?",
          "A cell name like B3 gives a column and row. Pick the size of the area you want to fill and read the bottom-right formula.",
          0,
          "The offset counts how far the copy moved from the original cell.",
        ),
        ex(
          "Move references",
          "What changes when a formula moves?",
          "Select All relative. Moving a formula one cell right changes a reference from A3 to B3.",
          1,
          "The spreadsheet keeps the distance to the referenced cell unless you lock part of its address.",
        ),
        ex(
          "Lock a value",
          "Which cell should stay fixed?",
          "Try Price grid. The dollar sign locks whatever comes after it. $A3 holds column A. B$2 holds row 2.",
          3,
          "$G$1 keeps both parts fixed so every calculation uses the same shared value.",
        ),
      ],
      "lookup-tiers": () => [
        ex(
          "Pick a key",
          "How do you turn spending into a tier?",
          "The input is a spending total. Look for it in the threshold column and return the label from the corresponding row.",
          0,
          "A tier groups many spending values under one name.",
        ),
        ex(
          "Find a match",
          "What if the exact value is missing?",
          "Try exact matching at 5,000 and 5,100. Only an exact threshold can succeed.",
          1,
          "Exact matching works for identifiers. It leaves gaps between thresholds.",
        ),
        ex(
          "Use bounds",
          "Which tier covers 7,400?",
          "Choose the largest threshold at or below the amount. Compare 4,900, 5,000 and 7,400.",
          2,
          "A lower bound includes its starting value. Moving to the next threshold changes the label.",
        ),
      ],
      overfit: () => [
        ex(
          "Read a point",
          "What should a model learn?",
          "Each point has a position x and a measured answer y. Switch noise off, then add a small amount. The hidden curve stays the same.",
          0,
          "Noise is random variation around the real pattern. A useful model can tolerate it.",
        ),
        ex(
          "Add variables",
          "How do you make a line bend?",
          "A line uses x. A cubic also uses x times itself and x multiplied three times. For x = 2 these inputs are 2, 4 and 8.",
          1,
          "Each extra power gives the model another way to bend. The starting height also needs a number.",
        ),
        ex(
          "Check errors",
          "Did the model memorize random bumps?",
          "Try degrees 4 and 15. Compare typical mistakes on rows it saw with mistakes on unseen rows.",
          2,
          "An improving training error alongside worsening test error is a warning. In a real comparison choose complexity on validation rows.",
        ),
      ],
      "gradient-descent": () => [
        ex(
          "Start",
          "Which numbers are we changing?",
          "Reset the two weights. They are adjustable numbers the model learns. The loss measures how far the current choice is from the goal.",
          0,
          "Here the loss squares each weight and multiplies the second square by c. Zero is the bottom.",
        ),
        ex(
          "Learn",
          "How does the model know which way to move?",
          "Turn momentum off. A gradient tells you which way loss rises. Take one step in the opposite direction.",
          1,
          "A steeper slope gives a larger change. The learning rate determines what fraction of that slope to use.",
        ),
        ex(
          "Set step size",
          "Can a step be too large?",
          "Compare 0.02 and 0.1. Read the proposed next weights before taking another step.",
          2,
          "Small steps take longer. Large steps can jump over the lowest point.",
        ),
      ],
      threshold: () => [
        ex(
          "Count events",
          "Why can high accuracy be misleading?",
          "Pick 2%. In a group of 10,000 that means about 200 people leave. Guessing everyone stays already gets 98% right.",
          0,
          "Count how many people who leave you actually find.",
        ),
        ex(
          "Make a decision",
          "Who gets flagged?",
          "Set a cutoff. A person with a 40% estimated chance gets flagged at 0.2 but passes at 0.5.",
          2,
          "TP counts correctly flagged cases. FP counts false alarms. FN counts missed events. TN counts correct negatives.",
        ),
        ex(
          "Weigh costs",
          "Is a lower cutoff worth it?",
          "Compare two contact costs. Multiply true positives by the example value, then subtract the cost for everyone contacted.",
          4,
          "This simplified payoff assumes every true positive yields that value. Actual intervention benefit needs separate evidence.",
        ),
      ],
      kmeans: () => [
        ex(
          "Pick k",
          "How many groups should we try?",
          "Every point has a horizontal and vertical position. Pick the number of proposed groups. Each starts with a center.",
          0,
          "There are no correct labels here. You choose a number of useful groups and check whether they make sense.",
        ),
        ex(
          "Assign points",
          "Which center is closest?",
          "Tap Assign points. Subtract each coordinate, square both differences and add them. The smallest total wins.",
          1,
          "A point one unit right and two up has squared distance 1 + 4 = 5.",
        ),
        ex(
          "Move centers",
          "Where should each center go?",
          "Tap Move centroids. The new horizontal location is the average horizontal coordinate of its members. Repeat for the vertical coordinate.",
          2,
          "Repeat assignment and movement until group membership settles.",
        ),
      ],
      "decision-tree": () => [
        ex(
          "Start",
          "Which questions sort the colors?",
          "Give the model the horizontal and vertical positions. The color is the answer. Choose one split so you can see the first decision.",
          0,
          "A split asks whether a coordinate falls below a threshold. It aims to make each side contain mostly one color.",
        ),
        ex(
          "Follow a rule",
          "How do we classify a point?",
          "Pick depth two. Follow the conditions from top to bottom to reach one final group.",
          2,
          "The fraction of each color inside this group supplies the prediction. Tiny groups can be misleading.",
        ),
        ex(
          "Protect small groups",
          "What if one dot gets its own group?",
          "Compare a deep tree allowing one example with a tree requiring twenty examples per child.",
          3,
          "Watch the test accuracy. A smaller training mistake does not guarantee a better result on new dots.",
        ),
      ],
      knn: () => [
        {
          ...page(
            "Choose a point",
            "How does a dot borrow an answer?",
            "Each dot has two inputs, its horizontal and vertical positions. Its color is the known answer. Place a new point at the center of the chart.",
            1,
            () =>
              ui.strip(ui.button("custom:probe", "Place a point", true)) +
              ui.live(1) +
              ui.explain("Find the nearest dots by adding the squared differences of both coordinates."),
          ),
          act: () => {
            const el = $("#kns", root),
              r = el.getBoundingClientRect();
            el.dispatchEvent(
              new MouseEvent("click", {
                clientX: r.left + r.width / 2,
                clientY: r.top + r.height / 2,
                bubbles: true,
              }),
            );
          },
        },
        ex(
          "Count votes",
          "Who decides the color?",
          "Try the three nearest dots. If two are gold and one is navy, gold wins by two votes to one.",
          2,
          "Increasing k gives more nearby examples a say. It can change the winning color.",
        ),
        ex(
          "Compare k",
          "Can too many neighbors hurt?",
          "Compare 1, 15 and 75 nearby examples. Watch how well the model labels unseen points.",
          3,
          "Too few neighbors react to one unusual dot. Too many can ignore the local shape.",
        ),
      ],
      boosting: () => [
        ex(
          "Start",
          "What is the first guess?",
          "Each row has one position and one numeric answer. Start with the same average answer everywhere. Tap First tree.",
          0,
          "Subtract the guess from the true value. This leftover amount is called a residual.",
        ),
        ex(
          "Correct it",
          "What should the next tree predict?",
          "Compare tree one with tree two. Each tree uses x to predict the leftover errors of the previous guesses.",
          1,
          "A negative leftover means the prediction was too high. A positive one means it was too low.",
        ),
        ex(
          "Control the size",
          "Why use only part of a correction?",
          "Try 0.1. If the tree suggests raising the prediction by 4, add just 0.4. Smaller changes can avoid chasing noise.",
          2,
          "The learning rate multiplies the correction before adding it to the previous guess.",
        ),
        ex(
          "Stop",
          "How many corrections are enough?",
          "Compare Best stage with all 300 trees.",
          4,
          "Use validation error to find where extra trees stop helping.",
        ),
      ],
      "neural-net": () => [
        ex(
          "Read a dot",
          "Which values go into the network?",
          "Tap Reset. Each row is one dot. Its two coordinates are the inputs. Its true color is the answer. The model tries to guess the chance of gold.",
          0,
          "A label of 1 means gold. A label of 0 means navy. The output can be anywhere between them.",
        ),
        ex(
          "Add neurons",
          "What does the first layer do?",
          "Choose one unit and then eight. A unit multiplies each coordinate by a learned weight and adds an adjustment called a bias.",
          1,
          "Two coordinates need two weights and one bias per neuron. Eight neurons need 24 numbers to learn.",
        ),
        ex(
          "Pass signals",
          "What does another layer add?",
          "Try two hidden layers. The second layer combines the patterns found by the first. The last unit turns those signals into one estimated chance.",
          2,
          "An arrow tells you how many values travel from one layer to the next.",
        ),
        ex(
          "Transform",
          "Why do we need an activation?",
          "Select ReLU. It keeps positive totals and sends negative ones to zero. Try tanh, which keeps a sign but squeezes the result between −1 and 1.",
          3,
          "This bend lets the model fit a curved boundary. Simply stacking straight-line calculations would still give a straight boundary.",
        ),
        ex(
          "Train",
          "How does the guess improve?",
          "Take one epoch, a pass over the training examples. The network compares its guesses with the actual colors, works backward to find each weight’s share of the error and adjusts the weights.",
          4,
          "Watch the probability for the first dot. A single update may help some dots more than others.",
        ),
      ],
    };
    return plans[lab.id]();
  };
}
