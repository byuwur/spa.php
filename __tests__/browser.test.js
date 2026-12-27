/*
 * File: __tests__/browser.test.js
 * Desc: Checks browser interactions for spa.php.
 * Deps: node:test, node:assert/strict, node:fs, node:path, node:child_process, playwright, ./parity-source, jQuery, bySPA, byCommon, Bootstrap, Pickr, Select2, byFont.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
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
const { source, reference } = require("./parity-source");
let browser;
before(async () => {
  browser = await browserType.launch(launchOptions);
});
after(async () => {
  await browser?.close();
});

// ===== BROWSER TESTS =====
test("privacy links and buttons reopen one panel without changing consent or the current route", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  const url = "https://privacy.test/page";
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <html lang="en">
          <body>
            <a href="#cookie-controls">Cookies</a>
            <button data-target="#privacy-controls">Preferences</button>
          </body>
        </html>
      `
    })
  );
  await page.goto(url + "#privacy-controls");
  await page.addStyleTag({ path: path.join(__dirname, "../_privacy.css") });
  await page.addScriptTag({ path: path.join(__dirname, "../_privacy.js") });
  await page.evaluate(() => {
    window.choices = [];
    const controls = byPrivacy.init({
      onChoice(value) {
        choices.push(value);
        controls.update(true, value);
      }
    });
    controls.update(true, "no");
    byCommon.initPrivacyControls();
  });
  const panel = page.locator("#privacy-controls");
  assert.equal(await panel.count(), 1);
  assert.ok(await panel.isVisible());
  await panel.getByRole("button", { name: "Close" }).click();
  await page.evaluate(() => history.replaceState(null, "", "#existing-route"));
  await page.getByRole("link", { name: "Cookies" }).click();
  assert.ok(await panel.isVisible());
  assert.equal(new URL(page.url()).hash, "#existing-route");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Cookies");
  await page.getByRole("button", { name: "Preferences" }).click();
  await panel.getByRole("button", { name: "Accept", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => choices), ["yes"]);
  assert.equal(await panel.isVisible(), false);
  await page.evaluate(() => {
    const slot = document.createElement("div");
    slot.dataset.privacyInline = "on-load";
    document.body.prepend(slot);
    byCommon.initPrivacyControls().update(true, "yes");
  });
  assert.ok(await page.locator("[data-privacy-inline] #privacy-controls").isVisible());
  assert.equal(await panel.evaluate((el) => getComputedStyle(el).position), "static");
  await page.evaluate(() => byCommon.initPrivacyControls().update(false, "yes"));
  assert.ok(await panel.isVisible());
  assert.ok(await panel.locator("[data-close]").isVisible());
  await panel.locator("[data-close]").click();
  await page.evaluate(() => byCommon.initPrivacyControls().update(true, "yes"));
  assert.equal(await panel.isVisible(), false);
  await page.getByRole("button", { name: "Preferences" }).click();
  assert.ok(await panel.isVisible());
  await panel.getByRole("button", { name: "Reject", exact: true }).click();
  assert.equal(await panel.isVisible(), false);
  await page.evaluate(() => {
    const slot = document.querySelector("[data-privacy-inline]");
    slot.replaceWith(slot.cloneNode(false));
    byCommon.initPrivacyControls().update(true, "no");
  });
  assert.ok(await panel.isVisible());
  assert.equal(await panel.getByRole("status").textContent(), "You have rejected analytics.");
  assert.deepEqual(await page.evaluate(() => choices), ["yes", "no"]);
});

test("closing the themed banner persists across hosts without recording consent", async (t) => {
  const context = await browser.newContext();
  t.after(() => context.close());
  await context.route("https://*.example.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <html lang="en" data-bs-theme="light">
          <body>
            <a href="#privacy-controls">Manage privacy</a>
          </body>
        </html>
      `
    })
  );
  const page = await context.newPage();
  async function mount(host) {
    await page.goto("https://" + host + ".example.test/");
    await page.addStyleTag({ path: path.join(__dirname, "../_privacy.css") });
    await page.addScriptTag({ path: path.join(__dirname, "../_privacy.js") });
    await page.evaluate(() => {
      window.choices = [];
      const controls = byCommon.initPrivacyControls({
        policyURL: "/privacy",
        cookiesURL: "/cookies",
        dismissalDomain: "example.test",
        onChoice: (value) => choices.push(value)
      });
      controls.update();
    });
  }

  await mount("viewer");
  const panel = page.locator("#privacy-controls");
  assert.equal(await panel.locator("strong").innerText(), "Your privacy");
  assert.equal(await panel.locator("[data-status]").isVisible(), false);
  assert.doesNotMatch(await panel.innerText(), /No choice saved|Preview only/);
  assert.ok(await panel.locator("[data-links]").evaluate((el) => el.getBoundingClientRect().top >= el.previousElementSibling.getBoundingClientRect().bottom));
  const background = () => panel.evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.equal(await background(), "rgb(255, 255, 255)");
  await page.evaluate(() => {
    document.documentElement.dataset.bsTheme = "dark";
  });
  assert.equal(await background(), "rgb(17, 17, 17)");
  const colors = await panel.locator("[data-close], [data-choice]").evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button).backgroundColor));
  assert.equal(new Set(colors).size, 3);

  await panel.locator("[data-close]").click();
  assert.deepEqual(await page.evaluate(() => choices), []);
  await mount("viewer");
  assert.equal(await panel.isVisible(), false);
  await mount("editor");
  assert.equal(await panel.isVisible(), false);
  await page.getByRole("link", { name: "Manage privacy" }).click();
  assert.ok(await panel.isVisible());
  assert.equal(await panel.count(), 1);
  await panel.locator('[data-choice="no"]').click();
  assert.deepEqual(await page.evaluate(() => choices), ["no"]);
});

test("local URL helpers work without jQuery or SPA initialization", { timeout: 30000 }, async (t) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  await page.addScriptTag({ path: path.join(__dirname, "../_functions.js") });
  const result = await page.evaluate(async () => {
    const text = JSON.stringify([{ platform: "twitch", handle: "/byUwUr 😀" }]);
    const token = await compress_url_data(text);
    let limited = false;
    try {
      await decompress_url_data(token, 1);
    } catch (error) {
      limited = error instanceof RangeError;
    }
    return {
      roundTrip: (await decompress_url_data(new URLSearchParams({ data: token }).get("data"))) === text,
      urlSafe: /^[A-Za-z0-9_-]+$/.test(token),
      limited,
      standalone: typeof jQuery === "undefined" && typeof bySPA === "undefined"
    };
  });
  assert.deepEqual(result, { roundTrip: true, urlSafe: true, limited: true, standalone: true });
});

test("local HTML and CSRF utilities work without jQuery or SPA initialization", { timeout: 30000 }, async (t) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  await page.route("https://utilities.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <!doctype html>
        <head></head>
        <body></body>
      `
    })
  );
  await page.goto("https://utilities.test/");
  await page.addScriptTag({ path: path.join(__dirname, "../_functions.js") });
  const result = await page.evaluate(() => {
    const escaped = [escape_html('<img src="x" onerror="alert(1)" />&'), escape_html(null), escape_html(undefined), escape_html(0), escape_html(false), escape_html("Caf\u00e9 \u{1f600}")];
    sessionStorage.setItem("CSRF_TOKEN", "stored-token");
    const meta = document.createElement("meta");
    meta.name = "csrf-token";
    meta.content = "meta-token";
    document.head.append(meta);
    const preferred = get_csrf_token();
    const payload = [{ name: "message", value: "Hello" }];
    const sameArray = add_csrf_token(payload) === payload;
    add_csrf_token(payload);
    const explicit = [{ name: "_csrf", value: "explicit-token" }];
    add_csrf_token(explicit);
    const readOnly = add_csrf_token([], "get");
    meta.content = "";
    const fallback = get_csrf_token();
    meta.remove();
    sessionStorage.removeItem("CSRF_TOKEN");
    return {
      escaped,
      preferred,
      fallback,
      missing: get_csrf_token(),
      payload,
      explicit,
      readOnly,
      sameArray,
      standalone: typeof jQuery === "undefined" && typeof bySPA === "undefined"
    };
  });
  assert.deepEqual(result, {
    escaped: ['&lt;img src="x" onerror="alert(1)" /&gt;&amp;', "", "", "0", "false", "Caf\u00e9 \u{1f600}"],
    preferred: "meta-token",
    fallback: "stored-token",
    missing: "",
    payload: [
      { name: "message", value: "Hello" },
      { name: "_csrf", value: "meta-token" }
    ],
    explicit: [{ name: "_csrf", value: "explicit-token" }],
    readOnly: [],
    sameArray: true,
    standalone: true
  });
});

async function application(t, preferences = {}, beforeInit) {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <main id="spa-content"></main>
        <div id="spa-loader"></div>
        <div id="component"></div>
        <div id="section"></div>
        <form id="form"><button type="submit"></button></form>
        <form id="other"></form>
      `
    })
  );
  await page.goto("https://example.test/app/known?q=a?b");
  if (beforeInit) await beforeInit(page);
  await initializePage(page, preferences);
  return page;
}

async function initializePage(page, preferences = {}) {
  await page.evaluate((preferences) => {
    for (const [key, value] of Object.entries(preferences)) localStorage.setItem(key, value);
  }, preferences);
  let bootstrap;
  if (!reference) {
    bootstrap = process.env.SPA_TEST_BOOTSTRAP
      ? Buffer.from(process.env.SPA_TEST_BOOTSTRAP, "base64").toString("utf8")
      : execFileSync(process.env.PHP_BINARY || "php", [path.join(__dirname, "render_init.php")], {
          encoding: "utf8"
        });
  }
  const scripts = reference ? [source("_init.js")] : [...bootstrap.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((script) => script[1]);
  for (const content of scripts) await page.addScriptTag({ content });
  await page.addScriptTag({ path: path.join(__dirname, "../js/jquery.min.js") });
  await page.addScriptTag({ content: source("_functions.js") });
  await page.evaluate(() => {
    const values = {
      ROUTER_MODE: "path",
      HOME_PATH: "https://example.test/app",
      URL: location.pathname.slice(4) + location.search,
      ROUTES: JSON.stringify({ "/known": { URI: "/known.php" }, "/next": { URI: "/next.php" }, "/slow": { URI: "/slow.php" }, "/fail": { URI: "/fail.php" }, "/file": { FILE: "file.pdf" } })
    };
    for (const [key, value] of Object.entries(values)) byStorage.setItem(key, value);
    window.events = [];
    window.requests = [];
    window.cookieconsent = {
      run: (options) => {
        window.consent = options;
      }
    };
    window.remote_file_exists = () => $.Deferred().resolve(true).promise();
    for (const type of ["bySPA:before-unload", "bySPA:load", "bySPA:error"]) document.addEventListener(type, (event) => events.push({ type, ...event.detail }));
    $.ajax = (options) => {
      requests.push(options);
      const pending = $.Deferred();
      setTimeout(
        () => {
          if (options.url.includes("fail.php") || (window.errorFails && /_error\.(php|html)/.test(options.url))) pending.reject({ status: 500 }, "error", "fixture failure");
          else
            pending.resolve(
              /_error\.(php|html)/.test(options.url)
                ? /* HTML */ `
                    <html>
                      <body>
                        Error fixture
                      </body>
                    </html>
                  `
                : /* HTML */ `
                    <p>Fragment</p>
                  `
            );
        },
        options.url.includes("slow.php") ? 100 : 0
      );
      return pending.promise();
    };
  });
  if (reference) await page.addScriptTag({ content: source("_common.js") });
  else {
    await serveCommon(page);
    await page.addScriptTag({ url: "https://controls.test/framework/_common.js" });
  }
  await page.addScriptTag({ content: source("_spa.js") });
  await page.waitForFunction(() => events.some((event) => event.type === "bySPA:load"));
  return page;
}

test("the loader paints the configured fade and resets immediately for the next route", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.addStyleTag({ content: source("_transitions.css") });
  const sample = await page.evaluate(async () => {
    document.documentElement.style.setProperty("--transition-timing", "ease-in");
    byCommon.GLOBAL_TRANSITION_DURATION = 600;
    await bySPA.load("/next");
    const loader = document.getElementById("spa-loader");
    const [fade] = loader.getAnimations();
    const { duration, easing } = fade.effect.getTiming();
    fade.currentTime = duration / 2;
    return { duration, easing, opacity: Number(getComputedStyle(loader).opacity) };
  });
  assert.equal(sample.duration, 600);
  assert.equal(sample.easing, "ease-in");
  assert.ok(sample.opacity > 0.5 && sample.opacity < 1);
  const { restored, display } = await page.evaluate(async () => {
    const loader = document.getElementById("spa-loader");
    const next = bySPA.load("/slow");
    const restored = Number(getComputedStyle(loader).opacity);
    document.documentElement.classList.add("no-motion");
    await next;
    return { restored, display: getComputedStyle(loader).display };
  });
  assert.equal(restored, 1);
  assert.equal(display, "none");
});

test("the initial loader is visible immediately and starts its loop without an entrance", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t, {}, async (page) => {
    await loadCommonStyles(page);
    await page.addStyleTag({ path: path.join(__dirname, "../css/animate.min.css") });
    const loader = page.locator("#spa-loader");
    await loader.evaluate((element) => {
      element.dataset.spaIn = "slideInDown";
      element.dataset.spaChildrenIn = "zoomIn";
      element.dataset.spaOut = "slideOutUp";
      element.innerHTML = '<span data-spa-loop="pulse">Loading</span>';
      document.addEventListener("bySPA:before-unload", () => {
        queueMicrotask(() => {
          window.initialEffects = element.getAnimations({ subtree: true }).map((animation) => animation.effect.getTiming().iterations);
        });
      }, { once: true });
    });
    assert.ok(await loader.isVisible());
    assert.ok(await loader.locator("span").isVisible());
  });
  assert.deepEqual(await page.evaluate(() => initialEffects), [Infinity]);
  await page.locator("#spa-loader").waitFor({ state: "hidden" });
});

test("fast routes finish loader and child entrances before exiting without waiting for loops", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.addStyleTag({ path: path.join(__dirname, "../css/animate.min.css") });
  const result = await page.evaluate(async () => {
    const loader = document.getElementById("spa-loader");
    loader.innerHTML = '<span data-spa-loop="pulse">Loading</span>';
    loader.dataset.spaIn = "slideInDown";
    loader.dataset.spaChildrenIn = "zoomIn";
    loader.dataset.spaOut = "slideOutUp";
    byCommon.GLOBAL_TRANSITION_DURATION = 1000;
    const content = document.getElementById("spa-content");
    content.textContent = "Previous page";
    const panel = document.body.appendChild(document.createElement("aside"));
    panel.id = "links";
    bySPA.ROUTES["/known"].COMPONENT = { "aside#links": "/menu" };
    let started = 0;
    $.ajax = () => {
      started++;
      return $.Deferred().resolve("New content").promise();
    };
    const request = bySPA.load("/known");
    const [entrance] = loader.getAnimations();
    const [child] = loader.firstElementChild.getAnimations();
    entrance.pause();
    child.pause();
    await new Promise(requestAnimationFrame);
    const arriving = started === 2 && content.textContent === "Previous page" && !panel.firstChild;
    entrance.finish();
    await entrance.finished;
    const waiting = child.playState === "paused" && content.textContent === "Previous page";
    child.finish();
    await request;
    const [exit] = loader.getAnimations();
    const updated = content.textContent === "New content" && panel.textContent === "New content";
    const leaving = exit.effect.getKeyframes().at(-1).transform.includes("-100%");
    const loopStopped = !loader.firstElementChild.getAnimations().length;
    exit.finish();
    return { arriving, waiting, updated, leaving, loopStopped, durations: [entrance, exit].map((animation) => animation.effect.getTiming().duration) };
  });
  assert.deepEqual(result, { arriving: true, waiting: true, updated: true, leaving: true, loopStopped: true, durations: [1000, 1000] });
  await page.locator("#spa-loader").waitFor({ state: "hidden" });
});

test("a second route keeps the entering loader when motion is disabled mid-request", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.addStyleTag({ path: path.join(__dirname, "../css/animate.min.css") });
  const result = await page.evaluate(async () => {
    const loader = document.getElementById("spa-loader");
    loader.textContent = "Loading";
    loader.dataset.spaIn = "fadeIn";
    loader.dataset.spaOut = "fadeOut";
    const first = bySPA.load("/known");
    const [entrance] = loader.getAnimations();
    entrance.pause();

    const reply = $.Deferred();
    $.ajax = () => reply.promise();
    const next = bySPA.load("/known");
    const shared = loader.getAnimations()[0] === entrance;
    document.documentElement.classList.add("no-motion");
    await new Promise(requestAnimationFrame);
    const held = loader.style.display !== "none" && !loader.getAnimations().length;
    reply.resolve("<p>New page</p>");
    await first;
    await next;
    return { shared, held, current: document.getElementById("spa-content").textContent };
  });
  assert.deepEqual(result, { shared: true, held: true, current: "New page" });
  await page.locator("#spa-loader").waitFor({ state: "hidden" });
});

