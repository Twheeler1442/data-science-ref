// Optional browser tests. Serve the repository root over HTTP first.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const base = process.env.GUIDE_URL || "http://127.0.0.1:8000/";
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 930 } });
    const errors = [];
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.setDefaultTimeout(6500);
    await page.route("https://fonts.**", (r) => r.abort());
    await page.goto(base);
    await page.waitForSelector(".exp-home-demo");
    const goto = async (id) => {
      await page.evaluate((id) => {
        location.hash = id;
      }, id);
      await page.waitForFunction((id) => location.hash === "#" + id && document.querySelector("#view h1"), id);
      await page.waitForTimeout(60);
    };
    const click = async (v) => page.locator(`[data-action="${v}"]:visible`).first().click();
    const field = (k) => page.locator(`[data-field="${k}"]`);
    const set = (k, v) => field(k).selectOption(String(v));
    const values = () => page.locator(".exp-metrics dd").allTextContents();
    const range = async (k, v) =>
      field(k).evaluate((el, val) => {
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, v);
    const labs = await page.evaluate(() =>
      FG.labs.map(({ id, part, guided, blurb, intro }) => ({ id, part, guided, blurb, intro })),
    );
    assert.equal(labs.length, 36);
    // Keep public curriculum counts in sync with the loaded course.
    const counts = await page.evaluate(() => ({
      tracks: new Set(FG.lessons.map(l => l.track)).size,
      lessons: FG.lessons.length,
      steps: FG.lessons.flatMap(l => l.steps).length,
      "auto-graded SQL exercises": FG.lessons.flatMap(l => l.steps).filter(s => s.t === "sql").length,
      labs: FG.labs.length,
      "case studies": FG.cases.length,
      "visual ML experiments": FG.visuals.length,
      methods: FG.modelMap.length
    }));
    const readme = readFileSync(join(__dirname, "..", "README.md"), "utf8");
    for (const [label, total] of Object.entries(counts)) {
      assert.ok(readme.includes("**" + total + " " + label + "**"), "README count for " + label);
    }
    assert.ok(readme.includes("a " + await page.evaluate(() => FG.CURRICULUM.agents.length) + "-lesson track"));
    for (const name of ["lessons", "labs", "methods"]) {
      const expected = counts[name] + " " + name;
      assert.ok((await page.getAttribute('meta[name="description"]', "content")).includes(expected));
    }
    const directory = readFileSync(join(__dirname, "..", "LABS.md"), "utf8");
    const links = [...directory.matchAll(/\/#lab-([\w-]+)\) — (.+)/g)];
    assert.deepEqual(links.map((m) => m[1]).sort(), labs.map((l) => l.id).sort());
    const descriptions = [
      ...links.map((m) => m[2]),
      ...labs.flatMap(({ blurb, intro }) => [blurb, intro]),
      ...(await page.evaluate(() => FG.cases.map((c) => c.blurb))),
    ];
    for (const part of ["shortcuts", "sql", "python", "excel", "ml", "agents"]) {
      await goto(part);
      const cards = page.locator(".seclist a");
      const summaries = await cards.locator(".section-summary").allTextContents();
      assert.ok(summaries.length > 0);
      assert.equal(summaries.length, await cards.count());
      descriptions.push(...summaries);
    }
    const lessons = await page.evaluate(() => FG.lessons.map(({ id, track, blurb }) => ({ id, track, blurb })));
    assert.equal(lessons.length, 132);
    descriptions.push(...lessons.map((lesson) => lesson.blurb));
    await goto("lessons");
    for (const width of [390, 1366]) {
      await page.setViewportSize({ width, height: 930 });
      for (const track of new Set(lessons.map((lesson) => lesson.track))) {
        await page.click(`#ltr [data-v="${track}"]`);
        const expected = lessons.filter((lesson) => lesson.track === track).map((lesson) => lesson.blurb);
        assert.deepEqual(await page.locator(".lrow .lesson-summary").allTextContents(), expected);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), track);
      }
    }
    const unique = new Set();
    for (const copy of descriptions) {
      assert.ok(copy?.trim());
      const normalized = copy.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      assert.ok(!unique.has(normalized), "Repeated description: " + copy);
      unique.add(normalized);
    }
    await goto("labs");
    await page.click('[data-group="stats"]');
    assert.equal(await page.locator(".tile").count(), 9);
    await page.fill(".exp-filter input", "Welch");
    await page.locator(".tile").click();
    await page.waitForSelector(".exp-metrics");
    const initial = await values();
    await click("pin");
    await set("alpha", 0.1);
    assert.equal((await values())[2], initial[2]);
    assert.notEqual((await values())[3], initial[3]);
    await range("shift", 0.65);
    assert.notEqual((await values())[2], initial[2]);
    await click("draw");
    assert.equal(await field("shift").inputValue(), "0.65");
    assert.match(await page.innerText(".exp-pinned"), /Seed/);
    await click("pin");
    await page.click('[data-answer="0"]');
    assert.ok(await page.isVisible(".exp-wrong"));
    await page.click('[data-answer="2"]');
    assert.ok(await page.isVisible(".exp-right"));
    await page.reload();
    await page.waitForSelector(".exp-metrics");
    assert.equal(await page.evaluate(() => FG.studio.checked()), 1);
    await page.selectOption("#exp-source", "hockey");
    await page.selectOption("#exp-size", "160");
    await click("draw");
    assert.equal(await page.inputValue("#exp-seed"), "44");
    await click("preview");
    await click("more");
    await click("back");
    const download = page.waitForEvent("download");
    await click("download");
    const file = await download;
    assert.equal(file.suggestedFilename(), "observations.csv");
    const rows = require("node:fs")
      .readFileSync(await file.path(), "utf8")
      .split("\r\n");
    assert.equal(rows.length, 161);
    assert.match(rows[0], /goals/);
    await click("events");
    assert.match(await page.innerText(".exp-preview"), /period/);
    await click("preview");
    for (const lab of labs.filter((l) => l.guided && l.part === "sql")) {
      await goto("lab-" + lab.id);
      await page.fill(".exp-editor textarea", "SELECT unknown FROM observations");
      await click("check-sql");
      await page.waitForSelector(".exp-query-result .bad");
      await page.fill(".exp-editor textarea", "SELECT id FROM observations LIMIT 1");
      await click("check-sql");
      await page.waitForSelector(".exp-query-result .bad");
      for (let i = 0; i < 3; i++) {
        await page.locator("summary").filter({ hasText: "Worked solution" }).click();
        await click("load-sql");
        await click("check-sql");
        await page.waitForSelector(".exp-query-result .exp-try");
        if (i < 2) await click("next-sql");
      }
    }
    await page.locator('a[href="#lab-ridge"]').first().click();
    await page.waitForSelector('[data-field="use_prior_avg"]');
    assert.ok(await field("use_prior_avg").isChecked());
    const baseline = await values();
    await page.locator("summary").filter({ hasText: "Predict a custom row" }).click();
    const custom = await page.innerText(".exp-predict output");
    await page.fill(".exp-predict input[name=shots]", "32");
    assert.notEqual(await page.innerText(".exp-predict output"), custom);
    assert.deepEqual(await values(), baseline);
    await field("use_prior_avg").uncheck();
    assert.notDeepEqual(await values(), baseline);
    await set("target", "shots");
    assert.equal(await field("use_shots").count(), 0);
    await set("holdout", 0.4);
    assert.equal(await field("row").getAttribute("max"), "64");
    await goto("lab-forest");
    await set("method", "forest");
    await set("target", "goals");
    await range("depth", 6);
    assert.ok(await field("count").isVisible());
    await goto("lab-validation");
    await click("reveal");
    await page.getByText("Final holdout", { exact: false }).first().waitFor();
    await goto("lab-neuron-step");
    const before = await values();
    await click("apply");
    assert.ok(+(await values())[2] < +before[2]);
    await goto("lab-network-builder");
    await range("depth", 3);
    await set("activation", "relu");
    await set("optimizer", "sgd");
    await click("step");
    assert.equal((await values())[0], "1");
    await click("play");
    await page.waitForTimeout(120);
    await click("play");
    assert.ok(+(await values())[0] > 1);
    await click("test-net");
    assert.equal(await page.locator('[data-action="step"]').count(), 0);
    await click("reset-net");
    assert.equal((await values())[0], "0");
    await click("play");
    await goto("progress");
    assert.ok((await page.innerText("#view")).includes("6/22"));
    await page.fill("#q", "Welch");
    await page.locator('#results a[href="#lab-welch"]').click();
    await page.waitForSelector(".exp-metrics");
    await goto("lesson-st-tests");
    assert.equal(await page.getAttribute('meta[name="description"]', "content"), lessons.find((l) => l.id === "st-tests").blurb);
    assert.ok(await page.locator('.player a[href="#lab-welch"]').isVisible());
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme: width === 390 ? "dark" : "light" });
      await goto("home");
      assert.equal(await page.locator(".home-links a").count(), 6);
      assert.ok(await page.locator(".exp-home-demo svg").first().isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Home overflow");
      await page.locator('.home-links a[href="#model-map"]').click();
      await page.waitForSelector(".mm-family");
      assert.equal(await page.locator(".mm-family").count(), 6);
      await page.locator(".mm-family button").first().click();
      await page.locator(".mm-leaf").first().waitFor();
      await page.locator("[data-expand]").click();
      assert.equal(await page.locator(".mm-task[open]").count(), 17);
      assert.equal(await page.locator(".mm-leaf:visible").count(), 79);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Map overflow");
      const problems = await page.evaluate(() => {
        const failures = [];
        for (const m of FG.modelMap) {
          const id = "model-" + m.id;
          const target = document.createElement("div");
          FG.routes[id](target);
          const options = [...target.querySelectorAll(".mm-options button")];
          const related = !m.lab || FG.routes[m.lab] || FG.labs.some(l => "lab-"+l.id === m.lab) ||
            FG.lessons.some(l => "lesson-"+l.id === m.lab);
          if (!FG.SEC[m.ref] || !related || !FG.GM.linkExists(id) ||
              target.querySelector("h1").textContent !== m.name || options.length !== 2 ||
              !options.some(b => b.textContent === m.answer) || !m.why) failures.push(id);
        }
        return failures;
      });
      assert.deepEqual(problems, []);
      await page.fill(".mm-tools input","Q-learning");
      assert.equal(await page.locator(".mm-leaf").count(), 1);
      await page.click(".mm-leaf");
      await page.waitForSelector(".mm-example");
      await page.getByRole("button",{name:"6",exact:true}).click();
      await page.waitForSelector(".mm-options [data-result=no]");
      await page.getByRole("button",{name:"5",exact:true}).click();
      await page.waitForSelector(".mm-options [data-result=yes]");
      await page.locator(".mm-head a").first().click();
      await page.waitForSelector(".mm-leaf");
      assert.match(await page.locator(".mm-leaf").first().innerText(), /✓ Q-learning/);
      await page.click("[data-reset]");
      await goto("home");
      await page.locator('.home-links a[href="#visual"]').click();
      await page.waitForSelector(".vx-card footer");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Gallery overflow");
      assert.equal(await page.locator(".vx-card").count(), 6);
      await page.locator(".vx-tools select").selectOption("Advanced");
      assert.equal(await page.locator(".vx-card").count(), 1);
      const topics = await page.evaluate(() => FG.visuals.map(v => {
        if (!FG.lessons.some(l => l.id === v.lesson) || !FG.labs.some(l => l.id === v.lab))
          throw Error("Missing related material for " + v.id);
        return v.id;
      }));
      for (const id of topics) {
        await goto("visual-" + id);
        const stats = page.locator(".vx-stats");
        const before = await stats.innerText();
        await page.locator(".vx-knobs input").first().press("End");
        assert.notEqual(await stats.innerText(), before, id);
        await page.locator(".vx-check button").first().click();
        assert.ok(await page.locator(".vx-check [role=status]").innerText());
        await page.locator(".vx-reset").click();
        assert.equal(await stats.innerText(), before);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id);
        assert.doesNotMatch(await page.locator(".vx").innerText(), /NaN|Infinity|undefined/);
      }
      for (const lab of labs) {
        await goto("lab-" + lab.id);
        assert.equal(await page.locator("#labroot").count(), 1, lab.id);
        assert.equal(await page.textContent(lab.guided ? ".exp-intro" : ".labhead p"), lab.intro);
        assert.equal(await page.getAttribute('meta[name="description"]', "content"), lab.blurb);
        if (lab.guided) {
          await page.waitForSelector(".exp-results .exp-panel");
          if (width === 390) {
            await click("input-toggle");
            await page.waitForSelector(".exp-settings:visible");
            await click("input-toggle");
          }
        }
        const status = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelector("#view").innerText,
        ]);
        assert.ok(status[0] <= width, lab.id + " overflow");
        assert.doesNotMatch(status[1], /lab hit an error|\bNaN\b|\bInfinity\b/, lab.id);
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "Passed desktop and mobile routes, SQL workflow, data export, training controls, search and progress",
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
