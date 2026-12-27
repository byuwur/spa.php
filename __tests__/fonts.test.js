/*
 * File: __tests__/fonts.test.js
 * Desc: Checks fonts for spa.php.
 * Deps: node:test, node:assert/strict, node:fs, node:path, node:vm.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "_fonts.js"), "utf8");

// ===== TEST FIXTURES =====
function loadFonts(namespace = {}) {
  const links = [],
    timers = new Map(),
    fontCalls = [];
  const document = {
    createElement: () => ({ dataset: {} }),
    head: { append: (link) => links.push(link) },
    fonts: {
      load: async (...args) => {
        fontCalls.push(args);
        return [{}];
      }
    }
  };
  const context = vm.createContext({
    window: { byFont: namespace },
    document,
    Promise,
    CSS: { supports: (_, value) => !value.includes(";") },
    setTimeout(callback, delay) {
      const timer = {};
      timers.set(timer, { callback, delay });
      return timer;
    },
    clearTimeout: (timer) => timers.delete(timer)
  });
  const reload = () => vm.runInContext(source, context);
  reload();
  return {
    fonts: context.window.byFont,
    document,
    links,
    fontCalls,
    reload,
    expire(delay) {
      for (const [timer, task] of timers)
        if (task.delay === delay) {
          timers.delete(timer);
          task.callback();
        }
    }
  };
}

// ===== FONTS TESTS =====
test("font namespace preserves host properties and works without jQuery or eager downloads", () => {
  const namespace = { hostFont: "Arial" };
  const { fonts, links } = loadFonts(namespace);
  assert.equal(fonts, namespace);
  assert.equal(fonts.hostFont, "Arial");
  assert.ok(fonts.families.includes("Inter"));
  assert.equal(links.length, 0);
  const field = {};
  assert.equal(fonts.picker(field), field);
  fonts.init();
  fonts.destroy();
  assert.equal(links.length, 0);
});

test("offline failures retain fallbacks and do not retry while browsing", async () => {
  const { fonts, links } = loadFonts();
  const ready = fonts.ready("Inter");
  assert.equal(links[0].dataset.fontFamily, "Inter");
  links[0].onerror();
  assert.equal(await ready, false);
  fonts.family("Inter");
  assert.equal(await fonts.ready("Inter"), false);
  assert.equal(links.length, 1);
});

test("stylesheet and measurement timeouts settle without blocking overlays", async () => {
  const harness = loadFonts();
  const ready = harness.fonts.ready("Inter");
  harness.expire(3000);
  assert.equal(await ready, false);
  harness.expire(8000);
  assert.equal(await harness.fonts.ready("Inter"), false);
  assert.equal(harness.links.length, 1);
});