test("none or an empty loader exit disables the fallback fade", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.addStyleTag({ path: path.join(__dirname, "../css/animate.min.css") });
  const results = await page.evaluate(async () => {
    const loader = document.getElementById("spa-loader");
    const hidden = [];
    for (const name of ["none", ""]) {
      loader.dataset.spaIn = name;
      loader.dataset.spaOut = name;
      loader.dataset.spaLoop = name;
      await bySPA.load("/known");
      hidden.push(loader.style.display === "none" && !loader.getAnimations().length);
    }
    delete loader.dataset.spaOut;
    await bySPA.load("/known");
    const [fade] = loader.getAnimations();
    return { hidden, defaultFade: fade.effect.getKeyframes().at(-1).opacity };
  });
  assert.deepEqual(results, { hidden: [true, true], defaultFade: "0" });
});

test("loader exits use named keyframes, reset on navigation and fall back to a fade", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.addStyleTag({ path: path.join(__dirname, "../css/animate.min.css") });
  const result = await page.evaluate(async () => {
    const loader = document.getElementById("spa-loader");
    loader.textContent = "Loading";
    loader.dataset.spaOut = "slideOutUp";
    byCommon.GLOBAL_TRANSITION_DURATION = 1000;
    await bySPA.load("/known");
    const [slide] = loader.getAnimations();
    slide.pause();
    slide.currentTime = 500;
    const moved = loader.getBoundingClientRect().top < loader.offsetTop && getComputedStyle(loader).opacity === "1";

    loader.dataset.spaOut = "missingExit";
    const next = bySPA.load("/known");
    await Promise.resolve();
    const reset = slide.playState === "idle" && loader.style.display !== "none" && getComputedStyle(loader).transform === "none";
    await next;
    const [fade] = loader.getAnimations();
    const fallback = fade.effect.getKeyframes().at(-1).opacity === "0";

    loader.dataset.spaOut = "slideOutUp";
    await bySPA.load("/known");
    loader.getAnimations()[0].pause();
    document.documentElement.classList.add("no-motion");
    return { moved, reset, fallback };
  });
  assert.deepEqual(result, { moved: true, reset: true, fallback: true });
  await page.locator("#spa-loader").waitFor({ state: "hidden" });
});

test("navigation preserves a dollar value and subsequent path parameters", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const values = await page.evaluate(async () => {
    await bySPA.load("/known/$/currency/$/id/42?id=1");
    return [bySPA._GET.currency, bySPA._GET.id];
  });
  assert.deepEqual(values, ["$", "42"]);
});

test("sidebar selection follows the loaded route and respects the app's current page", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const states = await page.evaluate(async () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      /* HTML */ `
        <nav id="bywr-sidebar">
          <div class="bywr-sidebar-options">
            <a class="bywr-sidebar-option" href="https://outside.test/known">Outside</a>
            <a class="bywr-sidebar-option" href="/app/known" download>Download</a>
            <a class="bywr-sidebar-option" href="/app/known/">Known</a>
            <a class="bywr-sidebar-option" href="/next">Next</a>
          </div>
          <a class="bywr-sidebar-option" href="/app/known">Language</a>
        </nav>
      `
    );
    const selected = () =>
      $("#bywr-sidebar .active")
        .map((_, link) => link.textContent)
        .get();
    await bySPA.load("/known/$/id/42?mode=list");
    const known = selected();
    await bySPA.load("/next");
    const next = selected();
    await bySPA.load("/slow");
    const other = selected();
    $("#bywr-sidebar a[href='/app/known/']").attr("aria-current", "page");
    await bySPA.load("/next");
    return [known, next, other, selected()];
  });
  assert.deepEqual(states, [["Known"], ["Next"], [], ["Known"]]);
});

test("sidebar selects a single page alias and prefers an exact path", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const states = await page.evaluate(async () => {
    const home = { URI: "/main" };
    Object.assign(bySPA.ROUTES, {
      "/": home,
      "/home": { ...home, GET: { lang: "en" } },
      "/inicio": { ...home, GET: { lang: "es" } },
      "/es": { URI: "", GET: { lang: "es" } },
      "/en": { URI: "", GET: { lang: "en" } }
    });
    const menu = $('<nav id="bywr-sidebar"><div class="bywr-sidebar-options"></div></nav>').appendTo("body").find("div");
    menu.append('<a class="bywr-sidebar-option" href="/home">Home</a>');
    const selected = () => menu.find('.active[aria-current="page"]').text();
    await bySPA.load("/?ref=demo");
    const root = selected();
    menu.find("a").attr("href", "/inicio");
    document.dispatchEvent(new CustomEvent("byCommon:language"));
    const translated = selected();
    menu.append('<a class="bywr-sidebar-option" href="/home">English</a>');
    await bySPA.load("/");
    const ambiguous = selected();
    await bySPA.load("/home");
    const direct = selected();
    await bySPA.load("/known");
    menu.append('<a class="bywr-sidebar-option" href="/known">Known</a>');
    await bySPA.load("/es");
    await bySPA.load("/en");
    return [root, translated, ambiguous, direct, selected()];
  });
  assert.deepEqual(states, ["Home", "Home", "", "English", "Known"]);
});

