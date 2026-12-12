// Serve the repository over HTTP, then run with Playwright installed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.GUIDE_URL || "http://127.0.0.1:8000/";
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 920 } });
    p.setDefaultTimeout(6000);
    await p.route("https://fonts.**", (r) => r.abort());
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(p.url(), e.message);
      errors.push(e.message);
    });
    await p.goto(base);
    await p.waitForSelector(".exp-home-demo");
    const ids = await p.evaluate(() => FG.labs.map((l) => l.id));
    assert.equal(ids.length, 36);
    const go = async (id) => {
      await p.evaluate((id) => {
        location.hash = "lab-" + id;
      }, id);
      await p.waitForSelector(`.guide[data-lab="${id}"]`);
    };
    const jump = async (i) => p.selectOption(".guide-jump", String(i));
    const example = async (label) =>
      p.locator(".guide-presets").getByRole("button", { name: label, exact: true }).click();
    const live = () => p.innerText(".guide-live");
    let count = 0,
      trials = 0;
    for (const id of ids) {
      await go(id);
      const result = await p.evaluate((id) => {
        const get = (s) => document.querySelector(s),
          jump = get(".guide-jump"),
          steps = jump.options.length;
        let actions = 0;
        const check = () => {
          const body = get("#guide-body");
          if (!get(".guide-live").innerText.trim() || /\b(?:undefined|NaN|Infinity)\b/.test(body.innerText))
            throw Error(id + " step " + jump.value + " · " + body.innerText);
          if (!get(".guide-why").innerText || !get(".guide-task").innerText)
            throw Error(id + " · empty step");
          if (document.documentElement.scrollWidth > window.innerWidth) throw Error(id + " · page overflow");
        };
        for (let i = 0; i < steps; i++) {
          jump.value = i;
          jump.dispatchEvent(new Event("change", { bubbles: true }));
          check();
          if (get(".guide-show").hidden)
            throw Error(id + " missing target on " + jump.selectedOptions[0].text);
          if (get(".guide h2").innerText !== jump.selectedOptions[0].text.split(". ").slice(1).join(". "))
            throw Error(id + " failed to navigate");
          const n = document.querySelectorAll("[data-example]").length;
          for (let j = 0; j < n; j++) {
            const btn = get(`[data-example="${j}"]`);
            if (!btn) continue;
            btn.click();
            actions++;
            check();
          }
        }
        get(".guide-next").click();
        if (jump.value !== "0" || !get(".guide-back").disabled) throw Error(id + " failed to restart");
        return { steps, actions };
      }, id);
      assert.ok(result.steps >= 5, id);
      count += result.steps;
      trials += result.actions;
    }
    console.log(`${ids.length} labs · ${count} steps · ${trials} example actions`);
    await p.reload();
    await go("network-builder");
    await jump(1);
    for (const key of ["retail", "homes", "hockey", "fiber"]) {
      await p.selectOption("#exp-source", key);
      assert.equal(await p.locator(".guide-inputs input").count(), 6);
      assert.doesNotMatch(await p.innerText(".guide-inputs"), /undefined/);
      const checkbox = p.locator(".guide-inputs input").first();
      const variable = await checkbox.getAttribute("data-predictor");
      await checkbox.click();
      assert.ok(!(await p.locator(`[data-field="use_${variable}"]`).isChecked()));
      await p.locator(`[data-field="use_${variable}"]`).check();
      assert.ok(await checkbox.isChecked());
    }
    await jump(4);
    await example("2 × 4");
    await jump(5);
    assert.match(await live(), /49 trainable parameters/);
    await jump(6);
    const trace = async () => {
      const numbers = await p.evaluate(() => {
        const products = Array.from(document.querySelectorAll(".guide-detail tbody tr"), (r) =>
          Array.from(r.cells)
            .slice(1)
            .map((t) => Number(t.textContent)),
        );
        const prediction = Number(document.querySelector(".guide-detail p b:last-child").textContent);
        const displayed =
          Number(document.querySelector(".guide-live").textContent.match(/probability = ([\d.]+)%/)[1]) / 100;
        return { products, prediction, displayed };
      });
      let z = 0;
      for (const [x, w, product] of numbers.products) {
        assert.ok(Math.abs(x * w - product) < 0.00005);
        z += product;
      }
      assert.ok(Math.abs(1 / (1 + Math.exp(-z)) - numbers.prediction) < 0.00005);
      assert.ok(Math.abs(numbers.prediction - numbers.displayed) < 0.00006);
      return numbers.prediction;
    };
    await p.selectOption("[data-trace=unit]", "3");
    await p.selectOption("[data-trace=layer]", "2");
    const before = await trace();
    await jump(14);
    await example("Train one epoch");
    assert.match(await live(), /Update 7 · 13 training rows/);
    await jump(6);
    assert.notEqual(before, await trace());
    await p.selectOption("#exp-source", "hockey");
    assert.equal(await p.inputValue(".guide-jump"), "6");
    await p.click(".guide-toggle");
    assert.ok(await p.locator("#guide-body").isHidden());
    await p.click(".guide-toggle");
    await p.click(".guide-next");
    await p.click(".guide-back");
    assert.equal(await p.inputValue(".guide-jump"), "6");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.emulateMedia({ colorScheme: "dark" });
    await p.click(".guide-show");
    assert.ok(await p.locator("#exp-config").isVisible());
    assert.ok(await p.locator('[data-field="row"]').evaluate((el) => el === document.activeElement));
    await p.click(".guide-return");
    assert.equal(await p.locator(".guide h2").evaluate((el) => el === document.activeElement), true);
    await go("welch");
    await jump(5);
    await example("1%");
    const pvalue = await p.locator(".exp-metrics dd").nth(2).innerText();
    await example("10%");
    assert.equal(await p.locator(".exp-metrics dd").nth(2).innerText(), pvalue);
    await go("network-builder");
    assert.equal(await p.inputValue(".guide-jump"), "6");
    await go("neural-net");
    await example("Reset");
    await jump(4);
    await example("One epoch");
    assert.equal(await p.innerText("#nn-ep"), "1");
    for (const id of ids) {
      await go(id);
      assert.equal(
        await p.evaluate(() => {
          for (const o of document.querySelectorAll(".guide-jump option")) {
            o.selected = true;
            o.parentElement.dispatchEvent(new Event("change", { bubbles: true }));
            if (document.documentElement.scrollWidth > innerWidth) return o.text;
          }
          return "ok";
        }),
        "ok",
        id,
      );
    }
    assert.deepEqual(errors, []);
    console.log("Passed guide navigation, controls, mobile layout and network trace checks.");
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
