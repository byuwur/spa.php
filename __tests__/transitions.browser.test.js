/*
 * File: __tests__/transitions.browser.test.js
 * Desc: Checks content transitions in the browser for spa.php.
 * Deps: node:assert/strict, node:fs/promises, node:path, node:test, playwright.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const test = require("node:test");
const { chromium, firefox, webkit } = require("playwright");
const engine = process.env.BROWSER_ENGINE || "chromium";
assert.ok(["chromium", "firefox", "webkit"].includes(engine), "Unsupported BROWSER_ENGINE");
const browserType = { chromium, firefox, webkit }[engine];
const launchOptions = {
  timeout: 30000,
  ...(engine === "chromium"
    ? {
        channel: process.env.BROWSER_CHANNEL || process.env.PLAYWRIGHT_CHANNEL,
        executablePath: process.env.CHROMIUM_EXECUTABLE_PATH
      }
    : {})
};

const root = path.join(__dirname, "..");
let browser;
test.before(async () => {
  browser = await browserType.launch(launchOptions);
});
test.after(async () => {
  await browser?.close();
});

// ===== TEST FIXTURES =====
/**
 * Open a page with local SPA transition assets and close it after the test.
 * @param {import("node:test").TestContext} t Test owning the page.
 * @param {boolean} [common=false] Load common CSS to check its transition import.
 * @returns {Promise<import("playwright").Page>} Browser page for this test.
 */
async function pageFor(t, common = false) {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  await page.route("https://motion.test/**", async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    // Serve every stylesheet imported by _common.css from the same checkout.
    const stylesheet = file.endsWith(".css");
    if (stylesheet || file === "_transitions.js") {
      return route.fulfill({
        path: path.join(root, file),
        contentType: stylesheet ? "text/css" : "text/javascript"
      });
    }
    if (file.startsWith("css/webfonts/"))
      return route.fulfill({
        path: path.join(root, file),
        contentType: "application/octet-stream"
      });
    return route.fulfill({
      contentType: "text/html; charset=UTF-8",
      body: /* HTML */ `
        <!doctype html>
        <html>
          <head>
            <meta charset="UTF-8" />
            <style>
              #panel {
                width: 16rem;
                line-height: 20px;
                overflow: auto;
              }
              #panel p {
                margin: 0;
              }
              #plain {
                height: 20px;
              }
            </style>
          </head>
          <body>
            <div id="panel">
              <p>First line</p>
              <button id="keep">Keep this node</button>
            </div>
            <div id="plain">Plain</div>
            <div class="byCODEdocument"><span id="embedded">Code</span></div>
          </body>
        </html>
      `
    });
  });
  await page.goto("https://motion.test/");
  await page.addStyleTag({ url: `https://motion.test/${common ? "_common.css" : "_transitions.css"}` });
  await page.addScriptTag({ url: "https://motion.test/_transitions.js" });
  return page;
}

// ===== TRANSITIONS TESTS =====
test("shared styles animate surface changes and no-motion finishes them immediately", async (t) => {
  const page = await pageFor(t, true);
  const result = await page.evaluate(() => {
    const panel = document.getElementById("plain");
    panel.style.borderLeft = "0 solid";
    panel.getBoundingClientRect();
    panel.style.borderLeftWidth = "12px";
    panel.style.borderRadius = "4px";
    panel.style.opacity = "0.5";
    panel.style.backgroundColor = "navy";
    panel.style.color = "white";
    panel.style.boxShadow = "0 0 4px black";
    const timings = Object.fromEntries(panel.getAnimations().map((animation) => [animation.transitionProperty, animation.effect.getTiming().duration]));
    document.documentElement.classList.add("no-motion");
    return { timings, width: getComputedStyle(panel).borderLeftWidth, running: panel.getAnimations().length };
  });
  for (const property of ["background-color", "color"]) assert.equal(result.timings[property], 250, property);
  for (const property of ["opacity", "border-left-width", "border-top-left-radius", "box-shadow"]) assert.equal(result.timings[property], 300, property);
  assert.equal(result.width, "12px");
  assert.equal(result.running, 0);
});

