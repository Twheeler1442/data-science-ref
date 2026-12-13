{
  const F = window.FG,
    L = F.studio;
  const { esc, $, $$ } = F;
  const { btn, hint, select, detail, code, note } = L;
  const exercises = [
    {
      id: "sql-filter",
      lesson: "sql-where",
      sec: "sql-order-of-execution",
      art: "filter",
      title: "Filter and sort with SQL",
      blurb: "Build a top-ten list that gives the same result even when two values tie.",
      intro: "Choose the measurement you want to rank. Return it alongside each ID, filter out rows below the cutoff and give SQL a second sorting rule for ties.",
      keywords: "SQL SELECT LIMIT FROM WHERE ORDER BY filter",
      fields: ({ s, d }) =>
        select(s, "v", "Measurement", d.numeric, d.fields[s.v]) +
        select(s, "cut", "Cutoff percentile", [
          [0.25, "25th"],
          [0.5, "Median"],
          [0.75, "75th"],
        ]),
      tasks({ s, d }) {
        const q = F.ml.quantile(
          d.rows.map((r) => r[s.v]),
          s.cut,
        );
        const v = s.v,
          cut = L.round(q, 3),
          base = `SELECT id, segment, ${v}\nFROM observations`,
          where = `${base}\nWHERE ${v} >= ${cut}`;
        return [
          [
            "Select columns",
            `Return id, segment and ${v} in that order for every observation. Sort by id ascending.`,
            "Separate selected names with commas. Use ORDER BY id.",
            `${base}\nORDER BY id`,
            "SELECT chooses the columns to display. The ID makes every row traceable.",
          ],
          [
            "Filter the rows",
            `Keep only rows where ${v} is at least ${cut}. Return the same three columns, ordered by id.`,
            "Place WHERE between FROM and ORDER BY. Include the boundary value.",
            `${where}\nORDER BY id`,
            "The cutoff is computed on the full cohort. Ties at the boundary can include more rows than the percentile suggests.",
          ],
          [
            "Find the top ten",
            `Using the same cutoff ${cut}, show the 10 largest ${v} values first. Break ties by smaller id. Keep id, segment and ${v}.`,
            `Use ORDER BY ${v} DESC, id ASC followed by LIMIT.`,
            `${where}\nORDER BY ${v} DESC, id ASC\nLIMIT 10`,
            "Ordering before limiting makes the top ten reproducible, even if several rows tie.",
          ],
        ];
      },
    },
    {
      id: "sql-summary",
      lesson: "sql-having",
      sec: "aggregation-and-grouping",
      art: "bars",
      title: "Group, aggregate and filter",
      blurb: "Which groups are large enough to report? Learn when to filter individual records and when to filter totals.",
      intro: "Put rows with a shared label together. Give each group a count and an average before deciding which groups meet the reporting rule.",
      keywords: "SQL GROUP BY count average mean HAVING aggregate ROUND",
      fields: ({ s, d }) =>
        select(
          s,
          "v",
          "Measurement",
          d.numeric.filter((x) => x !== "variant"),
          d.fields[s.v],
        ) + select(s, "by", "Group rows by", ["segment", "variant"]),
      tasks({ s, d }) {
        const { v, by } = s,
          base = `SELECT ${by}, COUNT(*) AS n`,
          tail = `\nFROM observations\nGROUP BY ${by}`,
          sort = `\nORDER BY ${by}`;
        const agg = `${base},\n       ROUND(AVG(${v}), 2) AS avg_value${tail}`;
        const cut =
          Math.min(
            ...[...new Set(d.rows.map((r) => r[by]))].map((val) => d.rows.filter((r) => r[by] === val).length),
          ) + 1;
        return [
          [
            "Count groups",
            `Return ${by} and the row count per group. Order by ${by} ascending.`,
            "Group by the first selected column. COUNT(*) counts every row.",
            base + tail + sort,
            "The output grain is now one row per group. Add the counts to check that they cover all observations.",
          ],
          [
            "Calculate a mean",
            `Append the group average of ${v}, rounded to two decimals. Keep the same group order.`,
            "Round the result of AVG, keeping the count as column two.",
            agg + sort,
            "A mean of 0/1 values is an event rate. The group size tells you how many observations support each estimate.",
          ],
          [
            "Filter after grouping",
            `Return ${by}, count and rounded mean as before. Keep groups with at least ${cut} rows. Order by ${by}.`,
            "COUNT(*) does not exist until grouping. Put HAVING after GROUP BY.",
            `${agg}\nHAVING COUNT(*) >= ${cut}${sort}`,
            "WHERE filters individual observations first. HAVING filters completed groups. Equal group counts can leave an empty result.",
          ],
        ];
      },
    },
    {
      id: "sql-join-audit",
      lesson: "sql-outer",
      sec: "sql-joins-and-grain-explained",
      art: "join",
      title: "Audit a one-to-many join",
      blurb: "Find the records that vanish or appear twice when one ID has several matching events.",
      intro: "Count the original IDs first. After the join, compare that count with the number of result rows and look for an ID with no history.",
      keywords: "SQL LEFT JOIN inner fan out duplicates count distinct NULL",
      fields: ({ s, d }) => select(s, "v", "Outcome to audit", [d.amount, d.label], d.fields[s.v]),
      tasks({ s }) {
        const base = "\nFROM observations AS o\nLEFT JOIN events AS e ON o.id = e.id";
        return [
          [
            "Measure fan-out",
            "After a left join on id, return the total row count and the distinct observation ID count, in that order.",
            "COUNT(*) counts joined rows. COUNT(DISTINCT o.id) counts original IDs.",
            `SELECT COUNT(*), COUNT(DISTINCT o.id)${base}`,
            "Multiple prior events repeat an observation. An observation with no history still produces a single row on the left.",
          ],
          [
            "Find missing histories",
            "Return only the observation IDs with no matching events, ordered by id.",
            "Filter for a missing ID on the right side after the left join.",
            `SELECT o.id${base}\nWHERE e.id IS NULL\nORDER BY o.id`,
            "An inner join would silently drop these observations. Keeping them may be critical when you score new accounts.",
          ],
          [
            "Restore the grain",
            `Return one row per observation with id, ${s.v} and number of events, in ID order. Include zero-event IDs.`,
            "Count the right-side ID so the NULL placeholder does not count as an event. Group by every unaggregated field.",
            `SELECT o.id, o.${s.v}, COUNT(e.id) AS event_count${base}\nGROUP BY o.id, o.${s.v}\nORDER BY o.id`,
            "The outcome is now represented once per unit. Averaging it after a raw join would give more weight to units with longer histories.",
          ],
        ];
      },
    },
    {
      id: "sql-rank",
      lesson: "sql-rank",
      sec: "window-functions-deep-dive",
      art: "rank",
      title: "Rank within groups",
      blurb: "Find the top few records in every group, including groups that would never make the overall top ten.",
      intro: "Sort the rows inside each segment. ROW_NUMBER starts counting again at each boundary, so you can keep the first few positions in every segment.",
      keywords: "SQL ROW_NUMBER partition over window rank top k CTE",
      fields: ({ s, d }) =>
        select(s, "v", "Rank by", d.numeric, d.fields[s.v]) + select(s, "k", "Rows per segment", [1, 3, 5, 10]),
      tasks({ s }) {
        const { v, k } = s,
          base = `SELECT segment, id, ${v}`,
          sort = `\nORDER BY segment, ${v} DESC, id`;
        const ranked = `${base},\n       ROW_NUMBER() OVER (\n         PARTITION BY segment\n         ORDER BY ${v} DESC, id\n       ) AS rn\nFROM observations`;
        return [
          [
            "Order within segments",
            `Return segment, id, ${v}. Sort by segment ascending, ${v} descending, then id ascending.`,
            "Use three expressions in the final ORDER BY clause.",
            `${base}\nFROM observations${sort}`,
            "The displayed order groups similar rows visually. Every original ID remains present.",
          ],
          [
            "Assign positions",
            `Append a unique position starting at 1 in each segment. Keep the same ordering and break ties with id.`,
            "Use ROW_NUMBER() OVER (PARTITION BY segment ORDER BY …). Also order the final result.",
            ranked + sort,
            "PARTITION BY restarts the counter. ROW_NUMBER produces consecutive positions even for ties.",
          ],
          [
            "Filter the window",
            `Keep positions 1 through ${k} per segment. Return segment, id, ${v} and position, ordered by segment and position.`,
            "SQLite needs the window result in an inner query or CTE before WHERE can use it.",
            `WITH ranked AS (\n  ${ranked.replaceAll("\n", "\n  ")}\n)\nSELECT segment, id, ${v}, rn\nFROM ranked\nWHERE rn <= ${k}\nORDER BY segment, rn`,
            "A single LIMIT applies to the entire result. Filtering an already computed position works independently in each segment.",
          ],
        ];
      },
    },
    {
      id: "sql-features",
      lesson: "sql-pit",
      sec: "sql-for-ml-feature-patterns",
      art: "join",
      title: "Build a feature with SQL",
      blurb: "Turn a second table of earlier events into one new column a model can use.",
      intro: "An ID may have several earlier measurements. Average those readings first, then join the result back so each original row gets one value.",
      keywords: "SQL feature engineering CTE coalesce left join prediction leakage",
      fields: ({ d }) =>
        hint(
          `**History** contains ${d.history}. Each observation has up to five earlier records. Predict only from information available before assignment.`,
        ),
      tasks() {
        const base = "SELECT id, AVG(value) AS prior_avg\nFROM events\nWHERE period < 0\nGROUP BY id";
        const join = `WITH history AS (\n  ${base.replaceAll("\n", "\n  ")}\n)\nSELECT o.id, h.prior_avg\nFROM observations AS o\nLEFT JOIN history AS h ON o.id = h.id\nORDER BY o.id`;
        return [
          [
            "Aggregate the past",
            "Return id and the unrounded average value of past events (period < 0) for each ID with history. Sort by id.",
            "Use the events table, filter the period, then group by id.",
            base + "\nORDER BY id",
            "The time cutoff protects the model from information that would arrive after prediction. All provided events already precede this cutoff.",
          ],
          [
            "Keep every ID",
            "Return all observation IDs and the unrounded prior average. Keep NULL when there are no events. Sort by observation id.",
            "Put the first query in a CTE and left join its single row per ID to observations.",
            join,
            "NULL distinguishes a missing history from an actual zero measurement.",
          ],
          [
            "Make the input numeric",
            "Return the same two columns in ID order, replacing missing averages with zero. Keep full precision for all other values.",
            "Wrap the second expression in COALESCE(h.prior_avg, 0).",
            join.replace("h.prior_avg", "COALESCE(h.prior_avg, 0) AS prior_avg"),
            "The verified prior_avg column is now available in the model labs for this dataset, row count and seed. Zero is a modeling choice. An explicit missingness flag may work better.",
          ],
        ];
      },
    },
  ];

  function controls(c) {
    const { s, d, lab } = c;
    const schema = (name, cols) =>
      `<div class="exp-schema"><b>${name}</b><div>${cols.map((col) => `<button data-col="${col}" title="${esc(name === "events" ? { id: "Observation ID", period: "Earlier period", value: d.history }[col] : d.fields[col])}">${col}</button>`).join("")}</div></div>`;
    return (
      lab.fields(c) +
      `<h3>Tables</h3>` +
      hint("Select a column to insert it at the cursor.") +
      schema("observations", Object.keys(d.fields)) +
      schema("events", ["id", "period", "value"]) +
      hint(`Join on **id**. One ${d.unit} can have multiple events. **value** records ${d.history}.`) +
      `<a href="#workbench-sql">Open practice workbench →</a>`
    );
  }
  function query(c, sql, check) {
    c.cancel?.();
    const { out, d, lab, s } = c;
    const box = $(".exp-query-result", out);
    const worker = new Worker("studio/query-worker.js");
    const timer = setTimeout(() => error("Time limit reached. Try a smaller query or check the join keys."), 8000);
    const cancel = (c.cancel = () => {
      worker.terminate();
      clearTimeout(timer);
    });
    function error(msg) {
      cancel();
      box.innerHTML = `<div class="msg bad">${esc(msg)}</div>`;
      c.updateGuide?.();
    }
    box.innerHTML = `<p class="muted" role="status">Running in SQLite…</p>`;
    worker.onerror = () => error("SQLite could not start. Serve the guide over HTTP and try again.");
    worker.onmessage = ({ data }) => {
      cancel();
      if (data.error) return error(data.error);
      const { result, expected } = data;
      const verdict = check ? F.sql.same(result, expected, true) : null;
      let status = "";
      if (verdict?.ok) {
        const last = s.index === 2;
        s.done[s.index] = true;
        if (last) {
          L.record(lab);
          if (lab.id === "sql-features") {
            F.S().prior = L.signature(d);
            L.attachFeature(d, expected.rows);
            F.save();
            c.inputs();
          }
        }
        const action = last
          ? lab.id === "sql-features"
            ? `<a href="#lab-ridge" class="btn pri sm">Use in a regression →</a>`
            : L.nextLab(lab)
          : btn("next-sql", "Next query →", "pri");
        status = `<div class="exp-try"><b>${last ? "Lab completed ✓" : "Correct ✓"}</b> ${esc(c.tasks[s.index][4])}<div class="row">${action}</div></div>`;
        $$(".exp-sql-nav button", out)[s.index].textContent = `✓ ${c.tasks[s.index][0]}`;
      } else if (verdict) {
        status =
          `<div class="msg bad">${esc(verdict.why)}</div>` +
          detail("Inspect the expected output", F.sql.table(expected, 8));
      }
      box.innerHTML = status + F.sql.table(result, 40);
      c.updateGuide?.();
    };
    worker.postMessage({ rows: d.rows, events: d.events, sql, solution: check ? c.tasks[s.index][3] : null });
  }
  function draw(c) {
    const { d, s, lab, out } = c;
    c.tasks = lab.tasks(c);
    const [title, goal, clue, solution] = c.tasks[s.index];
    const starter =
      lab.id === "sql-features"
        ? "SELECT * FROM events ORDER BY id, period LIMIT 8"
        : "SELECT * FROM observations ORDER BY id LIMIT 8";
    const draft = s.drafts[s.index] ?? s.drafts[s.index - 1] ?? starter;
    out.innerHTML = `<div class="exp-panel">
      <div class="exp-sql-nav">${c.tasks.map(([name], i) => `<button data-step="${i}" ${i > 0 && !s.done[i - 1] ? "disabled" : ""} aria-pressed="${i === s.index}">${s.done[i] ? "✓" : i + 1} ${esc(name)}</button>`).join("")}</div>
      <h2>${esc(title)}</h2><p>${esc(goal)}</p>
      <label class="exp-editor"><span>SQLite · one SELECT or WITH query</span><textarea spellcheck="false" rows="${Math.max(6, draft.split("\n").length + 1)}">${esc(draft)}</textarea></label>
      <div class="row">${btn("check-sql", "Run & check", "pri")}${btn("run-sql", "Run only")}${btn("restart-sql", "Starter query")}</div>
      <div class="exp-hint">Ctrl or ⌘ + Enter checks column positions, values and row order. Aliases can differ.</div>
      ${detail("Hint", hint(clue))}${detail("Worked solution", code(solution, "sql") + hint(c.tasks[s.index][4]) + btn("load-sql", "Load into editor"))}
      <div class="exp-query-result" aria-live="polite"></div>
      </div>`;
    const ed = $("textarea", out);
    ed.oninput = () => {
      s.drafts[s.index] = ed.value;
      c.cancel?.();
      $(".exp-query-result", out).innerHTML = "";
    };
    ed.onkeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        query(c, ed.value, true);
      }
    };
    c.controls.onclick = (e) => {
      const col = e.target.dataset.col;
      if (col) {
        ed.setRangeText(col, ed.selectionStart, ed.selectionEnd, "end");
        ed.focus();
        ed.oninput();
      }
    };
    out.onclick = (e) => {
      if (e.target.dataset.step != null) {
        s.index = +e.target.dataset.step;
        c.draw();
        return;
      }
      switch (e.target.dataset.action) {
        case "run-sql":
        case "check-sql":
          return query(c, ed.value, e.target.dataset.action === "check-sql");
        case "next-sql":
          s.index++;
          c.draw();
          return;
        case "load-sql":
        case "restart-sql":
          ed.value = e.target.dataset.action === "load-sql" ? solution : starter;
          ed.rows = Math.max(6, ed.value.split("\n").length + 1);
          ed.oninput();
          ed.focus();
          return;
      }
    };
    query(c, draft, false);
  }
  for (const exercise of exercises)
    L.register({
      ...exercise,
      part: "sql",
      controls,
      draw,
      init: (d) => ({ v: d.amount, by: "segment", cut: 0.5, k: 3, index: 0, drafts: [], done: [] }),
      change({ s }) {
        Object.assign(s, { index: 0, drafts: [], done: [] });
        return true;
      },
    });
}
