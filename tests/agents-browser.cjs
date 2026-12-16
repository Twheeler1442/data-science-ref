// Browser checks for the Agentic AI track and reference part.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.GUIDE_URL || "http://127.0.0.1:8000/";
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(p.url(), e.stack);
      errors.push(e.message);
    });
    p.setDefaultTimeout(7000);
    await p.route("https://fonts.**", (r) => r.abort());
    await p.goto(base);
    await p.waitForFunction(() => window.FG && FG.lessons && FG.lessons.length);
    const goto = async (hash) => {
      await p.evaluate((h) => (location.hash = h), hash);
      await p.waitForFunction((h) => location.hash === "#" + h && document.querySelector("#view h1"), hash);
    };
    const at = async (id, step) => {
      await p.evaluate(([id, step]) => { const st = FG.S(); st.lessons[id] = { step, first: {} }; FG.save(); location.hash = "home"; }, [id, step]);
      await goto("lesson-" + id);
    };
    const noOverflow = async (where) =>
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), where + " overflows");

    // The track is listed and every step of every lesson opens.
    await goto("lessons");
    await p.click('#ltr [data-v="agents"]');
    assert.equal(await p.locator(".lrow").count(), 13);
    const ids = await p.evaluate(() => FG.lessons.filter((l) => l.track === "agents").map((l) => [l.id, l.steps.length]));
    for (const [id, n] of ids) for (let k = 0; k < n; k++) { await at(id, k); await p.waitForSelector(".pstep"); }
    assert.deepEqual(errors, []);

    // Topology switcher.
    await at("a-patterns", 0);
    await p.waitForSelector("#agt");
    await p.click('#agt [data-v="swarm"]');
    assert.match(await p.innerText("#agtext"), /hand off/);
    assert.equal(await p.locator("#agpic svg rect").count(), 4);

    // Agent loop stepper resolves the task after the final answer.
    await at("a-loop", 0);
    for (let k = 0; k < 4; k++) await p.click("#agnext");
    assert.match(await p.innerText("#agrun"), /ticket 4821/);
    assert.match(await p.innerText("#agcount"), /4 of 8/);
    assert.ok(await p.locator("#pnext").isEnabled());

    // A number step and a whyNot explanation.
    await at("a-evals", 1);
    await p.fill("#na", "72.9");
    await p.click('#nf button[type="submit"]');
    assert.match(await p.innerText("#pfb"), /Right/);
    await at("a-what", 0);
    await p.click('.opt[data-k="1"]');
    assert.match(await p.innerText("#pfb"), /Why not that one: That's a \*\*workflow\*\*|Why not that one: That's a workflow/);

    // Reference part and sections render.
    await goto("agents");
    assert.match(await p.innerText("#view"), /Agentic AI/);
    assert.equal(await p.locator(".seclist a").count(), 12);
    for (const id of ["ag-multi-agent", "ag-hosting", "ag-safety"]) {
      await goto(id);
      assert.ok((await p.innerText("#view")).length > 500, id);
    }
    await goto("quiz");
    assert.match(await p.innerText("#qp"), /Agentic AI/);

    // Phone width.
    await p.setViewportSize({ width: 390, height: 844 });
    for (const [id, step] of [["a-patterns", 0], ["a-loop", 0], ["a-multi", 0], ["a-what", 1]]) {
      await at(id, step);
      await p.waitForTimeout(150);
      await noOverflow(id);
    }
    await goto("ag-frameworks");
    await noOverflow("frameworks section");
    assert.deepEqual(errors, []);
    console.log("agents browser checks passed");
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
