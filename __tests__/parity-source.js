/*
 * File: __tests__/parity-source.js
 * Desc: Provides shared parity source fixtures for the test suite.
 * Deps: node:child_process, node:fs, node:path.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] byUwUr
 */

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const SPA_JS_REVISION = "6b37270c852cd9393e645227df122523548ecd11";
const reference = process.env.SPA_JS_TREE;

function source(file) {
  if (!reference) return fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const tree = path.resolve(reference).replaceAll("\\", "/");
  // Read the reviewed objects, never the checkout's moving HEAD or working files.
  return execFileSync("git", ["-c", `safe.directory=${tree}`, "-C", tree, "show", `${SPA_JS_REVISION}:${file}`], { encoding: "utf8" });
}

module.exports = { source, reference };
