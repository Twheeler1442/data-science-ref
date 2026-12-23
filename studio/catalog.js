{
  const F = window.FG,
    L = F.studio;
  const { sequence, line, dot, tone, fmt } = L;
  const { esc, $, $$ } = F;
  function cover(kind) {
    const r = F.rng(55);
    const rect = (x, y, w, h, i, a = 1) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tone(i)}" opacity="${a}" rx="2"/>`;
    let shape = "";
    switch (kind) {
      case "net": {
        const layers = [[38, 76], [22, 46, 70, 94], [34, 58, 82], [58]];
        const x = (i) => 51 + i * 66;
        layers.forEach((arr, i) =>
          arr.forEach((y) => {
            for (const v of layers[i + 1] || []) shape += line(x(i), y, x(i + 1), v, tone(r() > 0.6 ? 1 : 0), 1.1);
          }),
        );
        shape =
          `<g opacity=".5">${shape}</g>` +
          layers.map((a, i) => a.map((y) => dot(x(i), y, i === 3 ? 1 : 0, 7, "", 1)).join("")).join("");
        break;
      }
      case "tree":
        for (const [x, y, a, b] of [
          [150, 20, 94, 53],
          [150, 20, 206, 53],
          [94, 53, 66, 92],
          [94, 53, 122, 92],
          [206, 53, 178, 92],
          [206, 53, 234, 92],
        ]) {
          shape += line(x, y, a, b, tone(0), 2) + dot(x, y, 0, 6, "", 1) + dot(a, b, b === 92 ? 1 : 0, 6, "", 1);
        }
        break;
      case "bell":
      case "tails": {
        const tail = kind === "tails";
        shape =
          sequence(83, (i) => {
            const h = 78 * Math.exp(-((i - 41) ** 2) / 390);
            return rect(26 + 3 * i, 98 - h, 3, h, tail && Math.abs(i - 41) > 20 ? 1 : 0, 0.8);
          }).join("") + line(20, 98, 280, 98, tone(0), 1.5);
        if (tail) shape += line(88, 28, 88, 99, tone(1), 2, "4 3") + line(212, 28, 212, 99, tone(1), 2, "4 3");
        break;
      }
      case "bars":
      case "spread":
        shape = sequence(13, (i) => {
          const h = kind === "bars" ? 10 + r() * 71 : 8 + 66 * Math.exp(-((i - 5) ** 2) / 9) + r() * 15;
          return rect(35 + i * 18, 100 - h, 14, h, i === 5 ? 1 : 0, 0.85);
        }).join("");
        break;
      case "filter":
      case "rank":
      case "join":
        shape = sequence(5, (i) =>
          sequence(4, (j) =>
            rect(
              50 + j * 50,
              20 + 16 * i,
              46,
              12,
              (kind === "rank" ? i < 2 : kind === "join" ? j === 1 : i === 2) ? 1 : 0,
              i === 0 || j === 1 ? 0.95 : 0.36,
            ),
          ).join(""),
        ).join("");
        break;
      case "roc":
        shape =
          line(38, 97, 264, 16, tone(1), 2, "4 4") +
          `<path d="M38 97V74H50V49H67V36H87V29H113V22H158V18H264" fill="none" stroke="${tone(0)}" stroke-width="4"/>` +
          dot(87, 29, 1, 6);
        break;
      case "cluster":
      case "scatter":
        shape =
          sequence(58, (i) => {
            const j = i % 3;
            return kind === "cluster"
              ? dot([78, 146, 220][j] + 24 * F.gauss(r), [66, 35, 73][j] + 11 * F.gauss(r), j, 3.5)
              : dot(36 + i * 4, 90 - i * 1.15 + F.gauss(r) * 12, 0, 3.2);
          }).join("") + (kind === "scatter" ? line(30, 92, 274, 22, tone(1), 3) : "");
        break;
    }
    return `<svg viewBox="0 0 300 118" aria-hidden="true">${shape}</svg>`;
  }
  function card(lab) {
    const checked = F.S().labChecks[lab.id];
    return `<a class="tile exp-card" href="#lab-${lab.id}">
      <h3>${esc(lab.title)}</h3><div class="thumb">${lab.thumb}</div><div class="exp-spread"><span class="exp-kicker">${L.groups[lab.part]}</span>
      ${checked ? `<span class="exp-done">✓ Done</span>` : ""}</div><p>${esc(lab.blurb)}</p></a>`;
  }
  const featured = () =>
    ["welch", "sql-features", "ridge", "network-builder"].map((id) => L.labs.find((l) => l.id === id));
  const checked = () => L.labs.filter((l) => F.S().labChecks[l.id]).length;
  function catalog(view) {
    const next = L.labs.find((l) => !F.S().labChecks[l.id]);
    const topics = { all: "All topics", ...L.groups };
    view.innerHTML = `<div class="wrap exp-catalog">
      <div class="exp-spread exp-banner"><div><h1>Interactive labs</h1>
      <p>Choose one of ${L.labs.length} guided labs to work with a dataset, or try a quick simulation to see how one decision changes a chart, query or formula.</p></div>
      <div><b>${checked()} / ${L.labs.length} guided labs complete</b>
      ${next ? `<a class="btn pri sm" href="#lab-${next.id}">${checked() ? "Continue" : "Start"} · ${esc(next.title)} →</a>` : ""}</div></div>
      <div class="teach-actions"><a href="#start" class="btn pri">Start with a question →</a><a class="btn" href="#scale">Learn normalization</a><a class="btn" href="#model-map">Model map</a><a class="btn" href="#visual">Visual ML · 6 experiments →</a></div>
      <a href="#build" class="ds-banner"><strong>From dataset to model →</strong><span>Have a spreadsheet? Select the answer column, turn a pair of measurements into an input and test the result on rows the model hasn’t seen.</span></a>
      <div class="exp-spread exp-filter"><div class="row">${Object.entries(topics)
        .map(([k, name]) => `<button data-group="${k}" aria-pressed="${k === "all"}">${name}</button>`)
        .join("")}</div><input type="search" placeholder="Find a lab…" aria-label="Filter labs"></div>
      <div id="exp-list"></div></div>`;
    let active = "all";
    const search = $(".exp-filter input", view);
    function draw() {
      const terms = search.value.toLowerCase().trim().split(/\s+/);
      const fits = (l) =>
        (active === "all" || active === l.part) &&
        terms.every((t) => [l.title, l.blurb, l.intro, l.keywords, L.groups[l.part]].join(" ").toLowerCase().includes(t));
      const section = (heading, labs) =>
        labs.length
          ? `<div class="section-band"><h2>${esc(heading)} <small>${labs.length}</small></h2></div><div class="cards">${labs.map(F.labTile).join("")}</div>`
          : "";
      const modules = Object.entries(L.groups)
        .map(([k, name]) =>
          section(
            name,
            L.labs.filter((l) => fits(l) && l.part === k),
          ),
        )
        .join("");
      const more = section(
        "Quick simulations",
        F.labs.filter((l) => !l.guided && fits(l)),
      );
      $("#exp-list", view).innerHTML = modules + more || `<p>No labs match. Try another topic or search term.</p>`;
    }
    $$(".exp-filter button", view).forEach(
      (b) =>
        (b.onclick = () => {
          active = b.dataset.group;
          $$(".exp-filter button", view).forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
          draw();
        }),
    );
    search.oninput = draw;
    draw();
  }
  // A small, independent experiment on the cover. The reference line always
  // uses the same noiseless observations so changing noise is a fair comparison.
  function homeExample(el) {
    const rng = F.rng(211),
      x = sequence(68, (i) => 800 + i * 38),
      e = x.map(() => F.gauss(rng));
    el.innerHTML = `<div class="exp-spread"><span class="exp-kicker">Live experiment</span><span class="exp-live">Simulated</span></div>
      <h2>How much can size tell you about price?</h2>
      <div class="exp-home-plot"></div>
      <label class="exp-input"><span>Price noise <output></output></span>
      <input type="range" aria-label="Price noise in thousands of dollars" min="0" max="90" step="5" value="45"></label>
      <div class="exp-spread"><b class="exp-home-score"></b><a href="#lab-association">Explore correlation →</a></div>`;
    const input = $("input", el);
    function redraw() {
      const noise = +input.value;
      const y = x.map((v, i) => 120 + 0.145 * v + noise * e[i]);
      const m = L.correlation(x, y);
      $("output", el).textContent = "$" + fmt(noise * 1000);
      const fit = (v) => m.intercept + m.slope * v;
      $(".exp-home-plot", el).innerHTML = L.plot({
        x: [600, 3600],
        y: [0, 900],
        xLabel: "Floor area (sq ft)",
        yLabel: "Sale price ($1,000s)",
        draw: ({ X, Y, path }) =>
          x.map((v, i) => dot(X(v), Y(y[i]), 0, 4.5, `${v} sq ft · $${fmt(y[i] * 1000, 0)}`, 0.72)).join("") +
          path(
            [
              [650, fit(650)],
              [3550, fit(3550)],
            ],
            1,
          ),
      });
      $(".exp-home-score", el).textContent = "R² = " + fmt(m.r ** 2, 3);
    }
    input.oninput = redraw;
    redraw();
  }
  function start(view, summary) {
    const { total, read, cont, nl, ld, cd, L: lessons, CS: cases } = summary;
    const done = checked();
    view.innerHTML = `<section class="hero exp-home"><div class="wrap">
      <div class="exp-home-copy"><div class="exp-kicker">Interactive field guide</div>
      <h1>How does a model <em>make a prediction?</em></h1>
      <p class="lede">Start with a row of data. Write a query to find the facts you need, test an idea with statistics or follow a number through a neural network.</p>
      ${F.GM ? F.GM.askBoxHTML(true) : ""}
      <div class="herostats">${[
        [ld, lessons.length, "lessons", "lessons"],
        [done, L.labs.length, "guided labs", "labs"],
        [cd, cases.length, "cases", "cases"],
        [read, total, "sections read", "learn"],
      ]
        .map(([d, n, k, id]) => `<a href="#${id}"><b>${d}/${n}</b><span>${k}</span></a>`)
        .join("")}</div></div>
      <div class="exp-home-demo"></div>
      <nav class="home-links" aria-label="Explore the guide">
        <a href="#start">Choose a question</a>
        <a href="#labs">Browse ${F.labs.length} labs</a>
        <a href="#model-map">Model map</a>
        <a href="#visual">Visual ML</a>
        <a href="#build">Build from data</a>
        ${nl ? `<a href="#lesson-${nl.id}">${ld ? "Continue lessons" : "Start learning"}</a>` : ""}
      </nav></div></section>
      <div class="wrap exp-body">
      <div class="section-band"><div class="exp-spread"><h2>Featured labs</h2><a href="#labs">See all ${F.labs.length} →</a></div></div>
      <div class="cards">${featured().map(card).join("")}</div>
      <div class="section-band"><div class="exp-spread"><h2>Your learning path</h2><a href="#lessons">All ${lessons.length} lessons →</a></div></div>
      ${F.lessonPathHTML()}
      <div class="section-band"><div class="exp-spread"><h2>Case studies</h2><a href="#cases">All ${cases.length} cases →</a></div></div>
      <div class="casegrid">${cases
        .slice(0, 4)
        .map(
          (c) =>
            `<a class="case" href="#case-${c.id}"><span class="pill">${esc(c.tag)}</span><h3>${esc(c.title)}</h3><p>${esc(c.blurb)}</p></a>`,
        )
        .join("")}</div>
      <div class="section-band"><h2>Practice and interview prep</h2></div>
      <div class="two"><div class="daily panel" id="daily"></div><div id="homemodes">${F.modesHTML()}<a class="btn" href="#interview">Interview prep</a></div></div>
      <p class="row"><a class="btn" href="#${cont}">${F.S().last ? "Continue reading" : "Read the reference"} · ${esc(F.SEC[cont].title)}</a><a class="btn" href="#progress">Your progress</a></p></div>`;
    homeExample($(".exp-home-demo", view));
    F.cardWidget($("#daily", view), { home: true });
  }
  Object.assign(L, { card, cover, catalog, checked, start });
}
