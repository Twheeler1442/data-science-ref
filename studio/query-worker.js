/* Each run owns a fresh SQLite database. The UI may terminate this worker
   if a query takes too long, without affecting the practice workbench. */
importScripts("../vendor/sql-asm.js");
function load(db, name, rows) {
  const columns = Object.keys(rows[0]);
  const schema = columns.map(
    (k) => k + " " + (k === "segment" ? "TEXT" : rows.every((r) => Number.isInteger(r[k])) ? "INTEGER" : "REAL"),
  );
  db.run(`CREATE TABLE ${name} (${schema.join(", ")})`);
  const insert = db.prepare(`INSERT INTO ${name} VALUES (${columns.map(() => "?")})`);
  try {
    db.run("BEGIN");
    rows.forEach((row) => insert.run(columns.map((k) => row[k])));
    db.run("COMMIT");
  } finally {
    insert.free();
  }
}
function read(db, sql) {
  const stmt = db.prepare(sql);
  try {
    const rows = [],
      cols = stmt.getColumnNames();
    if (!cols.length) throw Error("Write a SELECT query with at least one column.");
    if (cols.length > 32) throw Error("Select 32 columns or fewer.");
    while (stmt.step()) {
      if (rows.length >= 2500) throw Error("More than 2,500 rows. Check the join keys or add LIMIT.");
      rows.push(stmt.get());
    }
    return { rows, cols };
  } finally {
    stmt.free();
  }
}
self.onmessage = async ({ data }) => {
  let db;
  try {
    const SQL = await initSqlJs();
    db = new SQL.Database();
    load(db, "observations", data.rows);
    load(db, "events", data.events);
    db.run("PRAGMA query_only=ON");
    const expected = data.solution ? read(db, data.solution) : null;
    const sql = data.sql.trim().replace(/;\s*$/, "");
    if (!/^(select|with)\b/i.test(sql.replace(/^(\s|--[^\n]*\n|\/\*[\s\S]*?\*\/)*/, ""))) {
      throw Error("Start with SELECT or WITH. The lab tables are read-only.");
    }
    // The outer SELECT requires a single expression and preserves empty schemas.
    const result = read(db, `SELECT * FROM (\n${sql}\n) LIMIT 2501`);
    self.postMessage({ result, expected });
  } catch (e) {
    self.postMessage({ error: e.message });
  } finally {
    db?.close();
  }
};
