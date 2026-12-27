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

// ===== NAMED EFFECTS =====
test("transition duration follows byCommon at playback and works on its own", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  const result = await page.evaluate(() => {
    const panel = document.getElementById("panel");
    const duration = ([animation]) => animation?.effect.getTiming().duration;
    const standalone = duration(byTransition.in(panel, "fadeIn"));
    window.byCommon = { GLOBAL_TRANSITION_DURATION: 750 };
    const exit = duration(byTransition.out(panel, "fadeOut"));
    byCommon.GLOBAL_TRANSITION_DURATION = 125;
    const layout = duration(byTransition("#plain", (box) => box.append("!")));
    const override = duration(byTransition.in(panel, "fadeIn", { duration: 80 }));
    const loop = duration(byTransition.loop(panel, "pulse"));
    byCommon.GLOBAL_TRANSITION_DURATION = 0;
    panel.dataset.spaIn = "fadeIn";
    panel.dataset.spaLoop = "pulse";
    byTransition.in(panel);
    const disabled = panel.getAnimations().length;
    const updates = byTransition("#plain", (box) => box.replaceChildren("Instant"));
    return { standalone, exit, layout, override, loop, disabled, count: updates.length, text: document.getElementById("plain").textContent };
  });
  assert.deepEqual(result, { standalone: 500, exit: 750, layout: 125, override: 80, loop: 2000, disabled: 0, count: 0, text: "Instant" });
});

test("Animate.css entrances, loops and exits compose with the target's own styles", async (t) => {
  const page = await pageFor(t);
  assert.equal(await page.evaluate(() => byTransition.in("#plain", "fadeIn").length), 0);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  await page.addStyleTag({ content: "#plain { --transition-properties: none; opacity: 0.4; transform: translateX(1rem); }" });
  const result = await page.evaluate(async () => {
    const node = document.querySelector("#plain");
    const [entrance] = byTransition.in(node, "fadeIn", { easing: "linear", delay: 50 });
    const [loop] = byTransition.loop("#plain", "pulse");
    entrance.pause();
    const { delay, duration } = entrance.effect.getTiming();
    entrance.currentTime = delay + duration / 2;
    const midway = [loop.playState, getComputedStyle(node).filter, getComputedStyle(node).opacity];
    entrance.finish();
    await entrance.finished;
    await loop.ready;
    const playing = [loop.playState, loop.effect.getTiming().iterations === Infinity];
    loop.pause();
    loop.currentTime = 1000;
    const matrix = new DOMMatrix(getComputedStyle(node).transform);
    const [exit] = byTransition.out(node, "fadeOut", { duration: 600 });
    const leaving = [loop.playState, exit.effect.getTiming().duration];
    exit.finish();
    await exit.finished;
    return { midway, playing, scale: matrix.a, offset: matrix.e, leaving, active: node.getAnimations().length, hidden: node.hidden };
  });
  assert.deepEqual(result.midway, ["paused", "opacity(0.5)", "0.4"]);
  assert.deepEqual(result.playing, ["running", true]);
  assert.ok(Math.abs(result.scale - 1.05) < 0.001);
  assert.equal(result.offset, 16);
  assert.deepEqual(result.leaving, ["idle", 600]);
  assert.equal(result.active, 0);
  assert.equal(result.hidden, false);
});

