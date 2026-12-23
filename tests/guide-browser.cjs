// Browser test for "Guide me". Serve the repository root over HTTP first (python3 -m http.server 8000).
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.GUIDE_URL || "http://127.0.0.1:8000/";

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 930 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(6500);
    await page.route("https://fonts.**", (r) => r.abort());
    await page.goto(base);
    await page.waitForSelector(".exp-home .gm-ask textarea");

    // every link in every stage of every journey opens a real page on the site
    const bad = await page.evaluate(() => Object.entries(FG.GM.stages).flatMap(([k, s]) => s.links.filter((id) => !FG.GM.linkExists(id)).map((id) => k + " -> " + id)));
    assert.deepEqual(bad, []);

    // The URL changes before the hashchange handler replaces the previous view.
    // Both the home page and the guide have an h1, so wait for guide-specific UI.
    const waitForQuestion = async (question) => {
      await page.waitForURL(/#guide-g/);
      await page.locator("#view .gm-steps").waitFor({ state: "visible" });
      assert.equal((await page.textContent("#view h1")).trim(), question);
    };

    // ask from the home page
    const q = "Which customers will cancel in the next 90 days?";
    await page.fill(".exp-home .gm-ask textarea", q);
    await page.click(".exp-home .gm-ask button[type=submit]");
    await waitForQuestion(q);
    assert.equal(await page.locator(".gm-steps li").count(), 14);
    assert.match(await page.textContent(".gm-stage"), /one customer/);
    assert.match(await page.textContent(".gm-stage .gm-check"), /will cancel within 90 days/);
    assert.ok((await page.locator(".gm-stage .gm-links a").count()) >= 2);
    assert.equal(await page.locator('[data-tab="guide"].on').count(), 1);

    // a wrong answer is explained and flagged for review; the right one completes the step
    await page.click('[data-gm-pick="0"]');
    await page.waitForSelector(".gm-check .msg.bad");
    assert.equal(await page.locator(".gm-steps li.miss").count(), 1);
    assert.match(await page.textContent(".gm-review"), /Frame the question/);
    await page.click('[data-gm-pick="1"]');
    await page.waitForSelector(".gm-check .msg.ok");
    assert.equal(await page.locator(".gm-steps li.done").count(), 1);
    await page.click("#gm-done"); // already done: toggles off; click again to re-mark and advance
    await page.click("#gm-done");
    await page.waitForFunction(() => document.querySelector(".gm-stage h2").textContent.includes("Get the data"));

    // progress survives a reload
    await page.reload();
    await page.waitForSelector(".gm-steps");
    assert.match(await page.textContent(".gm-prog"), /^1\/14/);
    assert.match(await page.textContent(".gm-stage h2"), /Get the data, one row per customer/);

    // the reader can re-route a question the planner misread
    await page.selectOption("#gm-j", "experiment");
    await page.waitForFunction(() => document.querySelector(".gm-stage h2").textContent.includes("hypothesis"));
    assert.equal(await page.locator(".gm-steps li").count(), 7);

    // a concept question is built from the site's own best-matching content
    await page.evaluate(() => (location.hash = "guide"));
    await page.waitForSelector(".gm-ex");
    await page.click('[data-gm-ex="What is a p-value?"]');
    await waitForQuestion("What is a p-value?");
    const concept = await page.evaluate(() => [...document.querySelectorAll(".gm-steps li")].map((li) => li.textContent));
    assert.ok(concept.length >= 4, concept.join(" | "));
    assert.match(concept.join(" "), /p-value|t-test|hypothesis/i);
    const href = await page.getAttribute(".gm-stage .gm-links a", "href");
    await page.click(".gm-stage .gm-links a");
    await page.waitForFunction((h) => location.hash === h && !document.querySelector(".gm-steps") && document.querySelector("#view h1"), href);

    // concept paths come from on-topic content only: whole-word matching keeps "RAG" out of "average"
    const paths = await page.evaluate(() => Object.fromEntries(["What is a VLOOKUP?", "What is RAG?", "What is a window function?"].map((q) => {
      const g = FG.GM.create(q); const out = g.concept.map((s) => s.h).join(" | "); delete FG.S().guides[g.id]; return [q, out];
    })));
    assert.match(paths["What is a VLOOKUP?"], /XLOOKUP, INDEX\/MATCH and VLOOKUP/);
    assert.match(paths["What is RAG?"], /retrieval/i);
    assert.doesNotMatch(paths["What is RAG?"], /SUMIFS|Sampling|Variance|Tree-based/);
    assert.match(paths["What is a window function?"], /Window function playground/);

    // the index lists both questions with progress
    await page.evaluate(() => (location.hash = "guide"));
    await page.waitForSelector(".gm-list");
    assert.equal(await page.locator(".gm-list a").count(), 2);
    await page.screenshot({ path: "/tmp/guide-index.png" });

    // the Claude-only controls stay hidden when no model is connected (GitHub Pages)
    await page.evaluate(() => (location.hash = document.querySelector(".gm-list a").getAttribute("href").slice(1)));
    await page.waitForSelector(".gm-steps");
    assert.equal(await page.locator(".gm-tailor").isVisible(), false);
    await page.screenshot({ path: "/tmp/guide-path.png", fullPage: false });
    assert.deepEqual(errors, []);
    console.log("guide-browser: ok");
  } finally {
    await browser.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
