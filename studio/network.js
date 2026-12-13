{
  const F = window.FG,
    L = F.studio,
    tableMini = F.tableMini;
  const {
    sum,
    mean,
    sigmoid,
    sequence,
    fmt: f,
    pct,
    settings,
    features,
    holdout,
    select,
    range,
    hint,
    detail,
    btn,
    svg,
    dot,
    tone,
    line,
    text,
  } = L;
  const functions = {
    tanh: [Math.tanh, (y) => 1 - y * y],
    relu: [(x) => Math.max(0, x), (y) => +(y > 0)],
    sigmoid: [sigmoid, (y) => y * (1 - y)],
  };
  const loss = (p, y) => -Math.log(Math.max(1e-15, y ? p : 1 - p));
  const zeros = (n) => Array(n).fill(0);
  const dotProduct = (a, b) => a.reduce((acc, v, i) => acc + v * b[i], 0);
  // One bias and an incoming weight vector per unit. The last weight is the
  // bias, with a constant input of one. The original lab uses a sigmoid.
  function network(sizes, activation, seed, output = "sigmoid") {
    const hidden = (l) => Array.isArray(activation) ? activation[l] : activation;
    const random = F.rng(seed);
    const layers = sizes.slice(1).map((n, l) =>
      sequence(n, () => {
        const scale = Math.sqrt((hidden(l) === "relu" ? 2 : 1) / sizes[l]);
        return {
          w: [...sequence(sizes[l], () => F.gauss(random) * scale), 0],
          grad: zeros(sizes[l] + 1),
          m: zeros(sizes[l] + 1),
          v: zeros(sizes[l] + 1),
        };
      }),
    );
    function forward(x) {
      const values = [x];
      layers.forEach((layer, l) => {
        const input = values.at(-1);
        const z = layer.map((u) => dotProduct(input, u.w) + u.w.at(-1));
        if (l < layers.length - 1) values.push(z.map(functions[hidden(l)][0]));
        else if (output === "softmax") {
          const max = Math.max(...z);
          const exp = z.map((v) => Math.exp(v - max));
          const total = sum(exp);
          values.push(exp.map((v) => v / total));
        } else values.push(output === "linear" ? z : z.map(sigmoid));
      });
      return values;
    }
    const predict = (x) => forward(x).at(-1)[0];
    function accumulate(x, y) {
      const a = forward(x);
      // Cross-entropy with matching output, or half squared error on a linear output.
      let delta = a.at(-1).map((v, j) => v - (output === "softmax" ? +(j === y) : y));
      for (let l = layers.length - 1; l >= 0; l--) {
        const input = a[l],
          prev = zeros(input.length);
        layers[l].forEach((unit, i) => {
          for (let j = 0; j < input.length; j++) {
            unit.grad[j] += delta[i] * input[j];
            prev[j] += delta[i] * unit.w[j];
          }
          unit.grad[input.length] += delta[i];
        });
        if (l) delta = prev.map((e, j) => e * functions[hidden(l - 1)][1](input[j]));
      }
    }
    let t = 0,
      lastUpdate;
    function apply(n, { optimizer, lr, penalty }) {
      t++;
      for (const layer of layers)
        for (const u of layer)
          for (let j = 0; j < u.w.length; j++) {
            const dataGrad = u.grad[j] / n,
              before = u.w[j];
            let g = dataGrad + (j === u.w.length - 1 ? 0 : penalty * before);
            u.grad[j] = 0;
            if (optimizer === "adam") {
              u.m[j] = 0.9 * u.m[j] + 0.1 * g;
              u.v[j] = 0.999 * u.v[j] + 0.001 * g * g;
              g = u.m[j] / (1 - 0.9 ** t) / (Math.sqrt(u.v[j] / (1 - 0.999 ** t)) + 1e-8);
            }
            u.w[j] -= lr * g;
            // Keep only the latest mini-batch update of the first connection.
            if (u === layers[0][0] && j === 0)
              lastUpdate = { t, n, before, dataGrad, direction: g, after: u.w[j] };
          }
    }
    return {
      layers,
      forward,
      predict,
      accumulate,
      apply,
      get lastUpdate() {
        return lastUpdate;
      },
    };
  }
  function training(d, s) {
    const idx = L.split(d, s),
      cut = Math.round(idx.train.length * 0.2);
    const a = L.design(d, s, { train: idx.train.slice(cut), test: idx.train.slice(0, cut) });
    const sizes = [s.features.length, ...Array(s.depth).fill(s.width), 1],
      net = network(sizes, s.activation, d.seed + 311);
    const rng = F.rng(d.seed + 230);
    const history = [];
    function measure() {
      const evaluate = (X, y) => mean(X.map((x, i) => loss(net.predict(x), y[i])));
      const valid = a.Z.map((x) => net.predict(x));
      history.push({
        train: evaluate(a.X, a.y),
        valid: mean(valid.map((p, i) => loss(p, a.actual[i]))),
        accuracy: F.ml.confusion(valid, a.actual, 0.5).accuracy,
      });
    }
    measure();
    function epoch() {
      const order = L.shuffle(
        sequence(a.y.length, (i) => i),
        rng,
      );
      for (let i = 0; i < order.length; i += s.batch) {
        const batch = order.slice(i, i + s.batch);
        batch.forEach((k) => net.accumulate(a.X[k], a.y[k]));
        net.apply(batch.length, s);
      }
      measure();
    }
    function final() {
      const rows = idx.test.map((i) => d.rows[i]),
        p = a.encoder.X(rows).map((x) => net.predict(x));
      const y = rows.map((r) => r[s.target]);
      return { n: rows.length, bce: mean(p.map((v, i) => loss(v, y[i]))), ...L.quality(p, y, true) };
    }
    return { a, net, sizes, history, epoch, final, idx };
  }
  function diagram(net, x, labels) {
    const vals = net.forward(x),
      w = 660,
      h = 235;
    const X = (i) => 65 + (i * (w - 130)) / (vals.length - 1),
      Y = (i, j) => 33 + ((j + 0.5) * 184) / vals[i].length;
    let edges = "",
      nodes = "";
    vals.forEach((layer, i) => {
      nodes += text(
        X(i),
        18,
        i === 0 ? "Inputs" : i === vals.length - 1 ? "P(event)" : `Hidden ${i}`,
        "middle",
        14,
      );
      layer.forEach((v, j) => {
        if (i) {
          net.layers[i - 1][j].w.slice(0, -1).forEach((weight, k) => {
            edges += `<g opacity="${Math.min(0.76, 0.06 + Math.abs(weight) * 0.38)}">${line(X(i - 1), Y(i - 1, k), X(i), Y(i, j), tone(weight < 0 ? 1 : 0), 1 + Math.min(2, Math.abs(weight)))}</g>`;
          });
        }
        const name = i === 0 ? labels[j] : `Layer ${i}, unit ${j + 1}`;
        nodes +=
          `<circle cx="${X(i)}" cy="${Y(i, j)}" r="8.5" fill="var(--bg)" stroke="var(--line)"/>` +
          dot(X(i), Y(i, j), v < 0 ? 1 : 0, 4 + Math.min(4, Math.abs(v) * 3), `${name} · ${f(v, 4)}`);
        if (!i) nodes += text(X(i) - 14, Y(i, j) + 4, "x" + (j + 1), "end", 13);
        if (i === vals.length - 1) nodes += text(X(i) + 13, Y(i, j) + 4, pct(v, 0), "start", 13);
      });
    });
    return (
      svg(
        w,
        h,
        edges + nodes,
        "Network activations for one row. Each edge connects an input to the next layer with its learned weight.",
      ) +
      L.legend(["Positive", "Negative"]) +
      hint(
        "Larger nodes show larger absolute activations. Darker lines show larger absolute weights. Hover over a node to inspect its value.",
      )
    );
  }
  Object.assign(L, { network, training, loss });
  L.register({
    part: "nn",
    id: "neuron-step",
    lesson: "ml-backprop",
    art: "net",
    sec: "neural-networks-and-deep-learning",
    title: "A neuron, one update at a time",
    keywords:
      "logit sigmoid activation derivative backpropagation stochastic gradient descent loss binary cross entropy",
    blurb: "Watch one wrong guess change the strength of a connection.",
    intro: "With every weight at zero, the neuron starts at a 50% guess. Read the true answer for one training row and predict which way the next update should move the score.",
    init: (d) => ({ ...settings(d, true), features: d.features.slice(0, 2), lr: 0.1, updates: 0 }),
    controls: (c) =>
      hint(`Predict **${c.d.label}**. Start with every weight and the bias at zero.`) +
      features(c) +
      range(c.s, "row", "Training row", 1, L.split(c.d, c.s).train.length) +
      range(c.s, "lr", "Learning rate", 0.01, 1, 0.01) +
      hint("Choose another row to carry the current weights forward. Changing the inputs resets weights.") +
      btn("apply", "Apply one update", "pri"),
    change(c, key, ...args) {
      if (key.startsWith("use_")) {
        c.unit = null;
        c.s.updates = 0;
      }
      return L.modelChange(c, key, ...args);
    },
    action(c, key) {
      if (key !== "apply") return;
      c.unit = c.next.slice();
      c.s.updates++;
      c.draw();
    },
    compute(c) {
      const { s, d } = c,
        a = (c.design = L.design(d, s)),
        i = s.row - 1,
        y = a.y[i],
        x = [...a.X[i], 1],
        w = (c.unit ??= zeros(x.length));
      const z = dotProduct(x, w),
        p = sigmoid(z),
        g = x.map((v) => (p - y) * v);
      c.next = w.map((v, j) => v - s.lr * g[j]);
      const after = sigmoid(dotProduct(x, c.next));
      const curve = sequence(101, (i) => [i / 10 - 5, sigmoid(i / 10 - 5)]);
      const span = Math.max(5, Math.abs(z) * 1.1);
      return {
        title: `Training ID ${a.train[i].id} · ${s.target} = ${y}`,
        stats: [
          ["Updates", s.updates],
          ["Probability", pct(p, 2)],
          ["Current loss", f(loss(p, y), 4)],
          ["After update", f(loss(after, y), 4)],
        ],
        chart: L.plot({
          x: [-span, span],
          y: [0, 1],
          xLabel: "Weighted input z",
          yLabel: "Sigmoid probability",
          keys: ["Sigmoid", "Current row"],
          draw: ({ X, Y, path }) =>
            path(curve.map(([a]) => [(a * span) / 5, sigmoid((a * span) / 5)])) +
            dot(X(z), Y(p), 1, 7, `${f(z)} → ${pct(p)}`),
        }),
        actions: btn("apply", "Apply one update", "pri"),
        insight: `The neuron assigns **${pct(p, 2)}** probability to class 1. One more update on this row would move that to ${pct(after, 2)}. Repeatedly training on one row can hurt predictions on other rows.`,
        extra: tableMini(
          ["Term", "Input", "Weight", "Gradient", "Next weight"],
          [...s.features, "Bias"].map((k, j) => [k, f(x[j], 4), f(w[j], 4), f(g[j], 4), f(c.next[j], 4)]),
        ),
        walk: [
          [
            "Build the input vector",
            "Use training-set means and SDs to standardize the chosen inputs. Append 1 for the bias term.",
            `x = [${x.map((a) => f(a, 3)).join(", ")}]`,
          ],
          [
            "Forward pass",
            "Multiply inputs by their weights and sum, including the bias. Sigmoid maps that sum to a probability.",
            `z = ${x.map((v, i) => `(${f(v * w[i], 3)})`).join(" + ")} ≈ ${f(z, 4)}\np = 1/(1 + exp(−z)) ≈ ${f(p, 4)}`,
          ],
          [
            "Score the prediction",
            "Binary cross-entropy penalizes low probability assigned to the actual class. For a positive example, keep −log(p). For a negative one, keep −log(1 − p).",
            `Loss = −ln(${f(y ? p : 1 - p, 5)}) ≈ ${f(loss(p, y), 5)}`,
          ],
          [
            "Backpropagate and step",
            "The sigmoid and cross-entropy derivatives simplify to p − y at the logit. Multiply by each input to get its weight gradient. Subtract learning rate times gradient.",
            `∂L/∂w₁ = (${f(p, 4)} − ${y}) × ${f(x[0], 4)} ≈ ${f(g[0], 4)}\nw₁ next = ${f(w[0], 4)} − ${s.lr} × (${f(g[0], 4)}) ≈ ${f(c.next[0], 4)}`,
          ],
        ],
        tryIt:
          "Apply two updates. Switch to a row with the opposite label and watch the sign of the bias gradient. Then try a larger learning rate.",
        python: `import numpy as np
x = np.array(${JSON.stringify(x)})
w = np.array(${JSON.stringify(w)})
p = 1 / (1 + np.exp(-x @ w))
gradient = (p - ${y}) * x
print("p", p, "next weights", w - ${s.lr} * gradient)`,
        pythonNote: "This snippet uses the exact current vector and weights. Only NumPy is required.",
        quiz: [
          "What is the bias gradient when p = 0.8 and y = 1?",
          ["0.8", "−0.2", "0.2"],
          1,
          "The bias input is 1. The gradient is (p − y) × 1, so subtracting it increases the bias.",
        ],
      };
    },
  });

  const stop = (c) => {
    c.playing = false;
    cancelAnimationFrame(c.frame);
  };
  const maxEpoch = 200;
  function advance(c) {
    if (c.disposed || !c.playing) return;
    c.run.epoch();
    if (c.run.history.length > maxEpoch) stop(c);
    c.draw();
    if (c.playing) c.frame = requestAnimationFrame(() => advance(c));
  }
  L.register({
    part: "nn",
    id: "network-builder",
    lesson: "neurons",
    art: "net",
    sec: "neural-networks-and-deep-learning",
    title: "Build and train a neural network",
    keywords:
      "neural net MLP Adam SGD backpropagation learning rates hidden layers validation activations TensorFlow Keras training",
    blurb: "Follow one input from its original measurement to a probability, then teach the network with examples.",
    intro: "Pick the event you want to predict. Inside each layer, trace what one neuron receives, how it combines those numbers and what it passes to the next layer.",
    init: (d) => ({
      ...settings(d, true),
      depth: 2,
      width: 6,
      activation: "tanh",
      lr: 0.01,
      batch: 32,
      optimizer: "adam",
      penalty: 0,
    }),
    controls: (c) =>
      hint(`Output · **${c.d.label}**. Changing the setup reinitializes the network.`) +
      range(c.s, "depth", "Hidden layers", 1, 3) +
      range(c.s, "width", "Units per layer", 1, 10) +
      select(c.s, "activation", "Hidden activation", ["tanh", "relu", "sigmoid"]) +
      select(c.s, "optimizer", "Optimizer", [
        ["adam", "Adam"],
        ["sgd", "Mini-batch SGD"],
      ]) +
      select(c.s, "lr", "Learning rate", [0.001, 0.005, 0.01, 0.03, 0.1]) +
      select(c.s, "batch", "Batch size", [8, 16, 32, 64]) +
      select(c.s, "penalty", "L2 penalty", [0, 0.001, 0.01, 0.1]) +
      features(c) +
      holdout(c) +
      range(c.s, "row", "Trace validation row", 1, Math.round(L.split(c.d, c.s).train.length * 0.2)),
    change(c, k, ...args) {
      stop(c);
      if (k !== "row") {
        c.run = null;
        c.final = null;
      }
      return L.modelChange(c, k, ...args);
    },
    action(c, key) {
      if (key === "test-net") {
        stop(c);
        c.final = c.run.final();
        c.draw();
        return;
      }
      if (!["play", "step", "reset-net"].includes(key)) return;
      const play = !c.playing && key === "play";
      stop(c);
      if (key === "reset-net") {
        c.run = null;
        c.final = null;
      } else if (key === "step" && !c.final && c.run.history.length <= maxEpoch) c.run.epoch();
      else if (play && !c.final) {
        c.playing = true;
        return advance(c);
      }
      c.draw();
    },
    compute(c) {
      const { s, d } = c;
      c.cancel = () => stop(c);
      const { a, net, sizes, history, idx } = (c.run ??= training(d, s));
      const last = history.at(-1),
        epoch = history.length - 1;
      const best = history.reduce((i, e, j) => (e.valid < history[i].valid ? j : i), 0);
      const parameters = sum(sizes.slice(1).map((n, i) => (sizes[i] + 1) * n));
      const curves = ["train", "valid"].map((k) => history.map((v, i) => [i, v[k]]));
      const x = a.Z[s.row - 1],
        activations = net.forward(x);
      const buttons =
        (c.final || epoch >= maxEpoch
          ? ""
          : btn("play", c.playing ? "Pause" : "Train", "pri") + btn("step", "+1 epoch")) +
        btn("reset-net", "Reset weights");
      const test = c.final
        ? L.note(
            `**Locked test result** · ${c.final.n} rows · loss ${f(c.final.bce, 4)} · accuracy ${pct(c.final.accuracy)} · AUC ${f(c.final.auc, 3)}. Reset weights to start another experiment. Reserve fresh rows if you tune again.`,
          )
        : `<div class="row">${btn("test-net", "Stop and score test set")}<span class="exp-hint">Freezes these weights for evaluation.</span></div>`;
      const snippet = `import pandas as pd
import tensorflow as tf
from sklearn.preprocessing import StandardScaler
from tensorflow import keras

df = pd.read_csv("observations.csv")
cols = ${JSON.stringify(s.features)}
train, val, test = ${JSON.stringify(a.idx.train)}, ${JSON.stringify(a.idx.test)}, ${JSON.stringify(idx.test)}
scaler = StandardScaler().fit(df.iloc[train][cols])
X = scaler.transform(df[cols])
y = df["${s.target}"].to_numpy()
tf.keras.utils.set_random_seed(${d.seed})
reg = keras.regularizers.L2(${s.penalty / 2})
model = keras.Sequential([
    keras.Input(shape=(len(cols),)),
${sequence(s.depth, () => `    keras.layers.Dense(${s.width}, activation="${s.activation}", kernel_regularizer=reg),`).join("\n")}
    keras.layers.Dense(1, activation="sigmoid", kernel_regularizer=reg)
])
optimizer = keras.optimizers.${s.optimizer === "adam" ? "Adam" : "SGD"}(learning_rate=${s.lr})
model.compile(optimizer, loss="binary_crossentropy", metrics=["accuracy"])
model.fit(X[train], y[train], validation_data=(X[val], y[val]),
          epochs=${Math.max(1, epoch)}, batch_size=${s.batch})
print(model.evaluate(X[test], y[test]))`;
      return {
        title: sizes.join(" → "),
        actions: `<div class="row">${buttons}</div>`,
        stats: [
          ["Epoch", epoch],
          ["Train loss", f(last.train, 4)],
          ["Validation loss", f(last.valid, 4)],
          ["Val. accuracy", pct(last.accuracy)],
        ],
        chart:
          diagram(net, x, s.features) +
          `<h3>Loss by epoch</h3>` +
          L.lines(
            curves,
            "Epoch",
            "Binary cross-entropy",
            ["Training", "Validation"],
            [0, Math.max(0.1, ...history.flatMap((v) => [v.train, v.valid])) * 1.06],
          ),
        insight: `**${parameters} trainable parameters.** Lowest validation loss so far was ${f(history[best].valid, 4)} at epoch ${best}. ${epoch > best + 4 ? "If training loss keeps dropping while validation loss climbs, the model may be overfitting." : "Compare the two curves before deciding when to stop."}`,
        extra:
          test +
          detail(
            "Trace validation ID " + a.test[s.row - 1].id,
            tableMini(
              ["Layer", "Values"],
              activations.map((z, i) => [
                i === 0 ? "Inputs" : i === s.depth + 1 ? "Output" : "Hidden " + i,
                z.map((v) => f(v, 3)).join(" · "),
              ]),
            ) + hint(`Inputs in order → ${s.features.join(", ")}. True label = ${a.actual[s.row - 1]}.`),
          ),
        walk: [
          [
            "Split before scaling",
            "Hold back the test rows, then reserve 20% of the remainder for monitoring validation loss. Only training rows supply scaler statistics and gradients.",
            `Train ${a.X.length} · validation ${a.Z.length} · test ${idx.test.length}`,
          ],
          [
            "Connect the layers",
            `Each dense unit learns one weight per incoming value plus a bias. Apply ${s.activation} in the hidden layers and sigmoid in the output.`,
            `${sizes
              .slice(1)
              .map((v, i) => `(${sizes[i]} + 1) × ${v}`)
              .join(" + ")} = ${parameters}`,
          ],
          [
            "Forward pass and loss",
            "An epoch visits every training row in shuffled batches. The plotted losses are mean binary cross-entropies, excluding the L2 term. The 0.5 decision cutoff affects accuracy only.",
            `Validation row ${s.row} → p = ${f(activations.at(-1)[0], 4)} · y = ${a.actual[s.row - 1]}`,
          ],
          [
            "Backpropagate and update",
            `Start with p − y. Send the gradient back through each weight and activation derivative. Average over the batch. Add λw to non-bias gradients. ${s.optimizer === "adam" ? "Adam tracks running first and second gradient moments for each parameter." : "SGD subtracts the learning rate times each average gradient."}`,
            `${Math.ceil(a.X.length / s.batch)} updates per epoch · learning rate ${s.lr}`,
          ],
          [
            "Choose when to stop",
            "The trainer stops automatically at 200 epochs. It scores the current weights when you request the test result. To revisit an earlier epoch, reset and step through the same deterministic training sequence.",
          ],
        ],
        tryIt:
          "Train with one narrow layer. Reset and try three wide layers. Look for the epoch where validation loss stops improving, then compare SGD and Adam.",
        python: snippet,
        pythonNote:
          "Use TensorFlow, pandas and scikit-learn. This recreates the architecture and row split for at least one epoch. Initializers, batch order and loss reporting can differ.",
        quiz: [
          "Which rows may influence the stopping decision?",
          ["Validation rows", "The final test rows", "Only the rows with correct predictions"],
          0,
          "Validation performance guides training choices. Using the final test score to tune would make it optimistic.",
        ],
      };
    },
  });
}
