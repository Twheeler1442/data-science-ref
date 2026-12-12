{
  const F = window.FG,
    L = F.studio,
    { step, fmt: f, mean } = L;
  const editor = ".exp-editor textarea";
  function setup(c, why, task, live, focus = "v") {
    return step(
      "Plan the result",
      why,
      task + " Choose settings before writing. Changing query settings starts fresh exercises.",
      live,
      focus,
    );
  }
  function finish(c, task, live) {
    const { s, tasks } = c;
    return step(
      "Check your work",
      "Run only lets you inspect intermediate output. Run & check compares column positions, values and row order. Aliases may differ. Correct queries unlock the next exercise. Your last draft is a starting point.",
      task + ` If stuck, expand Hint or Worked solution. Load into editor replaces the current draft.`,
      `**${s.done.filter(Boolean).length} of 3 checked** · editor on ${tasks[s.index][0]}\n${live}`,
      editor,
    );
  }
  const exercise = (c, i, title, why, task, live) =>
    step(
      `Query ${i + 1} · ${title}`,
      why,
      task,
      `${live}\n${c.s.done[i] ? "✓ Query checked" : c.s.index === i ? "Open in editor" : `Editor on query ${c.s.index + 1} · ${i > c.s.index ? "check earlier queries first" : "select the earlier query to review"}`}`,
      editor,
    );
  function histories(d) {
    const map = new Map();
    for (const r of d.events)
      if (r.period < 0) {
        if (!map.has(r.id)) map.set(r.id, []);
        map.get(r.id).push(r.value);
      }
    return map;
  }
  L.guides["sql-filter"] = (c) => {
    const { d, s } = c,
      v = s.v,
      cut = L.round(
        F.ml.quantile(
          d.rows.map((r) => r[v]),
          s.cut,
        ),
        3,
      );
    const kept = d.rows.filter((r) => r[v] >= cut).sort((a, b) => b[v] - a[v] || a.id - b.id);
    return [
      setup(
        c,
        "Start with one row per ID. SELECT determines which columns are visible. WHERE decides which individual rows survive. ORDER BY determines presentation and LIMIT caps the result.",
        "Choose a measurement. Decide whether you need every observation or the highest values.",
        `${d.n} ${d.unit} rows\n**${v}** · ${d.fields[v]}`,
      ),
      step(
        "Choose an inclusive cutoff",
        "A percentile is a position in the sorted values. The cutoff here is the corresponding measurement rounded to three decimals. Keeping values at or above it includes ties.",
        "Compare the median and the 75th percentile before starting query 1. Many identical values can leave more observations than you expect.",
        `Percentile ${100 * s.cut} · cutoff ${cut}\n${kept.length} of ${d.n} rows qualify. ${kept.filter((r) => r[v] === cut).length} equal the cutoff.`,
        "cut",
      ),
      exercise(
        c,
        0,
        "project columns",
        "Start by replacing the star with an explicit column list. SQL returns columns in the order requested. Without a final sort, row order is unspecified.",
        `Select id, segment and ${v} from observations. Remove the starter LIMIT and sort by id. Run & check.`,
        `Expected ${d.n} rows × 3 columns.\nFirst row · ${d.rows[0].id}, ${d.rows[0].segment}, ${d.rows[0][v]}`,
      ),
      exercise(
        c,
        1,
        "filter observations",
        "WHERE runs after the table is read and before sorting. Using > drops ties while >= keeps them. A number in the query represents a measurement in its original units.",
        `Insert \`WHERE ${v} >= ${cut}\` before ORDER BY. Keep the column order. Check your result against the predicted count.`,
        `${kept.length} expected rows · ${d.n - kept.length} excluded.`,
      ),
      exercise(
        c,
        2,
        "sort before limiting",
        "Descending order places the highest value first. A secondary ascending ID puts tied values in repeatable order. A limit without the sort could return any qualifying rows.",
        `Replace the previous sort with \`ORDER BY ${v} DESC, id ASC\`. Add LIMIT 10 last.`,
        `First three IDs · ${kept
          .slice(0, 3)
          .map((r) => r.id)
          .join(", ")}\nExpected ${Math.min(10, kept.length)} rows.`,
      ),
      finish(
        c,
        "Use Run only to temporarily remove the ID tie-breaker. Restore it before submitting.",
        `The highest qualifying ${v} is ${kept[0]?.[v] ?? "unavailable"}.`,
      ),
    ];
  };
  L.guides["sql-summary"] = (c) => {
    const {
        s: { by, v },
        d,
      } = c,
      groups = [...new Set(d.rows.map((r) => r[by]))]
        .sort()
        .map((g) => ({ g, x: d.rows.filter((r) => r[by] === g).map((r) => r[v]) }));
    const cut = Math.min(...groups.map((g) => g.x.length)) + 1,
      first = groups[0];
    return [
      setup(
        c,
        "Grouping changes the meaning of a row. A segment describes a category recorded before assignment. Variant identifies a randomized arm. A group total can conceal differences in the number of observations behind it.",
        "Choose which groups your report compares.",
        `Group by ${by} → ${groups.length} rows from ${d.n} observations.\n${groups.map((g) => `${g.g} · ${g.x.length}`).join("\n")}`,
        "by",
      ),
      step(
        "Choose a summary variable",
        "A mean is the sum of observed values divided by the count of nonmissing values. With a binary column, summing counts the positives and averaging gives an event rate.",
        `Choose ${d.amount} for an average amount or ${d.label} for a rate. Predict the units before running.`,
        `${v} · ${d.fields[v]}\nOverall mean ${f(mean(d.rows.map((r) => r[v])), 4)}.`,
        "v",
      ),
      exercise(
        c,
        0,
        "count units",
        `COUNT(*) counts every observation, even when some measurements are missing. GROUP BY ${by} collapses all rows sharing the same key.`,
        `Select ${by} and COUNT(*). Group and order by ${by}. Add the returned counts to check coverage.`,
        `${groups.map((g) => g.x.length).join(" + ")} = ${d.n}.`,
      ),
      exercise(
        c,
        1,
        "average within groups",
        "Keep the group key and count. AVG works on each group separately. Rounding after averaging preserves more precision than rounding each observation first.",
        `Append \`ROUND(AVG(${v}), 2)\` as the third column. Keep the grouping and order unchanged.`,
        `${first.g} · sum ${f(L.sum(first.x), 3)} / ${first.x.length} ≈ ${f(mean(first.x))}.`,
      ),
      exercise(
        c,
        2,
        "filter completed groups",
        "A WHERE clause filters raw observations. A group count becomes available after aggregation, so a minimum group size belongs in HAVING.",
        `Insert \`HAVING COUNT(*) >= ${cut}\` between GROUP BY and ORDER BY. The threshold is one above the smallest group.`,
        `Survivors · ${
          groups
            .filter((g) => g.x.length >= cut)
            .map((g) => g.g)
            .join(", ") || "none, because group sizes tie"
        }.`,
      ),
      finish(
        c,
        "Check the smallest group manually. If the output is empty, verify the threshold before changing the query.",
        `Group size floor · ${cut} rows.`,
      ),
    ];
  };
  L.guides["sql-join-audit"] = (c) => {
    const { d, s } = c,
      h = histories(d),
      missing = d.n - h.size,
      joined = d.events.length + missing;
    const y = d.rows.map((r) => r[s.v]),
      weighted = L.sum(d.rows.map((r) => r[s.v] * (h.get(r.id)?.length || 1))) / joined;
    return [
      setup(
        c,
        "Observations has one row per ID. Events has zero to five per ID. This difference in row meaning is why a joined table can count some outcomes several times.",
        "Select an outcome to audit. Decide which table must retain every ID.",
        `Observations · ${d.n} IDs\nEvents · ${d.events.length} rows for ${h.size} IDs\nOutcome · ${s.v}`,
      ),
      step(
        "Predict the size of a left join",
        "One matching event produces one joined row. Three matches produce three rows. With no match, a left join still returns one row with missing right-side values.",
        "Compare the number of events with the number of IDs lacking history. Use the first few IDs to reconstruct individual contributions.",
        d.rows
          .slice(0, 3)
          .map((r) => `ID ${r.id} · ${h.get(r.id)?.length || 0} events → ${h.get(r.id)?.length || 1} joined rows`)
          .join("\n"),
        '[data-action="preview"]',
      ),
      exercise(
        c,
        0,
        "audit multiplicity",
        "Alias observations as o and events as e. LEFT JOIN on matching IDs. Qualifying an ID tells SQLite which table owns the column.",
        "Compare COUNT(*) with COUNT(DISTINCT o.id). Avoid grouping here so both totals appear on one row.",
        `Joined count = ${d.events.length} + ${missing} = ${joined}.\nUnique left IDs = ${d.n}.`,
      ),
      exercise(
        c,
        1,
        "isolate missing histories",
        "After a left join, an unmatched observation has no right ID. A comparison with = NULL evaluates to unknown. IS NULL detects the placeholder directly.",
        "Select only o.id, add WHERE e.id IS NULL and sort by o.id. An inner join would lose all these cases.",
        `${missing} missing histories.\nFirst IDs · ${
          d.rows
            .filter((r) => !h.has(r.id))
            .slice(0, 5)
            .map((r) => r.id)
            .join(", ") || "none"
        }.`,
      ),
      exercise(
        c,
        2,
        "restore one row per ID",
        "Group by the observation ID and its outcome. COUNT(e.id) skips the NULL placeholder, whereas COUNT(*) would assign one event even to an unmatched ID.",
        `Remove the missing-only filter. Select o.id, o.${s.v} and COUNT(e.id). Group by both nonaggregated fields and order by o.id.`,
        `${d.n} expected rows. The event counts should add to ${d.events.length}.`,
      ),
      finish(
        c,
        "Compare the raw joined average and the one-row-per-ID average. Explain why a longer history should not give an outcome extra weight.",
        `Joined average ${f(weighted, 4)} · original ${f(mean(y), 4)}.`,
      ),
    ];
  };
  L.guides["sql-rank"] = (c) => {
    const {
        d,
        s: { v, k },
      } = c,
      groups = [...d.groups]
        .sort()
        .map((g) => d.rows.filter((r) => r.segment === g).sort((a, b) => b[v] - a[v] || a.id - b.id));
    return [
      setup(
        c,
        "A leaderboard keeps individual IDs and adds their positions. A window function preserves rows while computing over a group. A regular GROUP BY would collapse each segment into one row.",
        "Choose a numeric field to rank. Decide how ties should be broken before looking at the winners.",
        `Rank by ${v} · ${d.fields[v]}\n${d.n} IDs across ${groups.length} segments.`,
      ),
      step(
        "Set the number to keep",
        "k is the maximum number of winners within each segment. ROW_NUMBER assigns a different position to every row. RANK can return extra tied winners when it uses only the score as its ordering key.",
        "Choose k. Calculate the total number of winners before writing a filter.",
        `${groups.map((x) => `${x[0].segment} · ${Math.min(k, x.length)} of ${x.length}`).join("\n")}`,
        "k",
      ),
      exercise(
        c,
        0,
        "order the result",
        "The outer ORDER BY determines display order. Sorting by segment first puts its rows together. A descending score picks the leader. Smaller ID breaks ties.",
        `Return segment, id and ${v}. Sort by segment, ${v} DESC, id. Do not limit the rows yet.`,
        `First leader · ${groups[0][0].segment}, ID ${groups[0][0].id}, ${v} = ${groups[0][0][v]}.`,
      ),
      exercise(
        c,
        1,
        "number each partition",
        "PARTITION BY restarts the counter in every segment. The ORDER BY inside OVER defines the positions. The outer sort still controls display.",
        `Add \`ROW_NUMBER() OVER (PARTITION BY segment ORDER BY ${v} DESC, id) AS rn\` as column four. Keep the outer ordering.`,
        `Three first places · IDs ${groups.map((x) => x[0].id).join(", ")}.\nExpected ${d.n} rows.`,
      ),
      exercise(
        c,
        2,
        "filter computed positions",
        "SQLite computes window functions after WHERE. A common table expression (CTE) gives the ranked rows a name, so the outer WHERE can read the finished position.",
        `Wrap the ranked SELECT in WITH ranked AS (…). Return its four columns. Add \`WHERE rn <= ${k}\` and order by segment, rn.`,
        `Expected ${L.sum(groups.map((x) => Math.min(k, x.length)))} rows. A global LIMIT ${k} would cap the entire table.`,
      ),
      finish(
        c,
        "Look at the first and last position in each segment. Check the tie rule on equal scores.",
        `First segment IDs · ${groups[0]
          .slice(0, k)
          .map((r) => r.id)
          .join(", ")}.`,
      ),
    ];
  };
  L.guides["sql-features"] = (c) => {
    const { d } = c,
      h = histories(d),
      [id, values] = h.entries().next().value,
      missing = d.rows.find((r) => !h.has(r.id));
    return [
      step(
        "Define the prediction time",
        `The events table contains ${d.history}. Negative periods happened before prediction. If you include future observations, the model can appear accurate using information that will be unavailable in practice.`,
        "Inspect events and identify id, period and value. Keep the time filter explicit even though this simulation supplies only earlier events.",
        `${d.events.length} earlier events · ${h.size} IDs with history\nPeriod −1 is most recent.`,
        '[data-action="preview"]',
      ),
      exercise(
        c,
        0,
        "aggregate past events",
        "Filter period before grouping. AVG(value) reduces any number of earlier observations to one number for the ID. Leave the result unrounded for fitting.",
        "Select id and AVG(value) AS prior_avg from events. Filter period < 0, group by id and order by id.",
        `ID ${id} · [${values.join(", ")}]\n${f(L.sum(values), 4)} / ${values.length} ≈ ${f(mean(values), 5)}.`,
      ),
      exercise(
        c,
        1,
        "join back by key",
        "Name your grouped query history in a WITH clause. Use observations as the left table and match on ID. The pre-aggregation ensures the join cannot multiply training rows.",
        "Select o.id and h.prior_avg. LEFT JOIN history AS h on the two IDs. Keep unmatched values NULL and sort by o.id.",
        `${d.n} rows expected · ${d.n - h.size} missing averages.\n${missing ? `ID ${missing.id} should still appear.` : "Every ID has history."}`,
      ),
      exercise(
        c,
        2,
        "encode absent history",
        "COALESCE returns the first nonmissing argument. Zero makes the feature usable in numeric models here. In real data, consider a second flag to distinguish a true zero from no recorded history.",
        "Wrap the average with COALESCE(h.prior_avg, 0). Preserve the ID order, the full precision of observed means and the number of rows.",
        `${missing ? `ID ${missing.id} · NULL → 0\n` : ""}ID ${id} retains ${f(mean(values), 5)} (display rounded).`,
      ),
      step(
        "Use the feature in a model",
        "A successful final check attaches prior_avg by ID. The same dataset, row count and seed must be active. A new draw has different histories, so it needs its own verified feature.",
        "Follow Use in a regression after checking query 3. Pin the model with history, remove prior_avg and compare the same test rows. Extra history is useful only if it improves relevant predictions.",
        `${d.name} · ${d.n} rows · seed ${d.seed}\n${d.fields.prior_avg ? "prior_avg is available for this cohort." : "Complete the three checks to unlock prior_avg."}`,
        d.fields.prior_avg ? '.exp-query-result a[href="#lab-ridge"]' : editor,
      ),
      finish(
        c,
        "Audit row count, unique IDs and missing values before moving on.",
        `Expected ${d.n} rows, ${d.n} unique IDs and zero missing numeric inputs.`,
      ),
    ];
  };
}