test("explicit content changes preserve nodes, use host timing, and restore overflow", { timeout: 30000 }, async (t) => {
  const page = await pageFor(t);
  const result = await page.evaluate(async () => {
    document.documentElement.style.setProperty("--transition-duration", "80ms");
    document.documentElement.style.setProperty("--transition-timing", "ease-in-out");
    const button = document.getElementById("keep");
    button.addEventListener("click", () => {
      window.clicks = (window.clicks || 0) + 1;
    });
    const animations = byTransition("#panel", (element) => element.append(Object.assign(document.createElement("p"), { textContent: "More content\nMore content" })));
    const animation = animations[0];
    const frames = animation.effect.getKeyframes();
    const { duration, easing } = animation.effect.getTiming();
    const clipped = getComputedStyle(document.getElementById("panel")).overflow === "hidden";
    await animation.finished;
    button.click();
    return {
      count: animations.length,
      duration,
      easing,
      clipped,
      grows: parseFloat(frames[1].height) > parseFloat(frames[0].height),
      sameNode: button === document.getElementById("keep"),
      clicks,
      overflow: document.getElementById("panel").style.overflow
    };
  });
  assert.deepEqual(result, {
    count: 1,
    duration: 80,
    easing: "ease-in-out",
    clipped: true,
    grows: true,
    sameNode: true,
    clicks: 1,
    overflow: ""
  });
});

test("same-size updates and child fades leave layout and overflow alone", async (t) => {
  const page = await pageFor(t);
  const fades = await page.evaluate(() => {
    const animations = byTransition("#panel", (panel) => (panel.firstElementChild.textContent = "New line"), { children: true });
    return animations.map((animation) => animation.effect.getKeyframes().every((frame) => "opacity" in frame && !("height" in frame || "overflow" in frame || "overflowY" in frame)));
  });
  assert.deepEqual(fades, [true, true, true]);
});

test("width, translation and scale are independent opt-ins and resume from the visible state", async (t) => {
  const page = await pageFor(t);
  const result = await page.evaluate(() => {
    const panel = document.getElementById("panel");
    panel.style.setProperty("transition", "none", "important");
    panel.style.transform = "scale(0.75)";
    const move = (size, left) => (element) => {
      element.style.width = size;
      element.style.marginLeft = left;
    };
    const [fade] = byTransition(panel, move("18rem", "2rem"));
    const plain = fade.effect.getKeyframes()[0];
    fade.finish();
    const [resize] = byTransition(panel, move("20rem", "4rem"), { width: true });
    const width = resize.effect.getKeyframes()[0];
    const clipped = getComputedStyle(panel).overflow === "hidden";
    resize.finish();

    const options = { width: true, translate: true, scale: true, easing: "linear", duration: 300 };
    const rect = () => {
      const { left, width } = panel.getBoundingClientRect();
      return [left, width, Number(getComputedStyle(panel).opacity)];
    };
    const initial = rect();
    const [first] = byTransition(panel, move("24rem", "8rem"), options);
    first.pause();
    first.currentTime = 0;
    const start = rect();
    first.currentTime = 150;
    const midway = rect();
    const [second] = byTransition(panel, move("28rem", "6rem"), options);
    second.pause();
    second.currentTime = 0;
    const resumed = rect();
    second.finish();
    return {
      plain: !("width" in plain || "transform" in plain || "overflow" in plain || "overflowX" in plain),
      widthOnly: "width" in width && !("transform" in width || "height" in width),
      clipped,
      ratio: start[1] / initial[1],
      centered: Math.abs(start[0] + start[1] / 2 - initial[0] - initial[1] / 2) < 0.1,
      continuous: midway.every((value, index) => Math.abs(value - resumed[index]) < 0.1),
      restored: getComputedStyle(panel).overflow === "auto" && Math.abs(rect()[1] / initial[1] - 1.4) < 0.001
    };
  });
  assert.ok(Math.abs(result.ratio - 0.96) < 0.001);
  for (const property of ["plain", "widthOnly", "clipped", "centered", "continuous", "restored"]) assert.ok(result[property], property);
});

test("translation follows reordered children in explicit and watched updates", async (t) => {
  const page = await pageFor(t);
  for (const watch of [false, true]) {
    const result = await page.evaluate(async (watch) => {
      const panel = document.getElementById("panel");
      panel.innerHTML = "<p>A</p><p>B</p>";
      const item = panel.lastElementChild;
      const top = () => item.getBoundingClientRect().top;
      const before = top();
      const options = { children: true, translate: true };
      const watcher = watch && byTransition.watch(panel, options);
      if (watch) {
        panel.prepend(item);
        await new Promise(queueMicrotask);
      } else byTransition(panel, () => panel.prepend(item), options);
      const [animation] = item.getAnimations();
      animation.pause();
      animation.currentTime = 0;
      const start = top();
      for (const effect of panel.getAnimations({ subtree: true })) effect.finish();
      if (watch) watcher.disconnect();
      return { before, start, end: top() };
    }, watch);
    assert.equal(result.start, result.before);
    assert.ok(result.end < result.before);
  }
});