test("replacing and stopping named effects cannot revive a stale loop or cancel other animations", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  const result = await page.evaluate(async () => {
    const node = document.querySelector("#plain");
    const watcher = byTransition.watch("html", { duration: 10000 });
    const other = node.animate({ color: ["red", "blue"] }, 10000);
    const [layout] = byTransition(node, (box) => box.append("!"), { duration: 10000 });
    const [entrance] = byTransition.in(node, "fadeIn");
    const [first] = byTransition.loop(node, "pulse");
    const [second] = byTransition.loop(node, "shakeX");
    const replaced = [first.playState, second.playState];
    const [exit] = byTransition.out(node, "fadeOut");
    const [again] = byTransition.in(node, "fadeIn");
    const [pending] = byTransition.loop(node, "pulse");
    again.finish();
    byTransition.stop("#plain");
    byTransition.stop(node);
    await new Promise(requestAnimationFrame);
    const stopped = [entrance, second, exit, again, pending].map((effect) => effect.playState);
    const [manual] = byTransition.in(node, "fadeIn");
    const [waiting] = byTransition.loop(node, "pulse");
    manual.cancel();
    await new Promise(requestAnimationFrame);
    const rootEffects = document.documentElement.getAnimations().length;
    watcher.disconnect();
    return { replaced, stopped, waiting: waiting.playState, other: other.playState, layout: layout.playState, rootEffects };
  });
  assert.deepEqual(result.replaced, ["idle", "paused"]);
  assert.deepEqual(result.stopped, Array(5).fill("idle"));
  assert.equal(result.waiting, "idle");
  assert.equal(result.other, "running");
  assert.equal(result.layout, "running");
  assert.equal(result.rootEffects, 0);
});

test("a rejected or canceled replacement leaves the latest requested playback in control", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  const result = await page.evaluate(async () => {
    const node = document.querySelector("#plain");
    const [entrance] = byTransition.in(node, "fadeIn");
    entrance.cancel();
    const [loop] = byTransition.loop(node, "pulse");
    await new Promise(requestAnimationFrame);
    const started = loop.playState;
    let rejected = false;
    try {
      byTransition.out(node, "fadeOut", { easing: "linear, ease" });
    } catch (error) {
      rejected = error instanceof TypeError;
    }
    const preserved = loop.playState;
    const exits = byTransition.out(node, "fadeOut", { duration: 0 });
    return { started, rejected, preserved, exits: exits.length, stopped: loop.playState };
  });
  assert.deepEqual(result, { started: "running", rejected: true, preserved: "running", exits: 0, stopped: "idle" });
});

test("named effects honor exclusions, missing keyframes, removal and explicit motion changes", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ content: "@keyframes bob { 50% { transform: translateY(-0.5rem); } }" });
  const result = await page.evaluate(async () => {
    const node = document.querySelector("#plain");
    const targets = "#panel, #plain, #embedded";
    const effects = byTransition.loop(targets, "bob", { duration: 500, exclude: ".byCODEdocument" });
    const names = effects.map((effect) => effect.effect.target.id);
    const unavailable = byTransition.in(targets, "unavailable").length;
    node.remove();
    await Promise.resolve();
    const detached = effects.map((effect) => effect.playState);
    document.documentElement.classList.add("no-motion");
    await Promise.resolve();
    const off = byTransition.in("#panel", "bob", { duration: 500 }).length;
    const stopped = effects[0].playState;
    document.documentElement.classList.remove("no-motion");
    const [restart] = byTransition.loop("#panel", "bob");
    document.querySelector("#panel").hidden = true;
    await Promise.resolve();
    return { names, unavailable, detached, off, stopped, hidden: restart.playState };
  });
  assert.deepEqual(result, { names: ["panel", "plain"], unavailable: 0, detached: ["running", "idle"], off: 0, stopped: "idle", hidden: "idle" });
  await assert.rejects(page.evaluate(() => byTransition.loop("#plain", "pulse, shakeX")), /keyframe name/);
  await assert.rejects(page.evaluate(() => byTransition.out("#panel", "bob", { delay: -1 })), /delay/);
});

