{
// =====================================================================
// Excel curriculum. Results shown in the grids are computed here from
// the same data, so the numbers always match the formulas.
// =====================================================================
const FG = window.FG;
const { V, stage, ctrls, T, segH, bindSeg, $, $$ } = FG.LX;
const { esc, md } = FG;
FG.CURRICULUM.excel = [["xl-basics", 1], ["refs", 1], ["xl-if", 1], ["xl-sumifs", 1], ["xl-lookup", 2], ["xl-text-dates", 2], ["xl-pivot", 2], ["xl-arrays", 2], ["xl-let", 3], ["xl-whatif", 3], ["xl-pq", 3], ["xl-model", 4], ["xl-dax", 4]];

const R = [
  [1001, "CO", "Gig 1000", 80, "active", "2024-03-02", 2],
  [1002, "CO", "Fiber 300", 55, "active", "2025-01-15", 1],
  [1003, "NC", "Fiber 500", 65, "disconnected", "2023-07-30", 1],
  [1004, "ID", "Gig 1000", 80, "active", "2025-06-01", 3],
  [1005, "NC", "Fiber 300", 55, "active", "2024-11-20", 0],
  [1006, "CO", "Fiber 500", 65, "disconnected", "2023-02-14", 1],
  [1007, "VA", "Gig 2000", 110, "active", "2026-01-09", 0],
  [1008, "ID", "Fiber 300", 55, "active", "2025-09-12", 0],
];
const HEAD = ["acct_id", "state", "plan", "price", "status", "activated", "tickets"];
const LK = [["plan", "speed", "list_price"], ["Fiber 300", 300, 55], ["Fiber 500", 500, 65], ["Gig 1000", 1000, 80], ["Gig 2000", 2000, 110]];
const grid = (withLookup) => [HEAD, ...R].map((row, i) => (withLookup ? [...row, null, ...(LK[i] || [])] : row.slice()));
const col = (k) => R.map((r) => r[k]);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const where = (fn) => R.filter(fn);
const r2 = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const monthsBetween = (a, b) => { const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number); let m = (y2 - y1) * 12 + (m2 - m1); if (d2 < d1) m--; return m; };
const eom = (d) => { const [y, m] = d.split("-").map(Number); const x = new Date(Date.UTC(y, m, 0)); return x.toISOString().slice(0, 10); };

// interactive goal-seek model
V.goalseek = () => (box, api) => {
  let price = 55; const subs = 1500, varc = 25, fixed = 50000;
  const c = ctrls(box, FG.slider("gsp", "Monthly price ($)", 30, 90, 1, price, (v) => "$" + v) + '<div id="gso"></div>');
  const draw = () => { const profit = subs * (price - varc) - fixed; const be = fixed / (price - varc); $("#gso", c).innerHTML = '<table class="sheet" style="margin-top:8px"><tbody>' + [["Subscribers (input)", subs], ["Price (input)", price], ["Variable cost / sub (input)", varc], ["Fixed cost / month (input)", fixed], ["Contribution / sub", price - varc], ["Monthly profit", profit], ["Break-even subscribers", be > 0 ? Math.ceil(be) : "never"]].map(([k, v], i) => '<tr><th style="text-align:left">' + k + '</th><td class="num' + (i === 5 ? " tg" : "") + '">' + (typeof v === "number" ? FG.fmt(v, 0) : v) + "</td></tr>").join("") + "</tbody></table>"; if (Math.abs(profit) <= 1500) api.done("Profit crosses zero at $" + price + ". That's what Goal Seek does: it changes one input until a formula hits a target value."); else api.note(""); };
  FG.bindSlider(c, "gsp", (v) => "$" + v, (v) => { price = v; draw(); });
  draw();
};