test("new motion options validate before updates and respect explicit no-motion", async (t) => {
  const page = await pageFor(t);
  const result = await page.evaluate(() => {
    let updates = 0;
    const invalid = ["width", "translate", "scale"].map((key) => {
      try {
        byTransition("#panel", () => updates++, { [key]: "yes" });
      } catch (error) {
        return error instanceof TypeError;
      }
    });
    document.documentElement.classList.add("no-motion");
    const effects = byTransition("#panel", () => updates++, { width: true, translate: true, scale: true, children: true, duration: 300 });
    document.documentElement.classList.remove("no-motion");
    document.body.classList.add("no-motion");
    const bodyEffects = byTransition("#panel", () => updates++, { duration: 300 });
    return { invalid, updates, count: effects.length + bodyEffects.length };
  });
  assert.deepEqual(result, { invalid: [true, true, true], updates: 2, count: 0 });
});

test("watched updates share the first layout and one-off options expire after the batch", async (t) => {
  const page = await pageFor(t);
  const result = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    panel.style.marginInline = "auto";
    const watcher = byTransition.watch(panel);
    const options = { width: true, translate: true, scale: true };
    const center = () => panel.getBoundingClientRect().left + panel.getBoundingClientRect().width / 2;
    const initialCenter = center();
    const initial = panel.offsetWidth;
    byTransition(panel, (element) => (element.style.width = "18rem"), options);
    byTransition(panel, (element) => (element.style.width = "20rem"), options);
    await new Promise(queueMicrotask);
    const effects = panel.getAnimations();
    const [first] = effects;
    first.pause();
    first.currentTime = 0;
    const start = panel.offsetWidth;
    const centered = Math.abs(center() - initialCenter) < 0.1;
    const scales = panel.getBoundingClientRect().width < start;
    first.finish();
    panel.style.width = "22rem";
    panel.append("Text");
    await new Promise(queueMicrotask);
    const frame = panel.getAnimations()[0].effect.getKeyframes()[0];
    watcher.disconnect();
    return { count: effects.length, initial, start, centered, scales, plain: !("width" in frame || "transform" in frame), active: panel.getAnimations().length };
  });
  assert.equal(result.start, result.initial);
  assert.equal(result.count, 1);
  assert.ok(result.centered);
  assert.ok(result.scales && result.plain);
  assert.equal(result.active, 0);
});

test("disconnect leaves a child animation started independently of the watcher running", async (t) => {
  const page = await pageFor(t);
  const states = await page.evaluate(async () => {
    const panel = document.getElementById("panel");
    const watcher = byTransition.watch(panel, { children: true });
    panel.append("Updated");
    await new Promise(queueMicrotask);
    const [original] = panel.getAnimations();
    const [replacement] = byTransition("#keep", (button) => (button.textContent = "New label"));
    watcher.disconnect();
    return [original.playState, replacement.playState];
  });
  assert.deepEqual(states, ["idle", "running"]);
});

test("watchers coalesce changes, share explicit updates, and disconnect without touching replacements", { timeout: 30000 }, async (t) => {
  const page = await pageFor(t);
  await page.evaluate(() => {
    window.effects = [];
    const panel = document.getElementById("panel");
    const animate = panel.animate.bind(panel);
    panel.animate = (...args) => {
      const effect = animate(...args);
      effects.push(effect);
      return effect;
    };
    window.watcher = byTransition.watch("#panel", { duration: 60 });
    panel.append(document.createElement("p"), document.createTextNode("New content"));
  });
  await page.waitForFunction(() => effects.length === 1);
  await page.evaluate(() => effects[0].finished);
  assert.equal(
    await page.evaluate(
      () =>
        byTransition(
          "#panel",
          (element) => {
            element.textContent = "Explicit change";
          },
          { duration: 90 }
        ).length
    ),
    0
  );
  await page.waitForFunction(() => effects.length === 2);
  assert.equal(await page.evaluate(() => effects[1].effect.getTiming().duration), 90);
  await page.evaluate(() => effects[1].finished);
  await page.evaluate(() => {
    watcher.disconnect();
    window.replacement = byTransition.watch("#panel", { duration: 40 });
    watcher.disconnect();
    document.getElementById("panel").textContent = "Replacement watcher";
  });
  await page.waitForFunction(() => effects.length === 3);
  await page.evaluate(() => effects[2].finished);
  await page.evaluate(() => {
    replacement.disconnect();
    document.getElementById("panel").textContent = "Disconnected";
  });
  await page.waitForTimeout(80);
  assert.equal(await page.evaluate(() => effects.length), 3);
});
