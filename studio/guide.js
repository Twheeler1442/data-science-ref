{
  const F = window.FG,
    L = F.studio,
    { esc, md, $, $$ } = F;
  L.guides = {};
  // Every example operates the same controls as a manual edit. A null value
  // presses a button. A selector map can set multiple related inputs in order.
  L.step = (title, why, task, live, target, examples = [], detail = "") => ({
    title,
    why,
    task,
    live,
    target,
    examples,
    detail,
  });
  const sessions = new Map();
  function control(root, key) {
    return key && $(/^[\w-]+$/.test(key) ? `[data-field="${key}"]` : key, root);
  }
  function apply(root, key, value) {
    const el = control(root, key);
    if (!el || el.disabled) return;
    if (value === null) return el.click();
    if (el.type === "checkbox") {
      if (el.checked !== value) el.click();
      return;
    }
    el.value = String(value);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  }
  function reveal(root, el) {
    const panel = el.closest("#exp-config,#exp-source-panel");
    if (panel && !panel.getClientRects().length) $(`button[aria-controls="${panel.id}"]`, root)?.click();
    for (let p = el.parentElement; p && p !== root; p = p.parentElement)
      if (p.tagName === "DETAILS") p.open = true;
    if (!el.matches("button, input, textarea, select, a, [tabindex]")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center" });
    el.classList.add("guide-highlight");
    setTimeout(() => el.classList.remove("guide-highlight"), 1900);
  }
  L.mountGuide = function (c) {
    const { root, lab } = c,
      build = L.guides[lab.id];
    if (!build) return;
    const state = sessions.get(lab.id) ?? { index: 0, closed: false };
    sessions.set(lab.id, state);
    const guide = document.createElement("section");
    guide.className = "guide";
    guide.setAttribute("aria-label", "Lab walkthrough");
    guide.dataset.lab = lab.id;
    const steps = build(c);
    guide.innerHTML = `<div class="guide-header">
    <div class="guide-label">Walkthrough <span></span></div>
    <label class="guide-menu"><span aria-hidden="true">All steps ▾</span><select class="guide-jump" aria-label="Jump to step">${L.options(
      steps.map((s, i) => [i, `${i + 1}. ${s.title}`]),
      state.index,
    )}</select></label>
    <button class="guide-toggle" aria-controls="guide-body"></button></div>
    <div id="guide-body">
    <div class="guide-progress"><div></div></div>
    <div class="guide-layout">
      <div><h2 tabindex="-1"></h2><p class="guide-why"></p><p class="guide-task"></p></div>
      <div class="guide-read"><b class="guide-label">In your experiment</b><div class="guide-live"></div><div class="guide-presets"></div></div>
    </div>
    <div class="guide-detail"></div>
    <div class="guide-footer">
     <button class="btn sm guide-show">Find control ↓</button>
     <div><button class="btn sm guide-back">Back</button><button class="btn sm pri guide-next">Next step →</button></div>
    </div></div>
    <button hidden class="btn sm guide-return">↑ Walkthrough</button>`;
    if (lab.guided) $(".exp-intro", root).after(guide);
    else root.prepend(guide);
    const get = (s) => $(s, guide);
    const jump = get(".guide-jump"),
      toggle = get(".guide-toggle"),
      back = get(".guide-back"),
      next = get(".guide-next"),
      show = get(".guide-show"),
      returnBtn = get(".guide-return");
    let step;
    const last = steps.length - 1;
    // Replace only changed fragments. Keyboard focus stays on the navigation
    // and example buttons even while the simulation runs.
    const html = (selector, value) => {
      const el = get(selector);
      if (el._source === value) return;
      const focused = el.contains(document.activeElement) && document.activeElement.dataset.trace;
      el._source = value;
      el.innerHTML = value;
      if (focused) $(`[data-trace="${focused}"]`, el)?.focus({ preventScroll: true });
    };
    function refresh() {
      if (state.closed) return;
      step = build(c)[state.index];
      html("h2", esc(step.title));
      html(".guide-why", md(step.why));
      html(".guide-task", "<b>Try this</b> " + md(step.task));
      html(".guide-live", md(step.live));
      html(
        ".guide-presets",
        step.examples
          .map(([label], i) => `<button class="btn sm" data-example="${i}">${esc(label)}</button>`)
          .join(""),
      );
      step.examples.forEach(([, value], i) => {
        if (value === null || typeof value === "object") return;
        const el = control(root, step.target);
        if (el)
          get(`[data-example="${i}"]`).setAttribute(
            "aria-pressed",
            String(el.type === "checkbox" ? el.checked === value : el.value === String(value)),
          );
      });
      html(".guide-detail", typeof step.detail === "function" ? step.detail() : step.detail);
      const destination = control(root, step.target);
      show.hidden = !destination;
      show.textContent =
        destination?.dataset.action === "preview"
          ? "View data ↓"
          : destination?.matches("textarea") && lab.guided
            ? "Open editor ↓"
            : destination?.matches("table,.exp-chart,.exp-results,.stage,.exp-query-result")
              ? "See result ↓"
              : "Find control ↓";
    }
    function navigate(index, focus = false) {
      state.index = index;
      get("#guide-body").hidden = state.closed;
      toggle.setAttribute("aria-expanded", String(!state.closed));
      toggle.textContent = state.closed ? "Show" : "Hide";
      get(".guide-label span").textContent = `${index + 1} / ${steps.length}`;
      jump.value = String(index);
      get(".guide-progress div").style.width = `${(100 * (index + 1)) / steps.length}%`;
      back.disabled = !index;
      next.textContent = index === last ? "Start over ↺" : "Next step →";
      returnBtn.hidden = true;
      refresh();
      if (focus) {
        get("h2").focus({ preventScroll: true });
        guide.scrollIntoView({ block: "start" });
      }
    }
    guide.onclick = (e) => {
      e.stopPropagation();
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn === toggle) {
        state.closed = !state.closed;
        navigate(state.index);
      }
      if (btn === next) navigate(state.index === last ? 0 : state.index + 1, true);
      if (btn === back) navigate(state.index - 1, true);
      if (btn === returnBtn) navigate(state.index, true);
      if (btn === show) {
        const el = control(root, step.target);
        if (el) {
          returnBtn.hidden = false;
          reveal(root, el);
          if (el.dataset.action === "preview" && el.getAttribute("aria-expanded") === "false") el.click();
        }
      }
      if (btn.dataset.example != null) {
        const [, value] = step.examples[+btn.dataset.example];
        const changes = value !== null && typeof value === "object" ? value : { [step.target]: value };
        for (const [k, v] of Object.entries(changes)) apply(root, k, v);
        refresh();
        get(`[data-example="${btn.dataset.example}"]`)?.focus({ preventScroll: true });
      }
    };
    guide.onchange = (e) => {
      if (e.target === jump) {
        state.closed = false;
        navigate(+jump.value, true);
      }
      const key = e.target.dataset.predictor;
      if (key) {
        apply(root, "use_" + key, e.target.checked);
        const checkbox = get(`[data-predictor="${key}"]`);
        (checkbox.disabled ? get("[data-predictor]:not(:disabled)") : checkbox)?.focus({ preventScroll: true });
      }
      if (e.target.dataset.trace) {
        c.trace ??= {};
        c.trace[e.target.dataset.trace] = +e.target.value;
        refresh();
      }
    };
    navigate(state.index);
    if (lab.guided) {
      c.updateGuide = refresh;
      c.out.addEventListener("input", (e) => {
        if (e.target.closest(".exp-predict")) refresh();
      });
      c.out.addEventListener("reset", () => queueMicrotask(refresh));
    } else {
      // The original simulations own their state in closures. Read their
      // displayed values after both manual edits and animation frames.
      const observer = new MutationObserver(refresh);
      for (const box of root.children)
        if (box !== guide) observer.observe(box, { subtree: true, childList: true, characterData: true });
      root.addEventListener("input", refresh);
      root.addEventListener("change", refresh);
      L.dispose = () => {
        observer.disconnect();
        L.dispose = null;
      };
    }
  };
}
{
  const F = window.FG,
    L = F.studio;
  // These descriptions refer only to the synthetic data-generating process.
  const reasons = {
    months:
      "Longer-tenure accounts have lower simulated churn risk. Check whether the pattern holds across service tiers.",
    bill: "The bill affects revenue and churn. Its link with download speed makes individual coefficients harder to interpret.",
    tickets:
      "Frequent support requests raise simulated churn risk. Only count requests received before prediction.",
    speed:
      "Faster service tends to cost more. Compare with and without the bill to see how two related predictors share information.",
    sessions:
      "More visits usually mean more minutes. Including both can count similar behavior twice when measuring distances.",
    minutes: "Time on site contributes to purchase probability. Freeze the measurement at prediction time.",
    cart: "Cart size affects both purchase probability and spend. A cart recorded after checkout could leak the outcome.",
    recency:
      "A high value means a long gap since the last order. These shoppers are less likely to buy in this simulation.",
    shots:
      "Recent shot volume contributes to goals scored. Using the current game’s final shot total would leak future information.",
    save_pct:
      "Goaltending changes goals allowed. It can help predict wins even though it does not drive this team’s scoring in the simulation.",
    rest: "Two days of rest give a scoring boost here. A single linear slope may miss that middle peak.",
    opp_xg:
      "Opponent strength affects goals conceded. Compare its usefulness for predicting a win versus goals scored.",
    sqft: "Larger floor area raises simulated sale price. It also tends to come with more bedrooms.",
    age: "Older properties tend to sell for less and take longer here. Check whether the age effect persists when size is included.",
    distance:
      "The simulated price premium declines fastest near downtown. A tree can split nearby listings into their own group.",
    beds: "Bedroom count affects sale speed and overlaps with area. Compare holding square footage fixed.",
    variant:
      "Include the assigned treatment only if it is known when scoring. A prediction alone cannot identify an individual treatment effect.",
    prior_avg:
      "Earlier events provide historical context. Zero can also mean no history, so investigate a separate missing-history flag.",
  };
  L.explainInputs =
    ({ s, d }) =>
    () => {
      const noise = d.features[4];
      return `<h3>Why include each input?</h3><p>Toggle a variable to change the live model. These explanations describe the simulated data. Keep at least one input.</p>
    <div class="guide-inputs">${d.features
      .filter((k) => k !== s.target)
      .map((k) => {
        const active = s.features.includes(k);
        const why =
          k === noise
            ? "A random comparison. This column is generated independently. Apparent gains from including it may vanish on new rows."
            : reasons[k];
        return `<label><input type="checkbox" data-predictor="${k}" ${active ? "checked" : ""} ${active && s.features.length === 1 ? "disabled" : ""}>
      <span><b>${F.esc(k)}</b> · ${F.esc(d.fields[k])}<small>${F.esc(why)}</small></span></label>`;
      })
      .join("")}</div>`;
    };
}