const ACTIVE = where((r) => r[4] === "active");
FG.addLessons([
  { id: "xl-basics", track: "excel", title: "Cells, formulas and order of operations", blurb: "Work through =2+3*4^2 by hand and predict which calculation Excel will do first.", sec: "excel-formula-rules-and-order-of-operations", steps: [
    { t: "info", h: "Every formula starts with =", viz: ["sheet", { data: grid(false), extraRows: 1, fs: [
      ["Arithmetic", "=D2*12", 80 * 12, ["D2"], "H2", "Annual price for account 1001."],
      ["SUM", "=SUM(D2:D9)", sum(col(3)), ["D2:D9"], "D10", "A range `D2:D9` is every cell from D2 to D9."],
      ["AVERAGE", "=AVERAGE(D2:D9)", sum(col(3)) / 8, ["D2:D9"], "D10"],
      ["COUNTA", "=COUNTA(A2:A9)", 8, ["A2:A9"], "A10", "COUNTA counts non-empty cells; COUNT counts only numbers."],
      ["MAX", "=MAX(G2:G9)", Math.max(...col(6)), ["G2:G9"], "G10"]], extraCols: 1 }],
      body: ["A cell holds a **value** (number, text, date) or a **formula** that computes one. Formulas reference other cells, so when an input changes, everything downstream recalculates.", "Gold cells are the inputs a formula reads; the outlined cell holds the result."] },
    { t: "mc", q: "What does `=2+3*4^2` return?", choices: ["400", "50", "98", "14"], a: 1, why: "Exponent first (16), then multiplication (48), then addition (50). Same as school maths." },
    { t: "mc", q: "What does `=-2^2` return in Excel?", choices: ["-4", "4", "#VALUE!", "0"], a: 1, why: "Excel applies negation **before** exponentiation, so it's (−2)² = 4. Most programming languages give −4. Write `=-(2^2)` to be explicit." },
    { t: "num", q: "`=10-2*3+8/4`", ans: 6, tol: 0, why: "2×3 = 6 and 8/4 = 2 first; then 10 − 6 + 2 = 6." },
    { t: "order", q: "Excel's operator precedence, first to last.", items: ["Reference operators (`:` `,` space)", "Negation (`-x`)", "Percent (`%`)", "Exponent (`^`)", "Multiply and divide", "Add and subtract", "Concatenate (`&`)", "Comparisons (`=` `<` `>` …)"], why: "Comparison is last, so `=A1+1>5` compares (A1 + 1) with 5. When in doubt, add parentheses." },
    { t: "mc", q: "`=SUM(D2:D9)` returns 485 but the prices visibly add up to 565. Most likely cause?", choices: ["SUM is broken", "One or more prices are stored as text (left-aligned, green triangle), and SUM skips text", "The range is wrong", "Calculation is manual"], a: 1, why: "Imported data often has numbers as text. Fix with VALUE(), Text to Columns, or multiply by 1. `=ISTEXT(D3)` tells you." },
    { t: "fill", code: "=[[*ROUND|INT|TRUNC]](D2*1.08, [[*2|0|-2]])", why: "ROUND(x, 2) rounds to cents. Display formatting only changes what you see; ROUND changes the stored value. Totals of unrounded values can differ from the sum of displayed values." },
    { t: "mc", q: "A formula misspells a function name, like `=SUMM(D2:D9)`. Which error appears?", choices: ["#VALUE!", "#NAME?", "#REF!", "#N/A"], a: 1, why: "#NAME? = unknown name. #VALUE! = wrong type. #REF! = reference to a deleted cell. #N/A = lookup found nothing. #DIV/0! = division by zero. #SPILL! = a dynamic array result is blocked." },
  ] },

  { id: "xl-if", track: "excel", title: "IF, AND, OR, IFS and IFERROR", blurb: "Flag Colorado rows that pass a second condition and add the flags to count the matches.", sec: "excel-functions-cheat-sheet", steps: [
    { t: "info", h: "IF returns one of two values", viz: ["sheet", { data: grid(false), extraCols: 1, fs: [
      ["IF", '=IF(E2="active", D2*12, 0)', 960, ["E2", "D2"], "H2", "Account 1001 is active: 80 × 12."],
      ["IF on a churned row", '=IF(E4="active", D4*12, 0)', 0, ["E4", "D4"], "H4"],
      ["AND", '=IF(AND(B2="CO", D2>60), "target", "")', "target", ["B2", "D2"], "H2", "AND is TRUE only if every condition is TRUE."],
      ["OR", '=IF(OR(G5>=3, E5="disconnected"), "review", "ok")', "review", ["G5", "E5"], "H5"],
      ["IFS", '=IFS(G5>=3, "high", G5>=1, "some", TRUE, "none")', "high", ["G5"], "H5", "IFS checks conditions in order; `TRUE` at the end is the catch-all."]] }],
      body: ["`=IF(condition, value_if_true, value_if_false)`. Text in formulas goes in double quotes; numbers don't."] },
    { t: "num", q: "If you fill `=IF(AND(B2=\"CO\", D2>60), 1, 0)` down rows 2 to 9 and sum it, what's the total?", ans: where((r) => r[1] === "CO" && r[3] > 60).length, tol: 0, why: "CO accounts paying more than 60: 1001 (80) and 1006 (65)." },
    { t: "mc", q: "`=IFS(G2>=1, \"some\", G2>=3, \"high\", TRUE, \"none\")` on a row with 3 tickets returns…", choices: ["high", "some", "none", "#N/A"], a: 1, why: "First TRUE wins, just like SQL's CASE. Order thresholds from most extreme to least." },
    { t: "fill", code: '=IFS(G2>=[[*3|1|0]], "high", G2>=[[3|*1|0]], "some", [[*TRUE|FALSE|ELSE]], "none")', why: "Without the final TRUE branch, a row matching nothing returns #N/A." },
    { t: "info", h: "IFERROR and IFNA", body: ["`=IFERROR(formula, fallback)` replaces **any** error with the fallback. That includes errors you'd want to see, like #REF! from a broken reference.", "`=IFNA(lookup, \"not found\")` catches only #N/A (a lookup miss) and lets real errors show. Prefer it around lookups."] },
    { t: "mc", q: "`=IFERROR(D2/G2, 0)` for an account with 0 tickets returns 0. What's the risk in a report averaging this column?", choices: ["None", "Zeros pull the average down as if they were real values; blank (\"\") or NA() is often more honest", "It errors", "AVERAGE skips zeros"], a: 1, why: "Decide what 'not applicable' should do downstream. AVERAGE skips text and blanks but counts zeros." },
  ] },

  { id: "xl-sumifs", track: "excel", title: "SUMIFS, COUNTIFS and AVERAGEIFS", blurb: "Choose a range to add and a separate range to test. See how the argument order changes for a count.", sec: "excel-functions-cheat-sheet", steps: [
    { t: "info", h: "Aggregate only the rows that match", viz: ["sheet", { data: grid(false), extraRows: 1, extraCols: 1, fs: [
      ["SUMIFS", '=SUMIFS(D2:D9, B2:B9, "CO")', sum(where((r) => r[1] === "CO").map((r) => r[3])), ["D2:D9", "B2:B9"], "H2", "Sum price where state is CO. The **sum range comes first**."],
      ["COUNTIFS (2 criteria)", '=COUNTIFS(B2:B9, "CO", E2:E9, "active")', where((r) => r[1] === "CO" && r[4] === "active").length, ["B2:B9", "E2:E9"], "H2", "Criteria pairs are ANDed together."],
      ["AVERAGEIFS", '=AVERAGEIFS(D2:D9, E2:E9, "active")', sum(ACTIVE.map((r) => r[3])) / ACTIVE.length, ["D2:D9", "E2:E9"], "H2"],
      ["Comparison criteria", '=SUMIFS(D2:D9, D2:D9, ">60")', sum(where((r) => r[3] > 60).map((r) => r[3])), ["D2:D9"], "H2", "Operators go inside the quotes."],
      ["Wildcard", '=COUNTIFS(C2:C9, "Fiber*")', where((r) => r[2].startsWith("Fiber")).length, ["C2:C9"], "H2", "`*` any characters, `?` one character."],
      ["Date criteria", '=COUNTIFS(F2:F9, ">="&DATE(2025,1,1))', where((r) => r[5] >= "2025-01-01").length, ["F2:F9"], "H2", "Join an operator to a value with `&`."]] }],
      body: ["These are SQL's `SUM(CASE WHEN …)` for spreadsheets: an aggregate restricted to rows meeting every condition."] },
    { t: "mc", q: "Which argument order is right?", choices: ["`=SUMIFS(criteria_range, criteria, sum_range)`", "`=SUMIFS(sum_range, criteria_range1, criteria1, …)`", "`=SUMIFS(sum_range, criteria1, criteria_range1)`", "`=SUMIF(sum_range, range, criteria)`"], a: 1, why: "SUMIFS puts sum_range first. The older SUMIF puts it **last**: `=SUMIF(range, criteria, sum_range)`. Use SUMIFS everywhere and you never need to remember both." },
    { t: "fill", code: '=SUMIFS([[*D2:D9|B2:B9|E2:E9]], [[*B2:B9|D2:D9|"CO"]], "CO", E2:E9, [[*"active"|active|=active]])', why: "Sum range, then criteria range / criterion pairs. Text criteria are quoted." },
    { t: "num", q: "`=COUNTIFS(E2:E9, \"active\", G2:G9, 0)`", ans: where((r) => r[4] === "active" && r[6] === 0).length, tol: 0, why: "Active accounts with zero tickets: 1005, 1007, 1008." },
    { t: "mc", q: "H1 holds a threshold 60. Which criterion is right?", choices: ['`">H1"`', '`">"&H1`', "`>H1`", '`"H1>"`'], a: 1, why: "Inside quotes, H1 is just the letters H-1. Build the criterion string with `&`." },
    { t: "num", q: "`=AVERAGEIFS(D2:D9, B2:B9, \"NC\")`", ans: sum(where((r) => r[1] === "NC").map((r) => r[3])) / 2, tol: 0.01, why: "NC prices are 65 and 55." },
  ] },

  { id: "xl-lookup", track: "excel", title: "XLOOKUP, INDEX/MATCH and VLOOKUP", blurb: "A lookup returns a plausible price for the wrong key. Check when an approximate match makes sense.", sec: "lookups-explained", steps: [
    { t: "info", h: "Find a key, return a value from the same row", viz: ["sheet", { data: grid(true), fs: [
      ["XLOOKUP", "=XLOOKUP(C2, I2:I5, J2:J5)", 1000, ["C2", "I2:I5", "J2:J5"], "H2", "Find C2 ('Gig 1000') in I2:I5, return the matching speed from J2:J5."],
      ["INDEX / MATCH", '=INDEX(J2:J5, MATCH("Fiber 500", I2:I5, 0))', 500, ["I2:I5", "J2:J5"], "H2", "MATCH finds the position (2); INDEX returns item 2 of J2:J5. The 0 means exact match."],
      ["VLOOKUP", "=VLOOKUP(C3, I2:K5, 3, FALSE)", 55, ["C3", "I2:K5"], "H3", "Look in the first column of I2:K5, return column 3. FALSE = exact match."],
      ["Not found", '=XLOOKUP("Legacy 100", I2:I5, J2:J5, "not found")', "not found", ["I2:I5"], "H2", "XLOOKUP's 4th argument handles misses without IFERROR."]] }],
      body: ["The lookup table in I:K has one row per plan. Every lookup does two things: **find** the row where the key matches, then **return** a value from that row."] },
    { t: "mc", q: "`=VLOOKUP(C2, I2:K5, 2)` with the 4th argument omitted. What's the risk?", choices: ["None", "It defaults to approximate match, which on an unsorted list can silently return the wrong row", "It errors", "It's slower"], a: 1, why: "VLOOKUP's default is TRUE (approximate). Always pass FALSE, or use XLOOKUP whose default is exact." },
    { t: "mc", q: "Someone inserts a column inside I2:K5. Which formula breaks silently?", choices: ["XLOOKUP", "INDEX/MATCH", "VLOOKUP with a hard-coded column number", "None"], a: 2, why: "VLOOKUP(…, 3, …) still returns column 3, which is now a different field. XLOOKUP and INDEX/MATCH reference the return column directly." },
    { t: "fill", code: "=INDEX([[*K2:K5|I2:I5|C2]], MATCH([[*C2|K2:K5|I2:I5]], [[*I2:I5|K2:K5|C2:C9]], [[*0|1|-1]]))", why: "INDEX(what to return, MATCH(what to find, where to find it, 0 for exact)). Works in every Excel version and can look left." },
    { t: "info", h: "Approximate match for tiers", viz: ["sheet", { data: [["tickets", "priority", "", "min_tickets", "tier"], [0, "", "", 0, "low"], [2, "", "", 1, "watch"], [5, "", "", 3, "high"], [3, "", "", 5, "critical"]], fs: [
      ["Tier for 2 tickets", "=XLOOKUP(A3, D2:D5, E2:E5, , -1)", "watch", ["A3", "D2:D5", "E2:E5"], "B3", "match_mode −1: exact or the next **smaller** value. 2 isn't in the list, so it falls to 1 → watch."],
      ["Tier for 5", "=XLOOKUP(A4, D2:D5, E2:E5, , -1)", "critical", ["A4", "D2:D5", "E2:E5"], "B4"],
      ["Tier for 3", "=XLOOKUP(A5, D2:D5, E2:E5, , -1)", "high", ["A5", "D2:D5", "E2:E5"], "B5"]] }], body: ["For bands (tax brackets, discount tiers, priority levels) you **want** approximate matching against a sorted list of lower bounds."] },
    { t: "mc", q: "The key appears twice in the lookup table. What does XLOOKUP return?", choices: ["Both values", "The first match (or the last, with search_mode −1)", "#N/A", "An average"], a: 1, why: "Lookups assume unique keys. Check with `=COUNTIF(I:I, I2)>1` or UNIQUE before trusting results: the spreadsheet version of a fan-out check." },
    { t: "num", q: "Fill `=XLOOKUP(C2, I2:I5, J2:J5)` for every account and SUM the speeds. Total Mbps?", ans: sum(R.map((r) => LK.find((l) => l[0] === r[2])[1])), tol: 0, why: "Gig 1000 ×2, Fiber 300 ×3, Fiber 500 ×2, Gig 2000 ×1." },
  ] },

  { id: "xl-text-dates", track: "excel", title: "Text and date functions", blurb: "Clean up a text field and work out which day Excel returns one month after January 31.", sec: "excel-functions-cheat-sheet", steps: [
    { t: "info", h: "Text", viz: ["sheet", { data: grid(false), extraCols: 1, fs: [
      ["TEXTBEFORE", '=TEXTBEFORE(C2, " ")', "Gig", ["C2"], "H2", "Microsoft 365. Older: `=LEFT(C2, FIND(\" \", C2) - 1)`."],
      ["TEXTAFTER + VALUE", '=VALUE(TEXTAFTER(C2, " "))', 1000, ["C2"], "H2", "VALUE turns the text '1000' into a number."],
      ["Join with &", '=B2 & "-" & A2', "CO-1001", ["B2", "A2"], "H2"],
      ["TEXTJOIN", '=TEXTJOIN(", ", TRUE, B2:B4)', "CO, CO, NC", ["B2:B4"], "H2", "Joins a range with a delimiter; TRUE skips blanks."],
      ["UPPER / TRIM / LEN", '=LEN(TRIM(C3))', "Fiber 300".length, ["C3"], "H3", "TRIM removes extra spaces; CLEAN removes non-printing characters."]] }],
      body: ["Text functions clean and reshape keys before lookups. Most lookup failures are invisible spaces or numbers stored as text."] },
    { t: "info", h: "Dates are numbers", viz: ["sheet", { data: grid(false), extraCols: 1, fs: [
      ["EOMONTH", "=EOMONTH(F2, 0)", eom("2024-03-02"), ["F2"], "H2", "End of the month containing F2. EOMONTH(F2, -1) + 1 gives the first of the month."],
      ["DATEDIF months", '=DATEDIF(F2, DATE(2026,12,1), "m")', monthsBetween("2024-03-02", "2026-12-01"), ["F2"], "H2", "Whole months between two dates (an undocumented but long-standing function)."],
      ["Days between", "=DATE(2026,12,1) - F2", Math.round((Date.UTC(2026, 11, 1) - Date.UTC(2024, 2, 2)) / 864e5), ["F2"], "H2", "Subtracting dates gives days."],
      ["TEXT for labels", '=TEXT(F2, "yyyy-mm")', "2024-03", ["F2"], "H2", "TEXT returns text: good for labels, bad for further math."],
      ["NETWORKDAYS", "=NETWORKDAYS(F2, F2+30)", (() => { let n = 0; for (let t = Date.UTC(2024, 2, 2); t <= Date.UTC(2024, 3, 1); t += 864e5) { const d = new Date(t).getUTCDay(); if (d > 0 && d < 6) n++; } return n; })(), ["F2"], "H2", "Working days (Mon to Fri) between two dates, inclusive; add a holiday range as the 3rd argument."]] }],
      body: ["Excel stores a date as the number of days since 1900-01-00 (Windows). Formatting makes 45353 look like 2024-03-02. That's why you can subtract dates and add days."] },
    { t: "mc", q: "`=EDATE(DATE(2026,1,31), 1)` returns…", choices: ["2026-02-28", "2026-03-03", "2026-02-31", "#NUM!"], a: 0, why: "EDATE clamps to the last day of the target month. (SQLite's date() rolls forward to March 3; pandas DateOffset clamps like Excel.)" },
    { t: "fill", code: '=DATE(YEAR(F2), [[*MONTH(F2)|DAY(F2)|1]], 1)   // first day of F2\'s month\n=WEEKDAY(F2, [[*2|1|3]])               // Monday = 1 … Sunday = 7', why: "WEEKDAY's second argument picks the numbering: 1 = Sunday-first (default), 2 = Monday = 1." },
    { t: "mc", q: "A CSV date column shows 03/02/2024 for March 2 in one file and February 3 in another. Root cause?", choices: ["Excel bug", "Regional date formats (MM/DD vs DD/MM) applied at import", "Time zones", "Leap years"], a: 1, why: "Import with Power Query and set the locale explicitly, or use ISO dates (yyyy-mm-dd) in exports." },
  ] },

  { id: "xl-pivot", track: "excel", title: "PivotTables", blurb: "Choose which fields become row labels, column headings, filters and the numbers inside the table.", sec: "pivottables-explained", steps: [
    { t: "info", h: "Drag fields into four areas", viz: ["tbl", { title: "PivotTable: Rows = state, Columns = status, Values = Count of acct_id", cols: ["state", "active", "disconnected", "Grand Total"], rows: ["CO", "ID", "NC", "VA"].map((s) => { const a = where((r) => r[1] === s && r[4] === "active").length, d = where((r) => r[1] === s && r[4] === "disconnected").length; return [s, a, d, a + d]; }).concat([["Grand Total", ACTIVE.length, 8 - ACTIVE.length, 8]]), note: "**Rows**, **Columns**, **Values** (the aggregate) and **Filters**. A pivot is GROUP BY rows × columns with a conditional aggregate in each cell." }],
      body: ["Turn your data into an **Excel Table** first (Ctrl+T). Then Insert → PivotTable. When rows are added to the Table, the pivot picks them up on refresh."] },
    { t: "order", q: "Order the steps to build a reliable pivot.", items: ["Clean the source: one header row, no blank rows, one value per cell", "Convert it to an Excel Table (Ctrl+T)", "Insert → PivotTable from the Table", "Drag fields into Rows, Columns, Values", "Set Value Field Settings (Sum, Count, Average, % of total)", "Refresh after the source changes"], why: "Pivots don't recalculate automatically like formulas: Data → Refresh All." },
    { t: "mc", q: "You drag `price` into Values and it shows 'Count of price'. Why?", choices: ["Prices are text or the column has blanks/text cells", "Pivots always count", "Price is a date", "Values need Rows first"], a: 0, why: "Pivot defaults to Count when any cell in the column is non-numeric. Fix the source data, then change to Sum." },
    { t: "num", q: "Same pivot but Values = **Sum of price**. Cell for CO × active?", ans: sum(where((r) => r[1] === "CO" && r[4] === "active").map((r) => r[3])), tol: 0, why: "1001 (80) + 1002 (55)." },
    { t: "mc", q: "'Show Values As → % of Column Total' on the count pivot. CO in the active column shows…", choices: ["2", "33.3%", "25%", "50%"], a: 1, why: "2 of the 6 active accounts. Show Values As also offers % of row, running total, rank and difference from." },
    { t: "mc", q: "A report formula pulls a number out of the pivot. Most robust way?", choices: ["`=B5`", "`=GETPIVOTDATA(\"acct_id\", $A$3, \"state\", \"CO\", \"status\", \"active\")`", "Copy and paste values", "VLOOKUP on the pivot"], a: 1, why: "GETPIVOTDATA asks for a value by its field labels, so it survives the pivot reshaping. `=B5` points at whatever lands in B5 next refresh." },
  ] },

  { id: "xl-arrays", track: "excel", title: "Dynamic arrays: FILTER, SORT, UNIQUE", blurb: "A single formula needs room for several answers. Track down what blocks the results from spreading out.", sec: "dynamic-arrays-let-and-lambda-explained", steps: [
    { t: "info", h: "Formulas that spill", viz: ["sheet", { data: grid(false), extraCols: 4, extraRows: 1, fs: [
      ["UNIQUE", "=UNIQUE(B2:B9)", [...new Set(col(1))], ["B2:B9"], "I2", "One formula in I2; results spill down. Dashed cells are the spill range."],
      ["FILTER", '=FILTER(A2:B9, E2:E9="disconnected")', where((r) => r[4] === "disconnected").map((r) => [r[0], r[1]]), ["A2:B9", "E2:E9"], "I2"],
      ["SORT + FILTER", '=SORT(FILTER(A2:D9, E2:E9="active"), 4, -1)', ACTIVE.map((r) => r.slice(0, 4)).sort((a, b) => b[3] - a[3] || 0), ["A2:D9", "E2:E9"], "I2", "Sort the filtered rows by their 4th column (price), descending."],
      ["SEQUENCE", "=SEQUENCE(5)", [1, 2, 3, 4, 5], [], "I2", "Generates numbers. SEQUENCE(12, 1, DATE(2026,1,1), 31) is a rough date spine."]] }],
      body: ["In Microsoft 365, a formula can return a whole array. It **spills** into neighbouring cells. Reference the full result with `I2#`."] },
    { t: "mc", q: "A FILTER formula shows #SPILL!. Why?", choices: ["No rows matched", "Something is in the cells the result needs to spill into", "FILTER needs Ctrl+Shift+Enter", "The source isn't a Table"], a: 1, why: "Clear the blocking cells. When nothing matches, FILTER returns #CALC! unless you give its third argument, e.g. `\"none\"`." },
    { t: "fill", code: '=FILTER(A2:D9, ([[*B2:B9|A2:A9|"CO"]]="CO") [[** | + |&]] (E2:E9="active"), "none")', why: "In array formulas, AND is multiplication of TRUE/FALSE arrays and OR is addition. `(cond1)*(cond2)` keeps rows where both are TRUE." },
    { t: "num", q: "`=ROWS(UNIQUE(C2:C9))`", ans: new Set(col(2)).size, tol: 0, why: "Four distinct plans." },
    { t: "mc", q: "`=SUM(I2#)` refers to…", choices: ["Cell I2 only", "The whole spill range starting at I2, however long it gets", "Column I", "An error"], a: 1, why: "The `#` spill operator keeps downstream formulas correct as the array grows or shrinks." },
    { t: "info", h: "Replacing classic patterns", body: ["`UNIQUE` replaces remove-duplicates-then-copy. `FILTER` replaces AutoFilter + copy. `SORTBY(range, by_range, -1)` sorts by a column you don't display. `XLOOKUP` with an array of keys returns an array of results.", "Combined with LET (next lesson) these make readable, self-updating reports with no helper columns."] },
  ] },

  { id: "xl-let", track: "excel", title: "LET and LAMBDA", blurb: "One churn rule appears in 40 places. Give it a name so a single edit can update the definition everywhere.", sec: "dynamic-arrays-let-and-lambda-explained", steps: [
    { t: "info", h: "LET names intermediate results", viz: ["code", { lang: "xl", variants: [
      ["Without LET", '=IF(SUMIFS(D2:D9,B2:B9,"CO")/COUNTIFS(B2:B9,"CO")>60, "above", "below") & " (" & ROUND(SUMIFS(D2:D9,B2:B9,"CO")/COUNTIFS(B2:B9,"CO"),1) & ")"', "above (66.7)"],
      ["With LET", '=LET(\n  total, SUMIFS(D2:D9, B2:B9, "CO"),\n  n,     COUNTIFS(B2:B9, "CO"),\n  avg,   total / n,\n  IF(avg > 60, "above", "below") & " (" & ROUND(avg, 1) & ")")', "above (66.7)", "Each name is computed once and reused. Readable, and faster on big ranges."]] }],
      body: ["`=LET(name1, value1, name2, value2, …, result)`. The last argument is the formula that uses the names."] },
    { t: "fill", code: '=LET(\n  rate, [[*COUNTIFS(E2:E9,"disconnected")|COUNTIFS(E2:E9,"active")|SUM(E2:E9)]] / ROWS(E2:E9),\n  [[*TEXT(rate, "0.0%")|rate%|FORMAT(rate)]])', why: "Churn share is disconnected rows over all rows. TEXT formats the number as a percentage label." },
    { t: "info", h: "LAMBDA makes reusable functions", viz: ["code", { lang: "xl", variants: [
      ["Define", '// Formulas → Name Manager → New\n// Name: CHURNRATE\n// Refers to:\n=LAMBDA(status_range,\n   COUNTIF(status_range, "disconnected") / ROWS(status_range))', "(stored in the workbook)"],
      ["Use", "=CHURNRATE(E2:E9)", "0.25", "Works like a built-in function anywhere in the workbook."],
      ["BYROW", '=BYROW(D2:G9, LAMBDA(r, INDEX(r,1) / MAX(1, INDEX(r,4))))', R.map((r) => FG.fmt(r[3] / Math.max(1, r[6]), 1)).join("\n"), "Price per ticket (at least 1) for each row. BYROW applies a LAMBDA to each row and spills the results. MAP, REDUCE and SCAN work similarly."]] }],
      body: ["A named LAMBDA gives a formula a name and parameters, so business logic lives in one place instead of being copy-pasted into 40 cells."] },
    { t: "mc", q: "The churn definition changes. With a named LAMBDA used in 40 places, how many formulas do you edit?", choices: ["40", "1, the LAMBDA in Name Manager", "None; it updates itself", "All sheets"], a: 1, why: "Single source of truth: the core argument for LET, LAMBDA and named ranges in models people trust." },
    { t: "mc", q: "Best use of LET?", choices: ["To make formulas run on older Excel versions", "To avoid repeating the same sub-expression and to give parts of a long formula readable names", "To create a new sheet", "To lock cells"], a: 1, why: "LET (and LAMBDA) need Excel 2021 or Microsoft 365." },
  ] },

  { id: "xl-whatif", track: "excel", title: "What-if: Goal Seek, Data Tables and scenarios", blurb: "Find the price that brings monthly profit close to zero. Then compare several possible prices at once.", sec: "what-if-analysis-and-statistics", steps: [
    { t: "task", h: "Be Goal Seek", viz: ["goalseek"], q: "Move the price until monthly profit is roughly **zero** (within ±$1,500).", why: "Goal Seek automates this: Data → What-If Analysis → Goal Seek, set cell = profit, to value = 0, by changing = price." },
    { t: "num", q: "Fixed cost $50,000/month, price $65, variable cost $25 per subscriber. Break-even subscribers?", ans: 1250, tol: 0, why: "Fixed ÷ (price − variable) = 50,000 ÷ 40." },
    { t: "info", h: "Data Tables test many inputs at once", viz: ["tbl", { title: "Two-variable Data Table: monthly profit by price (columns) and subscribers (rows)", cols: ["subs \\ price", "$45", "$55", "$65", "$75"], rows: [1000, 1250, 1500, 2000].map((s) => [s, ...[45, 55, 65, 75].map((p) => FG.fmt(s * (p - 25) - 50000, 0))]), note: "Data → What-If Analysis → Data Table, with the profit formula in the corner cell. Excel re-solves the model for every combination." }], body: ["Goal Seek answers one question. A Data Table shows the whole sensitivity grid, so stakeholders see which input matters most."] },
    { t: "mc", q: "Which tool answers 'what does profit look like under best, base and worst case assumptions, all at once'?", choices: ["Goal Seek", "Scenario Manager (or a scenario switch cell driving inputs with CHOOSE/XLOOKUP)", "Conditional formatting", "PivotTable"], a: 1, why: "Many modelers prefer a visible scenario selector cell over Scenario Manager, because the logic stays transparent in the grid." },
    { t: "mc", q: "Large Data Tables make the workbook slow. Common fix?", choices: ["Delete them", "Calculation options → Automatic except for data tables, and press F9 when needed", "Convert to text", "Use VLOOKUP"], a: 1, why: "Data tables recalculate the whole model for every cell on every change." },
    { t: "info", h: "Solver for optimization", body: ["Solver (an add-in) maximizes or minimizes a target cell by changing several inputs under constraints: crew assignments, marketing budget splits, inventory levels.", "Linear problems use Simplex LP; for non-linear ones GRG Nonlinear finds a local optimum, so try a few starting points."] },
  ] },

  { id: "xl-pq", track: "excel", title: "Power Query", blurb: "Which cleanup steps will you repeat next month? Record them once so the next file follows the same rules.", sec: "power-query-and-the-data-model", steps: [
    { t: "info", h: "Recorded, repeatable transformations", viz: ["stepper", { stages: [
      ["Source", "Connect to a folder of monthly CSV exports, a database, or a web table. Data → Get Data."],
      ["Promote headers & change types", "First row becomes headers; each column gets an explicit type (whole number, date, text)."],
      ["Clean", "Trim, replace values, split columns by delimiter, remove blank and error rows."],
      ["Unpivot", "Select the id columns → Unpivot Other Columns turns month columns into rows."],
      ["Merge queries", "A join: Left Outer, Inner, Anti… exactly like SQL. Expand the columns you need."],
      ["Group By", "Aggregate (sum, count, average) per key."],
      ["Load", "To a Table or the Data Model. Next month: drop new files in the folder and press Refresh."]] }],
      body: ["Each click becomes an **Applied Step** written in the M language. Refresh replays every step on new data: no re-doing the cleaning by hand."] },
    { t: "info", h: "The M code behind the clicks", viz: ["code", { lang: "m", variants: [["Advanced Editor", 'let\n    Source   = Csv.Document(File.Contents("C:\\data\\accounts.csv"), [Delimiter=","]),\n    Headers  = Table.PromoteHeaders(Source),\n    Typed    = Table.TransformColumnTypes(Headers, {{"acct_id", Int64.Type}, {"price", type number}, {"activated", type date}}),\n    Active   = Table.SelectRows(Typed, each [status] = "active"),\n    ByState  = Table.Group(Active, {"state"}, {{"accts", each Table.RowCount(_), Int64.Type}})\nin\n    ByState', "state | accts\nCO    | 2\nID    | 2\nNC    | 1\nVA    | 1"]] }], body: ["Each line is one Applied Step, referencing the previous one by name."] },
    { t: "triage", q: "Power Query or formulas?", opts: [["pq", "Power Query"], ["fx", "Formulas"]], cols: [
      { name: "Combine 12 monthly CSV files", desc: "Same columns each month", ans: "pq", why: "From Folder + Combine does it in one query, and next month is a refresh." },
      { name: "A live what-if input cell", desc: "Price assumption the user edits", ans: "fx", why: "Formulas recalc instantly; Power Query only on refresh." },
      { name: "Unpivot a wide export", desc: "One column per month", ans: "pq", why: "Unpivot Other Columns." },
      { name: "Clean text keys before a merge", desc: "Trim, upper-case", ans: "pq", why: "Bake the cleaning into the repeatable pipeline." }] },
    { t: "mc", q: "What is 'query folding'?", choices: ["Collapsing steps in the editor", "Power Query translating steps into SQL so the database does the work", "Merging two queries", "Caching results"], a: 1, why: "When steps fold, only the filtered, aggregated result crosses the network. Some steps (like adding an index column early) break folding; right-click a step → View Native Query to check." },
    { t: "mc", q: "Merge Queries with **Left Anti** join returns…", choices: ["All rows from both", "Rows in the first table with no match in the second", "Only matching rows", "Duplicates"], a: 1, why: "Same as SQL's NOT EXISTS: great for 'accounts in billing but missing from CRM'." },
  ] },

  { id: "xl-model", track: "excel", title: "Building models people trust", blurb: "Separate the cells people can change from the results they need to trust, then add a check for errors.", sec: "building-models-people-trust", steps: [
    { t: "info", h: "Separate inputs, calculations and outputs", body: ["**Inputs**: every assumption in one place, styled consistently (e.g. blue font, light fill), with units and source.", "**Calculations**: no typed numbers inside formulas; one consistent formula per row, filled across.", "**Outputs**: summaries and charts that only reference calculations.", "**Checks**: cells that must be zero or TRUE (balances tie, totals reconcile) and roll up to one visible flag."] },
    { t: "triage", q: "Classify each cell.", opts: [["input", "Input"], ["calc", "Calculation"], ["output", "Output"], ["check", "Check"]], cols: [
      { name: "B4 = 0.025", desc: "Monthly churn assumption", ans: "input", why: "An assumption someone may change." },
      { name: "D12 = D11 * (1 - $B$4)", desc: "Subscribers next month", ans: "calc", why: "Derived from inputs and prior rows." },
      { name: "Summary!C5 = Calc!R40", desc: "Year-end subscribers on the dashboard", ans: "output", why: "Presents a result." },
      { name: "Z2 = ROUND(SUM(rev_by_region) - total_rev, 2) = 0", desc: "", ans: "check", why: "Must be TRUE; flags a broken model." }] },
    { t: "mc", q: "A formula reads `=D11*(1-0.025)`. What's wrong?", choices: ["Nothing", "A hard-coded assumption inside a formula: invisible, hard to change, easy to miss when updating", "It should use ROUND", "Parentheses"], a: 1, why: "Every number that could change belongs in an input cell, referenced absolutely or by name." },
    { t: "mc", q: "Excel warns about a circular reference in a debt schedule (interest depends on average balance, which depends on interest). Best practice?", choices: ["Ignore it", "Avoid it (use opening balance) or isolate it with a clearly labelled iteration switch", "Turn on iterative calculation globally and move on", "Hard-code interest"], a: 1, why: "Silent iteration can hide real errors elsewhere. If you need it, add a switch cell that breaks the loop, so the model can always be reset." },
    { t: "order", q: "Order a model review before it goes to the CFO.", items: ["Trace precedents of key outputs (Formulas → Trace Precedents)", "Scan for hard-coded numbers in formulas (Go To Special → Constants)", "Check consistent formulas across each row", "Stress inputs to extremes and watch outputs move sensibly", "Confirm all check cells pass", "Document assumptions and version"], why: "Ctrl+[ jumps to precedents; Ctrl+` shows formulas instead of values." },
    { t: "fill", code: '=IF(ABS(SUM(D5:D12) - [[*D13|D5|0]]) < [[*0.01|1|0]], "OK", "CHECK")', why: "Compare with a small tolerance, not exact equality: floating-point sums can differ in the 15th digit." },
  ] },

  { id: "xl-dax", track: "excel", title: "Data Model and DAX measures", blurb: "A state filter changes the churn rate. See why the calculation needs to run again for each selection.", sec: "power-query-and-the-data-model", steps: [
    { t: "info", h: "Tables plus relationships, no VLOOKUP", body: ["The **Data Model** (Power Pivot, and Power BI) holds several tables with **relationships**: Tickets[acct_id] → Accounts[acct_id], Accounts[plan] → Plans[plan], every date → a Calendar table.", "That's a star schema. Pivots built on it can slice tickets by plan speed without ever writing a lookup."] },
    { t: "info", h: "Measures compute in filter context", viz: ["code", { lang: "m", variants: [
      ["Basic measures", "Accounts Count := COUNTROWS ( Accounts )\nTotal MRR      := SUM ( Accounts[price] )\nActive Accts   := CALCULATE ( [Accounts Count], Accounts[status] = \"active\" )\nChurn Rate     := DIVIDE ( [Accounts Count] - [Active Accts], [Accounts Count] )", "In a pivot with state on rows:\nstate | Accounts Count | Active Accts | Churn Rate\nCO    | 3              | 2            | 33.3%\nID    | 2              | 2            | 0.0%\nNC    | 2              | 1            | 50.0%\nVA    | 1              | 1            | 0.0%"],
      ["Time intelligence", "Connects     := SUM ( Installs[connects] )\nConnects LY  := CALCULATE ( [Connects], SAMEPERIODLASTYEAR ( 'Calendar'[Date] ) )\nYoY %        := DIVIDE ( [Connects] - [Connects LY], [Connects LY] )", "Requires a proper Calendar table (one row per date, no gaps) marked as a date table."]] }],
      body: ["A **measure** is evaluated for each pivot cell with that cell's filters applied (the filter context). `CALCULATE` changes the filter context. `DIVIDE` handles division by zero."] },
    { t: "mc", q: "Measure or calculated column for 'churn rate by state'?", choices: ["Calculated column", "Measure: rates must be recomputed from totals for each slice, not summed from rows", "Either", "Neither"], a: 1, why: "Calculated columns are computed once per row at refresh and stored. A ratio summed across rows is wrong; a measure divides totals in each cell's context." },
    { t: "fill", code: "Active Accts :=\n[[*CALCULATE|FILTER|SUMX]] (\n    COUNTROWS ( Accounts ),\n    Accounts[status] = [[*\"active\"|active|'active']]\n)", why: "CALCULATE(expression, filters…) evaluates the expression under modified filters. Text literals in DAX use double quotes." },
    { t: "mc", q: "SAMEPERIODLASTYEAR returns blanks. Most likely cause?", choices: ["DAX bug", "No proper date table: dates missing, or the relationship uses a text date column", "Too much data", "Measures can't do time"], a: 1, why: "Time intelligence needs a continuous Calendar table related to the fact table's date column." },
  ] },
]);
}