test("section links share the current target and scroll the right panel without replacing the route", async (t) => {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
  t.after(() => page.close());
  page.setDefaultTimeout(4500);
  await page.route("https://sections.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <!doctype html>
        <nav>
          <a href="#first">First</a>
          <a href="#md.view">Viewer</a>
          <a href="#short">Short</a>
          <a href="#/demo">Route</a>
          <a href="#md.view" data-bs-toggle="tab">Tab</a>
          <a href="#md.view" download>Download</a>
          <a href="/other#md.view">Other</a>
        </nav>
        <main style="height: 600px; overflow: auto; scroll-padding-top: 10px; scroll-behavior: smooth">
          <section id="first" style="height: 800px"></section>
          <section id="short" style="height: 100px"></section>
          <section id="md.view" style="height: 900px; scroll-margin-top: 15px"></section>
        </main>
        <a href="/page?q=1#md.view">Same viewer</a>
      `
    })
  );
  const url = "https://sections.test/page?q=1#/demo";
  await page.goto(url);
  await loadCommon(page);
  await page.evaluate(() => {
    byCommon.GLOBAL_TRANSITION_DURATION = 450;
    byCommon.SECTION_TOP_OVERHEAD = 25;
    byCommon.init();
    byCommon.init();
  });
  const current = page.locator('a.active[aria-current="location"]');
  await current.first().waitFor();
  assert.deepEqual(await current.allTextContents(), ["First"]);
  await page.getByText("Viewer", { exact: true }).click();
  await page.waitForFunction(() => document.querySelector("main").scrollTop > 0 && document.querySelector("main").scrollTop < 850);
  await page.waitForFunction(() => document.querySelector("main").scrollTop === 850);
  assert.deepEqual(await current.allTextContents(), ["Viewer", "Same viewer"]);
  assert.equal(page.url(), url);
  assert.equal(await page.evaluate(() => scrollY), 0);

  const instant = await page.evaluate(() => {
    byCommon.GLOBAL_TRANSITION_DURATION = 0;
    document.querySelector('a[href="#short"]').click();
    return document.querySelector("main").scrollTop;
  });
  assert.equal(instant, 765);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  assert.deepEqual(await current.allTextContents(), ["Short"]);
  await page.locator("main").evaluate((el) => el.scrollTo({ top: 850, behavior: "instant" }));
  await page.waitForFunction(() => document.querySelector("nav a.active")?.hash === "#md.view");
  assert.equal(
    await page.evaluate(() => {
      byCommon.GLOBAL_TRANSITION_DURATION = 300;
      document.documentElement.classList.add("no-motion");
      document.querySelector('a[href="#first"]').click();
      return document.querySelector("main").scrollTop;
    }),
    0
  );
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("bySPA:before-unload")));
  assert.equal(await current.count(), 0);
});

test("sidebar follows visible page sections and releases them on navigation", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      "afterbegin",
      /* HTML */ `
        <nav id="bywr-sidebar" style="position: fixed">
          <a class="bywr-sidebar-option" href="#about">About</a>
          <a class="bywr-sidebar-option" href="#r%C3%A9sum%C3%A9">Résumé</a>
          <a class="bywr-sidebar-option" href="#contact">Contact</a>
          <a class="bywr-sidebar-option" href="https://outside.test/#contact">Outside</a>
        </nav>
      `
    );
    $("#spa-content").html(/* HTML */ `
      <section id="about" style="height: 100vh"></section>
      <section id="résumé" style="height: 150vh"></section>
      <section id="contact" style="height: 100vh"></section>
    `);
    byCommon.init();
  });
  const active = page.locator("#bywr-sidebar .active");
  // Reverse while both sections touch the middle of the screen, then jump past a tall section.
  for (const [label, offset] of [
    ["About", 0],
    ["Résumé", 0.5],
    ["About", 0],
    ["Contact", 2.5],
    ["Résumé", 1]
  ]) {
    await page.evaluate((offset) => scrollTo(0, document.getElementById("about").offsetTop + innerHeight * offset), offset);
    await page.waitForFunction((text) => document.querySelector('#bywr-sidebar .active[aria-current="location"]')?.textContent === text, label);
    assert.deepEqual(await active.allTextContents(), [label]);
  }
  await page.evaluate(() => bySPA.load("/known"));
  assert.equal(await active.count(), 0);
  assert.equal(await page.locator("#bywr-sidebar [aria-current]").count(), 0);
});

test("route metadata overrides shell defaults and releases them on the next navigation", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const snapshot = await page.evaluate(async () => {
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = "https://example.test/";
    document.head.append(canonical);
    document.title = "Shell";
    const title = 'Kit <&> "preview"';
    bySPA.ROUTES["/kit"] = {
      URI: "/known",
      METADATA: { title, description: "Route description", canonical: "https://example.test/kit", "og:title": "Shared kit" }
    };
    await bySPA.load("/kit");
    const kit = {
      title: document.title,
      canonical: canonical.href,
      count: document.querySelectorAll('link[rel="canonical"]').length,
      og: document.querySelector('meta[property="og:title"]').content,
      twitter: document.querySelector('meta[name="twitter:title"]').content
    };
    await bySPA.load("/known");
    const slow = $.Deferred();
    const ajax = $.ajax;
    $.ajax = (request) => (request.url.includes("/late-fragment") ? slow.promise() : ajax(request));
    bySPA.ROUTES["/late"] = { URI: "/late-fragment", METADATA: { title: "Late" } };
    const superseded = bySPA.load("/late");
    await bySPA.load("/known");
    slow.resolve(/* HTML */ `
      <p>Late fragment</p>
    `);
    await superseded;
    $.ajax = () => $.Deferred().reject({ status: 500 }, "error", "test").promise();
    await bySPA.load("/kit");
    return { kit, title: document.title, canonical: canonical.href, extra: !!document.querySelector('meta[property="og:title"]') };
  });
  assert.deepEqual(snapshot, {
    kit: { title: 'Kit <&> "preview"', canonical: "https://example.test/kit", count: 1, og: "Shared kit", twitter: 'Kit <&> "preview"' },
    title: "Shell",
    canonical: "https://example.test/",
    extra: false
  });
});

test("shared: navigation has one terminal outcome, including stale work and error-page failure", { timeout: 30000 }, async (t) => {
  for (const [url, expected, errorFails] of [
    ["/next", "bySPA:load", false],
    ["/fail", "bySPA:error", false],
    ["/unknown", "bySPA:error", false],
    ["/unknown", "bySPA:error", true]
  ]) {
    await t.test(`${url}, error-page failure=${errorFails}`, async (t) => {
      const page = await application(t);
      const result = await page.evaluate(
        async ({ url, errorFails }) => {
          events.length = 0;
          window.errorFails = errorFails;
          await bySPA.load(url);
          return {
            events: window.events.map((event) => event.type),
            errors: requests.filter((request) => /_error\.(php|html)/.test(request.url)).length
          };
        },
        { url, errorFails }
      );
      assert.ok(result.errors <= 3, "default error fallback must be bounded by its three candidates");
      assert.deepEqual(result.events, ["bySPA:before-unload", expected]);
    });
  }
  const page = await application(t);
  const events = await page.evaluate(async () => {
    events.length = 0;
    await Promise.all([bySPA.load("/slow"), bySPA.load("/next")]);
    return window.events.map((event) => [event.type, event.url]);
  });
  assert.deepEqual(events, [
    ["bySPA:before-unload", "/slow"],
    ["bySPA:before-unload", "/next"],
    ["bySPA:load", "/next"]
  ]);
});

test("component selectors create one slot and reuse its ID across updates", { timeout: 30000, skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const result = await page.evaluate(() => {
    bySPA.reloadComponent("aside#side-panel.featured[data-owner='demo.v1']", "");
    const slot = document.getElementById("side-panel");
    slot.textContent = "old";
    bySPA.reloadComponent("nav#side-panel.other", "");
    bySPA.reloadComponent("[data-route='#']", "");
    bySPA.reloadComponent("[data-route='#missing-id']", "");
    bySPA.reloadComponent("#invalid[", "");
    return {
      tag: slot.tagName,
      className: slot.className,
      owner: slot.dataset.owner,
      beforeContent: slot.nextElementSibling === document.getElementById("spa-content"),
      reused: slot === document.getElementById("side-panel") && slot.textContent === "",
      extraSlots: document.querySelectorAll("#side-panel, #missing-id, #invalid, [data-route='#']").length
    };
  });
  assert.deepEqual(result, { tag: "ASIDE", className: "featured", owner: "demo.v1", beforeContent: true, reused: true, extraSlots: 1 });
});

test("the router provides both shell containers without fetching a sidebar", { timeout: 30000, skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await loadCommonStyles(page);
  const result = await page.evaluate(async () => {
    const initial = document.querySelector("nav#spa-nav:empty");
    const beforeMain = initial?.nextElementSibling === document.getElementById("spa-content");
    const hidden = initial && getComputedStyle(initial).display === "none";
    $("#spa-nav, #spa-content").remove();
    requests.length = 0;
    await bySPA.load("/known");
    const nav = document.getElementById("spa-nav");
    const created = nav?.tagName === "NAV" && nav.nextElementSibling?.matches("main#spa-content");
    nav?.setAttribute("aria-label", "Workspace");
    await bySPA.load("/known");
    const kept = nav === document.getElementById("spa-nav") && nav?.getAttribute("aria-label") === "Workspace";
    const pageRequests = requests.length;

    $("#spa-nav").remove();
    bySPA.ROUTES["/declared"] = { URI: "/page", COMPONENT: { "#spa-nav.custom[data-spa-persist='above-loader']": "" } };
    await bySPA.load("/declared");
    const declared = document.querySelectorAll("#spa-nav").length === 1 && document.getElementById("spa-nav").matches("nav.custom[data-spa-persist='above-loader']");
    return { initial: beforeMain, hidden, created, kept, pageRequests, declared };
  });
  assert.deepEqual(result, { initial: true, hidden: true, created: true, kept: true, pageRequests: 2, declared: true });
});

test("direct sidebar refresh waits for outgoing links and keeps the frame", { skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await page.addStyleTag({ path: path.join(__dirname, "../css/animate.min.css") });
  const result = await page.evaluate(async () => {
    const nav = document.querySelector("#spa-nav");
    nav.innerHTML = /* HTML */ `
      <nav id="bywr-sidebar">
        <div id="links" class="bywr-sidebar-content" data-spa-children-out="fadeOutLeft" data-spa-children-in="fadeInRight"><a>Old</a></div>
      </nav>
    `;
    const links = nav.querySelector("#links");
    const old = links.firstElementChild;
    const accepted = bySidebar.refresh('<div id="links" class="bywr-sidebar-content"><a>New</a></div>');
    const [exit] = old.getAnimations();
    const retained = links.textContent === "Old";
    exit.finish();
    await exit.finished;
    await Promise.resolve();
    const [entrance] = links.firstElementChild.getAnimations();
    return { accepted, retained, content: links.textContent, entered: !!entrance, kept: links === nav.querySelector("#links") };
  });
  assert.deepEqual(result, { accepted: true, retained: true, content: "New", entered: true, kept: true });
});

test("persistent navigation keeps the sidebar through the loader fade and honors refresh and clear", { timeout: 30000, skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  await loadCommonStyles(page);
  const result = await page.evaluate(async () => {
    $("#spa-nav").attr("data-spa-persist", "above-loader").before('<div id="bywr-accessibility"></div>');
    const nav = document.getElementById("spa-nav");
    const layer = (id) => Number(getComputedStyle(document.getElementById(id)).zIndex);
    const slot = "nav#spa-nav";
    const menu = { [slot]: "/menu" };
    bySPA.ROUTES["/one"] = { URI: "/page", COMPONENT: menu };
    bySPA.ROUTES["/two"] = { URI: "/other", COMPONENT: menu };
    bySPA.ROUTES["/public"] = { URI: "/page", COMPONENT: { [slot]: "" } };
    let requests = 0;
    $.ajax = ({ url }) => {
      const reply = $.Deferred();
      if (url.includes("/menu")) {
        requests++;
        if (url.includes("lang=es")) {
          return reply.resolve('<nav id="bywr-sidebar"><div id="links" class="bywr-sidebar-content">Inicio</div></nav><script>window.menuRuns = (window.menuRuns || 0) + 1;</script>').promise();
        }
        reply.resolve(/* HTML */ `
          <nav id="bywr-sidebar" class="bywr-sidebar" data-position="top-right">
            <div id="links" class="bywr-sidebar-content">${url.includes("lang=ja") ? "日本語" : "Before"}</div>
            <div id="bywr-sidebar-hidden"></div>
            <button id="bywr-sidebar-toggle"></button>
          </nav>
        `);
      } else reply.resolve('<div class="app-container"></div>');
      return reply.promise();
    };
    await bySPA.load("/one");
    bySidebar.init();
    const sidebar = nav.firstElementChild;
    const toggle = sidebar.lastElementChild;
    const links = sidebar.firstElementChild;
    const refreshed = bySidebar.refresh('<div id="links" class="bywr-sidebar-content">After</div>');
    const rejected = !bySidebar.refresh('<div id="links" class="bywr-sidebar-content">Wrong</div><div id="spa-content" class="bywr-sidebar-content"></div>');
    byCommon.GLOBAL_TRANSITION_DURATION = 500;
    const next = bySPA.load("/two?filter=42");
    const above = layer("spa-loader") < layer("spa-nav") && layer("spa-nav") < layer("bywr-accessibility");
    await next;
    const fading = layer("spa-nav") > layer("spa-loader");
    const panel = document.querySelector(".app-container");
    const placed = panel.dataset.sidebarPosition === "top-right" && panel.classList.contains("bywr-sidebar-expanded");
    const kept = getComputedStyle(nav).display !== "none" && sidebar === nav.firstElementChild && toggle === sidebar.lastElementChild && links === sidebar.firstElementChild;
    const count = requests;
    $("html").addClass("no-motion");
    toggle.click();
    $("#bywr-sidebar-hidden").trigger("mouseenter");
    await bySPA.load("/one");
    bySidebar.init();
    const preview = toggle.getAttribute("aria-expanded") === "true" && !links.inert && !document.querySelector(".app-container").classList.contains("bywr-sidebar-expanded");
    $(sidebar).trigger("mouseleave");
    const closed = toggle.getAttribute("aria-expanded") === "false" && links.inert;
    const restored = layer("spa-nav") < layer("spa-loader");
    await bySPA.reloadComponent(slot, "/menu");
    const forced = sidebar !== nav.firstElementChild && requests === 2;
    const frame = nav.firstElementChild;
    const button = frame.lastElementChild;
    const section = frame.firstElementChild;
    const change = bySPA.load("/two?lang=ja");
    const visible = layer("spa-nav") > layer("spa-loader");
    await change;
    const translated = visible && requests === 3 && frame === nav.firstElementChild && button === frame.lastElementChild && section === frame.firstElementChild && section.textContent === "日本語";
    await bySPA.load("/one?lang=ja&filter=4");
    const reused = requests === 3 && section.isConnected;
    await bySPA.load("/two?lang=es");
    const scripted = !frame.isConnected && window.menuRuns === 1 && nav.firstElementChild.textContent === "Inicio";
    await bySPA.load("/public");
    const cleared = nav.isConnected && !nav.firstChild && getComputedStyle(nav).display === "none";
    return { refreshed, rejected, label: links.textContent, above, fading, placed, kept, count, preview, closed, restored, forced, translated, reused, scripted, cleared };
  });
  assert.deepEqual(result, { refreshed: true, rejected: true, label: "After", above: true, fading: true, placed: true, kept: true, count: 1, preview: true, closed: true, restored: true, forced: true, translated: true, reused: true, scripted: true, cleared: true });
});

test("persistent components retry failed loads and discard changed sources", { timeout: 30000, skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const result = await page.evaluate(async () => {
    const slot = $('<aside id="slot" data-spa-persist></aside>').appendTo("body");
    const route = { URI: "/view", COMPONENT: { "#slot": "/menu" } };
    bySPA.ROUTES["/test"] = route;
    let attempts = 0;
    $.ajax = ({ url }) => {
      const reply = $.Deferred();
      if (url.includes("/view")) return reply.resolve("page").promise();
      attempts++;
      if (attempts === 1) return reply.reject({ status: 503 }).promise();
      return reply.resolve("<b>" + attempts + "</b>").promise();
    };
    const values = [];
    const visit = async () => {
      await bySPA.load("/test");
      values.push(slot.text());
    };
    await visit();
    await visit();
    await visit();
    route.COMPONENT["#slot"] = "/other";
    await visit();
    slot.removeAttr("data-spa-persist");
    await visit();
    return values;
  });
  assert.deepEqual(result, ["", "2", "2", "3", "4"]);
});

test("a component refresh or clear supersedes older requests on the same route", { timeout: 30000, skip: Boolean(reference) }, async (t) => {
  const page = await application(t);
  const result = await page.evaluate(async () => {
    const slot = document.body.appendChild(document.createElement("aside"));
    slot.id = "refresh-slot";
    const pending = [];
    $.ajax = () => {
      const request = $.Deferred();
      pending.push(request);
      return request.promise();
    };
    const old = bySPA.reloadComponent("#refresh-slot", "old");
    const fresh = bySPA.reloadComponent("#refresh-slot", "fresh");
    pending[1].resolve("new");
    await fresh;
    pending[0].reject({ status: 503 });
    await old;
    const afterFailure = slot.textContent;
    const late = bySPA.reloadComponent("#refresh-slot", "late");
    bySPA.reloadComponent("#refresh-slot", "");
    pending[2].resolve("old");
    await late;
    return [afterFailure, slot.textContent];
  });
  assert.deepEqual(result, ["new", ""]);
});

test("local lifecycle listeners hand navigation ownership to their recovery route", { timeout: 30000, skip: Boolean(reference) }, async (t) => {
  for (const stage of ["before-unload", "error", "transport-error"]) {
    await t.test(stage, async (t) => {
      const page = await application(t);
      const result = await page.evaluate(async (stage) => {
        events.length = requests.length = 0;
        let recovery;
        let finishRecovery;
        let probes = 0;
        window.remote_file_exists = () => {
          probes++;
          return $.Deferred().resolve(true).promise();
        };
        const ajax = $.ajax;
        $.ajax = (options) => {
          if (options.url.includes("next.php")) {
            requests.push(options);
            const pending = $.Deferred();
            finishRecovery = () => pending.resolve("<p>Recovery</p>");
            return pending.promise();
          }
          if (stage === "transport-error" && options.url.includes("known.php")) return $.Deferred().reject({ status: 503, responseText: "Old error" }, "error", "unavailable").promise();
          return ajax(options);
        };
        document.addEventListener(
          stage === "before-unload" ? "bySPA:before-unload" : "bySPA:error",
          () => {
            recovery = bySPA.load("/next");
          },
          { once: true }
        );
        await bySPA.load(stage === "transport-error" ? "/known" : "/unknown");
        const pendingHTML = document.getElementById("spa-content")?.innerHTML;
        finishRecovery();
        await recovery;
        return {
          events: events.map((event) => event.type),
          requests: requests.map((request) => request.url),
          pendingHTML,
          probes,
          html: document.getElementById("spa-content")?.innerHTML,
          url: bySPA.URL
        };
      }, stage);
      assert.equal(result.pendingHTML, "");
      assert.equal(result.probes, 0);
      assert.equal(result.html, "<p>Recovery</p>");
      assert.equal(result.url, "/next");
      assert.equal(result.requests.length, 1);
      assert.ok(result.requests[0].includes("next.php"));
      assert.deepEqual(result.events, stage === "before-unload" ? ["bySPA:before-unload", "bySPA:before-unload", "bySPA:load"] : ["bySPA:before-unload", "bySPA:error", "bySPA:before-unload", "bySPA:load"]);
    });
  }
});

test("duplicate runtime scripts preserve active navigation and bind handlers once", { timeout: 30000 }, async (t) => {
  const page = await application(t);

  await page.evaluate(() => {
    window.savedRuntime = {
      load: bySPA.load,
      common: byCommon.init,
      memory: byStorage.memory,
      navigation: bySPA.NAVIGATION_ID,
      history: bySPA.HISTORY_INDEX,
      requests: requests.length,
      events: events.length
    };
  });
  for (const file of ["_common.js", "_spa.js"]) await page.addScriptTag({ content: source(file) });
  assert.equal(await page.evaluate(() => bySPA.initialized === true && byCommon.initialized === true), true);
  assert.deepEqual(
    await page.evaluate(() => ({
      sameLoad: bySPA.load === savedRuntime.load,
      sameCommon: byCommon.init === savedRuntime.common,
      sameMemory: byStorage.memory === savedRuntime.memory,
      sameNavigation: bySPA.NAVIGATION_ID === savedRuntime.navigation,
      sameHistory: bySPA.HISTORY_INDEX === savedRuntime.history,
      sameRequests: requests.length === savedRuntime.requests,
      sameEvents: events.length === savedRuntime.events
    })),
    { sameLoad: true, sameCommon: true, sameMemory: true, sameNavigation: true, sameHistory: true, sameRequests: true, sameEvents: true }
  );
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "/app/known";
    link.textContent = "Known route";
    document.body.append(link);
    link.click();
  });
  await page.waitForFunction(() => events.length > savedRuntime.events && events.at(-1).type === "bySPA:load");
  assert.equal(await page.evaluate(() => requests.length - savedRuntime.requests), 1);
});

test("navigation waits for external and inline fragment scripts before announcing load", { timeout: 30000 }, async (t) => {
  const page = await application(t);
  await page.route("**/release-dependency.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.releaseOrder.push('external'); window.releaseDependency = 42;"
    })
  );
  const result = await page.evaluate(async () => {
    window.releaseOrder = [];
    document.addEventListener("bySPA:load", () => releaseOrder.push("loaded"), { once: true });
    $.ajax = () =>
      $.Deferred()
        .resolve(/* HTML */ `
          <p id="release-fragment">Loaded</p>
          <script src="/release-dependency.js"></script>
          <script>
            window.releaseOrder.push(window.releaseDependency === 42 ? "inline" : "missing dependency");
          </script>
        `)
        .promise();
    await bySPA.load("/next");
    return { order: releaseOrder, content: document.getElementById("release-fragment")?.textContent };
  });
  assert.deepEqual(result, { order: ["external", "inline", "loaded"], content: "Loaded" });
});

async function waitForTransitions(page) {
  await page.waitForFunction(() => !document.activeViewTransition && !document.getAnimations().some((animation) => animation instanceof CSSTransition));
}

// External script URLs exercise relative imports even on blank pages and nested routes.
async function serveCommon(page) {
  await page.route("https://controls.test/framework/*.js*", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop().replace(".min.js", ".js");
    return route.fulfill({ path: path.join(__dirname, "..", file), contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" } });
  });
}

async function loadCommon(page, scripts = ["jquery"]) {
  for (const file of scripts) await page.addScriptTag({ path: path.join(__dirname, "../js", file + ".min.js") });
  await serveCommon(page);
  await page.addScriptTag({ url: "https://controls.test/framework/_common.js" });
  await page.evaluate(() => byCommon.ready);
}

test("common imports sibling controls once and waits for them before mounting", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<div id="bywr-accessibility"></div>');
  await page.addScriptTag({ path: path.join(__dirname, "../js/jquery.min.js") });
  await page.addScriptTag({ path: path.join(__dirname, "../_fonts.js") });
  await serveCommon(page);
  const requests = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  let resume;
  const paused = new Promise((resolve) => (resume = resolve));
  await page.route("**/_accessibility.min.js", async (route) => {
    await paused;
    await route.fallback();
  });
  const url = "https://controls.test/framework/_common.min.js?v=23";
  await page.addScriptTag({ url });
  await page.evaluate(() => {
    window.firstReady = byCommon.ready;
    byCommon.init();
  });
  await page.addScriptTag({ url });
  assert.equal(await page.evaluate(() => byCommon.ready === firstReady && !window.byAccessibility), true);
  resume();
  await page.evaluate(() => byCommon.ready);
  assert.equal(await page.evaluate(() => [byFont, byTransition, byAccessibility, byPrivacy, bySidebar].every((control) => control.initialized)), true);
  await page.waitForSelector("#accessibility-toggle", { state: "attached" });
  assert.deepEqual(
    requests.filter((file) => !file.includes("_common")).sort(),
    ["_accessibility", "_privacy", "_sidebar", "_transitions"].map((file) => `/framework/${file}.min.js`)
  );
});

test("all shared controls cover the same languages and fall back to English", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await loadCommon(page);
  await page.addScriptTag({ path: path.join(__dirname, "../_functions.js") });
  const missing = await page.evaluate(() => {
    const languages = Object.keys(byAccessibility.locales);
    const missing = [];
    for (const api of [bySidebar, byPrivacy, byFont, byCommon, show_modal_front]) {
      for (const lang of languages) {
        for (const key of Object.keys(api.locales.en)) if (!api.locales[lang]?.[key]) missing.push(lang + "." + key);
      }
    }
    for (const [name, group] of Object.entries(byCommon.CTA_BONYUR_BANK)) {
      for (const lang of languages) if (lang !== "en" && !group.locales[lang]?.length) missing.push(name + "." + lang);
    }
    for (const [widget, labels] of Object.entries(byCommon.widgetLocales)) {
      for (const [key, words] of Object.entries(labels)) {
        for (const lang of languages) {
          if (widget === "video" && lang === "en") continue;
          if (!words[lang]) missing.push(widget + "." + key + "." + lang);
        }
      }
    }
    return missing;
  });
  assert.deepEqual(missing, []);
  await page.evaluate(() => {
    document.documentElement.lang = "es-CO";
  });
  assert.ok(
    await page.evaluate(() =>
      Object.values(byCommon.CTA_BONYUR_BANK)
        .flatMap((group) => group.locales.es)
        .includes(byCommon.randomCTAMessage())
    )
  );
  assert.equal(await page.evaluate(() => byCommon.randomCTAMessage({ bank: { app: { weight: 1, messages: ["Custom"] } } })), "Custom");
  assert.equal(await page.evaluate(() => byCommon.widgetLabels("pickr", "es-CO")["btn:save"]), "Guardar");
  assert.equal(await page.evaluate(() => byCommon.widgetLabels("dropzone", "pt-BR").dictRemoveFile), "Remover arquivo");
  assert.equal(await page.evaluate(() => byCommon.widgetLabels("video", "xx").Fullscreen), "Fullscreen");
});

test("shared labels follow the page language without changing choices, focus or app content", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <html lang="es-CO">
      <body>
        <nav id="bywr-sidebar">
          <button id="bywr-sidebar-toggle" data-bs-toggle="tooltip">
            <i></i>
            <span></span>
          </button>
          <span data-sidebar="language"></span>
          <i class="fas fa-heart" role="img" data-sidebar-label="love"></i>
          <div data-sidebar-logo="School" role="img"></div>
          <a data-sidebar-language="es"><img /></a>
          <a href="/custom">School</a>
          <small data-sidebar-version></small>
        </nav>
        <button id="theme"></button>
        <select id="font" data-font-picker></select>
        <select id="tools"></select>
        <div data-privacy-inline="on-load"></div>
      </body>
    </html>
  `);
  await loadCommon(page, ["jquery", "popper", "bootstrap", "select2.full"]);
  await page.addScriptTag({ path: path.join(__dirname, "../_functions.js") });
  await page.evaluate(() => {
    window.bySPA = { APP_VERSION: "v1.2.3", VERSION: "9" };
    bySidebar.init();
    byCommon.initBootstrap();
    byCommon.toggleTheme("html", { theme: "light", button: "#theme" });
    byFont.init();
    $("#tools").select2();
    byPrivacy.init({ message: { es: "Mi texto" } }).update(true, "no");
    document.querySelector("[data-choice=yes]").focus();
  });
  const menu = page.locator("#bywr-sidebar-toggle span");
  const panel = page.locator("#privacy-controls");
  assert.equal(await page.getByRole("img", { name: "amor", exact: true }).count(), 1);
  assert.equal(await menu.textContent(), "menú");
  const version = page.locator("[data-sidebar-version]");
  assert.equal(await version.textContent(), "app: v1.2.3 · spa: v9");
  await page.evaluate(() => {
    bySPA.APP_VERSION = "0.1by";
    bySidebar.init();
  });
  assert.equal(await version.textContent(), "spa: v9");
  assert.equal(await panel.locator("[data-message]").textContent(), "Mi texto");
  assert.equal(await page.locator("#theme").getAttribute("aria-label"), "Cambiar al tema oscuro");
  assert.equal(await page.locator("#font").getAttribute("aria-label"), "Familia tipográfica");
  assert.equal(await page.evaluate(() => $("#tools").data("select2").options.get("translations").get("noResults")()), "No se encontraron resultados");

  await page.evaluate(() => (document.documentElement.lang = "fr-CA"));
  assert.equal(await panel.locator("[data-choice=no]").textContent(), "Refuser");
  assert.equal(await panel.locator("[data-status]").textContent(), "Vous avez refusé la mesure d'audience.");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.choice), "yes");
  assert.equal(await page.locator("[data-sidebar]").textContent(), "Langue\u00A0:");
  assert.equal(await page.locator("[data-sidebar-language]").getAttribute("title"), "Español");
  assert.equal(await page.locator("[data-sidebar-language]").getAttribute("aria-label"), "Español");
  assert.equal(await page.locator("[data-sidebar-language] img").getAttribute("alt"), "Español");
  assert.equal(await page.locator("[data-sidebar-logo]").getAttribute("aria-label"), "Logo de School");
  assert.equal(await page.getByRole("img", { name: "amour", exact: true }).count(), 1);
  assert.equal(await page.locator("nav a[href]").textContent(), "School");
  assert.equal(await page.locator("#font option").first().textContent(), "Police par défaut");
  assert.equal(await page.locator("#theme").getAttribute("title"), "Passer au thème sombre");
  assert.equal(await page.evaluate(() => $("#tools").data("select2").options.get("translations").get("search")()), "Rechercher");

  await page.evaluate(() => {
    byPrivacy.setLanguage("zh-CN");
    bySidebar.setLanguage("ja");
    byFont.setLanguage("pt-BR");
    document.documentElement.lang = "de-DE";
  });
  assert.equal(await menu.textContent(), "メニュー");
  assert.equal(await page.getByRole("img", { name: "愛", exact: true }).count(), 1);
  assert.equal(await panel.locator("[data-choice=no]").textContent(), "拒绝");
  assert.equal(await page.locator("#font").getAttribute("aria-label"), "Família tipográfica");
  await page.evaluate(() => {
    byPrivacy.setLanguage("auto");
    bySidebar.setLanguage("auto");
    byFont.setLanguage("auto");
    show_modal_front.error("<b>test</b>");
  });
  assert.equal(await menu.textContent(), "Menü");
  assert.equal(await page.getByRole("img", { name: "Liebe", exact: true }).count(), 1);
  assert.equal(await panel.locator("[data-choice=no]").textContent(), "Ablehnen");
  assert.equal(await page.locator("#modal_front_title").textContent(), "Fehler");
  assert.equal(await page.locator("#modal_front_body code").textContent(), "(<b>test</b>)");
  assert.equal(await page.locator("#modal_front_body b").count(), 0);
});

