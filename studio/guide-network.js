{
  const F = window.FG,
    L = F.studio,
    { step, fmt: f, pct, sum, loss, sigmoid, sequence } = L;
  const vector = (x) => `[${x.map((v) => f(v, 3)).join(", ")}]`;
  const firstInput = (s, a, i, training = false) => {
    const { f: key, mu, sd } = a.encoder.spec[0],
      raw = (training ? a.train : a.test)[i][key];
    return `**${key}** → (${f(raw, 3)} − ${f(mu, 3)}) / ${f(sd, 3)} ≈ ${f((training ? a.X : a.Z)[i][0], 3)}.`;
  };
  function target(c) {
    const { s, d } = c;
    return step(
      "Define the prediction",
      `Each row represents one ${d.unit}. Predict **${s.target}** as a probability. Class 1 means “${d.event}”. Class 0 means it did not happen. We need one output because the two probabilities add to one.`,
      `Inspect the data. Pick a moment when you would predict. Ask whether you could fill in each field if the outcome were still unknown. A column recorded after that moment could leak the answer. Keep both outcomes and the ID out of the inputs.`,
      `${d.name} · ${d.n} rows · seed ${d.seed}\n${sum(d.rows.map((r) => r[s.target]))} positives. The observed event rate for this whole dataset is ${pct(L.mean(d.rows.map((r) => r[s.target])))}.`,
      '[data-action="preview"]',
    );
  }
  function inputs({ s, d }) {
    const noise = d.features[4];
    return step(
      "Choose the input vector",
      `Each checked column becomes one number in X. The label y is the answer used to score the prediction. **${d.features[0]}** measures ${d.fields[d.features[0]].toLowerCase()}. Include **variant** only if assignment is known when predicting.`,
      `Try **${noise}**, a deliberately random predictor. It adds one weight per first-layer neuron. ${s.updates === undefined ? "Compare validation performance with and without it." : "Compare the new gradient with the others after one step."} Changing inputs resets the weights.`,
      `Input width = ${s.features.length}\n${s.features.map((k, i) => `x${i + 1} = ${k}`).join(" · ")}\n${s.batch ? "One batch has one row per example and one column per input." : "This neuron learns one weight per input and a separate bias."}`,
      `.exp-fields input:not(:disabled)`,
      s.features.length === 1 && s.features[0] === noise
        ? []
        : [
            [
              s.features.includes(noise) ? "Remove noise" : "Add noise",
              { ["use_" + noise]: !s.features.includes(noise) },
            ],
          ],
      L.explainInputs({ s, d }),
    );
  }
  L.guides["neuron-step"] = (c) => {
    const { s, design: a, unit: w, next } = c,
      i = s.row - 1,
      y = a.y[i],
      x = [...a.X[i], 1];
    const z = sum(x.map((v, j) => v * w[j])),
      p = sigmoid(z),
      g = (p - y) * x[0];
    return [
      target(c),
      inputs(c),
      step(
        "Standardize a training example",
        "Subtract the training mean and divide by the training standard deviation. This puts dollars and counts on comparable scales, so one large unit does not dominate the update. A constant feature uses a divisor of one.",
        "Pick another training row. A negative input means below the training mean. The final 1 multiplies the bias.",
        `Training ID ${a.train[i].id} · y = ${y}\n${firstInput(s, a, i, true)}\nx = ${vector(x)}`,
        "row",
        [
          ["Row 1", 1],
          ["Row 2", 2],
        ],
      ),
      step(
        "Combine the inputs",
        "One weight sets the strength and sign of each input. The bias shifts the score even when every scaled input is zero. A single neuron can start at zero because there are no identical hidden units to separate.",
        "Multiply each input by its weight. Add the bias once. Compare the sign of the sum z to the position on the sigmoid curve.",
        `Weights including bias = ${vector(w)}\nz = ${x.map((v, j) => `(${f(v * w[j], 4)})`).join(" + ")} ≈ **${f(z, 4)}**.`,
        ".exp-chart",
      ),
      step(
        "Turn a score into loss",
        "Sigmoid maps a score to p = 1 / (1 + exp(−z)). Cross-entropy takes the negative natural log of the probability assigned to the true class. A confident mistake gets a large penalty.",
        "For y = 0 use 1 − p. For y = 1 use p. Compare the loss to −ln(0.5) ≈ 0.693, the starting loss at zero weights.",
        `p = ${f(p, 5)} · y = ${y}\nLoss ≈ −ln(${f(y ? p : 1 - p, 6)}) ≈ ${f(loss(p, y), 5)}.`,
        "row",
      ),
      step(
        "Differentiate the loss",
        "The slope with respect to z simplifies to p − y. Each weight moves z by its input per unit change, so its gradient is (p − y) × x. For the bias that input is always 1.",
        "Predict the direction of the first weight update. A positive gradient means decreasing the weight locally reduces loss. A negative input reverses the sign.",
        `Bias gradient = ${f(p - y, 5)}\n${s.features[0]} gradient = (${f(p, 5)} − ${y}) × ${f(x[0], 4)} ≈ ${f(g, 5)}.`,
        ".exp-results table",
      ),
      step(
        "Choose a learning rate",
        "The learning rate η converts slope into step size. A tiny step can be slow. A large step can overshoot a useful solution on other rows. Changing η previews the next step without applying it.",
        "Compare 0.01 and 0.5. Check the Next weight column before updating.",
        `w₁ next = ${f(w[0], 5)} − ${s.lr} × (${f(g, 5)}) ≈ **${f(next[0], 5)}**.`,
        "lr",
        [
          ["η = 0.01", 0.01],
          ["η = 0.1", 0.1],
          ["η = 0.5", 0.5],
        ],
      ),
      step(
        "Update and try a different row",
        "Stochastic gradient descent uses one example here. The next weights become the current ones. Fitting the same example repeatedly pushes the neuron toward its label, so check another example before drawing conclusions.",
        "Apply a step, then switch to a different label. Watch what happens to the bias gradient. Use the network builder to evaluate many unseen rows.",
        `${s.updates} updates · current loss ${f(loss(p, y), 5)}\nNext loss on this row ${c.result.stats[3][1]}.`,
        '[data-action="apply"]',
        [
          ["Apply one update", null],
          ["Switch row", { row: Math.max(1, a.y.findIndex((v) => v !== y) + 1) }],
        ],
      ),
    ];
  };
  // The trace reads the very same tensors as the plotted validation point.
  // No validation example is ever passed to the training accumulator.
  function inspect(c, values) {
    const {
      s,
      run: { net },
    } = c;
    const layer = Math.min(c.trace?.layer || 0, s.depth),
      units = net.layers[layer],
      unit = Math.min(c.trace?.unit || 0, units.length - 1);
    const w = units[unit].w,
      inputs = [...values[layer], 1],
      products = inputs.map((x, j) => x * w[j]),
      z = sum(products);
    const fn = layer === s.depth ? "sigmoid" : s.activation;
    const choose = (id, label, n, format, value) =>
      `<label>${label}<select data-trace="${id}">${L.options(
        sequence(n, (i) => [i, format(i)]),
        value,
      )}</select></label>`;
    return (
      `<div class="guide-selects">${choose("layer", "Layer", net.layers.length, (i) => (i === s.depth ? "Output" : `Hidden ${i + 1}`), layer)}
    ${choose("unit", "Neuron", units.length, (i) => i + 1, unit)}</div>` +
      F.tableMini(
        ["Source", "Input", "Weight", "Product"],
        inputs.map((x, j) => [
          j === inputs.length - 1 ? "Bias" : layer ? `Unit ${j + 1}` : s.features[j],
          f(x, 5),
          f(w[j], 5),
          f(products[j], 5),
        ]),
      ) +
      `<p>Sum of products <b>z ≈ ${f(z, 5)}</b> → ${fn}(z) ≈ <b>${f(values[layer + 1][unit], 5)}</b>. Values are rounded after computing the full sum.</p>`
    );
  }
  L.guides["network-builder"] = (c) => {
    const {
      s,
      run: { a, net, history, sizes, idx },
      final,
      d,
    } = c;
    const i = s.row - 1,
      y = a.actual[i],
      values = net.forward(a.Z[i]),
      p = values.at(-1)[0];
    const counts = sizes.slice(1).map((n, j) => (sizes[j] + 1) * n),
      batches = Math.ceil(a.X.length / s.batch);
    const epoch = history.length - 1,
      h = history.at(-1),
      best = history.reduce((j, v, k) => (v.valid < history[j].valid ? k : j), 0);
    const update = net.lastUpdate,
      stepBtn = '[data-action="step"]',
      canStep = !final && epoch < 200;
    const train = canStep ? [["Train one epoch", null]] : [];
    const outputWeight = net.layers.at(-1)[0].w[0],
      hidden = values.at(-2)[0];
    const slope =
      s.activation === "tanh"
        ? 1 - hidden * hidden
        : s.activation === "relu"
          ? +(hidden > 0)
          : hidden * (1 - hidden);
    return [
      target(c),
      inputs(c),
      step(
        "Reserve unseen rows",
        "Shuffle by seed. Set aside the test fraction first. Reserve 20% of the rest for validation. Training rows determine weights and scaling, validation rows guide choices, and the test set estimates performance after those choices.",
        "Try 20% and 40% held out. Larger test sets improve precision but leave fewer examples for fitting. From here, changing a setup option restarts training. Tracing a row keeps the weights.",
        `${d.n} total → **${a.train.length} train** + ${a.test.length} validation + ${idx.test.length} test.\nTraining X has ${a.train.length} rows × ${s.features.length} inputs. Each row has one label.`,
        "holdout",
        [
          ["20% test", 0.2],
          ["40% test", 0.4],
        ],
      ),
      step(
        "Scale and trace one example",
        "Subtract each training mean and divide by the training population SD. Use these same numbers on validation and test data. Comparable scales keep large raw units from dominating early gradients. A constant column uses divisor 1.",
        "Choose a validation row. Match x1 in the network diagram to the calculation here. Only the trace changes. This row never updates the weights.",
        `Validation ID ${a.test[i].id} · ${s.target} = ${y}\n${firstInput(s, a, i)}\nScaled inputs = ${vector(a.Z[i])}`,
        "row",
        [
          ["Row 1", 1],
          ["Row 2", 2],
        ],
      ),
      step(
        "Wire the hidden layers",
        "A dense layer connects every input to every neuron. Width is the number of units per hidden layer. Depth is the number of successive transformations. Hidden units learn combinations of inputs that help separate the classes.",
        "Start with four units as a small trial. A first unit might respond to two measurements together. A second layer can combine several such responses. Add depth or width one at a time. If training improves and validation worsens, that extra capacity may be fitting noise.",
        `Layer widths · **${sizes.join(" → ")}**\nThe first layer maps ${sizes[0]} inputs to ${s.width} learned values. The last layer returns one probability.`,
        "depth",
        [
          ["1 × 4", { depth: 1, width: 4 }],
          ["2 × 4", { depth: 2, width: 4 }],
          ["2 × 8", { depth: 2, width: 8 }],
        ],
      ),
      step(
        "Count trainable parameters",
        "A layer with m inputs and n units learns m × n weights plus n biases. Weights control feature influence. A bias lets the unit shift its response when inputs are zero. Depth and width are choices you set before fitting, called hyperparameters.",
        "Change width by one unit. Count the incoming and outgoing connections that change. Biases start at zero. Random weights give different units different starting directions.",
        `${sizes
          .slice(1)
          .map(
            (n, j) =>
              `${j === s.depth ? "Output" : "Hidden " + (j + 1)} · (${sizes[j]} + 1) × ${n} = ${counts[j]}`,
          )
          .join("\n")}\n**${sum(counts)} trainable parameters**`,
        "width",
        [
          ["Width 3", 3],
          ["Width 6", 6],
          ["Width 10", 10],
        ],
      ),
      step(
        "Follow a signal through a neuron",
        "Multiply each incoming value by its own weight. Add the bias to get the score z. Apply the activation to produce the value sent to every unit in the next layer. A negative product pulls z down, even when the input itself is positive.",
        "Use the layer and neuron menus below. Find the largest absolute product. Then select the next layer and locate that neuron’s output among its inputs. End at the output layer.",
        `Validation ID ${a.test[i].id} · epoch ${epoch}\nFirst hidden values = ${vector(values[1])}\nOutput probability = ${pct(p, 2)}.`,
        "row",
        [
          ["Row 1", 1],
          ["Row 2", 2],
        ],
        () => inspect(c, values),
      ),
      step(
        "Pick a nonlinear activation",
        "Stacking linear layers alone still produces a linear score. Tanh squashes to −1…1 and centers around zero. Sigmoid squashes to 0…1. Both flatten at extremes, shrinking gradients. ReLU keeps positive values and blocks the gradient for negative scores.",
        "Compare activations on the same row. ReLU uses a larger initial weight scale, √(2 / inputs), versus √(1 / inputs) for the other choices. Look for zeros or values close to saturation.",
        `${s.activation} · first hidden layer\n${vector(values[1])}\n${values[1].filter((v) => v === 0).length} of ${s.width} activations equal zero.`,
        "activation",
        [
          ["tanh", "tanh"],
          ["ReLU", "relu"],
          ["sigmoid", "sigmoid"],
        ],
      ),
      step(
        "Predict and score the true class",
        "The output neuron always applies sigmoid to its score, producing p = P(y = 1). A 0.5 cutoff turns p into a class. Binary cross-entropy measures confidence using −ln(p) for positives or −ln(1 − p) for negatives.",
        "Switch rows. Find a confident mistake. A low probability assigned to the correct class makes the loss large, even though accuracy counts every mistake equally.",
        `p = ${f(p, 5)} → class ${+(p >= 0.5)} · actual ${y}\nProbability on the true class = ${f(y ? p : 1 - p, 5)}\nRow loss ≈ **${f(loss(p, y), 5)}**.`,
        "row",
        [
          ["Row 1", 1],
          ["Row 3", 3],
        ],
      ),
      step(
        "Backpropagate the error",
        "Backpropagation applies the chain rule from output to input. The output score’s derivative is p − y. Multiply by an incoming activation to get its weight gradient. To move backward one layer, multiply the error by the outgoing weight and the activation slope.",
        "Trace the first neuron of the last hidden layer. Check how a small slope shrinks its error. This is a worked derivative on the validation row. Only training gradients enter updates.",
        `Output error δ = ${f(p - y, 5)}\nOutput weight gradient = δ × ${f(hidden, 4)} ≈ ${f((p - y) * hidden, 5)}\nHidden error = δ × ${f(outputWeight, 4)} × ${f(slope, 4)} ≈ ${f((p - y) * outputWeight * slope, 5)}.`,
        "row",
        [
          ["Row 1", 1],
          ["Row 2", 2],
        ],
      ),
      step(
        "Choose an optimizer",
        "Mini-batch SGD subtracts the learning rate times the batch gradient. Adam keeps running averages of gradients and squared gradients, corrects their early bias and divides the first by the square root of the second plus a small constant. This adapts each weight’s step.",
        "Start with Adam. Compare SGD later using the same seed and batch size. Adam’s memory can keep a weight moving even when the latest gradient changes sign.",
        s.optimizer === "adam"
          ? "**Adam** · β₁ = 0.9, β₂ = 0.999, ε = 10⁻⁸.\nThe squared-gradient average has a longer memory."
          : "**SGD** · no momentum here.\nEvery weight uses the same learning rate. A larger gradient means a larger step.",
        "optimizer",
        [
          ["Adam", "adam"],
          ["SGD", "sgd"],
        ],
      ),
      step(
        "Set the learning rate",
        "The learning rate η multiplies the optimizer’s direction. Small values make slow progress. Excessive steps can jump over good solutions and make validation loss oscillate. A useful rate depends on the optimizer and batch size.",
        "Try 0.01 as a starting point. Train a few epochs in the next steps. If loss jumps around, repeat from the same seed at 0.001.",
        `η = ${s.lr} · ${s.optimizer.toUpperCase()}\nFor a direction of +0.4, the weight would change by −${f(s.lr * 0.4, 5)} in one update.`,
        "lr",
        [
          ["0.001", 0.001],
          ["0.01", 0.01],
          ["0.1", 0.1],
        ],
      ),
      step(
        "Build mini-batches",
        "One epoch is a shuffled pass through every training row. A mini-batch is the subset whose gradients are averaged before one weight update. Small batches produce more frequent, noisier updates. Large batches smooth the direction.",
        "Compare 8 and 64. Work out how many updates fit into an epoch. The final batch uses its actual row count, so no examples are dropped.",
        `${a.train.length} rows ÷ ${s.batch} per batch → **${batches} updates per epoch**.\nLast batch has ${a.train.length - (batches - 1) * s.batch} rows. ${epoch * batches} updates so far.`,
        "batch",
        [
          ["8 rows", 8],
          ["32 rows", 32],
          ["64 rows", 64],
        ],
      ),
      step(
        "Control weight growth with L2",
        "Add λ/2 times the sum of squared weights to the training objective. Its gradient adds λw to each weight gradient. Biases are exempt. Shrinkage can improve generalization, but too much prevents useful patterns from fitting.",
        "Compare λ = 0 and 0.01 at the same epoch count. The plots report prediction loss alone so you can compare runs without mixing in penalty costs.",
        `First weight = ${f(net.layers[0][0].w[0], 5)}\nPenalty contribution to its gradient = ${s.penalty} × w ≈ ${f(s.penalty * net.layers[0][0].w[0], 6)}.`,
        "penalty",
        [
          ["Off", 0],
          ["0.01", 0.01],
          ["0.1", 0.1],
        ],
      ),
      step(
        "Inspect a real weight update",
        "For each batch, average the row gradients, add the L2 term, let the optimizer determine the direction, then subtract η times that direction. Here we track the first input’s connection to the first hidden unit.",
        "Train one epoch and read its last mini-batch below. Compare the gradient to the optimizer direction. With SGD they match after including L2. With Adam they usually differ.",
        update
          ? `Update ${update.t} · ${update.n} training rows\nMean gradient ${f(update.dataGrad, 6)} + L2 (${f(s.penalty * update.before || 0, 6)})\nw = ${f(update.before, 6)} − ${s.lr} × (${f(update.direction, 6)}) ≈ **${f(update.after, 6)}**.`
          : `Initial weight ${f(net.layers[0][0].w[0], 6)} · no update yet.\nOne epoch will apply ${batches} updates.`,
        stepBtn,
        train,
      ),
      step(
        "Decide when to stop",
        "Training loss describes examples the model learns from. Validation loss measures performance on excluded examples. If training loss keeps falling while validation loss rises for several epochs, the model may be fitting noise.",
        "Advance a few epochs and find the lowest validation loss. Scoring uses the current weights. To revisit an earlier epoch, reset weights and replay that many steps with the same settings.",
        `Epoch ${epoch} · train ${f(h.train, 4)} · validation ${f(h.valid, 4)}\nBest so far · epoch ${best} at ${f(history[best].valid, 4)}\nValidation accuracy ${pct(h.accuracy)}.`,
        ".exp-chart",
        canStep ? [["Train one epoch", { [stepBtn]: null }]] : [],
      ),
      step(
        "Score once on unseen examples",
        "Lock the model when you are satisfied with validation. Test loss measures probability quality. Accuracy counts correct classes at 0.5. ROC AUC measures ranking across thresholds, where 0.5 is chance ranking in expectation.",
        "Use Stop and score test set after training. Compare test and validation results. Repeated tuning on this test score makes it optimistic. Reserve fresh data before reporting a final estimate.",
        final
          ? `**Locked at epoch ${epoch}** · ${final.n} test rows\nLoss ${f(final.bce, 4)} · accuracy ${pct(final.accuracy)} · AUC ${f(final.auc, 3)}.`
          : `${idx.test.length} test rows are still untouched.\nCurrent epoch ${epoch} · validation loss ${f(h.valid, 4)}.`,
        final ? ".exp-results" : '[data-action="test-net"]',
      ),
    ];
  };
}
