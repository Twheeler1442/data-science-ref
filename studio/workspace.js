{
  const F = window.FG,
    L = F.studio;
  const { esc, $, $$, tableMini } = F;
  const { fmt } = L;
  L.labs = [];
  L.groups = { stats: "Statistics", sql: "SQL", ml: "Machine learning", nn: "Neural networks", excel: "Excel" };
  L.register = (lab) => {
    lab.guided = true;
    lab.thumb = L.cover(lab.art);
    lab.keywords = [L.groups[lab.part], lab.keywords, lab.lesson].join(" ");
    L.labs.push(lab);
    F.labs.push(lab);
  };
  const options = (entries, value) =>
    entries
      .map((entry) => {
        const [k, name] = Array.isArray(entry) ? entry : [entry, entry];
        return `<option value="${esc(k)}"${String(k) === String(value) ? " selected" : ""}>${esc(name)}</option>`;
      })
      .join("");
  function select(s, key, label, entries, help = "") {
    return `<label class="exp-input"><span>${esc(label)}</span><select data-field="${key}">${options(entries, s[key])}</select>${help ? `<small>${esc(help)}</small>` : ""}</label>`;
  }
  function range(s, key, label, lo, hi, step = 1, show = String) {
    return `<label class="exp-input"><span>${esc(label)}<output>${esc(show(s[key]))}</output></span><input type="range" data-field="${key}" min="${lo}" max="${hi}" step="${step}" value="${s[key]}"></label>`;
  }
  function code(src, lang = "py") {
    return `<div class="code"><div class="code-h"><span>${lang === "py" ? "Python" : "SQLite"}</span><button class="copy" data-copy>Copy</button></div><pre>${src
      .split("\n")
      .map((line) => F.hl(line, lang))
      .join("\n")}</pre></div>`;
  }
  function csv(rows, name) {
    const cell = (x) => `"${String(x ?? "").replaceAll('"', '""')}"`;
    const cols = Object.keys(rows[0]);
    const text = [cols, ...rows.map((r) => cols.map((k) => r[k]))]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const detail = (label, contents, open = false) =>
    `<details class="exp-detail"${open ? " open" : ""}><summary>${esc(label)}</summary><div>${contents}</div></details>`;
  const metrics = (stats) =>
    `<dl class="exp-metrics">${stats.map(([key, v]) => `<div><dt>${esc(key)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
  const steps = (items) =>
    `<ol class="exp-steps">${items.map(([title, body, formula]) => `<li><h3>${esc(title)}</h3><p>${F.md(body)}</p>${formula ? `<div class="exp-math">${esc(formula)}</div>` : ""}</li>`).join("")}</ol>`;
  const note = (msg) => `<div class="exp-note">${F.md(msg)}</div>`;
  const hint = (msg) => `<p class="exp-hint">${F.md(msg)}</p>`;
  const btn = (key, label, style = "") =>
    `<button type="button" class="btn sm ${style}" data-action="${key}">${esc(label)}</button>`;
  function record(lab) {
    const checks = F.S().labChecks;
    if (!checks[lab.id]) {
      checks[lab.id] = 1;
      F.save();
    }
  }
  function nextLab(lab) {
    const next = L.labs[L.labs.indexOf(lab) + 1];
    return next
      ? `<a class="btn pri sm" href="#lab-${next.id}">Next · ${esc(next.title)} →</a>`
      : `<a class="btn pri sm" href="#labs">All labs →</a>`;
  }
  function question(lab, [q, choices]) {
    return `<section class="exp-check"><div class="exp-kicker">Check your understanding${F.S().labChecks[lab.id] ? " · Completed ✓" : ""}</div><h3>${esc(q)}</h3>
      <div class="exp-answers">${choices.map((v, i) => `<button data-answer="${i}">${esc(v)}</button>`).join("")}</div>
      <div role="status" class="exp-feedback"></div></section>`;
  }
  function answer(ctx, button) {
    const [, , correct, why] = ctx.question;
    const ok = +button.dataset.answer === correct;
    const area = button.closest(".exp-check");
    button.classList.add(ok ? "exp-right" : "exp-wrong");
    button.disabled = true;
    if (ok) {
      record(ctx.lab);
      $$("button", area).forEach((b) => (b.disabled = true));
      $(".exp-kicker", area).textContent = "Checkpoint completed ✓";
    }
    $(".exp-feedback", area).innerHTML =
      `<p><b>${ok ? "Correct." : "Try again."}</b> ${F.md(why)}</p>` + (ok ? nextLab(ctx.lab) : "");
  }
  function preview(root, d) {
    const box = $(".exp-preview", root);
    let name = "observations",
      page = 0;
    const draw = () => {
      const rows = name === "events" ? d.events : d.rows,
        cols = Object.keys(rows[0]);
      const start = page * 8;
      box.innerHTML = `<div class="exp-spread"><div class="row">${["observations", "events"].map((k) => btn(k, k, k === name ? "pri" : "")).join("")}</div>${btn("download", "Download " + name + ".csv")}</div>
        <p class="small">${name === "events" ? `Each event records ${esc(d.history)}. A negative period means it happened before assignment. Each ID has zero to five events.` : `One row per ${esc(d.unit)}. The outcomes are ${d.amount} and ${d.label}. All data here is simulated.`}</p>
        ${tableMini(
          cols,
          rows
            .slice(start, start + 8)
            .map((r) => cols.map((c) => (typeof r[c] === "number" ? L.round(r[c], 4) : r[c]))),
        )}
        <div class="exp-spread"><span class="small muted">${start + 1}–${Math.min(rows.length, start + 8)} of ${rows.length} rows</span>
        <div class="row">${btn("back", "Previous")}${btn("more", "Next")}</div></div>
        ${detail("Column dictionary", tableMini(["Column", "What it measures"], Object.entries(name === "events" ? { id: "Key to observations.id", period: "Prior period, −1 is most recent", value: d.history } : d.fields)))}`;
      $('[data-action="back"]', box).disabled = !page;
      $('[data-action="more"]', box).disabled = (page + 1) * 8 >= rows.length;
    };
    box.onclick = (e) => {
      const action = e.target.closest("[data-action]")?.dataset.action;
      if (!action) return;
      e.stopPropagation();
      if (action === "download") return csv(name === "events" ? d.events : d.rows, name);
      if (action === "back" || action === "more") page += action === "back" ? -1 : 1;
      else {
        name = action;
        page = 0;
      }
      draw();
    };
    draw();
  }
  function readout(ctx) {
    const { out, lab } = ctx;
    const opened = $$("details[open] > summary", out).map((s) => s.textContent);
    const result = lab.compute(ctx);
    ctx.result = result;
    ctx.question = result.quiz;
    if (result.warning) {
      out.innerHTML = note(result.warning);
      return;
    }
    const { title, stats, chart, insight, walk, tryIt, extra = "", python } = result;
    if (!result.actions) ctx.current = L.capture(ctx, stats);
    // Keep the Pause button in the DOM during training. Replacing it between
    // pointer-down and pointer-up loses clicks and keyboard focus.
    const play = $('button[data-action="play"]', out);
    if (ctx.playing && play) {
      play.textContent = "Pause";
      $(".exp-metrics", out).outerHTML = metrics(stats);
      $(".exp-chart", out).innerHTML = chart;
      $(".exp-note", out).outerHTML = note(insight);
      return;
    }
    out.innerHTML = `<div class="exp-panel">
      <div class="exp-spread"><h2>${esc(title)}</h2>${result.actions || btn("pin", ctx.pin ? "Unpin" : "Pin result")}</div>
      ${metrics(stats)}<div class="exp-chart">${chart}</div>
      ${note(insight)}</div>
      ${L.difference(ctx)}
      ${result.scenario ? detail("Predict a custom row", '<form class="exp-predict"></form>') : ""}
      ${extra}
      <section class="exp-panel"><h2>Work through the numbers</h2>${steps(walk)}
        <div class="exp-try"><b>Try it</b> ${F.md(tryIt)}</div>
      </section>
      ${python ? detail("Run it in Python", hint("Download `observations.csv` from **View data**. Run this in the same folder. " + (result.pythonNote || "Use pandas, NumPy and SciPy.")) + code(python)) : ""}
      ${question(lab, result.quiz)}`;
    if (result.scenario) L.predictForm(ctx, result.scenario);
    $$("details > summary", out).forEach((s) => {
      if (opened.includes(s.textContent)) s.parentElement.open = true;
    });
  }
  function render(root, lab, previous) {
    L.dispose?.();
    const d = L.cohort(),
      s = lab.init(d),
      lesson = F.lessons.find((x) => x.id === lab.lesson);
    const plan=L.plan;
    L.plan=null;
    if(plan?.method===lab.id && plan.key===d.key) {
      if(s.features && (plan.task===1||plan.task===0)){
        s.target=plan.target;
        s.binary=s.target===d.label;
      }
      if(lab.id==="permutation")s.v=plan.target;
    }
    const ctx = { lab, d, s, root, pin: previous?.pin };
    if (previous) {
      for (const recipe of Object.values(previous.d.derived || {})) {
        if (recipe.op === "÷" && d.rows.some(row => row[recipe.keys[1]] === 0)) {
          F.toast("Removed " + recipe.name + " because a divisor is zero in this sample.");
          continue;
        }
        L.addDerived(d,recipe);
      }
      L.restore(s, previous.s, d);
    }
    const index = L.labs.indexOf(lab) + 1;
    root.innerHTML = `<div class="exp-spread exp-crumb"><div><a href="#labs">Labs</a> / ${L.groups[lab.part]} / ${String(index).padStart(2, "0")}</div>
      <div class="row">${lesson ? `<a href="#lesson-${lesson.id}">Related lesson</a>` : ""}${btn("reset", "Reset lab")}</div></div>
      <h1>${esc(lab.title)}</h1><p class="exp-intro">${esc(lab.intro || lab.blurb)}</p>
      <button class="exp-toggle" data-action="data-toggle" aria-expanded="false" aria-controls="exp-source-panel">
        <span>${d.name} · ${d.n} rows · Seed ${d.seed}</span><b>Data ＋</b></button>
      <div class="exp-dataset" id="exp-source-panel">
        <label>Simulated data<select id="exp-source">${options(
          Object.entries(L.datasets).map(([id, v]) => [id, v.name]),
          d.key,
        )}</select></label>
        <label>Rows<select id="exp-size">${options(L.sizes, d.n)}</select></label>
        <label>Seed<input id="exp-seed" type="number" min="1" max="999999" value="${d.seed}"></label>
        ${btn("draw", "Resample")}<button class="btn sm pri" data-action="preview" aria-expanded="false" aria-controls="exp-preview">View data ↓</button>
      </div>
      <div id="exp-preview" class="exp-preview exp-panel" hidden></div>
      <button class="exp-toggle" data-action="input-toggle" aria-expanded="false" aria-controls="exp-config">
        <span>${lab.part === "sql" ? "Query setup and tables" : "Variables and settings"}</span><b>Edit ＋</b></button>
      <div class="exp-grid"><aside class="exp-panel exp-settings" id="exp-config"></aside><div class="exp-results"></div></div>`;
    const controls = (ctx.controls = $(".exp-settings", root)),
      out = (ctx.out = $(".exp-results", root));
    ctx.draw = () => {
      if (lab.draw) lab.draw(ctx);
      else readout(ctx);
      ctx.updateGuide?.();
    };
    ctx.inputs = () => {
      controls.innerHTML =
        `<div class="exp-spread"><h2>${lab.part === "sql" ? "Query setup" : "Experiment setup"}</h2><span class="exp-live">Live</span></div>` +
        (s.features || (lab.part==="stats"&&lab.id!=="rates") || ["sql-filter","sql-summary","sql-rank"].includes(lab.id) ? '<button class="btn sm pri teach-new" data-new-variable>+ Add variable</button>' : "") +
        lab.controls(ctx) +
        '<button data-action="input-toggle" class="exp-apply btn pri">See results ↓</button>';
    };
    ctx.refresh = () => {
      ctx.inputs();
      ctx.draw();
    };
    L.dispose = () => {
      ctx.disposed = true;
      ctx.cancel?.();
      L.dispose = null;
    };
    const updateData = (seed) => {
      const n = +$("#exp-size", root).value,
        key = $("#exp-source", root).value;
      if (!Number.isInteger(seed) || seed < 1 || seed > 999999) {
        $("#exp-seed", root).value = d.seed;
        return F.toast("Use a whole number from 1 to 999999.");
      }
      F.S().cohort = { key, n, seed };
      F.save();
      render(root, lab, key === d.key ? ctx : null);
    };
    $(".exp-dataset", root).onchange = () => updateData(+$("#exp-seed", root).value);
    function update(el) {
      const key = el.dataset.field;
      if (!key) return;
      const old = s[key];
      const value = el.type === "checkbox" ? el.checked : typeof old === "number" ? Number(el.value) : el.value;
      if (old === value) return;
      s[key] = value;
      const rebuild = lab.change?.(ctx, key, value, old);
      if (rebuild) ctx.inputs();
      else if (el.type === "range") {
        const temp = document.createElement("template");
        temp.innerHTML = lab.controls(ctx);
        const fresh = $(`[data-field="${key}"]`, temp.content);
        $("output", el.parentNode).textContent = $("output", fresh.parentNode).textContent;
      }
      ctx.draw();
      if (rebuild) $(`[data-field="${key}"]`, controls)?.focus({ preventScroll: true });
    }
    controls.oninput = (e) => {
      if (e.target.type === "range") update(e.target);
    };
    controls.onchange = (e) => update(e.target);
    root.onclick = (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      if (button.dataset.answer != null) return answer(ctx, button);
      const key = button.dataset.action;
      if (key === "data-toggle" || key === "input-toggle") {
        const toggle = $(".exp-toggle[data-action=" + key + "]", root);
        const panel = $("#" + toggle.getAttribute("aria-controls"), root);
        const open = panel.classList.toggle("exp-open");
        toggle.setAttribute("aria-expanded", String(open));
        $("b", toggle).textContent = open ? "Close −" : key === "data-toggle" ? "Data ＋" : "Edit ＋";
        if (key === "data-toggle" && !open && !$(".exp-preview", root).hidden)
          $('[data-action="preview"]', root).click();
        if (key === "input-toggle" && !open) {
          toggle.focus({ preventScroll: true });
          toggle.scrollIntoView({ block: "start" });
        }
      } else if (key === "preview") {
        const box = $(".exp-preview", root);
        box.hidden = !box.hidden;
        if (!box.hidden) preview(root, d);
        button.textContent = box.hidden ? "View data ↓" : "Hide data ↑";
        button.setAttribute("aria-expanded", String(!box.hidden));
      } else if (key === "reset") render(root, lab);
      else if (key === "pin") {
        ctx.pin = ctx.pin ? null : ctx.current;
        ctx.draw();
      } else if (key === "draw") updateData((d.seed % 999999) + 1);
      else if (key) lab.action?.(ctx, key, button);
    };
    ctx.refresh();
    L.mountGuide(ctx);
  }
  Object.assign(L, {
    options,
    select,
    range,
    code,
    csv,
    metrics,
    steps,
    note,
    hint,
    detail,
    btn,
    record,
    nextLab,
    render,
  });
}
{
  const F = window.FG,
    L = F.studio;
  // Store only displayed settings and metrics, so comparisons do not retain
  // potentially large fitted models or their training rows.
  L.capture = (c, stats) => {
    const config = { Rows: c.d.n, Seed: c.d.seed };
    for (const el of F.$$("[data-field]", c.controls)) {
      if (el.dataset.field.startsWith("use_")) continue;
      const title =
        F.$("span", el.closest("label"))?.firstChild?.textContent || el.closest("label").textContent.trim();
      config[title] =
        el.tagName === "SELECT"
          ? el.selectedOptions[0].textContent
          : el.type === "checkbox"
            ? el.checked
              ? "Yes"
              : "No"
            : el.value;
    }
    if (c.s.features) config["Inputs"] = c.s.features.join(", ");
    return { config, stats };
  };
  L.difference = ({ pin, current }) => {
    if (!pin) return "";
    const changes = Object.keys(current.config).filter((k) => current.config[k] !== pin.config[k]);
    const msg = changes.length
      ? changes.map((k) => `${k} · ${pin.config[k] ?? "—"} → ${current.config[k]}`).join("  /  ")
      : "Change one setting to see how the metrics move.";
    const then = Object.fromEntries(pin.stats);
    const now = Object.fromEntries(current.stats);
    const keys = [...new Set([...Object.keys(then), ...Object.keys(now)])];
    return `<div class="exp-pinned"><b>Pinned comparison</b>${L.hint(msg)}
      ${F.tableMini(
        ["Metric", "Pinned", "Current"],
        keys.map((k) => [k, then[k] ?? "—", now[k] ?? "—"]),
      )}</div>`;
  };
  L.restore = (s, old, d) => {
    // Resampling keeps the chosen hypothesis or model. Row indices and learned
    // state belong to the old sample, and a SQL feature is cohort-specific.
    for (const k of Object.keys(s)) {
      if (["row", "updates", "reveal", "index", "done", "drafts"].includes(k)) continue;
      const v = old[k];
      if (k === "features") {
        const safe = v.filter((name) => d.features.includes(name) && name !== old.target);
        s[k] = safe.length ? safe : [d.features.find((name) => name !== old.target)];
      } else if (["v", "y"].includes(k) && !d.fields[v]) continue;
      else if (v !== "prior_avg" || d.fields.prior_avg) s[k] = v;
    }
    if (s.y && s.v === s.y) s.y = d.numeric.find((k) => k !== s.v);
  };
}