test("video controls, keyboard hints and caption settings use the player language", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<html lang="es-CO"><body><video id="player" class="video-js" controls></video></body></html>');
  await loadCommon(page, ["jquery", "video"]);
  await page.evaluate(() => byCommon.initVideo("player"));
  assert.equal(await page.locator(".vjs-play-control").getAttribute("data-bs-title"), "Reproducir/Pausar (K)");
  assert.equal(await page.locator(".vjs-fullscreen-control").getAttribute("data-bs-title"), "Pantalla completa (F)");
  assert.equal(await page.locator(".vjs-done-button").textContent(), "Listo");
  await page.evaluate(() => videojs.getPlayer("player").dispose());
});

async function loadCommonStyles(page) {
  await page.route("https://submenu.test/*.css", (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    return ["_common.css", "_fonts.css", "_transitions.css", "_sidebar.css", "_privacy.css", "_accessibility.css"].includes(file) ? route.fulfill({ path: path.join(__dirname, "..", file), contentType: "text/css" }) : route.abort();
  });
  await page.addStyleTag({ path: path.join(__dirname, "../css/bootstrap.min.css") });
  await page.addStyleTag({ url: "https://submenu.test/_common.css" });
  await waitForTransitions(page);
}

async function loadKit(t) {
  const page = await browser.newPage();
  t.after(() => page.close());
  for (const file of ["shards.css", "select2.min.css", "pickr.min.css", "dropzone.min.css"]) await page.addStyleTag({ path: path.join(__dirname, "../css", file) });
  await loadCommonStyles(page);
  for (const file of ["jquery", "popper", "bootstrap", "select2.full", "pickr", "dropzone", "swiper"]) {
    await page.addScriptTag({ path: path.join(__dirname, "../js", file + ".min.js") });
  }
  await loadCommon(page, []);
  await page.evaluate(
    (kit) => {
      window.byStorage = { getItem: () => null, setItem() {} };
      window.bySPA = { HOME_PATH: "" };
      $(document.body).html(kit);
      byCommon.initTheme();
      byFont.init();
    },
    fs.readFileSync(path.join(__dirname, "../demo/kit.html"), "utf8")
  );

  await page.locator("#kit-fields + details").waitFor();
  return page;
}

test("UI kit and dotview keep sticky navigation clear of the mobile sidebar in both scroll modes", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 760 } });
  t.after(() => page.close());
  await page.setContent('<!doctype html><html class="no-motion"><body></body></html>');
  await loadCommonStyles(page);

  for (const [file, id] of [["kit.html", "kit-layout"], ["dotview.html", "code.view"]]) {
    const html = fs.readFileSync(path.join(__dirname, "../demo", file), "utf8");
    const results = await page.evaluate(({ html, id }) => {
      // Exercise the demo layouts without loading the gallery's external libraries.
      const demo = new DOMParser().parseFromString(html, "text/html");
      demo.querySelectorAll("script, link, img, iframe").forEach((node) => node.remove());
      document.body.replaceChildren(...demo.body.childNodes);
      const app = document.querySelector(".app-container");
      const bar = app.querySelector(".sticky-top");
      const section = document.getElementById(id);
      const inset = parseFloat(getComputedStyle(app).paddingTop);
      if (app.id === "dotview") app.style.setProperty("--gallery-header-height", bar.getBoundingClientRect().height + "px");

      function jump() {
        section.scrollIntoView({ behavior: "instant" });
        const { top, bottom } = bar.getBoundingClientRect();
        return { page: scrollY > 0, panel: app.scrollTop > 0, pinned: top === inset, aligned: Math.abs(section.getBoundingClientRect().top - bottom) <= 1 };
      }
      const initial = jump();
      window.scrollTo({ top: 0, behavior: "instant" });
      app.classList.replace("scroll-page", "vh-100");
      return [initial, jump()];
    }, { html, id });
    assert.deepEqual(results, [
      { page: true, panel: false, pinned: true, aligned: true },
      { page: false, panel: true, pinned: true, aligned: true }
    ], file);
  }
});

test("UI kit label sizes keep the field gap and update only the labels in the example", async (t) => {
  const page = await loadKit(t);
  const code = page.locator("#kit-fields + details textarea");
  const initial = await code.inputValue();
  await page.locator("#bootstrap-username").fill("Private input");

  for (const [modifier, size] of [
    ["form-label-sm", 10.2],
    ["form-label-lg", 13.8],
    ["", 12]
  ]) {
    await page.locator("#kit-label-size").selectOption(modifier);
    await waitForTransitions(page);
    const dimensions = await page.locator("#kit-fields label").evaluateAll((labels) => {
      const gap = labels[0].control.getBoundingClientRect().top - labels[0].getBoundingClientRect().bottom;
      const sizes = labels.map((label) => {
        const style = getComputedStyle(label);
        const scale = style.transform === "none" ? 1 : new DOMMatrixReadOnly(style.transform).a;
        return Number((parseFloat(style.fontSize) * scale).toFixed(1));
      });
      return { gap: Number(gap.toFixed(1)), sizes };
    });
    assert.deepEqual(dimensions, { gap: 4, sizes: [size, size, size, size, 16, size, 16, size] });
    const classes = modifier ? "form-label " + modifier : "form-label";
    assert.equal(await code.inputValue(), initial.replaceAll('class="form-label"', 'class="' + classes + '"'));
  }
});

test("unthemed panels use the light palette and respect a dark parent", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <main>
      <div class="app-content">Panel</div>
      <div class="accordion"></div>
      <div class="accordion" style="--primary-color: #06c"></div>
      <div class="accordion glass-tint-0"></div>
      <div class="accordion has-overlay">
        <div class="overlay"></div>
        <div class="accordion-item"></div>
      </div>
      <div class="field-material-glass"><input class="form-control" /></div>
      <div class="dropzone"></div>
      <div id="spa-loader"></div>
    </main>
  `);
  await loadCommonStyles(page);
  const palette = () => page.locator(".app-content, .accordion:not(.has-overlay), .accordion-item, input, .dropzone, #spa-loader").evaluateAll((items) => items.map((el) => getComputedStyle(el).backgroundColor));
  const initial = await palette();
  for (const theme of ["light", "dark"]) {
    await page.locator("main").evaluate((el, value) => {
      el.dataset.bsTheme = value;
    }, theme);
    await waitForTransitions(page);
    const colors = await palette();
    const [, accordion, blue, neutral, overlayItem, field] = colors;
    assert.notEqual(accordion, blue);
    assert.notEqual(accordion, neutral);
    assert.equal(accordion, field);
    assert.equal(overlayItem, field);
    if (theme === "light") assert.deepEqual(colors, initial);
    else colors.forEach((color, index) => assert.notEqual(color, initial[index]));
  }
});

test("UI scale keeps inputs, pickers and Dropzone layers aligned", async (t) => {
  const page = await loadKit(t);
  await page.locator("#demo-select + .select2-container").waitFor();
  await page.evaluate(() => {
    $("#demo-select").val(["bootstrap", "jquery"]).trigger("change");
    Dropzone.forElement("#demo-dropzone").addFile(new File(["test"], "notes.txt"));
  });
  const fields = page.locator("#bootstrap-username, #shards-username, #material-username, #kit-select, #demo-color, #libraries-demo .select2-selection");
  const preview = page.locator("#demo-dropzone .dz-preview, #demo-dropzone .dz-image, #demo-dropzone .dz-details");
  for (const [preset, factor] of [
    ["ui-xs", 0.75],
    ["ui-sm", 0.85],
    ["ui-lg", 1.15],
    ["ui-xl", 1.25],
    ["ui-md", 1]
  ]) {
    await page.locator("#kit-scale").selectOption(preset);
    await waitForTransitions(page);
    const heights = await fields.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
    assert.equal(heights.length, 7);
    for (const height of heights) assert.ok(Math.abs(height - 38 * factor) < 1, preset + " field height " + height);
    const font = await page.locator("#libraries-demo .font-preview").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    assert.ok(Math.abs(font - 20 * factor) < 0.1);
    assert.deepEqual(await preview.evaluateAll((items) => items.map((item) => item.offsetHeight)), Array(3).fill(Math.round(160 * factor)));
  }

  await page.setViewportSize({ width: 320, height: 700 });
  await page.locator("#kit-scale").selectOption("ui-xl");
  await waitForTransitions(page);
  assert.ok(await page.locator("#demo-dropzone").evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.ok(await preview.evaluateAll((items) => items.every((el) => el.offsetHeight === el.offsetWidth && el.offsetWidth === items[0].offsetWidth)));
  assert.ok(await page.locator("#glass-email").evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.ok(await page.locator("#demo-pagination").evaluate((el) => el.offsetTop > el.previousElementSibling.offsetTop));
});

test("UI scale multiplies host settings and resets inside a nested group", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <main class="ui-lg" style="--scale-lg: 1.25; --button-scale: 0.8; --loader-size: 10rem; --form-control-height: 3rem">
      <button class="btn">Save</button>
      <div class="accordion"><button class="accordion-button">Open</button></div>
      <input class="form-control" />
      <div class="ui-md"><input class="form-control" /></div>
      <div class="swiper-horizontal"><div class="swiper-button-next"></div></div>
      <div id="spa-loader">
        <div class="load-circle-back"></div>
        <div class="load-circle-fore"></div>
      </div>
    </main>
  `);
  await loadCommonStyles(page);
  assert.equal(await page.locator(".btn").evaluate((el) => getComputedStyle(el).fontSize), "16px");
  assert.equal(await page.locator(".accordion-button").evaluate((el) => getComputedStyle(el).paddingTop), "20px");
  assert.deepEqual(await page.locator("input").evaluateAll((items) => items.map((el) => el.offsetHeight)), [60, 48]);
  assert.equal(await page.locator(".swiper-button-next").evaluate((el) => el.offsetWidth), 60);
  assert.deepEqual(await page.locator("#spa-loader > div").evaluateAll((items) => items.map((el) => el.offsetWidth)), [200, 125]);
});

test("size classes scale the host settings independently", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <main style="--accessibility-size: 4.5rem; --theme-toggle-font-size: 1.5rem; --fab-font-size: 1.5rem; --field-label-scale: 0.5">
      <div id="bywr-accessibility"><a href="#">+</a></div>
      <button type="button" class="theme-toggle"></button>
      <div class="fab-container">
        <a href="#"><i>+</i></a>
      </div>
      <label class="form-label">Name</label>
    </main>
  `);
  await loadCommonStyles(page);
  const sizes = (classes) =>
    page.locator("main").evaluate((main, names) => {
      main.className = names;
      const height = (selector) => main.querySelector(selector).offsetHeight;
      const font = (selector) => Number(parseFloat(getComputedStyle(main.querySelector(selector)).fontSize).toFixed(1));
      return [height("#bywr-accessibility a"), font("#bywr-accessibility a"), height(".theme-toggle"), height(".fab-container a"), font("i"), font("label")];
    }, classes);
  assert.deepEqual(await sizes(""), [72, 36, 48, 66, 48, 8]);
  assert.deepEqual(await sizes("accessibility-lg"), [83, 41.4, 48, 66, 48, 8]);
  assert.deepEqual(await sizes("accessibility-sm theme-toggle-lg fab-sm form-label-lg"), [61, 30.6, 55, 56, 40.8, 9.2]);
  assert.deepEqual(await sizes("theme-toggle-sm fab-lg form-label-sm"), [72, 36, 41, 76, 55.2, 6.8]);
});

test("glass utilities use rem radii and scale relative blur presets", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <section style="--backdrop-blur: 0.75rem">
      <main class="glass-tint-25 glass-opacity-50 glass-blur-25">
        <div class="bg-glass">Glass</div>
        <div class="accordion glass-blur-100"></div>
        <div class="field-material-glass bg-blurred-subtle"><input class="form-control" /></div>
        <div class="bg-glass glass-opacity-100 glass-blur-0"></div>
      </main>
      <div id="reference" class="bg-glass" style="--glass-tint: 25%; --glass-opacity: 50%"></div>
    </section>
  `);
  await loadCommonStyles(page);
  const reference = await page.locator("#reference").evaluate((el) => getComputedStyle(el).backgroundColor);
  const [glass, accordion, wrapper, field, opaque] = await page.locator("main > div, input").evaluateAll((items) =>
    items.map((el) => {
      const style = getComputedStyle(el);
      return { color: style.backgroundColor, blur: style.backdropFilter, opacity: style.opacity };
    })
  );
  assert.deepEqual(glass, { color: reference, blur: "blur(4px)", opacity: "1" });
  assert.deepEqual(accordion, { ...glass, blur: "blur(16px)" });
  assert.equal(wrapper.blur, "none");
  assert.deepEqual(field, { ...glass, blur: "blur(2px)" });
  assert.notEqual(opaque.color, reference);
  assert.equal(opaque.blur, "blur(0px)");
});

test("glass fields follow the kit theme and the accordion blurs only its panel", async (t) => {
  const page = await loadKit(t);
  const samples = await page.locator("#kit-glass [data-glass]").evaluateAll((rows) =>
    rows.map((row) => {
      const property = row.previousElementSibling.querySelector("code").textContent;
      return Array.from(row.querySelectorAll(".bg-glass"), (panel) => {
        const value = getComputedStyle(panel).getPropertyValue(property).trim();
        // Minifiers can omit the leading zero in a fractional CSS value.
        return value.startsWith(".") ? "0" + value : value;
      });
    })
  );
  assert.deepEqual(samples, [
    ["5%", "0%", "25%", "50%", "75%", "100%"],
    ["75%", "0%", "25%", "50%", "75%", "100%"],
    ["0.5rem", "0rem", "0.25rem", "0.5rem", "0.75rem", "1rem"]
  ]);
  const field = page.locator("#glass-username");
  const label = page.locator('label[for="glass-username"]');
  const position = () => label.evaluate((el) => el.getBoundingClientRect().top - el.control.getBoundingClientRect().top);
  const fill = () => field.evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.deepEqual(await field.evaluate((el) => [getComputedStyle(el).transitionDuration.split(",")[0], byCommon.GLOBAL_TRANSITION_DURATION]), ["0.3s", 300]);
  const themes = () => page.locator("[data-theme-surface]").evaluateAll((items) => items.map((el) => el.dataset.bsTheme));
  assert.deepEqual(await themes(), ["dark", "dark", "dark"]);
  const dark = await fill();
  const resting = await position();
  await label.click();
  await waitForTransitions(page);
  assert.ok((await position()) < resting);
  await field.fill("Alex");
  await field.blur();
  await waitForTransitions(page);
  assert.ok((await position()) < resting);
  await page.locator("[data-theme-toggle]").click();
  await waitForTransitions(page);
  assert.deepEqual(await themes(), ["light", "light", "light"]);
  assert.notEqual(await fill(), dark);

  await page.addStyleTag({ content: ":root { --backdrop-blur: 0.25rem; }" });
  const surfaces = page.locator("#glass-username, #glass-email, #kit-accordion, #kit-accordion .accordion-item");
  const blur = await surfaces.evaluateAll((items) => items.map((el) => getComputedStyle(el).backdropFilter));
  assert.deepEqual(blur, ["blur(4px)", "blur(4px)", "blur(4px)", "none", "none"]);
});