test("declared swaps keep the latest update and animate the new direct children", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  const result = await page.evaluate(async () => {
    const panel = document.querySelector("#panel");
    window.byCommon = { GLOBAL_TRANSITION_DURATION: 5000 };
    panel.dataset.spaChildrenOut = "slideOutLeft";
    panel.dataset.spaChildrenIn = "slideInRight";
    panel.dataset.spaLoop = "pulse";
    const updates = [];
    const first = byTransition.swap(panel, () => updates.push("stale"));
    const exits = panel.getAnimations({ subtree: true });
    const last = byTransition.swap(panel, (box) => {
      updates.push("latest");
      box.innerHTML = '<div><span>New</span></div><div data-spa-in="fadeIn">Override</div>';
    });
    const before = panel.textContent.includes("First line") && exits.every((animation) => animation.playState !== "idle");
    const durations = exits.map((animation) => animation.effect.getTiming().duration);
    for (const animation of exits) animation.finish();
    await Promise.all([first, last]);
    const [slide, fade] = panel.children;
    const moved = slide.getAnimations()[0].effect.getKeyframes().some((frame) => frame.transform);
    const override = fade.getAnimations()[0].effect.getKeyframes().some((frame) => frame.filter);
    const count = slide.firstElementChild.getAnimations().length;
    const [loop] = panel.getAnimations();
    const repeats = loop.effect.getTiming().iterations === Infinity;
    document.documentElement.classList.add("no-motion");
    const skip = byTransition.swap(panel, (box) => box.replaceChildren("Immediate"));
    const immediate = panel.textContent === "Immediate";
    await skip;
    return { before, durations, updates, moved, override, count, repeats, immediate, stopped: loop.playState };
  });
  assert.deepEqual(result, { before: true, durations: [5000, 5000], updates: ["latest"], moved: true, override: true, count: 0, repeats: true, immediate: true, stopped: "idle" });
});

test("none and empty declarations suppress inherited effects and the watcher fade", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  const effects = await page.evaluate(async () => {
    const panel = document.querySelector("#panel");
    panel.innerHTML = '<p data-spa-in="none" data-spa-loop="" data-spa-out="none">One</p><p data-spa-in="" data-spa-loop="none" data-spa-out="">Two</p><p>Three</p>';
    panel.dataset.spaChildrenIn = "slideInDown";
    panel.dataset.spaChildrenLoop = "pulse";
    panel.dataset.spaChildrenOut = "slideOutUp";
    const entrances = byTransition.in(panel);
    const enter = entrances.map((animation) => animation.effect.target.textContent);
    for (const entrance of entrances) entrance.finish();
    await Promise.all(entrances.map((animation) => animation.finished));
    const loop = byTransition.loop(panel).map((animation) => animation.effect.target.textContent);
    const exit = byTransition.out(panel).map((animation) => animation.effect.target.textContent);
    panel.dataset.spaIn = "none";
    panel.dataset.spaChildrenIn = "";
    panel.dataset.spaChildrenLoop = "none";
    const watcher = byTransition.watch(panel, { children: true });
    panel.innerHTML = "<p>New item</p>";
    await new Promise(requestAnimationFrame);
    const count = panel.getAnimations({ subtree: true }).length;
    watcher.disconnect();
    return { enter, loop, exit, count };
  });
  assert.deepEqual(effects, { enter: ["Three"], loop: ["Three"], exit: ["Three"], count: 0 });
});

test("declared entrances start loops after playback and watchers release their own effects", async (t) => {
  const page = await pageFor(t);
  await page.addStyleTag({ url: "https://motion.test/css/animate.min.css" });
  const result = await page.evaluate(async () => {
    const panel = document.querySelector("#panel");
    panel.dataset.spaIn = "zoomIn";
    panel.dataset.spaLoop = "pulse";
    panel.dataset.spaChildrenLoop = "bounce";
    panel.dataset.spaOut = "invalid name";
    const [entrance] = byTransition.in(panel);
    const queued = panel.getAnimations().length === 1;
    entrance.finish();
    await entrance.finished;
    const looping = (element) => element.getAnimations().some((animation) => animation.effect.getTiming().iterations === Infinity);
    const started = looping(panel) && [...panel.children].every(looping);
    await byTransition.swap(panel, (box) => box.replaceChildren("Replaced"));
    byTransition.stop(panel);
    const watcher = byTransition.watch(panel, { children: true });
    panel.innerHTML = "<p>Observed</p>";
    await new Promise(requestAnimationFrame);
    const observed = looping(panel.firstElementChild);
    watcher.disconnect();
    return { queued, started, observed, remaining: panel.getAnimations({ subtree: true }).length };
  });
  assert.deepEqual(result, { queued: true, started: true, observed: true, remaining: 0 });
});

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
    window.byCommon = { GLOBAL_TRANSITION_DURATION: 80 };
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
