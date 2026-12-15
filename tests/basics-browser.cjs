// Browser checks for the Zero to Model track and the lesson engine features it added:
// per-choice feedback, hint ladders, free-text answers graded by Claude or by checklist,
// the review queue, the scaling comparison panel and phone-width layout.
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
    // Open a lesson at a given step with fresh progress.
    const at = async (id, step) => {
      await p.evaluate(([id, step]) => { const st = FG.S(); st.lessons[id] = { step, first: {} }; FG.save(); location.hash = "home"; }, [id, step]);
      await goto("lesson-" + id);
    };
    const next = () => p.locator("#pnext");
    const noOverflow = async (where) =>
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), where + " overflows");

    // The track is listed first and opens by default.
    await p.evaluate(() => { delete FG.S().ltrack; FG.save(); });
    await goto("lessons");
    assert.equal(await p.getAttribute("#ltr button.on", "data-v"), "basics");
    const basics = await p.evaluate(() => FG.lessons.filter((l) => l.track === "basics").map((l) => l.id));
    assert.equal(basics.length, 18);
    assert.equal(await p.locator(".lrow").count(), 18);

    // Every lesson in the track opens without errors, and every visual renders.
    for (const id of basics) {
      const n = await p.evaluate((id) => FG.lessons.find((l) => l.id === id).steps.length, id);
      for (let k = 0; k < n; k++) {
        await at(id, k);
        await p.waitForSelector(".pstep");
      }
    }
    assert.deepEqual(errors, [], "no page errors while opening lessons");

    // mc: a wrong choice explains why that choice is wrong.
    await at("b-data-basics", 2);
    await p.click('.opt[data-k="1"]');
    assert.match(await p.innerText("#pfb"), /Why not that one: That's a column/);
    assert.ok(await next().isEnabled());

    // mc with hints: the first wrong answer gives a hint and another try.
    await at("b-shape", 1);
    await p.click('.opt[data-k="1"]');
    assert.match(await p.innerText("#pfb"), /Hint 1/);
    assert.ok(await next().isDisabled());
    await p.click('.opt[data-k="0"]');
    assert.ok(await next().isEnabled());
    assert.match(await p.innerText("#pfb"), /Right/);

    // num: hints appear on wrong answers, commas and a typed minus sign are accepted,
    // and a missed first try joins the review queue.
    await p.evaluate(() => { FG.S().lreview = {}; FG.save(); });
    await at("b-center", 1);
    await p.fill("#na", "1");
    await p.click('#nf button[type="submit"]');
    assert.match(await p.innerText("#pfb"), /Hint 1/);
    await p.fill("#na", "$437,000");
    await p.click('#nf button[type="submit"]');
    assert.ok(await next().isEnabled());
    assert.ok(await p.evaluate(() => !!FG.S().lreview["b-center:1"]));
    await at("b-nn-backward", 1);
    await p.fill("#na", "−0.44");
    await p.click('#nf button[type="submit"]');
    assert.match(await p.innerText("#pfb"), /Right/);

    // explain, offline: a checklist to self-grade, then the model answer.
    await p.evaluate(() => { FG.sample = undefined; });
    await at("b-shape", 6);
    await p.click("#exchk");
    assert.match(await p.innerText("#pfb"), /Write a sentence or two/);
    await p.fill("#exa", "The mean adds everything up and the median is the middle value.");
    await p.click("#exchk");
    await p.waitForSelector(".exlist");
    assert.equal(await p.locator(".exlist li").count(), 4);
    await p.click('.grade [data-r="1"]');
    await p.waitForSelector(".exmodel");
    assert.ok(await next().isEnabled());
    assert.ok(await p.evaluate(() => FG.S().explain["b-shape:6"].r === 1));

    // explain, with Claude: the first partial answer asks for a revision, the second is graded and resolved.
    await p.evaluate(() => {
      window.__prompts = [];
      FG.sample = async (prompt) => {
        window.__prompts.push(prompt);
        return { text: window.__prompts.length === 1 ? "Verdict: partial\nWhat you got right: the median is the middle.\nWhat's missing: what the outlier does.\nThink about this: what happens to the mean when one value is huge?" : "Verdict: nailed\nWhat you got right: everything.\nWhat's missing: Nothing" };
      };
    });
    await at("b-shape", 6);
    await p.fill("#exa", "The median is the middle value after sorting the incomes.");
    await p.click("#exchk");
    await p.waitForSelector(".exv1");
    assert.ok(await next().isDisabled());
    assert.match(await p.innerText("#exout"), /Revise your answer/);
    const first = await p.evaluate(() => window.__prompts[0]);
    assert.match(first, /first try/);
    assert.match(first, /One extreme value/);
    assert.ok(!first.includes("\u2014"));
    await p.fill("#exa", "The mean adds all five and divides by 5, so the $2 million earner drags it to $437,000. The median is the middle value, $50,000. Use the median for a typical person and the mean for totals.");
    await p.click("#exchk");
    await p.waitForSelector(".exmodel");
    assert.match(await p.evaluate(() => window.__prompts[1]), /second try/);
    assert.ok(await next().isEnabled());
    await p.evaluate(() => { FG.sample = undefined; });

    // Training visual resolves the task step.
    await at("b-nn-backward", 7);
    await p.click("#zmgo");
    await p.waitForSelector("#zmres table");
    assert.match(await p.innerText("#zmres"), /Student 9/);
    assert.ok(await next().isEnabled());

    // Review queue: due questions replay in Practice.
    await p.evaluate(() => { FG.S().lreview = { "b-center:2": { l: "b-center", s: 2, box: 1, due: Date.now() - 1 } }; FG.save(); });
    await goto("practice");
    assert.match(await p.innerText("#view"), /Missed lesson questions/);
    await goto("review-missed");
    assert.match(await p.innerText(".ptitle"), /Missed lesson questions/);
    await p.fill("#na", "50000");
    await p.click('#nf button[type="submit"]');
    assert.ok(await p.evaluate(() => FG.S().lreview["b-center:2"].box === 2), "a right answer moves it out");

    // Scaling comparison on the normalization page.
    await goto("scale");
    await p.waitForSelector("#scale-compare #zmm");
    assert.match(await p.innerText("#zmnote"), /squeezed together/);
    await p.click('#zmm [data-v="robust"]');
    assert.match(await p.innerText("#zmnote"), /stay spread out/);
    assert.match(await p.innerText("#zmtab"), /130/);

    // Reference sections exist and are reachable.
    await goto("scaling-methods-compared");
    assert.match(await p.innerText("#view"), /Box-Cox/);
    await goto("zero-to-model-glossary");
    assert.match(await p.innerText("#view"), /Relative age effect/);

    // Phone width: lessons with tables and visuals don't scroll sideways.
    await p.setViewportSize({ width: 390, height: 844 });
    for (const [id, step] of [["b-scalers", 0], ["b-types", 0], ["b-nn-forward", 1], ["b-supervised", 2], ["b-good-model", 1]]) {
      await at(id, step);
      await p.waitForTimeout(150);
      await noOverflow(id + " step " + step);
    }
    await goto("scale");
    await p.waitForSelector("#scale-compare #zmm");
    await noOverflow("scale comparison");
    assert.deepEqual(errors, []);
    console.log("basics browser checks passed");
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