test("kit theme reaches the loader, viewport, stacked panels and Dropzone previews", async (t) => {
  const page = await loadKit(t);
  await page.evaluate(() => {
    Object.assign(document.body.dataset, { themeSurface: "", bsTheme: "dark" });
    document.body.insertAdjacentHTML("beforeend", '<div id="spa-loader" hidden></div>');
    Dropzone.forElement("#demo-dropzone").addFile(new File(["test"], "notes.txt"));
  });
  const palette = () =>
    page.evaluate(() => {
      const style = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo);
      return {
        loader: style("#spa-loader").backgroundColor,
        text: style("#spa-loader").color,
        scrollbar: style("html").scrollbarColor || style("html").getPropertyValue("--scrollbar-track"),
        panel: style("#kit-grid .app-content").backgroundColor,
        sheet: style("#kit-grid .app-content", "::before").backgroundImage,
        title: style("#kit-grid .app-title", "::after").backgroundImage,
        accordion: style("#kit-accordion").backgroundColor,
        file: style(".dz-details").backgroundColor,
        filename: style(".dz-filename span").color,
        track: style(".dz-progress").backgroundColor,
        progress: style(".dz-upload").backgroundColor,
        success: style(".dz-success-mark").backgroundColor,
        error: style(".dz-error-message").backgroundColor
      };
    });
  const dark = await palette();
  await page.locator("[data-theme-toggle]").click();
  await waitForTransitions(page);
  const light = await palette();
  for (const key of Object.keys(dark)) assert.notEqual(light[key], dark[key], key);
});

test("font loading works before jQuery and the picker attaches once after Select2 loads", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <form>
      <select data-font-picker>
        <option value="Local Sans">My font</option>
      </select>
      <input value="400" />
      <button type="reset">Reset</button>
    </form>
  `);
  await page.addScriptTag({ path: path.join(__dirname, "../_fonts.js") });
  assert.equal(await page.evaluate(() => byFont.ready("Local Sans")), true);
  await page.evaluate(() => byFont.init());
  assert.equal(await page.locator(".font-preview").count(), 0);

  for (const file of ["jquery", "select2.full"]) await page.addScriptTag({ path: path.join(__dirname, "../js", file + ".min.js") });
  await page.evaluate(() => {
    byFont.picker($("select")[0], { weight: $("input")[0] });
    byFont.init();
    $("select").val("Arial").trigger("change");
    $("input").val("700").trigger("input");
  });
  const preview = page.locator(".font-preview");
  assert.equal(await preview.count(), 1);
  assert.equal(await preview.evaluate((el) => el.style.fontWeight), "700");
  await page.getByRole("button", { name: "Reset" }).click();
  await page.waitForFunction(() => $(".font-preview").css("font-family").includes("Local Sans"));
  assert.equal(await page.locator("select").inputValue(), "Local Sans");
  assert.equal(await page.locator("option:checked").textContent(), "My font");
  assert.equal(await preview.evaluate((el) => el.style.fontWeight), "400");
  await page.evaluate(() => byFont.destroy());
  assert.equal(await page.locator(".font-preview, .select2-container").count(), 0);
});

test("date fields open from their text and leave read-only fields alone", async (t) => {
  const page = await loadKit(t);
  const date = page.locator("#kit-date");
  await date.evaluate((input) => {
    input.showPicker = () => (input.dataset.opened = "yes");
    input.readOnly = true;
  });
  await date.click();
  assert.equal(await date.getAttribute("data-opened"), null);
  await date.evaluate((input) => (input.readOnly = false));
  await date.click();
  assert.equal(await date.getAttribute("data-opened"), "yes");
  assert.equal(await date.inputValue(), "2026-09-30");
});

test("UI kit pickers match an input, open from the color value and search above multiple choices", async (t) => {
  const page = await loadKit(t);
  const tools = page.locator("#demo-select + .select2-container .select2-selection");
  await tools.waitFor();
  const height = await page.locator("#bootstrap-username").evaluate((field) => field.offsetHeight);
  const fields = page.locator("#shards-username, #material-username, #kit-select, #demo-color, #libraries-demo .select2-selection");
  assert.deepEqual(await fields.evaluateAll((items) => items.map((item) => item.offsetHeight)), Array(6).fill(height));
  await page.locator("#demo-color-value").click();
  await page.locator(".pcr-app.visible").waitFor();
  await page.keyboard.press("Escape");

  const search = page.locator("#libraries-demo .select2-search--dropdown input");
  for (const term of ["boot", "jquery"]) {
    await tools.click();
    await search.pressSequentially(term);
    assert.equal(await page.locator("#select2-demo-select-results li").count(), 1);
    await search.press("Enter");
  }
  assert.deepEqual(await page.locator("#demo-select").evaluate((select) => $(select).val()), ["bootstrap", "jquery"]);
  assert.equal(await tools.evaluate((field) => field.offsetHeight), height);
});

test("Select2 highlights the active row and keeps the saved font readable in both themes", async (t) => {
  const page = await loadKit(t);
  await page.evaluate(() => {
    document.documentElement.classList.add("no-motion");
    $("#libraries-demo").append('<span id="neutral" class="bg-body-secondary text-body"></span>');
  });
  const colors = (row) =>
    row.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.backgroundColor, style.color];
    });
  for (const theme of ["dark", "light"]) {
    await page.evaluate((theme) => byCommon.toggleTheme("[data-theme-surface]", { theme }), theme);
    await page.locator("#demo-font + .select2-container .select2-selection").click();
    const saved = page.locator(".font-picker-dropdown .select2-results__option--selected");
    const other = page.getByRole("option", { name: "Arial Black", exact: true });
    const primary = await colors(page.locator("#kit-buttons .btn-primary").first());
    assert.deepEqual(await colors(saved), primary, theme);
    await other.hover();
    assert.deepEqual(await colors(other), primary, theme);
    assert.deepEqual(await colors(saved), await colors(page.locator("#neutral")), theme);
    await page.keyboard.press("Escape");
  }
});

test("field variants keep optional, prefilled and invalid values clear of their labels", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <form>
      <div class="field-material">
        <label class="form-label" for="name">Name</label>
        <input id="name" class="form-control" placeholder=" " />
      </div>
      <div data-field="material">
        <label class="form-label" for="email">Email</label>
        <input id="email" class="form-control" type="email" placeholder=" " value="invalid" />
      </div>
    </form>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../css/shards.css") });
  await loadCommonStyles(page);
  const name = page.getByLabel("Name");
  const top = (id) => page.locator(`label[for="${id}"]`).evaluate((label) => label.getBoundingClientRect().top - label.control.getBoundingClientRect().top);
  const resting = await top("name");
  assert.ok(resting > 0);
  assert.ok((await top("email")) < resting);
  const moving = await name.evaluate((input) => {
    input.focus();
    return input.parentElement.getAnimations({ subtree: true }).filter((animation) => animation.transitionProperty === "transform").length;
  });
  assert.equal(moving, 2, "the label and underline move together");
  await waitForTransitions(page);
  assert.ok((await top("name")) < resting);
  await name.fill("Alex");
  await name.blur();
  assert.ok((await top("name")) < resting);
  await page.locator("form").evaluate((form) => form.reset());
  await waitForTransitions(page);
  assert.equal(await top("name"), resting);
});

test("field focus rings and the theme switch follow the shared motion setting", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div class="field-shards"><input class="form-control" /></div>
    <button class="theme-toggle" aria-pressed="false"></button>
  `);
  await loadCommonStyles(page);
  const result = await page.evaluate(() => {
    document.querySelector("input").focus();
    document.querySelector("button").setAttribute("aria-pressed", "true");
    const timings = Object.fromEntries(document.getAnimations().map((animation) => [animation.transitionProperty, animation.effect.getTiming().duration]));
    document.documentElement.classList.add("no-motion");
    return { timings, running: document.getAnimations().length };
  });
  for (const property of ["border-top-color", "outline-color"]) assert.equal(result.timings[property], 250, property);
  for (const property of ["outline-offset", "transform"]) assert.equal(result.timings[property], 300, property);
  assert.equal(result.running, 0);
});

test("the shared theme restores a choice, honors a URL once and follows new fragments", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await serveCommon(page);
  await page.route("https://theme.test/jquery.js", (route) => route.fulfill({ path: path.join(__dirname, "../js/jquery.min.js") }));
  await page.route("https://theme.test/demo/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <body data-theme-surface="DEMO_THEME">
          <button data-theme-toggle>Toggle</button>
          <button data-theme-choice="dark">Dark</button>
          <main data-theme-surface></main>
          <aside data-bs-theme="light"></aside>
          <script src="/jquery.js"></script>
          <script src="https://controls.test/framework/_common.js"></script>
          <script>
            // The bundled router can replace the URL before the ready callback runs.
            history.replaceState(null, "", location.pathname + "#/");
          </script>
        </body>
      `
    })
  );
  const open = async (path) => {
    await page.goto("https://theme.test/demo/" + path);
    await page.waitForSelector("[data-theme-toggle][aria-pressed]");
  };
  const assertTheme = async (theme) => {
    assert.equal(await page.locator("body").getAttribute("data-bs-theme"), theme);
    assert.equal(await page.locator("main").getAttribute("data-bs-theme"), theme);
    assert.equal(await page.locator("[data-theme-toggle]").getAttribute("aria-pressed"), String(theme === "dark"));
    assert.equal(await page.locator("[data-theme-choice]").getAttribute("aria-pressed"), String(theme === "dark"));
    assert.equal(await page.locator("aside").getAttribute("data-bs-theme"), "light");
  };

  await open("kit.html");
  await assertTheme("dark");
  await page.locator("[data-theme-toggle]").click();
  await assertTheme("light");
  await open("dotview.html");
  await assertTheme("light");
  await open("kit.html?theme=dark");
  await assertTheme("dark");
  assert.equal(await page.evaluate(() => localStorage.getItem("bySPA:/demo:DEMO_THEME")), "dark");

  await page.locator("[data-theme-toggle]").click();
  await page.evaluate(() => {
    $("main").replaceWith("<main data-theme-surface></main>");
    byCommon.initTheme();
    byCommon.initTheme();
  });
  await assertTheme("light");
  await page.locator("[data-theme-toggle]").click();
  await assertTheme("dark");
  await page.locator("[data-theme-toggle]").click();
  await page.locator("[data-theme-choice]").click();
  await assertTheme("dark");
  await open("dotview.html?theme=invalid");
  await assertTheme("dark");
});

test("theme controls use application storage and keep working when persistence is blocked", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent("<body data-theme-surface><button data-theme-toggle>Toggle</button></body>");
  await page.evaluate(() => {
    window.byStorage = {
      getItem: (key) => (key === "APP_THEME" ? "dark" : null),
      setItem() {
        throw new Error("Storage blocked");
      }
    };
  });
  await loadCommon(page);
  await page.waitForSelector('[data-theme-toggle][aria-pressed="true"]');
  await page.locator("[data-theme-toggle]").click();
  await page.evaluate(() => byCommon.initTheme());
  assert.equal(await page.locator("body").getAttribute("data-bs-theme"), "light");
});

test("page themes fade once while the switch keeps moving until motion is explicitly disabled", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <body data-theme-surface data-bs-theme="light" class="bg-body text-body">
      <button class="theme-toggle" data-theme-toggle></button>
      <button data-theme-choice="light">Light</button>
      <input class="form-control" />
      <span class="text-body-secondary">Detail</span>
    </body>
  `);
  await loadCommonStyles(page);
  await loadCommon(page);
  await page.waitForSelector('[data-theme-toggle][aria-pressed="false"]');
  const result = await page.evaluate(async () => {
    const toggle = document.querySelector("[data-theme-toggle]");
    toggle.click();
    const fade = document.activeViewTransition;
    await fade?.ready;
    const rect = toggle.getBoundingClientRect();
    const clickable = toggle.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    const animations = document.getAnimations().map((animation) => [animation.animationName || animation.transitionProperty, animation.effect.getTiming().duration]);
    await fade?.finished;
    return { animations, clickable, theme: document.body.dataset.bsTheme };
  });
  assert.equal(result.theme, "dark");
  assert.equal(result.clickable, true);
  assert.deepEqual(result.animations.sort(), [["by-theme-fade", 250], ["transform", 300]]);
  await waitForTransitions(page);
  await page.evaluate(() => {
    const toggle = document.querySelector("[data-theme-toggle]");
    toggle.click();
    toggle.click();
  });
  await waitForTransitions(page);
  assert.equal(await page.locator("body").getAttribute("data-bs-theme"), "dark");
  await page.locator('[data-theme-choice="light"]').click();
  await waitForTransitions(page);
  assert.equal(await page.locator("body").getAttribute("data-bs-theme"), "light");
  const immediate = await page.evaluate(() => {
    document.documentElement.classList.add("no-motion");
    document.querySelector("[data-theme-toggle]").click();
    return [document.body.dataset.bsTheme, Boolean(document.activeViewTransition), document.getAnimations().length];
  });
  assert.deepEqual(immediate, ["dark", false, 0]);
});

test("theme changes share text colors while backgrounds and the switch move", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <main data-bs-theme="light" class="text-body">
      <button class="theme-toggle" aria-pressed="false"></button>
      <section class="bg-body">
        <span>Title</span>
        <span class="text-body-secondary">Detail</span>
      </section>
    </main>
  `);
  await loadCommonStyles(page);
  await loadCommon(page);
  const result = await page.evaluate(() => {
    const theme = byCommon.toggleTheme("main", { button: "button" });
    return {
      theme,
      properties: document.getAnimations().map((animation) => animation.transitionProperty),
      labels: [...document.querySelectorAll("span")].flatMap((label) => label.getAnimations()).length
    };
  });
  assert.equal(result.theme, "dark");
  assert.equal(result.labels, 0);
  assert.ok(result.properties.includes("background-color"));
  assert.ok(result.properties.includes("transform"));
  await waitForTransitions(page);
  assert.equal(await page.locator("button").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("section").evaluate((section) => getComputedStyle(section).backgroundColor), "rgb(33, 37, 41)");
});

test("sidebar corners keep the menu, title and page space on the same edge", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav id="bywr-sidebar" class="bywr-sidebar" data-position="bottom-right">
      <div class="bywr-sidebar-header">Title</div>
      <div class="bywr-sidebar-content bywr-sidebar-options"><a>First</a></div>
      <div class="bywr-sidebar-content">Footer</div>
      <button id="bywr-sidebar-toggle" class="bywr-sidebar-toggle">Menu</button>
    </nav>
    <main class="app-container"></main>
  `);
  await loadCommonStyles(page);
  await loadCommon(page);
  await page.addStyleTag({ content: ":root { --transition-duration: 0s !important; }" });
  await page.evaluate(() => bySidebar.init());
  assert.equal(await page.locator("main").getAttribute("data-sidebar-position"), "bottom-right");
  for (const width of [1024, 375]) {
    await page.setViewportSize({ width, height: 720 });
    // WebKit can apply the new CSS before updating the sidebar's media query.
    await page.evaluate(() => new Promise(requestAnimationFrame));
    for (const position of ["top-left", "top-right", "bottom-left", "bottom-right"]) {
      const [vertical, horizontal] = position.split("-");
      const result = await page.evaluate((position) => {
        bySidebar.init({ position });
        const rect = (selector) => document.querySelector(selector).getBoundingClientRect().toJSON();
        const menu = rect("nav");
        const toggle = rect("button");
        const header = rect(".bywr-sidebar-header");
        const style = getComputedStyle(document.querySelector("main"));
        const padding = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat);
        document.querySelector("button").click();
        return { menu, toggle, header, padding, open: rect("nav") };
      }, position);
      const { menu, toggle, header, padding, open } = result;
      assert.equal(menu[horizontal], horizontal === "right" ? width : 0);
      assert.equal(toggle[vertical], vertical === "bottom" ? 720 : 0);
      assert.equal(header[vertical], toggle[vertical]);
      assert.equal(horizontal === "right" ? header.left : header.right, horizontal === "right" ? toggle.right : toggle.left);
      if (width === 375) {
        assert.deepEqual(padding, vertical === "bottom" ? [0, 0, menu.height, 0] : [menu.height, 0, 0, 0]);
        assert.equal(open.height, 720);
      } else {
        assert.deepEqual(padding, horizontal === "right" ? [0, menu.width, 0, 0] : [0, 0, 0, menu.width]);
        assert.equal(open.width, toggle.width);
      }
    }
  }
  await assert.rejects(
    page.evaluate(() => bySidebar.init({ position: "unknown" })),
    /Invalid sidebar position/
  );
});

