{
  const F = window.FG,
    L = F.studio,
    { esc, $, $$ } = F,
    { fmt: f, pct } = L;
  // Each source is observed in advance. All names are fixed because the same
  // columns are also available in the SQLite worker and Python exports.
  L.lessonRecipes = {
    fiber: [
      {
        name: "cost_per_mbps",
        keys: ["bill", "speed"],
        op: "÷",
        unit: "dollars per Mbps",
        title: "What does a unit of speed cost?",
        why: "Two customers both pay $60. One gets 100 Mbps and the other gets 300. The bill alone hides that difference. Divide the monthly bill by plan speed to compare the price for one Mbps.",
        source:
          "Take the recurring charge from the last invoice and the download speed from the plan in effect that day. Use the same currency and speed units for everyone.",
        check:
          "$60 ÷ 100 = $0.60 per Mbps. $60 ÷ 300 = $0.20 per Mbps. A higher result means the customer pays more for the same amount of speed.",
      },
      {
        name: "repeat_tickets",
        keys: ["tickets"],
        op: "≥",
        cut: 2,
        unit: "repeat issue flag",
        title: "Has the customer contacted support repeatedly?",
        why: "One issue may be a fluke. Two or more could signal recurring trouble. This flag groups everyone with two or more tickets together. Try the full count too.",
        source:
          "Count distinct ticket IDs opened in the 30 days before prediction. Three replies on ticket 15 plus one message on ticket 23 give two tickets.",
        check: "1 ticket gives 0. Both 2 and 5 tickets give 1. Two is a hypothesis you can test.",
      },
    ],
    retail: [
      {
        name: "minutes_per_visit",
        keys: ["minutes", "sessions"],
        op: "÷",
        unit: "minutes per visit",
        title: "How long is a typical visit?",
        why: "Twelve minutes could mean one long shopping trip or six quick checks. Divide total time by the number of visits to separate duration from frequency.",
        source:
          "Add up active time before checkout and count distinct session IDs in that same window. Convert seconds to minutes first.",
        check: "12 minutes ÷ 6 visits = 2 minutes per visit. A zero visit count would make the rate unknown.",
      },
      {
        name: "has_items",
        keys: ["cart"],
        op: "≥",
        cut: 1,
        unit: "cart flag",
        title: "Is anything in the basket?",
        why: "Going from zero to one item may matter more than adding another item to a full cart. Make a yes or no variable and compare it with the count.",
        source: "Sum quantities in the latest cart snapshot before the purchase decision. Remove deleted items.",
        check: "An empty basket gives 0. One or more items give 1.",
      },
    ],
    hockey: [
      {
        name: "two_days_rest",
        keys: ["rest"],
        op: "=",
        cut: 2,
        unit: "two-day rest flag",
        title: "Was there a two-day break?",
        why: "In these simulated games two days off help more than one or three. A straight increase per day would miss that pattern.",
        source:
          "Count complete days off between the previous game and puck drop. Monday to Thursday leaves Tuesday and Wednesday free.",
        check: "A two-day break gives 1. Every other break gives 0.",
      },
      {
        name: "shots_times_rest",
        keys: ["shots", "rest"],
        op: "×",
        unit: "shots per game × rest days",
        title: "Could rest change how much shots matter?",
        why: "Multiply two measurements to let the model test whether the value of shot volume depends on rest. Keep the separate inputs for comparison.",
        source: "Average shots from completed games and count full days off before this game.",
        check:
          "30 shots per game × 2 days off = 60. This is a combined feature, never a count of shots in the upcoming game.",
      },
    ],
    homes: [
      {
        name: "area_per_bedroom",
        keys: ["sqft", "beds"],
        op: "÷",
        unit: "sq ft per bedroom",
        title: "How much space comes with each bedroom?",
        why: "Two homes with the same area can have very different layouts. Divide total living area by bedrooms to summarize that difference.",
        source:
          "Use finished living area and the number of bedrooms from the original listing. Exclude later remodeling.",
        check:
          "1,800 sq ft ÷ 3 bedrooms = 600. This includes shared space, so it does not measure actual bedroom size.",
      },
      {
        name: "near_downtown",
        keys: ["distance"],
        op: "≤",
        cut: 5,
        unit: "location flag",
        title: "Is the home within five miles?",
        why: "A location premium may drop off quickly close to downtown. Try a nearby group and compare it with the exact distance.",
        source:
          "Measure miles to the same downtown landmark for every listing using one consistent distance rule.",
        check: "A listing 4 miles away gives 1. A listing 8 miles away gives 0. Five miles is a trial boundary.",
      },
    ],
  };
  for (const [key, d] of Object.entries(L.datasets))
    if (d.lessons) {
      L.lessonRecipes[key] = d.lessons;
      Object.assign(L.inputSources, d.sources);
      Object.assign(L.inputReasons, d.reasons);
    }
  const operation = {
    "+": (a, b) => a + b,
    "−": (a, b) => a - b,
    "÷": (a, b) => a / b,
    "×": (a, b) => a * b,
    "≥": (a, b) => +(a >= b),
    "=": (a, b) => +(a === b),
    "≤": (a, b) => +(a <= b),
  };
  const expression = (r) => `${r.keys[0]} ${r.op} ${r.cut ?? r.keys[1]}`;
  const calculate = (r, row) => operation[r.op](row[r.keys[0]], r.cut ?? row[r.keys[1]]);
  L.addDerived = (d, r) => {
    if (d.features.includes(r.name)) return;
    const values = d.rows.map((row) => calculate(r, row));
    if (!values.every(Number.isFinite))
      throw Error("This calculation needs complete inputs and a nonzero divisor.");
    d.derived ??= {};
    d.derived[r.name] = r;
    d.features.push(r.name);
    d.numeric.push(r.name);
    d.fields[r.name] = `${expression(r)} · ${r.unit}`;
    d.rows.forEach((row, i) => (row[r.name] = values[i]));
  };
  const button = (cmd, label, pri = false) =>
    `<button type="button" class="btn sm ${pri ? "pri" : ""}" data-teach="${esc(cmd)}">${esc(label)}</button>`;
  const select = (label, key, options, v) =>
    `<label class="teach-field"><span>${esc(label)}</span><select data-teach-pick="${esc(key)}">${L.options(options, v)}</select></label>`;
  const strip = (...items) => `<div class="teach-actions">${items.join("")}</div>`;
  const calc = (s) => `<div class="teach-math">${esc(s)}</div>`;
  const explain = (s) => `<p class="teach-explain">${s}</p>`;
  const valueSource = (d, k) => {
    if (d.derived?.[k]) return d.derived[k].source;
    if (L.inputSources[k]) return L.inputSources[k];
    if (k === d.amount)
      return d.lessons
        ? d.value + ". Record the result after the observation period."
        : {
            fiber: "Sum charges minus credits over the next quarter. These dollars become known later.",
            hockey: "Count goals the team scores by the end of this game.",
            retail: "Sum order totals in the next 30 days, including zero for a shopper who buys nothing.",
            homes: "Divide the final sale price in dollars by 1,000. A $325,000 sale is recorded as 325.",
          }[d.key];
    if (k === d.label)
      return `Use 1 if this happened and 0 otherwise. ${d.event}. Only completed observation periods give you a reliable answer.`;
    return "This measurement was generated at random for comparison. Any apparent improvement may be a coincidence.";
  };
  const displayRow = (c) =>
    c.run?.a.test[c.s.row - 1] ??
    c.design?.train[c.s.row - 1] ??
    c.result?.scenario?.test?.[c.s.row - 1] ??
    c.d.rows[0];
  const rules = {
    "÷": [
      "Divide · for each unit",
      "per",
      "Divide when you want a rate. Put the total first and the quantity it covers second. A zero in the second column makes the rate undefined.",
    ],
    "×": [
      "Multiply · combine effects",
      "times",
      "Multiply to try an interaction. For example, a speed that matters more on expensive plans might be useful alongside the bill and speed separately. Check whether this improves validation.",
    ],
    "−": [
      "Subtract · find the gap",
      "minus",
      "Use a difference for two measurements with the same units. Put the later value first to calculate growth. Subtracting dollars from months would give a meaningless number.",
    ],
    "+": [
      "Add · find the total",
      "plus",
      "Use a sum only if the quantities use the same units and do not overlap. A ticket count plus a dollar amount has no meaningful total.",
    ],
  };
  function customRule(c, state) {
    const { d, s } = c;
    const keys = Object.keys(d.vars).filter((k) => k !== s.target);
    const first = keys.includes(state.left) ? state.left : keys[0];
    const others = keys.filter((k) => k !== first);
    const second = others.includes(state.right) ? state.right : others[0];
    const op = state.op ?? "÷",
      [, suffix, why] = rules[op];
    const name = `${first}_${suffix}_${second}`;
    return {
      keys: [first, second],
      name,
      op,
      why,
      unit: "calculated input",
      source: keys
        .filter((k) => [first, second].includes(k))
        .map((k) => valueSource(d, k))
        .join(" "),
      custom: true,
    };
  }
  function customPanel(c, state, row, active) {
    const { d, s } = c;
    const r = customRule(c, state),
      [a, b] = r.keys;
    const options = Object.keys(d.vars)
      .filter((k) => k !== s.target)
      .map((k) => [k, k + " · " + d.fields[k]]);
    const zero = r.op === "÷" && d.rows.some((row) => row[b] === 0);
    const exists = active(r.name);
    return `<p>Choose two measurements you would know in advance. We keep the answer and row ID out of this list. Say what the result would mean before you add it.</p>
      ${select("First column", "left", options, a)}
      ${select(
        "How to combine them",
        "op",
        Object.entries(rules).map(([key, [label]]) => [key, label]),
        r.op,
      )}
      ${select(
        "Second column",
        "right",
        options.filter(([key]) => key !== a),
        b,
      )}
      ${explain(esc(r.why))}
      <p><b>Where the two values come from</b> · ${esc(r.source)}</p>
      ${
        zero
          ? explain(`At least one row has zero for ${esc(b)}. Choose a different divisor or try another rule.`)
          : calc(
              `${r.name} = ${expression(r)}\nRow ${row.id} · ${row[a]} ${r.op} ${row[b]} ≈ ${f(calculate(r, row), 5)}`,
            ) +
            (exists
              ? explain(`The lab is using <b>${esc(r.name)}</b> on all ${d.n} rows.`)
              : strip(button("formula", `+ Add ${r.name}`, true)))
      }`;
  }
  // Derivations always use raw sources. An edited source updates every dependent value.
  L.rawKeys = (d, features) => [...new Set(features.flatMap((k) => d.derived?.[k]?.keys ?? [k]))];
  L.withDerived = (d, features, raw) => {
    const result = { ...raw };
    for (const k of features) {
      const r = d.derived?.[k];
      if (r) result[k] = calculate(r, raw);
    }
    return result;
  };
  L.previewRow = (c, ui) => {
    const { d, s, lab } = c,
      base = ui.row(),
      edit = ui.state.edited;
    const scenario = c.run?.a ?? c.design ?? c.result?.scenario;
    const keys = L.rawKeys(d, s.features);
    const raw = L.withDerived(d, s.features, { ...base, ...edit });
    const encode = (row) => (s.scale ? scenario.encoder.row(row) : s.features.map((k) => row[k]));
    const x = encode(raw);
    const score = (encoded) =>
      c.run
        ? c.run.net.predict(encoded)
        : c.design
          ? 1 / (1 + Math.exp(-(L.sum(encoded.map((v, j) => v * c.unit[j])) + c.unit.at(-1))))
          : scenario.model.predict(encoded);
    const original = score(encode(base)),
      now = score(x);
    const show = (v) => (s.binary ? pct(v, 2) : f(v, 4));
    const network = lab.id === "network-builder";
    const trace = network ? c.run.net.forward(x) : null;
    const fields = keys
      .map((k) => {
        const values = d.rows.map((r) => r[k]);
        return `<label class="teach-field"><span>${esc(k)} · ${esc(d.fields[k])}</span>
      <input aria-label="${esc(k)}" required data-raw="${esc(k)}" type="number" step="${values.every(Number.isInteger) ? "1" : "any"}" min="0" ${k === "variant" ? 'max="1"' : ""} value="${esc(raw[k])}">
      <small>Sample range ${f(Math.min(...values), 4)} to ${f(Math.max(...values), 4)}</small></label>`;
      })
      .join("");
    const outside = keys.some(
      (k) => raw[k] < Math.min(...d.rows.map((r) => r[k])) || raw[k] > Math.max(...d.rows.map((r) => r[k])),
    );
    const untrained = (network && c.run.history.length === 1) || (c.design && !s.updates);
    return `${untrained ? explain("These are the starting weights. Go back one step to train before interpreting the result.") : ""}
       <form class="teach-predict"><div class="teach-pair">${fields}</div>
       <div class="teach-actions"><button class="btn sm pri" type="submit">Use my numbers →</button>${button("restore", "Restore row")}</div></form>
       <div class="teach-result" tabindex="-1">
       ${calc(`${s.target} · original row ${base.id} → your example\n${show(original)} → ${show(now)}`)}
       ${outside ? explain("One or more entries fall outside the sample range. Predictions there may be unreliable.") : ""}
       ${explain(`Each measurement goes through the same steps used during training. ${s.binary ? `The number is the estimated chance of ${esc(d.event.toLowerCase())}.` : `The result is in the units of ${esc(d.fields[s.target])}.`} Changing a prediction does not prove that changing the input would cause that outcome.`)}
       ${F.tableMini(
         ["Input", "Value or calculation", "Model reads"],
         s.features.map((k, j) => {
           const rec = d.derived?.[k];
           return [
             k,
             rec ? `${raw[rec.keys[0]]} ${rec.op} ${rec.cut ?? raw[rec.keys[1]]} ≈ ${f(raw[k], 5)}` : f(raw[k], 5),
             f(x[j], 5),
           ];
         }),
       )}
       ${
         network
           ? trace
               .slice(1)
               .map((output, l) => {
                 const u = l === s.depth ? 0 : Math.min(+ui.state["unit" + l] || 0, s.width - 1);
                 const weights = c.run.net.layers[l][u].w;
                 const pieces = trace[l].map((v, j) => v * weights[j]);
                 const bias = weights.at(-1),
                   total = L.sum(pieces) + bias;
                 return `<details><summary>${l === s.depth ? "Output" : `Hidden layer ${l + 1} · neuron ${u + 1}`} → ${f(output[u], 5)}</summary>
          ${F.tableMini(
            ["From", "Signal", "Weight", "Contribution"],
            pieces.map((v, j) => [
              l ? `Neuron ${j + 1}` : s.features[j],
              f(trace[l][j], 4),
              f(weights[j], 4),
              f(v, 4),
            ]),
          )}
          ${calc(`Total ${f(L.sum(pieces), 4)} + bias (${f(bias, 4)}) ≈ ${f(total, 4)}\n${l === s.depth ? "sigmoid" : s.activation} → ${f(output[u], 5)}`)}</details>`;
               })
               .join("")
           : ""
       }</div>`;
  };
  function variables(c, ui) {
    const { d, s } = c,
      { state } = ui;
    const model = !!s.features,
      row = displayRow(c),
      available = (k) => k !== s.target && !d.derived?.[k]?.keys.includes(s.target);
    const recipes = L.lessonRecipes[d.key].filter((r) => r.keys.every(available));
    const candidates = model
      ? d.features.filter(available)
      : Array.from($('[data-field="v"]', c.controls)?.options ?? [], (o) => o.value);
    const active = (k) => (model ? s.features.includes(k) : s.v === k);
    const k = candidates.includes(state.field)
      ? state.field
      : model
        ? (candidates.find((key) => !active(key) && key !== d.features[4]) ?? candidates[0])
        : s.v;
    const r = recipes.find((r) => r.name === state.recipe) ?? recipes[0];
    const selected = model ? s.features : [s.v];
    const label = model ? "Inputs in this model" : "Column being measured";
    let content = `<div class="teach-current"><b>${label}</b> ${selected.map(esc).join(", ")}</div>`;
    if (model)
      content += `<details class="teach-inputs"><summary>Where does each input come from?</summary>
      <p>For row ${row.id}, these are the values before scaling. Each position in the model gets its own number.</p>
      ${selected
        .map((key, i) => {
          const rec = d.derived?.[key];
          const value = rec
            ? `${row[rec.keys[0]]} ${rec.op} ${rec.cut ?? row[rec.keys[1]]} ≈ ${f(row[key], 5)}`
            : row[key];
          return `<div><b>${i + 1}. ${esc(key)} = ${esc(value)}</b><p>${esc(d.fields[key])}</p>
          <p><b>How to get it</b> · ${esc(valueSource(d, key))}</p>
          <p><b>Why try it</b> · ${esc(rec?.why ?? L.inputReasons[key] ?? "This column is random. Use it to check how often chance looks useful.")}</p></div>`;
        })
        .join("")}</details>`;
    const view = state.mode ?? (r ? "make" : "pick");
    content += strip(
      button("mode:pick", model ? "Choose a column" : "Change column", view === "pick"),
      r ? button("mode:make", "+ Add variable", view === "make") : "",
      button("mode:custom", "My own formula", view === "custom"),
    );
    if (view === "custom") content += customPanel(c, state, row, active);
    else if (view === "make" && r) {
      const added = active(r.name);
      const a = row[r.keys[0]],
        b = r.cut ?? row[r.keys[1]],
        v = calculate(r, row);
      const opName = { "÷": "Divide", "×": "Multiply", "≥": "At least", "≤": "At most", "=": "Exactly" };
      const opts = r.cut == null ? ["÷", "×"] : ["≥", "≤", "="];
      const controls = state.correct
        ? `<p class="teach-good">Correct. ${esc(r.check)}</p>
        ${calc(`${r.name} = ${expression(r)}\nRow ${row.id} · ${f(a, 4)} ${r.op} ${f(b, 4)} = ${f(v, 5)} ${r.unit}`)}
        ${added ? explain(`<b>${esc(r.name)} is in use.</b> We repeated this calculation for all ${d.n} rows. ${model ? `Each row now sends ${s.features.length} numbers to the model.` : "The lab now measures this new column."}`) : strip(button("derive:" + r.name, `Add ${r.name} to this lab →`, true))}`
        : `<p><b>Which rule gives ${esc(r.unit)}?</b></p>${strip(...opts.map((op) => button("op:" + op, `${opName[op]} · ${a} ${op} ${b}`)))}
        ${state.wrong ? explain(`Try again. ${r.op === "÷" ? "“Per” asks how much for one. Split the total into equal parts." : r.op === "×" ? "Here we want to combine both values in a product." : r.op === "=" ? "Only the exact value should count." : r.op === "≥" ? "The boundary and all larger numbers count." : "The boundary and all smaller numbers count."}`) : ""}`;
      content += `${
        recipes.length > 1
          ? select(
              "What do you want to find?",
              "recipe",
              recipes.map((v) => [v.name, v.title]),
              r.name,
            )
          : `<b>${esc(r.title)}</b>`
      }
      <p>${esc(r.why)}</p><p class="teach-small"><b>Where to look</b> · ${esc(r.source)}</p>
      <div class="teach-values">${r.keys.map((key) => `<div><small>${esc(key)} · row ${row.id}</small><strong>${esc(row[key])}</strong></div>`).join("")}</div>${controls}`;
    } else if (k) {
      content +=
        select(
          model ? "Choose a variable" : "Choose a measurement",
          "field",
          candidates.map((key) => [key, key + " · " + d.fields[key]]),
          k,
        ) +
        `<p>${esc(valueSource(d, k))}</p>` +
        calc(`Row ${row.id} · ${k} = ${row[k]}`) +
        explain(
          esc(
            d.derived?.[k]?.why ??
              L.inputReasons[k] ??
              (k === d.amount || k === d.label
                ? `This is an outcome. Here you are measuring it directly.`
                : "Use this random column to see how easily noise can appear useful."),
          ),
        ) +
        (model
          ? active(k) && s.features.length === 1
            ? "<small>Keep one input selected. Add another before removing this one.</small>"
            : strip(button("feature:" + k, active(k) ? `Remove ${k}` : `+ Add ${k}`, !active(k)))
          : strip(button("measure:" + k, active(k) ? "Use current column" : `Use ${k}`, true)));
    }
    if (model)
      content += `<small>Changing inputs starts a new fit. Use only facts available before the outcome.</small>`;
    return content;
  }
  L.mountCoach = (c, guide, api) => {
    const { lab, root } = c;
    const panel = document.createElement("section");
    panel.className = "teach";
    panel.setAttribute("aria-label", "Learn by doing");
    guide.before(panel);
    let state = { index: 0 },
      pages,
      prev = "",
      closed = false;
    let snapshot;
    const steps = () => (snapshot ??= api.steps());
    const live = (i) => calc(steps()[i].live.replaceAll("**", ""));
    const examples = (i, indices) =>
      strip(
        ...steps()[i].examples.flatMap(([name], n) =>
          !indices || indices.includes(n) ? [button(`example:${i}:${n}`, name)] : [],
        ),
      );
    const ui = {
      button,
      strip,
      calc,
      explain,
      select,
      steps,
      live,
      examples,
      state,
      variables: () => variables(c, ui),
      row: () => displayRow(c),
      source: (k) => valueSource(c.d, k),
    };
    const refresh = () => {
      if (closed) return;
      snapshot = null;
      if (c.s?.features) {
        const signature = [c.s.target, c.s.row, ...c.s.features].join("|");
        if (signature !== state.signature) {
          state.edited = null;
          state.signature = signature;
        }
      }
      pages = L.coachLessons(c, ui);
      state.index = Math.min(state.index, pages.length - 1);
      const i = state.index,
        page = pages[i];
      const selectData = c.d
        ? `<div class="teach-data">${select(
            "Dataset",
            "dataset",
            Object.entries(L.datasets).map(([k, d]) => [k, d.name]),
            c.d.key,
          )}<a href="#start">Choose another question →</a></div>`
        : "";
      const why = L.reasons[lab.id];
      const how =
        i === 0 && why
          ? `<details class="teach-why"><summary>Why this method?</summary><p>${esc(why[1])}</p></details>`
          : "";
      const html = `<div class="teach-head"><b>Learn by doing · ${i + 1} of ${pages.length}</b>${button("hide", "Full walkthrough ↓")}</div>
       <div class="teach-progress" aria-hidden="true">${pages.map((_, j) => `<i class="${j <= i ? "on" : ""}"></i>`).join("")}</div>
       <div class="teach-body">${i === 0 ? selectData : ""}<h3 tabindex="-1">${esc(page.title)}</h3>
       <p>${F.md(page.why)}</p>${how}${page.body()}
       <div class="teach-note" role="status">${state.notice ? esc(state.notice) : ""}</div></div>
       <div class="teach-bottom">${i ? button("back", "← Back") : button("detail", "See full calculation")}
       ${button("next", i + 1 < pages.length ? `Next · ${pages[i + 1].short} →` : "Continue in the lab →", true)}</div>`;
      if (html === prev) return;
      prev = html;
      const focus = document.activeElement;
      const key = panel.contains(focus) ? focus.dataset.teachPick || focus.dataset.teach : null;
      const expanded = new Set($$("details[open]>summary", panel).map((el) => el.textContent));
      panel.innerHTML = html;
      for (const summary of $$("details>summary", panel))
        if (expanded.has(summary.textContent)) summary.parentElement.open = true;
      if (key)
        $$("select,button", panel)
          .find((x) => (x.dataset.teachPick || x.dataset.teach) === key)
          ?.focus({ preventScroll: true });
    };
    const scroll = () => {
      panel.scrollIntoView({ block: "start" });
      $("h3", panel)?.focus({ preventScroll: true });
    };
    const advance = (i) => {
      state.index = i;
      state.notice = "";
      state.choice = null;
      refresh();
      scroll();
    };
    const compact = () => {
      closed = true;
      prev = "";
      panel.innerHTML = `<div class="teach-head"><b>Learn by doing</b>${button("resume", "Resume lesson ↑")}</div>`;
    };
    function set(k, v) {
      api.apply(k, v);
    }
    const lessonAction = (key, v) => {
      if (v !== null && typeof v === "object") {
        for (const [name, value] of Object.entries(v)) set(name, value);
      } else set(key, v);
    };
    function change(key, value) {
      state.notice = "";
      if (key === "recipe") {
        state.correct = false;
        state.wrong = false;
      }
      state[key] = value;
      refresh();
    }
    panel.onchange = (e) => {
      if (e.target.dataset.teachPick === "dataset") {
        api.apply("#exp-source", e.target.value);
        return;
      }
      if (e.target.dataset.teachPick) change(e.target.dataset.teachPick, e.target.value);
    };
    panel.onsubmit = (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(
        $$("[data-raw]", panel).map((input) => [input.dataset.raw, input.valueAsNumber]),
      );
      const next = L.withDerived(c.d, c.s.features, raw);
      if (!Object.values(next).every((x) => Number.isFinite(x) && Math.abs(x) < 1e12)) {
        $(".teach-note", panel).textContent =
          "Check your numbers. Use a nonzero divisor and measurements smaller than a trillion.";
        $(".teach-note", panel).scrollIntoView({ block: "center" });
        return;
      }
      state.edited = raw;
      state.notice = "";
      prev = "";
      refresh();
      $(".teach-result", panel).focus({ preventScroll: true });
      $(".teach-result", panel).scrollIntoView({ block: "start" });
    };
    panel.onclick = (e) => {
      const el = e.target.closest("[data-teach]");
      if (!el) return;
      e.stopPropagation();
      const [cmd, key, arg] = el.dataset.teach.split(":");
      const page = pages[state.index];
      if (cmd === "resume") {
        closed = false;
        refresh();
        scroll();
        return;
      }
      if (cmd === "back") return advance(state.index - 1);
      if (cmd === "next" && state.index + 1 < pages.length) return advance(state.index + 1);
      if (["hide", "detail", "next"].includes(cmd)) {
        compact();
        api.open(cmd === "hide" ? 0 : page.jump);
        return;
      }
      if (cmd === "variables") return c.openVariable();
      if (cmd === "predict") return advance(pages.length - 1);
      if (cmd === "restore") {
        state.edited = null;
        prev = "";
        state.notice = "";
        return refresh();
      }
      if (cmd === "mode") return change("mode", key);
      state.notice = "";
      if (cmd === "example") {
        const step = steps()[+key],
          example = step.examples[+arg];
        if (!example) return;
        lessonAction(step.target, example[1]);
        state.notice = `Applied “${example[0]}” to the lab.`;
      }
      if (cmd === "locate") return api.show(steps()[+key].target);
      if (cmd === "use") set(key, arg === "click" ? null : arg);
      if (cmd === "feature") {
        state.scaleKey = key;
        set("use_" + key, !c.s.features.includes(key));
      }
      if (cmd === "measure") set("v", key);
      if (cmd === "op") {
        const r = L.lessonRecipes[c.d.key].filter((r) => !r.keys.includes(c.s.target));
        const expected = r.find((v) => v.name === state.recipe) ?? r[0];
        state.correct = key === expected.op;
        state.wrong = !state.correct;
      }
      if (cmd === "derive" || cmd === "formula") {
        const r = cmd === "formula" ? customRule(c, state) : L.lessonRecipes[c.d.key].find((r) => r.name === key);
        if (!r || r.keys.includes(c.s.target)) return;
        L.addDerived(c.d, r);
        c.inputs();
        if (c.s.features) set("use_" + r.name, true);
        else set("v", r.name);
        state.field = r.name;
        state.scaleKey = r.name;
        if (!$(".exp-preview", c.root).hidden) $('[data-action="preview"]', root).click();
      }
      if (cmd === "choice") state.choice = +key;
      if (cmd === "custom") page.act?.(key, arg, api);
      refresh();
    };
    c.openVariable = () => {
      const idx = pages.findIndex((p) => p.variables);
      if (idx < 0) return;
      state.mode = "make";
      closed = false;
      advance(idx);
    };
    if (c.controls)
      c.controls.addEventListener("click", (e) => {
        if (e.target.closest("[data-new-variable]")) c.openVariable();
      });
    refresh();
    return { refresh, element: panel };
  };
}
