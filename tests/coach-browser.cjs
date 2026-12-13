const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.GUIDE_URL || "http://127.0.0.1:8000/";
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(p.url(), e.stack);
      errors.push(e.message);
    });
    p.setDefaultTimeout(7000);
    await p.route("https://fonts.**", (r) => r.abort());
    await p.goto(base + "#start");
    const choose = async (key, value) => p.selectOption("#start-" + key, String(value));
    const tap = async (s) => p.locator(`[data-teach="${s}"]`).click();
    const pick = async (k, v) => p.selectOption(`[data-teach-pick="${k}"]`, v);
    const body = () => p.innerText(".teach-body");
    const open = async (id) => {
      await p.click("#start-open");
      await p.waitForSelector(id === "build" ? "#ds-step" : `.guide[data-lab="${id}"]`);
    };
    const noOverflow = async (where) =>
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        where + " overflows",
      );
    await p.waitForSelector("#start-open");
    const keys = await p.evaluate(() => Object.keys(FG.studio.datasets));
    assert.equal(keys.length, 10);
    await noOverflow("start");
    await choose("data", "fiber");
    await open("network-builder");
    assert.match(await body(), /cancel within 90 days/);
    await tap("variables");
    await tap("op:×");
    assert.match(await body(), /Try again/);
    await tap("op:÷");
    await tap("derive:cost_per_mbps");
    assert.ok(await p.isChecked('[data-field="use_cost_per_mbps"]'));
    await p.click(".teach-inputs summary");
    assert.match(await body(), /cost_per_mbps = .+ ÷ .+/);
    await tap("next");
    await pick("norm", "minmax");
    assert.match(await body(), /training minimum/);
    await pick("norm", "standard");
    assert.match(await body(), /cost_per_mbps/);
    await tap("next");
    await tap("example:4:1");
    await tap("next");
    assert.match(await body(), /cost_per_mbps starts at/);
    await pick("unit0", "2");
    await tap("next");
    assert.match(await body(), /Neuron 3 in hidden layer 1 sent/);
    await tap("next");
    assert.match(await body(), /Sigmoid →/);
    await tap("next");
    await p.getByRole("button", { name: "Train one epoch", exact: true }).first().click();
    assert.match(await body(), /Epoch 1 ·/);
    await tap("back");
    assert.match(await body(), /before and after training/);
    await tap("next");
    await tap("next");
    await p.fill('[data-raw="bill"]', "60");
    await p.fill('[data-raw="speed"]', "100");
    await p.click(".teach-predict [type=submit]");
    assert.match(await body(), /60 ÷ 100 ≈ 0.6/);
    assert.equal(await p.locator(".teach-result details").count(), 3);
    await p.fill('[data-raw="speed"]', "300");
    await p.click(".teach-predict [type=submit]");
    assert.match(await body(), /60 ÷ 300 ≈ 0.2/);
    await tap("restore");
    await noOverflow("prediction");
    console.log("Traced one calculated input through two hidden layers, a training update and two predictions");
    await p.goto(base + "#lab-logistic-fit");
    await tap("variables");
    await tap("mode:custom");
    await pick("left", "tickets");
    await pick("right", "months");
    await tap("formula");
    assert.ok(await p.isChecked('[data-field="use_tickets_per_months"]'));
    await tap("back");
    await tap("predict");
    await p.fill('[data-raw="tickets"]', "4");
    await p.fill('[data-raw="months"]', "12");
    await p.click(".teach-predict [type=submit]");
    assert.match(await body(), /4 ÷ 12 ≈ 0.33333/);
    await p.goto(base + "#lab-sql-filter");
    await tap("next");
    await tap("op:÷");
    await tap("derive:cost_per_mbps");
    await tap("next");
    await tap("custom:load");
    assert.match(await p.inputValue(".exp-editor textarea"), /cost_per_mbps/);
    await p.click('[data-action="check-sql"]');
    await p.waitForSelector(".exp-query-result .exp-try");
    await p.goto(base + "#start");
    for (const key of keys) {
      await choose("data", key);
      await open("network-builder");
      assert.equal(await p.inputValue('[data-teach-pick="dataset"]'), key);
      const recipes = await p.evaluate((key) => FG.studio.lessonRecipes[key], key);
      await tap("variables");
      for (const rec of recipes) {
        await pick("recipe", rec.name);
        await tap("op:" + rec.op);
        await tap("derive:" + rec.name);
        assert.ok(await p.isChecked(`[data-field="use_${rec.name}"]`), key);
        const valid = await p.evaluate((rec) => {
          const c = FG.studio;
          const d = c.generate({ key: document.querySelector("#exp-source").value, n: 320, seed: 42 });
          c.addDerived(d, rec);
          return d.rows.every((row) => Number.isFinite(row[rec.name]));
        }, rec);
        assert.ok(valid);
      }
      await noOverflow(key);
      await p.goto(base + "#start");
    }
    console.log("Verified both variable recipes for every dataset");
    await choose("data", "racing");
    await choose("task", 1);
    await choose("method", "network-builder");
    await open("build");
    assert.match(await p.innerText(".ds-stage"), /lap_time/);
    assert.equal(await p.inputValue('[data-param="kind"]'), "regression");
    const click = async (cmd) => p.locator(`[data-do="${cmd}"]`).first().click();
    await click("step:2");
    await click("add:0");
    await click("step:5");
    assert.match(await p.innerText("#ds-path"), /pace → neuron/);
    await click("walk:1");
    assert.match(await p.innerText("#ds-path"), /recover the original units/);
    await noOverflow("layers");
    await click("step:0");
    await p.click(".ds-paste summary");
    await click("sampleRows");
    assert.match(await p.inputValue("#ds-paste"), /60,100,3,1/);
    await p.fill("#ds-paste", (await p.inputValue("#ds-paste")).replaceAll(",", "\t"));
    await click("paste");
    await click("step:1");
    await p.selectOption('[data-param="role:0"]', "source");
    await p.selectOption('[data-param="role:1"]', "source");
    await click("step:2");
    await p.fill("#ds-name", "price_per_mbps");
    await click("add");
    await click("step:3");
    await p.selectOption('[data-param="scaling"]', "minmax");
    assert.match(await p.innerText("#ds-calc"), /price_per_mbps/);
    await noOverflow("pasted data");
    console.log("Tested amount prediction, spreadsheet paste and normalization");
    await p.goto(base + "#start");
    await choose("data", "fiber");
    for (const [task, method, field, expected] of [
      [0, "forest", "target", "churn"],
      [1, "neighbors", "target", "revenue"],
      [2, "permutation", "v", "churn"],
      [3, "welch", "v", "revenue"],
      [4, "segments", "use_months", "on"],
      [6, "variance", "v", "revenue"],
      [9, "sql-features", null, null],
    ]) {
      await choose("task", task);
      await choose("method", method);
      await open(method);
      if (field) assert.equal(await p.inputValue(`[data-field="${field}"]`), expected, method);
      await p.goto(base + "#start");
    }
    const ids = await p.evaluate(() => FG.labs.map((l) => l.id));
    assert.equal(ids.length, 36);
    let n = 0,
      m = 0;
    for (const id of ids) {
      await p.goto(base + "#lab-" + id);
      await p.waitForSelector(`.guide[data-lab="${id}"]`);
      const r = await p.evaluate((id) => {
        const find = (s) => document.querySelector(".teach " + s);
        let total = 0,
          actions = 0;
        while (total < 18) {
          const title = find("h3").textContent;
          if (!title) throw Error(id + " has a blank step");
          const op = find('[data-teach^="op:"]');
          if (op) {
            for (const el of document.querySelectorAll('.teach [data-teach^="op:"]')) {
              find(`[data-teach="${el.dataset.teach}"]`).click();
              const derive = find('[data-teach^="derive:"]');
              if (derive) {
                derive.click();
                actions++;
                break;
              }
            }
          } else {
            const example = find(
              '[data-teach^="example:"], [data-teach^="choice:"], [data-teach^="custom:place:"]',
            );
            if (example) {
              example.click();
              actions++;
            }
          }
          const s = find(".teach-body").innerText;
          if (/\b(?:undefined|NaN|Infinity)\b/.test(s)) throw Error(id + " " + title + " " + s.slice(0, 500));
          if (document.documentElement.scrollWidth > window.innerWidth + 1)
            throw Error(id + " " + title + " overflows");
          total++;
          if (!find('[data-teach="next"]').textContent.startsWith("Next")) break;
          find('[data-teach="next"]').click();
        }
        if (total >= 18) throw Error(id + " navigation is stuck");
        return { total, actions };
      }, id);
      n += r.total;
      m += r.actions;
      assert.ok(r.total >= 2, id);
    }
    console.log(`${ids.length} labs · ${n} beginner steps · ${m} interactions`);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