test("sidebar scrolling keeps the tint in place and floating controls follow the menu", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1024, height: 480 } });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div id="bywr-accessibility"></div>
    <nav id="bywr-sidebar" class="bywr-sidebar accordion" data-position="top-right">
      <div class="overlay"></div>
      <button id="bywr-sidebar-toggle" class="bywr-sidebar-toggle">Menu</button>
      <div class="bywr-sidebar-content" style="min-height: 60rem">Links</div>
    </nav>
  `);
  await loadCommonStyles(page);
  await loadCommon(page);
  await page.evaluate(() => {
    document.documentElement.classList.add("no-motion");
    bySidebar.init();
    const nav = document.querySelector("nav");
    nav.scrollTop = nav.scrollHeight;
  });
  await page.waitForFunction(() => document.querySelector("nav").scrollTop > 0);
  const menu = await page.locator("nav").boundingBox();
  const innerWidth = await page.locator("nav").evaluate((el) => el.clientWidth);
  assert.deepEqual(await page.locator(".overlay").boundingBox(), { ...menu, width: innerWidth });
  assert.equal(await page.locator(".overlay").evaluate((el) => el.style.height), "");
  const offset = () => page.locator("#bywr-accessibility").evaluate((el) => parseFloat(getComputedStyle(el).right));
  const blur = () => page.locator("nav").evaluate((el) => getComputedStyle(el).backdropFilter);
  const expandedBlur = await blur();
  assert.match(expandedBlur, /^blur\(/);
  assert.equal(await offset(), menu.width);
  await page.locator("#bywr-sidebar-toggle").evaluate((el) => el.click());
  assert.equal(await blur(), expandedBlur);
  assert.equal(await offset(), (await page.locator("nav").boundingBox()).width);
  await page.evaluate(() => {
    document.querySelector("nav").remove();
    bySidebar.init();
  });
  assert.equal(await offset(), 0);
});

test("responsive widths follow the viewport while the sidebar and its content move together", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav class="bywr-sidebar"></nav>
    <main class="app-container" data-bs-theme="light"><div style="width: 50vw"></div></main>
  `);
  await loadCommonStyles(page);
  await page.addStyleTag({ content: ":root { --transition-timing: ease-in; }" });
  for (const [width, dimension, padding] of [
    [800, "width", "padding-left"],
    [390, "height", "padding-top"]
  ]) {
    await page.setViewportSize({ width, height: 600 });
    assert.equal(await page.locator("main div").evaluate((box) => box.offsetWidth), width / 2);
    await waitForTransitions(page);
    const properties = await page.evaluate(() => {
      for (const element of document.querySelectorAll("nav, main")) element.classList.toggle("bywr-sidebar-expanded");
      return document
        .getAnimations()
        .filter((animation) => animation.effect.getTiming().easing === "ease-in")
        .map((animation) => animation.transitionProperty);
    });
    assert.ok(properties.includes(dimension));
    assert.ok(properties.includes(padding));
  }
});

test("nested themes retain brand colors for Bootstrap borders, badges, links and code", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <main data-bs-theme="light">
      <span class="bg-primary border border-primary">Primary</span>
      <span class="bg-secondary border border-secondary">Secondary</span>
      <span class="text-bg-primary">Badge</span>
      <span class="text-primary">Text</span>
      <code>Command</code>
      <button class="link-primary">Link</button>
    </main>
  `);
  await loadCommonStyles(page);
  const color = (selector) => page.locator(selector).evaluate((element) => getComputedStyle(element).color);
  const background = (selector) => page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor);
  const border = (selector) => page.locator(selector).evaluate((element) => getComputedStyle(element).borderTopColor);
  for (const theme of ["light", "dark"]) {
    await page.locator("main").evaluate((main, value) => {
      main.dataset.bsTheme = value;
    }, theme);
    await page.locator("button").hover();
    await waitForTransitions(page);
    assert.equal(await border(".border-primary"), await background(".bg-primary"));
    assert.equal(await border(".border-secondary"), await background(".bg-secondary"));
    assert.equal(await background(".text-bg-primary"), await background(".bg-primary"));
    assert.equal(await color("button"), await color(".text-primary"));
    assert.equal(await color("code"), await color(".text-primary"));
  }
});

test("selected text contrasts with the current primary color", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent("<p>Selected text</p>");
  await loadCommonStyles(page);
  await page.locator("p").selectText();
  const colors = await page.locator("p").evaluate((p) => {
    return ["#600", "#ffe"].map((background) => {
      p.style.setProperty("--primary-color", background);
      const style = getComputedStyle(p, "::selection");
      return [style.backgroundColor, style.color];
    });
  });
  assert.deepEqual(colors, [
    ["rgb(102, 0, 0)", "rgb(255, 255, 255)"],
    ["rgb(255, 255, 238)", "rgb(0, 0, 0)"]
  ]);
});

test("navbar dropdown fades in and stays in place when pinned", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav class="navbar navbar-expand-lg">
      <div class="navbar-nav">
        <div class="nav-item dropdown">
          <button class="nav-link dropdown-toggle" data-bs-toggle="dropdown">Log in</button>
          <div class="dropdown-menu"><a class="dropdown-item" href="#demo">School</a></div>
        </div>
      </div>
    </nav>
  `);
  await loadCommonStyles(page);
  for (const file of ["popper", "bootstrap"]) await page.addScriptTag({ path: path.join(__dirname, "../js", file + ".min.js") });
  const toggle = page.locator("button");
  const menu = page.locator(".dropdown-menu");
  await menu.evaluate((el) => {
    el.addEventListener("transitionrun", (event) => {
      if (event.target === el && event.propertyName === "opacity") el.dataset.fade = "yes";
    });
  });
  await toggle.hover();
  await waitForTransitions(page);
  const preview = await menu.boundingBox();
  assert.ok(preview);
  assert.equal(await menu.getAttribute("data-fade"), "yes");
  await toggle.click();
  await page.mouse.move(500, 400);
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert.deepEqual(await menu.boundingBox(), preview);
  await toggle.press("Escape");
  await waitForTransitions(page);
  assert.equal(await menu.isVisible(), false);
  await page.evaluate(() => document.documentElement.classList.add("no-motion"));
  await toggle.press("Enter");
  assert.deepEqual(await menu.boundingBox(), preview);
  assert.equal(await menu.evaluate((el) => el.getAnimations().length), 0);
});

test("both Swiper edges stay clickable beside collapsed accessibility controls", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div class="swiper" style="height: 60vh">
      <div class="swiper-wrapper">
        <div class="swiper-slide">First</div>
        <div class="swiper-slide">Second</div>
      </div>
      <a class="swiper-button-next" href="#next"></a>
      <a class="swiper-button-prev" href="#previous"></a>
    </div>
    <div id="bywr-accessibility" class="bottom-0 flex-column-reverse">
      <a href="#tools">Tools</a>
      <div id="bywr-accessibility-buttons" class="hide" inert></div>
    </div>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../css/swiper.min.css") });
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "swiper"]);
  const slider = page.locator(".swiper");
  await slider.evaluate((el) => {
    document.documentElement.lang = "es-CO";
    new Swiper(el, { rewind: true, a11y: { prevSlideMessage: "Atrás" }, navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" } });
  });
  assert.equal(await slider.locator(".swiper-button-next").getAttribute("aria-label"), "Diapositiva siguiente");
  assert.equal(await slider.locator(".swiper-button-prev").getAttribute("aria-label"), "Atrás");
  assert.equal(await slider.locator(".swiper-slide").first().getAttribute("aria-label"), "1 de 2");
  const box = await slider.boundingBox();
  const y = box.y + box.height / 2;
  for (const [edge, index] of [
    ["next", 1],
    ["prev", 0]
  ]) {
    const x = box.x + (edge === "next" ? box.width - 1 : 1);
    await page.mouse.move(x, y);
    assert.ok(await page.locator(".swiper-button-" + edge).evaluate((el) => el.matches(":hover")));
    await page.mouse.click(x, y);
    assert.equal(await slider.evaluate((el) => el.swiper.activeIndex), index);
    await waitForTransitions(page);
  }
});

test("buttons wrap long labels and keep their icons aligned with the text", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div style="width: 10rem">
      <a href="#docs" class="btn btn-secondary d-flex">
        <span class="fas fa-download" style="width: 1rem">↓</span>
        Ver nuestra documentación
      </a>
      <button class="btn btn-primary w-100 text-break">UnaPalabraMuyLargaSinEspacios</button>
      <a href="#home">Home page</a>
      <a href="#word">UnaPalabraMuyLargaSinEspacios</a>
      <button class="btn btn-outline-primary text-nowrap">
        <i class="text-danger">+</i>
        Stay together
      </button>
    </div>
  `);
  await loadCommonStyles(page);
  for (const control of await page.locator(".btn:not(.text-nowrap)").all()) {
    const [fits, height, line] = await control.evaluate((el) => [el.scrollWidth <= el.clientWidth, el.clientHeight, parseFloat(getComputedStyle(el).lineHeight)]);
    assert.ok(fits && height >= 2 * line);
    assert.equal(line, 20);
  }
  const link = page.locator("a.btn");
  await link.hover();
  const [width, icon, text] = await link.evaluate(async (el) => {
    await new Promise(requestAnimationFrame);
    return [el.firstElementChild.offsetWidth, getComputedStyle(el.firstElementChild).color, getComputedStyle(el).color];
  });
  assert.equal(width, 16);
  assert.equal(icon, text);
  const outline = page.locator(".btn-outline-primary");
  const matches = () => outline.evaluate((el) => getComputedStyle(el.firstElementChild).color === getComputedStyle(el).color);
  assert.ok(await matches());
  await outline.hover();
  await waitForTransitions(page);
  assert.ok(await matches());
  assert.deepEqual(await page.locator("a:not(.btn)").evaluateAll((links) => links.map((link) => link.getClientRects().length)), [1, 1]);
  assert.equal(await outline.evaluate((el) => getComputedStyle(el).whiteSpace), "nowrap");
});

test("sidebar labels grow between their icons when accessibility spacing increases", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav class="bywr-sidebar bywr-sidebar-expanded bywr-accordion">
      <div class="bywr-sidebar-options">
        <a class="bywr-sidebar-option" href="#home"><i>+</i><span>Home</span><i class="ms-auto">&gt;</i></a>
        <a class="bywr-sidebar-option active" href="#video"><i>+</i><span>Subtitled video demo</span><i class="ms-auto">&gt;</i></a>
      </div>
    </nav>
  `);
  await page.route("https://submenu.test/css/webfonts/open_dyslexic.woff2", (route) =>
    route.fulfill({ path: path.join(__dirname, "../css/webfonts/open_dyslexic.woff2"), contentType: "font/woff2", headers: { "Access-Control-Allow-Origin": "*" } })
  );
  await loadCommonStyles(page);
  const rows = page.locator(".bywr-sidebar-option");
  const heights = () => rows.evaluateAll((links) => links.map((link) => link.offsetHeight));
  const [home, video] = await heights();
  assert.equal(video, home);
  await page.evaluate(async () => {
    document.body.classList.add("dyslexia", "word-spacing");
    await document.fonts.load('1rem "Open Dyslexic"');
  });
  for (const width of [1024, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const [short, wrapped] = await heights();
    assert.ok(wrapped > short);
    assert.ok(
      await rows.last().evaluate((link) => {
        const [icon, label, arrow] = Array.from(link.children, (child) => child.getBoundingClientRect());
        return link.scrollWidth <= link.clientWidth && icon.right <= label.left && label.right <= arrow.left && label.height <= link.clientHeight;
      })
    );
  }
});

test("text wraps inside narrow controls and paragraphs keep a separate gap", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <main style="width: 9rem">
      <p><a href="#docs">Read the project documentation</a></p>
      <p>Next paragraph</p>
      <a class="dropdown-item" href="#video">Subtitled video demo with translated captions</a>
      <span class="badge">Unread account notifications</span>
      <span class="input-group-text">Long description for a field</span>
      <span class="select2-container select2-container--default w-100">
        <span class="select2-selection select2-selection--single"><span class="select2-selection__rendered">Long selected option</span></span>
        <span class="select2-selection select2-selection--multiple"><span class="select2-selection__choice">Long selected option</span></span>
      </span>
    </main>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../css/select2.min.css") });
  await loadCommonStyles(page);
  const labels = page.locator("p:first-child, .dropdown-item, .badge, .input-group-text, .select2-selection__rendered, .select2-selection__choice");
  for (const label of await labels.all()) {
    assert.ok(await label.evaluate((el) => el.scrollWidth <= el.clientWidth && el.clientHeight >= 2 * parseFloat(getComputedStyle(el).lineHeight)), await label.textContent());
  }
  const [first, second] = await page.locator("p").evaluateAll((items) => items.map((item) => item.getBoundingClientRect()));
  assert.ok(second.top > first.bottom);
  assert.ok(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth));
});

