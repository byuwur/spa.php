/*
 * File: __tests__/common.test.js
 * Desc: Checks shared browser helpers for spa.php.
 * Deps: node:test, node:assert/strict, node:fs, node:path, node:vm, byCommon.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// ===== TEST FIXTURES =====
function loadCommon(window = { byCommon: {} }) {
  const warnings = [];
  const errors = [];
  const styles = {};
  const chain = {
    length: 0,
    off() {
      return this;
    },
    on() {
      return this;
    }
  };
  const $ = function (value) {
    if (typeof value === "function") value();
    return {
      ...chain,
      css(property, setting) {
        styles[value] ??= {};
        styles[value][property] = setting;
        return this;
      }
    };
  };
  window.jQuery = $;
  // Model the bundle, where controls are already installed before common runs.
  for (const name of ["byFont", "byTransition", "byAccessibility", "byPrivacy", "bySidebar"]) window[name] = { initialized: true };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "_common.js"), "utf8"), {
    window,
    document: {},
    $,
    jQuery: $,
    console: {
      log() {},
      warn(...args) {
        warnings.push(args);
      },
      error(...args) {
        errors.push(args);
      }
    }
  });
  return { byCommon: window.byCommon, warnings, errors, styles };
}

// ===== COMMON TESTS =====
test("jQuery modules leave only an empty namespace when the dependency is missing", () => {
  const MODULES = { "_common.js": "byCommon", "_sidebar.js": "bySidebar", "_spa.js": "bySPA" };
  for (const [file, namespace] of Object.entries(MODULES)) {
    const errors = [];
    const window = {};
    const context = { window, console: { error: (message) => errors.push(message) } };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    assert.deepEqual(Object.keys(window), [namespace], `${file} published unexpected globals`);
    assert.deepEqual(Object.keys(window[namespace]), [], `${file} initialized without jQuery`);
    assert.deepEqual(errors, [`Init ${file} FAILED. No jQuery found.`]);
  }
});

test("bySidebar keeps its selectors on retry and installs its API once", () => {
  const script = fs.readFileSync(path.join(__dirname, "..", "_sidebar.js"), "utf8");
  const bySidebar = { SIDEBAR_ID: "#menu" };
  const window = { bySidebar };
  vm.runInNewContext(script, { window });
  assert.equal(bySidebar.initialized, undefined);

  window.jQuery = () => {};
  vm.runInNewContext(script, { window });
  assert.equal(window.bySidebar, bySidebar);
  assert.equal(bySidebar.SIDEBAR_ID, "#menu");
  assert.equal(bySidebar.initialized, true);
  const { init } = bySidebar;
  vm.runInNewContext(script, { window });
  assert.equal(bySidebar.init, init);
});

test("byCommon preserves configuration after a missing dependency and initializes only once on retry", () => {
  const byCommon = { SECTION_TOP_OVERHEAD: 125 };
  const window = { byCommon };
  const errors = [];
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "_common.js"), "utf8"), {
    window,
    console: { error: (message) => errors.push(message) }
  });
  assert.equal(window.byCommon, byCommon);
  assert.deepEqual(Object.keys(byCommon), ["SECTION_TOP_OVERHEAD"]);
  assert.deepEqual(errors, ["Init _common.js FAILED. No jQuery found."]);

  loadCommon(window);
  assert.equal(window.byCommon, byCommon);
  assert.equal(byCommon.initialized, true);
  assert.equal(byCommon.SECTION_TOP_OVERHEAD, 125);
  const { init, ready } = byCommon;
  loadCommon(window);
  assert.equal(byCommon.init, init);
  assert.equal(byCommon.ready, ready);
  return ready;
});