test("outline buttons fade one background behind the icon and label on hover and exit", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div class="p-4 text-white">
      <a class="btn btn-outline-light" href="#docs"><i>+</i> <span>Read the docs</span></a>
    </div>
    <div class="p-4 text-dark">
      <button class="btn btn-outline-dark"><i>+</i> <span>More</span></button>
    </div>
  `);
  await loadCommonStyles(page);
  for (const control of await page.locator(".btn").all()) {
    for (const hover of [true, false]) {
      if (hover) await control.hover();
      else await page.mouse.move(0, 0);
      const state = await control.evaluate((button) => {
        const animations = button.getAnimations({ subtree: true });
        for (const animation of animations) animation.currentTime = animation.effect.getTiming().duration / 2;
        const color = getComputedStyle(button).color;
        const fills = animations.filter((animation) => animation.transitionProperty === "background-color");
        const matches = [...button.children].every((child) => getComputedStyle(child).color === color);
        return { fills: fills.map((fill) => fill.effect.getTiming().duration), matches };
      });
      assert.deepEqual(state, { fills: [250], matches: true });
      await waitForTransitions(page);
    }
  }
});

test("solid backgrounds follow the palette and respect explicit text colors", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div class="bg-primary">
      <span>Label</span>
      <a href="#sample">Link</a>
      <code>Code</code>
      <span class="text-white">Override</span>
    </div>
    <button class="btn btn-primary">Button</button>
    <div class="pagination">
      <div class="page-item active"><button class="page-link">1</button></div>
    </div>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../css/shards.css") });
  await loadCommonStyles(page);
  await page.locator("a").hover();
  const colors = await page.evaluate(() => {
    const root = document.documentElement;
    root.classList.add("no-motion");
    return ["#600", "#ffe"].map((background) => {
      root.style.setProperty("--primary-color", background);
      return [...document.querySelectorAll(".bg-primary > *, button")].map((item) => getComputedStyle(item).color);
    });
  });
  const WHITE = "rgb(255, 255, 255)";
  const BLACK = "rgb(0, 0, 0)";
  const OVERRIDE = "rgb(238, 238, 238)";
  assert.deepEqual(colors[0], [WHITE, WHITE, WHITE, OVERRIDE, WHITE, WHITE]);
  assert.deepEqual(colors[1], [BLACK, BLACK, BLACK, OVERRIDE, BLACK, BLACK]);
});

test("accessibility scales the configured root size and restores the host's styles", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await loadCommonStyles(page);
  await loadCommon(page);

  for (const base of [16, 20, 24]) {
    if (base === 20) await page.addStyleTag({ content: "html { font-size: 20px; }" });
    if (base === 24) await page.evaluate(() => (document.documentElement.style.fontSize = "24px"));
    const sizes = await page.evaluate(() => {
      const root = document.documentElement;
      const size = () => [parseFloat(getComputedStyle(root).fontSize), byCommon.fontSize];
      const initial = size();
      byCommon.accessibilityText("plus");
      const larger = size();
      byCommon.accessibilityText("minus");
      byCommon.accessibilityText("minus");
      const smaller = size();
      byCommon.accessibilityText();
      return { initial, larger, smaller, reset: size(), inline: root.style.fontSize };
    });
    assert.deepEqual(sizes, {
      initial: [base, 1],
      larger: [base * 1.125, 1.125],
      smaller: [base * 0.875, 0.875],
      reset: [base, 1],
      inline: base === 24 ? "24px" : ""
    });
  }
});

test("no-motion overrides component styles with either stylesheet alone or both together", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<div id="panel"></div>');
  await page.addScriptTag({ path: path.join(__dirname, "../_accessibility.js") });
  await page.addStyleTag({
    content: `
      @keyframes pulse { to { opacity: 0.5; } }
      #panel {
        animation: pulse 0.3s infinite !important;
        transition: transform 0.3s 0.1s !important;
        scroll-behavior: smooth !important;
      }
    `
  });
  const motion = () =>
    page.locator("#panel").evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.animationName, style.animationDuration, style.transitionProperty, style.transitionDuration, style.transitionDelay, style.scrollBehavior];
    });
  const accessibility = await page.addStyleTag({ path: path.join(__dirname, "../_accessibility.css") });
  const enabled = ["pulse", "0.3s", "transform", "0.3s", "0.1s", "smooth"];
  const disabled = ["none", "0s", "none", "0s", "0s", "auto"];
  assert.deepEqual(await motion(), enabled);
  await page.evaluate(() => byAccessibility.motion());
  assert.deepEqual(await motion(), disabled);
  await page.addStyleTag({ path: path.join(__dirname, "../_transitions.css") });
  assert.deepEqual(await motion(), disabled);
  await accessibility.evaluate((sheet) => sheet.remove());
  assert.deepEqual(await motion(), disabled);
  await page.evaluate(() => byAccessibility.motion());
  assert.deepEqual(await motion(), enabled);
});

test("standalone accessibility preserves the open toolbar across languages and corners", async (t) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
  t.after(() => page.close());
  await page.setContent('<html lang="es-CO"><body><aside id="tools"></aside></body></html>');
  await page.addStyleTag({ path: path.join(__dirname, "../_accessibility.css") });
  await page.addScriptTag({ path: path.join(__dirname, "../_accessibility.js") });
  await page.evaluate(() => byAccessibility.init({ target: "#tools" }));
  const panel = page.locator("#tools #bywr-accessibility");
  const toggle = panel.locator("#accessibility-toggle");
  const links = panel.locator("#bywr-accessibility-buttons a");
  assert.equal(await toggle.getAttribute("aria-label"), "Abrir herramientas de accesibilidad");
  await toggle.press("Space");
  assert.equal(await links.count(), 13);
  const languages = await page.evaluate(() => {
    const panel = document.getElementById("bywr-accessibility");
    return ["en", "es", "pt", "fr", "de", "it", "ja", "zh"].map((lang) => {
      byAccessibility.setLanguage(lang);
      const controls = [...panel.querySelectorAll("a")];
      return controls.every((el) => el.title && el.title === byAccessibility.locales[lang][el.dataset.accessibility] && el.title === el.getAttribute("aria-label")) && panel.lang;
    });
  });
  assert.deepEqual(languages, ["en", "es", "pt", "fr", "de", "it", "ja", "zh"]);
  await page.evaluate(() => (document.documentElement.lang = "pt-BR"));
  assert.equal(await panel.getAttribute("lang"), "zh");
  await page.evaluate(() => byAccessibility.setLanguage("auto"));
  assert.equal(await panel.getAttribute("lang"), "pt");
  await page.evaluate(() => (document.documentElement.lang = "xx"));
  await page.waitForSelector('#bywr-accessibility[lang="en"]');
  await page.evaluate(() => {
    byAccessibility.locales.nl = { open_panel: "Toegankelijkheid" };
    byAccessibility.setLanguage("nl");
  });
  assert.equal(await toggle.getAttribute("aria-label"), "Toegankelijkheid");
  assert.equal(await links.first().getAttribute("aria-label"), "Increase text size");

  for (const position of ["top-right", "top-left", "bottom-left", "bottom-right"]) {
    await page.evaluate((position) => byAccessibility.init({ position, offset: { x: 0.75, y: "1rem" } }), position);
    const button = await toggle.boundingBox();
    const first = await links.first().boundingBox();
    const last = await links.last().boundingBox();
    assert.equal(button.x, position.endsWith("left") ? 12 : 900 - 12 - button.width);
    assert.equal(button.y, position.startsWith("top") ? 16 : 620 - 16 - button.height);
    assert.ok(position.startsWith("top") ? first.y > button.y : first.y < button.y);
    assert.ok(first.y < last.y);
  }
  await links.first().press("Enter");
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), "18px");
  await page.evaluate(() => (document.documentElement.style.fontSize = "1.5rem"));
  await links.nth(2).press("Enter");
  assert.equal(await page.evaluate(() => byAccessibility.fontSize), 1.375);
  await links.nth(1).press("Enter");
  assert.equal(await page.evaluate(() => byAccessibility.fontSize), 1);
  await links.nth(8).press("Enter");
  await links.nth(9).press("Enter");
  assert.equal(await links.nth(8).getAttribute("aria-pressed"), "false");
  assert.equal(await links.nth(9).getAttribute("aria-pressed"), "true");
  await links.nth(9).press("Escape");
  assert.ok(await toggle.evaluate((el) => el === document.activeElement));
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
});

test("standalone sidebar owns its selectors and exposes links when Bootstrap Collapse is absent", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1080, height: 720 } });
  t.after(() => page.close());
  await page.route("https://sidebar.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: /* HTML */ `
        <nav id="menu" class="bywr-sidebar bywr-accordion">
          <button id="pin" class="bywr-sidebar-toggle">Menu</button>
          <div class="bywr-sidebar-header">Site</div>
          <div class="bywr-sidebar-content bywr-sidebar-options">
            <a class="bywr-sidebar-option" href="/home">Home</a>
            <a class="bywr-sidebar-option" href="#contact">Contact</a>
            <button data-bs-toggle="collapse" data-bs-target="#more" data-by-submenu="flyout" aria-controls="more" aria-expanded="false">More</button>
            <div id="more" class="collapse"><a href="/next">Next</a></div>
          </div>
          <div id="rail" class="bywr-sidebar-hidden"></div>
        </nav>
        <main id="contact" class="app-container"></main>
      `
    })
  );
  await page.goto("https://sidebar.test/home");
  for (const file of ["css/bootstrap.min.css", "_sidebar.css"]) await page.addStyleTag({ path: path.join(__dirname, "..", file) });
  await page.addScriptTag({ path: path.join(__dirname, "../js/jquery.min.js") });
  await page.evaluate(() => {
    window.bySidebar = { SIDEBAR_ID: "#menu", SIDEBAR_TOGGLE_ID: "#pin", SIDEBAR_HIDDEN_ID: "#rail", APP_CONTAINER_SELECTOR: "#contact" };
  });
  for (let i = 0; i < 2; i++) {
    await page.addScriptTag({ path: path.join(__dirname, "../_sidebar.js") });
    await page.evaluate(() => bySidebar.init());
  }
  const current = page.locator(".active[aria-current]");
  assert.equal(await current.textContent(), "Home");
  await page.getByText("Contact").click();
  await page.waitForSelector('[href="#contact"].active');
  assert.equal(await current.textContent(), "Contact");
  const more = page.getByRole("button", { name: "More" });
  assert.ok(await more.isDisabled());
  assert.ok(await page.getByRole("link", { name: "Next" }).isVisible());

  await page.addScriptTag({ path: path.join(__dirname, "../js/bootstrap.min.js") });
  await page.evaluate(() => bySidebar.init());
  assert.equal(await more.getAttribute("aria-expanded"), "false");
  await more.click();
  await page.locator("#more.collapse.show").waitFor();
  await more.click();
  await page.locator("#more").waitFor({ state: "hidden" });
  assert.ok(await page.locator("#contact").evaluate((el) => el.classList.contains("bywr-sidebar-expanded")));
  await page.getByText("Contact").press("Escape");
  assert.equal(await page.locator("#pin").getAttribute("aria-expanded"), "false");
  assert.ok(await page.locator(".bywr-sidebar-content").evaluate((el) => el.inert));
  assert.match(await page.evaluate(() => document.cookie), /SidebarExpand=off/);
});

test("accessibility tools work over the loader before the first fragment initializes", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<div id="spa-loader">Loading</div><div id="bywr-accessibility"></div>');
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "popper", "bootstrap"]);
  const toggle = page.locator("#accessibility-toggle");
  await toggle.click();
  await page.locator('[data-accessibility="increase_text"]').click();
  assert.ok(await page.evaluate(() => byAccessibility.fontSize > 1));
  assert.ok(await page.locator("#spa-loader").isVisible());
  await page.evaluate(() => byCommon.init());
  await toggle.press("Escape");
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
});

test("shared menu and accessibility controls track visibility and return focus on Escape", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav id="bywr-sidebar">
      <div class="bywr-sidebar-content" id="links">
        <a href="#">Home</a>
        <button disabled>Unavailable</button>
        <button data-theme-choice="dark">Dark</button>
      </div>
      <button id="bywr-sidebar-toggle" aria-controls="links">Menu</button>
    </nav>
    <a href="#outside">Behind the menu</a>
    <div id="bywr-accessibility"></div>
  `);
  await loadCommon(page, ["jquery", "bootstrap"]);
  await page.evaluate(() => {
    window.get_cookie = () => "off";
    window.set_cookie = () => {};
    window.byStorage = { getItem: () => null };
    byCommon.init();
    byCommon.init();
  });
  await page.waitForSelector('#bywr-sidebar-toggle[aria-expanded="false"]');
  const tools = page.locator("#accessibility-toggle");
  assert.ok(await tools.getAttribute("title"), "native tooltip without Popper");
  assert.equal(await tools.evaluate((element) => bootstrap.Tooltip.getInstance(element)), null);
  const dark = page.locator("[data-theme-choice]");
  assert.equal(await dark.getAttribute("aria-pressed"), "false");
  await page.evaluate(() => byCommon.toggleTheme(document.documentElement, { theme: "dark" }));
  assert.equal(await dark.getAttribute("aria-pressed"), "true");
  const menu = page.locator("#bywr-sidebar-toggle");
  await menu.press("Enter");
  for (const stop of ["#links a", "[data-theme-choice]", "#accessibility-toggle", "#bywr-sidebar-toggle"]) {
    await page.keyboard.press("Tab");
    assert.ok(await page.locator(stop).evaluate((el) => el === document.activeElement), stop);
  }
  await page.keyboard.press("Shift+Tab");
  assert.ok(await tools.evaluate((el) => el === document.activeElement));
  // A resize can leave focus on the page that the menu now covers.
  await page.locator('a[href="#outside"]').focus();
  await page.keyboard.press("Tab");
  assert.ok(await menu.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Escape");
  assert.ok(await menu.evaluate((el) => el === document.activeElement));
  for (const id of ["bywr-sidebar-toggle", "accessibility-toggle"]) {
    const toggle = page.locator("#" + id);
    const controls = page.locator("#" + (await toggle.getAttribute("aria-controls")));
    assert.ok(await controls.evaluate((el) => el.inert));
    await toggle.press("Space");
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal(await controls.evaluate((el) => el.inert), false);
    await controls.locator("a").first().press("Escape");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.ok(await controls.evaluate((el) => el.inert));
    assert.ok(await toggle.evaluate((el) => el === document.activeElement));
  }
});

test("sidebar and accessibility tooltips stay beside the controls when they change corners", async (t) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav id="bywr-sidebar" class="bywr-sidebar">
      <div class="bywr-sidebar-header">Title</div>
      <a href="#home" class="bywr-sidebar-option" title="Open home">Home</a>
      <button id="bywr-sidebar-toggle" class="bywr-sidebar-toggle" data-bs-toggle="tooltip">Menu</button>
    </nav>
  `);
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "popper", "bootstrap"]);
  await page.evaluate(() => {
    document.documentElement.classList.add("no-motion");
    bySidebar.init();
    byCommon.initBootstrap({ tooltipsOnly: true });
    // Leave enough space above the buttons for Bootstrap's default placement to fit.
    byAccessibility.init({ lang: "es", offset: 8 });
    byAccessibility.toggle();
  });
  const tip = page.locator(".tooltip.show");
  for (const position of ["top-right", "top-left", "bottom-right", "bottom-left"]) {
    await page.evaluate((position) => {
      bySidebar.init({ position });
      byAccessibility.init({ position });
    }, position);
    for (const selector of ["#accessibility-toggle", '[data-accessibility="toggle_motion"]', "#bywr-sidebar-toggle", ".bywr-sidebar-option"]) {
      const button = page.locator(selector);
      await button.focus();
      const control = await button.boundingBox();
      const bubble = await tip.boundingBox();
      if (selector === "#accessibility-toggle") {
        assert.ok(bubble.width > 200, "Spanish label can grow past Bootstrap's default width");
        const colors = await tip.locator(".tooltip-inner").evaluate((label) => {
          const style = getComputedStyle(label);
          return [style.color, style.backgroundColor];
        });
        assert.deepEqual(colors, ["rgb(255, 255, 255)", "rgb(0, 0, 0)"]);
      }
      assert.ok(position.endsWith("-left") ? bubble.x > control.x + control.width : bubble.x + bubble.width < control.x, position);
      assert.ok(bubble.y < control.y + control.height && bubble.y + bubble.height > control.y, position);
      await button.blur();
      await tip.waitFor({ state: "detached" });
    }
  }
  // A full-width left sidebar has its toggle on the right.
  await page.setViewportSize({ width: 375, height: 620 });
  await page.locator("#bywr-sidebar-toggle").focus();
  assert.equal(await tip.getAttribute("data-popper-placement"), "left");
  await page.locator("#bywr-sidebar-toggle").blur();
  await tip.waitFor({ state: "detached" });
  await page.locator(".bywr-sidebar-option").focus();
  const rowTip = await tip.boundingBox();
  // Popper rounds the position to the nearest display pixel, while the text width can be fractional.
  assert.ok(rowTip.x >= 0 && Math.round(rowTip.x + rowTip.width) <= 375);
  await page.locator(".bywr-sidebar-option").blur();
  await tip.waitFor({ state: "detached" });

  // On a phone the same Spanish label must wrap between the button and the viewport edge.
  const toggle = page.locator("#accessibility-toggle");
  await toggle.focus();
  const button = await toggle.boundingBox();
  const label = await tip.boundingBox();
  assert.ok(label.x > button.x + button.width && Math.round(label.x + label.width) <= 375);
});

test("accessibility labels and Bootstrap tooltips follow the host language", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div id="bywr-accessibility">
      <button data-i18n-label="zoom" data-bs-toggle="tooltip" data-bs-title="Zoom" aria-label="Zoom">+</button>
      <button data-i18n-label="reset" aria-label="Reset">=</button>
    </div>
  `);
  await loadCommon(page, ["jquery", "popper", "bootstrap"]);
  await page.evaluate(() => byCommon.initBootstrap({ tooltipsOnly: true }));
  for (const [lang, text] of Object.entries({ es: "Aumentar tamaño de texto", en: "Increase text size" })) {
    await page.evaluate(({ lang, zoom }) => document.dispatchEvent(new CustomEvent("byCommon:language", { detail: { lang, strings: { zoom } } })), { lang, zoom: text });
    assert.equal(await page.locator("#bywr-accessibility").getAttribute("lang"), lang);
    const control = page.getByRole("button", { name: text });
    await control.hover();
    assert.equal(await page.locator(".tooltip-inner").textContent(), text);
    await page.mouse.move(200, 200);
  }
  assert.equal(await page.getByRole("button", { name: "Reset" }).count(), 1);
});

test("shared panels slide, reverse and resize their parent without leaving temporary styles", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent('<section id="container"><div id="first" hidden>First</div><div id="second" hidden>Second</div></section>');
  await loadCommonStyles(page);
  await loadCommon(page);
  const result = await page.evaluate(async () => {
    const parent = document.getElementById("container");
    const first = document.getElementById("first");
    const second = document.getElementById("second");
    const options = { resize: "#container" };
    const open = byCommon.setVisibility([[first, true], [$(second), true]], options);
    const motions = first.getAnimations();
    const resize = parent.getAnimations().map((motion) => motion.transitionProperty);
    for (const motion of motions) motion.currentTime = 150;
    const before = Number(getComputedStyle(first).opacity);
    const close = byCommon.setVisibility([[first, false]], options);
    const after = Number(getComputedStyle(first).opacity);
    const exiting = first.inert && !first.hidden;
    const done = await Promise.all([open, close]);
    await Promise.allSettled(parent.getAnimations().map((motion) => motion.finished));
    return {
      properties: motions.map((motion) => motion.transitionProperty).sort(),
      resize,
      before,
      after,
      exiting,
      done,
      final: [first.hidden, first.inert, second.hidden, second.inert, first.style.blockSize, parent.style.height]
    };
  });
  assert.deepEqual(result.properties, ["opacity", "translate"]);
  assert.deepEqual(result.resize, ["height"]);
  assert.ok(Math.abs(result.before - 0.5) < 0.01);
  assert.ok(Math.abs(result.after - result.before) < 0.01);
  assert.ok(result.exiting);
  assert.deepEqual(result.done, [false, true]);
  assert.deepEqual(result.final, [true, true, false, false, "", ""]);
});

test("Select2 arrows turn with the optional menu slide and respect explicit no-motion on the body and root", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent('<select id="tools"><option>One</option><option>Two</option></select>');
  await page.addStyleTag({ path: path.join(__dirname, "../css/select2.min.css") });
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "select2.full"]);
  const states = await page.evaluate(async () => {
    const field = $("#tools").select2();
    const widget = field.data("select2");
    const menu = widget.dropdown.$dropdown[0];
    const arrow = widget.$selection.find(".select2-selection__arrow b")[0];
    const menus = [];
    const arrows = [];
    for (const mode of ["plain", "slide", "body", "accessibility"]) {
      if (mode === "slide") byCommon.initSelect2Motion(field);
      document.body.classList.toggle("no-motion", mode === "body");
      if (mode === "accessibility") byAccessibility.motion();
      // Let Select2 finish the previous close before reopening under the new settings.
      await new Promise(requestAnimationFrame);
      for (const action of ["open", "close"]) {
        field.select2(action);
        const motions = menu.getAnimations().filter((motion) => motion.transitionProperty === "opacity" || motion.transitionProperty === "translate");
        const flips = arrow.getAnimations();
        menus.push(motions.map((motion) => motion.transitionProperty).sort());
        arrows.push([widget.$selection.attr("aria-expanded"), ...flips.map((motion) => motion.transitionProperty)]);
        await Promise.all([...motions, ...flips].map((motion) => motion.finished));
      }
    }
    return { menus, arrows };
  });
  const slide = ["opacity", "translate"];
  const flip = [["true", "transform"], ["false", "transform"]];
  const still = [["true"], ["false"]];
  assert.deepEqual(states.menus, [[], [], slide, slide, [], [], [], []]);
  assert.deepEqual(states.arrows, [...flip, ...flip, ...still, ...still]);
  await page.locator(".select2-dropdown").waitFor({ state: "detached" });
});

test("the modal and its backdrop fade together on open and close", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent('<div class="modal fade" tabindex="-1"><div class="modal-dialog"><div class="modal-content">Help</div></div></div>');
  await loadCommonStyles(page);
  await page.addScriptTag({ path: path.join(__dirname, "../js/bootstrap.min.js") });
  const phases = await page.evaluate(async () => {
    const element = document.querySelector(".modal");
    const modal = new bootstrap.Modal(element);
    const fades = [];
    document.addEventListener("transitionrun", (event) => {
      if (event.propertyName === "opacity" && event.target.matches(".modal-backdrop")) {
        fades.push([element.classList.contains("show"), element.getAnimations().some((motion) => motion.transitionProperty === "opacity")]);
      }
    });
    for (const disabled of [false, true]) {
      document.documentElement.classList.toggle("no-motion", disabled);
      const shown = new Promise((resolve) => element.addEventListener("shown.bs.modal", resolve, { once: true }));
      modal.show();
      await shown;
      const hidden = new Promise((resolve) => element.addEventListener("hidden.bs.modal", resolve, { once: true }));
      modal.hide();
      await hidden;
    }
    return fades;
  });
  assert.deepEqual(phases, [[true, true], [false, true]]);
});

test("kit accordions animate from zero when switching and back to zero on close", async (t) => {
  const page = await loadKit(t);
  const panel = page.locator("#kit-answer-two");
  await panel.evaluate((el) => (el.dataset.bsTheme = "light"));
  for (const opening of [true, false]) {
    const heights = await panel.evaluate(async (el) => {
      const collapse = bootstrap.Collapse.getOrCreateInstance(el, { toggle: false });
      const before = el.offsetHeight;
      collapse.toggle();
      const start = el.offsetHeight;
      const motion = el.getAnimations().find((animation) => animation.transitionProperty === "height");
      motion.currentTime = motion.effect.getTiming().duration / 2;
      const middle = el.offsetHeight;
      await motion.finished;
      return [before, start, middle, el.offsetHeight];
    });
    const [before, start, middle, end] = heights;
    assert.equal(start, before);
    assert.equal(opening ? start : end, 0);
    assert.ok(middle > 0 && middle < Math.max(start, end));
    await page.waitForFunction(() => !document.querySelector("#kit-accordion .collapsing"));
  }
});

test("accordion arrows follow the label in both states and cards stay flat", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <div class="card accordion bywr-accordion" style="color: teal">
      <div class="accordion-item"><button class="accordion-button collapsed">Language</button></div>
    </div>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../css/shards.css") });
  await loadCommonStyles(page);
  assert.equal(await page.locator(".card").evaluate((card) => getComputedStyle(card).boxShadow), "none");
  for (const collapsed of [true, false]) {
    const arrow = await page.locator("button").evaluate((button, state) => {
      button.classList.toggle("collapsed", state);
      const icon = getComputedStyle(button, "::after");
      return [getComputedStyle(button).color, icon.backgroundColor, icon.filter];
    }, collapsed);
    assert.deepEqual(arrow, ["rgb(0, 128, 128)", "rgb(0, 128, 128)", "none"]);
  }
});

test("sidebar borders identify the current page and hover keeps link and icon colors", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav class="bywr-sidebar bywr-sidebar-expanded bywr-accordion text-white">
      <div class="bywr-sidebar-options">
        <a class="bywr-sidebar-option active" href="#home">
          <i>+</i>
          Home
        </a>
        <a class="bywr-sidebar-option" href="#kit">
          <i>+</i>
          <span>UI Kit</span>
        </a>
      </div>
    </nav>
    <main style="margin-left: 22rem">
      <a href="#custom" style="color: teal">
        <i style="color: coral">+</i>
        Custom
      </a>
      <a href="#light" class="link-light text-decoration-underline">Light</a>
      <a href="#primary" class="text-primary link">Primary</a>
      <a href="#white" class="text-white">White</a>
      <a href="#kit" class="link-body-emphasis text-decoration-none">Kit</a>
      <a href="#language" class="dropdown-item text-light-shadow"><span>English</span></a>
      <div class="bg-links text-dark-shadow">
        <a href="#school" class="shadow">
          <i>+</i>
          School
        </a>
      </div>
    </main>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../css/shards.css") });
  await loadCommonStyles(page);
  const current = page.locator(".active");
  const option = page.locator("nav a:not(.active)");
  const colors = (link) => link.evaluate((a) => [a, ...a.children].map((el) => getComputedStyle(el).color));
  for (const link of await page.locator("a").all()) {
    const before = await colors(link);
    await link.hover();
    await waitForTransitions(page);
    assert.deepEqual(await colors(link), before, await link.innerText());
    const decoration = await link.evaluate((a) => getComputedStyle(a).textDecorationLine);
    assert.equal(decoration, (await link.getAttribute("class"))?.includes("text-decoration-none") ? "none" : "underline");
  }
  for (const filled of await page.locator(".dropdown-item, .bg-links a").all()) {
    await filled.hover();
    await waitForTransitions(page);
    const shadows = await filled.evaluate((a) => [getComputedStyle(a).boxShadow, getComputedStyle(a).textShadow, getComputedStyle(a.firstElementChild).textShadow]);
    assert.deepEqual(shadows, ["none", "none", "none"]);
    await option.hover();
    assert.notEqual(await filled.evaluate((a) => getComputedStyle(a).textShadow), "none");
  }
  await waitForTransitions(page);
  const markerWidth = (link) =>
    link.evaluate((el) => {
      const marker = getComputedStyle(el, "::before");
      return Number((parseFloat(marker.borderLeftWidth) * new DOMMatrixReadOnly(marker.transform).a).toFixed(2));
    });
  assert.equal(await markerWidth(option), 3.96);
  const icon = option.locator("i");
  const box = await icon.boundingBox();
  await current.hover();
  await waitForTransitions(page);
  assert.equal(await markerWidth(current), 12);
  assert.equal((await current.locator("i").boundingBox()).x - box.x, 12);
  assert.equal(await current.evaluate((a) => getComputedStyle(a, "::before").borderWidth), "2px 0px 2px 12px");
  assert.equal(await markerWidth(option), 0);
  assert.deepEqual(await icon.boundingBox(), box);
});

test("sidebar option rows share space and a flyout stays above the row through navigation", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav id="spa-nav">
      <div id="bywr-sidebar" class="bywr-sidebar bywr-accordion text-white">
        <div id="settings" class="bywr-sidebar-content">
          <button id="languages" data-by-submenu="flyout" data-bs-toggle="collapse" data-bs-target="#options" aria-controls="options">Languages</button>
          <div id="options" class="collapse">
            <div class="d-flex flex-row">
              <a href="#es" class="bywr-sidebar-option" data-sidebar-language="es">ES</a>
              <a href="#en" class="bywr-sidebar-option">English</a>
            </div>
          </div>
          <div class="d-flex">
            <button class="bywr-sidebar-option active">Light</button>
            <button class="bywr-sidebar-option">Dark</button>
            <button class="bywr-sidebar-option">Automatic contrast</button>
          </div>
        </div>
        <button id="bywr-sidebar-toggle" class="bywr-sidebar-toggle">Menu</button>
      </div>
    </nav>
  `);
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "popper", "bootstrap"]);
  await page.evaluate(() => {
    bySidebar.init();
    byCommon.initBootstrap({ tooltipsOnly: true });
  });
  await waitForTransitions(page);
  const trigger = page.locator("#languages");
  const panel = page.locator("#options");
  await trigger.click();
  await page.locator("#options.show:popover-open").waitFor();
  for (const row of await page.locator(".d-flex").all()) {
    const equal = await row.evaluate((element) => {
      const width = element.clientWidth / element.childElementCount;
      return [...element.children].every((item) => Math.abs(item.getBoundingClientRect().width - width) < 1 && item.scrollWidth <= item.clientWidth);
    });
    assert.ok(equal);
  }
  await page.locator('a[href="#es"]').hover();
  const tip = page.locator(".tooltip.show .tooltip-inner");
  assert.equal(await tip.textContent(), "Español");
  assert.ok(await tip.evaluate((label) => {
    const box = label.getBoundingClientRect();
    label.style.pointerEvents = "auto";
    return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === label;
  }));
  await page.mouse.move(800, 300);
  const anchored = await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("bySPA:before-unload"));
    document.querySelector("#spa-nav").classList.add("spa-over-loader");
    bySidebar.init();
    return document.querySelector("#options").matches(":popover-open");
  });
  assert.ok(anchored);
  await page.locator("#options.collapse:not(.show):not([popover])").waitFor({ state: "attached" });
  await trigger.click();
  await page.locator("#spa-nav").evaluate((nav) => nav.classList.remove("spa-over-loader"));
  await page.locator("#options.show").waitFor();
  assert.ok(await panel.evaluate((element) => element.matches(":popover-open")));

  await page.locator('a[href="#es"]').focus();
  await tip.waitFor();
  await page.evaluate(() => bySidebar.refresh('<div id="settings" class="bywr-sidebar-content">Updated</div>'));
  assert.equal(await page.locator(".tooltip").count(), 0);
});

test("sidebar preview closes a pending flyout on exit and keeps submenus inline at full width", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(/* HTML */ `
    <nav id="bywr-sidebar" class="bywr-sidebar">
      <div class="bywr-sidebar-header">Site</div>
      <button id="bywr-sidebar-toggle" class="bywr-sidebar-toggle">Menu</button>
      <div class="bywr-sidebar-content bywr-sidebar-options">
        <button id="more" data-by-submenu="flyout" data-bs-toggle="collapse" data-bs-target="#links" aria-controls="links">More</button>
        <div id="links" class="collapse"><a href="#page">Page</a></div>
      </div>
      <div class="bywr-sidebar-hidden" id="bywr-sidebar-hidden"></div>
    </nav>
  `);
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "bootstrap"]);
  await page.evaluate(() => bySidebar.init());
  await page.locator("#bywr-sidebar-toggle").click();
  await page.mouse.move(800, 300);
  await waitForTransitions(page);
  await page.locator("#bywr-sidebar-hidden").hover();
  await waitForTransitions(page);
  await page.locator("#more").click();
  await page.locator("#links:popover-open").waitFor({ state: "attached" });
  await page.mouse.move(800, 300);
  await page.locator("#links:not([popover]):not(.collapsing)").waitFor({ state: "attached" });
  await waitForTransitions(page);
  await page.locator("#bywr-sidebar-hidden").hover();
  await waitForTransitions(page);
  assert.equal(await page.locator("#more").getAttribute("aria-expanded"), "false");
  assert.equal(await page.locator("#links").isVisible(), false);

  const menu = page.locator("#bywr-sidebar");
  const toggle = page.locator("#bywr-sidebar-toggle");
  await toggle.press("Enter");
  await page.locator("#more").click();
  await page.locator("#links.show:popover-open").waitFor();
  await menu.evaluate((el) => el.style.setProperty("--sidebar-expanded-width", "100vw"));
  await page.locator("#links.show:not([popover])").waitFor();
  await menu.evaluate((el) => el.style.removeProperty("--sidebar-expanded-width"));
  await page.locator("#links.show:popover-open").waitFor();

  // Closing the inline menu before returning to desktop must not resurrect a flyout.
  await page.setViewportSize({ width: 768, height: 720 });
  await page.locator("#links.show:not([popover])").waitFor();
  await toggle.press("Space");
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.mouse.move(800, 300);
  await page.locator("#links.collapse:not(.show):not([popover])").waitFor({ state: "attached" });
  await toggle.press("Enter");
  assert.ok(await page.locator("#more").evaluate((el) => el === document.activeElement));
});

test("nested sidebar flyouts keep their trigger, flip at the edge and use the same accordion on a phone", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 650 }, reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.setContent(`<nav id="sidebar" class="text-white" style="position:absolute;top:100px;left:250px">
    <button id="first" type="button" data-by-submenu="flyout" data-bs-toggle="collapse" data-bs-target="#one" aria-controls="one" aria-expanded="false">First</button>
    <div id="one" class="collapse" data-bs-parent="#sidebar"><button id="second" type="button" data-by-submenu="flyout" data-bs-toggle="collapse" data-bs-target="#two" aria-controls="two" aria-expanded="false">Second</button>
    <div id="two" class="collapse" data-bs-theme="light"><a href="#page">Page</a></div></div>
    <button id="inline" data-bs-toggle="collapse" data-bs-target="#three">Inline</button>
    <div id="three" class="collapse" data-bs-parent="#sidebar">Inline content</div></nav><button id="outside">Outside</button>`);
  await loadCommonStyles(page);
  await loadCommon(page, ["jquery", "bootstrap"]);
  await page.evaluate(() => byCommon.initSubmenus());
  const first = page.locator("#first"),
    second = page.locator("#second");
  await first.press("ArrowRight");
  await second.press("ArrowRight");
  await page.waitForFunction(() => document.querySelectorAll(":popover-open").length === 2 && document.activeElement.textContent === "Page");
  await page.waitForFunction(() => {
    return ["first", "second"].every((id) => {
      const button = document.getElementById(id);
      const trigger = button.getBoundingClientRect(),
        panel = document.getElementById(button.getAttribute("aria-controls")).getBoundingClientRect();
      return Math.abs(panel.left - trigger.right) < 2 && Math.abs(panel.top - trigger.top) < 2;
    });
  });
  const color = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).color);
  assert.notEqual(await color("#one"), await color("#two"));
  assert.equal(await color("#two a"), await color("#two"));
  await page.keyboard.press("ArrowLeft");
  assert.equal(await second.evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector(":popover-open"));
  await page.locator("nav").evaluate((el) => {
    el.style.left = "auto";
    el.style.right = "0";
  });
  await first.click();
  await page.waitForFunction(() => document.querySelector("#one").getBoundingClientRect().right <= document.querySelector("#first").getBoundingClientRect().left + 1);
  await page.locator("#outside").click();
  await page.waitForFunction(() => !document.querySelector(":popover-open"));

  // A right-hand sidebar opens toward the page and returns focus with the opposite key.
  await page.locator("nav").evaluate((nav) => {
    nav.classList.add("bywr-sidebar", "bywr-sidebar-expanded");
    nav.style.top = "0";
    nav.dataset.position = "top-right";
  });
  await first.press("ArrowLeft");
  await page.locator("#one.show:popover-open").waitFor();
  assert.equal(await second.evaluate((el) => el === document.activeElement), true);
  assert.ok(await page.evaluate(() => document.querySelector("#one").getBoundingClientRect().right <= document.querySelector("#first").getBoundingClientRect().left + 1));
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => !document.querySelector(":popover-open"));
  assert.equal(await first.evaluate((el) => el === document.activeElement), true);
  await page.setViewportSize({ width: 768, height: 650 });
  assert.equal(await first.getAttribute("data-bs-toggle"), "collapse");
  await first.click();
  await page.locator("#one.show").waitFor();
  await second.click();
  await page.locator("#two.show").waitFor();
  assert.equal(await page.locator(":popover-open").count(), 0);
  await page.setViewportSize({ width: 769, height: 650 });
  await page.waitForFunction(() => document.querySelectorAll(".collapse.show:popover-open").length === 2);
  await page.setViewportSize({ width: 375, height: 650 });
  await page.waitForFunction(() => document.querySelectorAll(".collapse.show:not([popover])").length === 2);
  await page.setViewportSize({ width: 1100, height: 650 });
  await page.waitForFunction(() => document.querySelectorAll(".collapse.show:popover-open").length === 2);
  await page.evaluate(() => bootstrap.Collapse.getOrCreateInstance("#three", { toggle: false }).show());
  await page.locator("#three.collapse.show").waitFor();
  await page.waitForFunction(() => !document.querySelector(".collapsing, :popover-open"));
  assert.equal(await first.getAttribute("aria-expanded"), "false");
  assert.equal(await second.getAttribute("aria-expanded"), "false");
});
