/*
 * File: __tests__/parity-source.js
 * Desc: Reads local helpers or the reviewed companion revision for parity tests.
 * Deps: node:child_process, node:fs, node:path.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const SPA_PHP_REVISION = "e899d4fec55e8a596120118f4d83344983f3d368";
const SPA_JS_REVISION = "6b37270c852cd9393e645227df122523548ecd11";
const root = path.join(__dirname, "..");
const php = fs.existsSync(path.join(root, "_init.php"));
const reference = php ? process.env.SPA_JS_TREE : process.env.SPA_PHP_TREE;

/** The PHP harness can run the static initializer and router. The static harness swaps only shared helpers. */
function source(file) {
  if (!reference || (!php && !["_functions.js", "_common.js"].includes(file))) return fs.readFileSync(path.join(root, file), "utf8");
  // Only read the pinned Git object. Working tree comparisons are a separate, explicit check.
  const tree = path.resolve(reference).replaceAll("\\", "/");
  const revision = php ? SPA_JS_REVISION : SPA_PHP_REVISION;
  return execFileSync("git", ["-c", `safe.directory=${tree}`, "-C", tree, "show", `${revision}:${file}`], { encoding: "utf8" });
}

module.exports = { source, reference, SPA_JS_REVISION, SPA_PHP_REVISION };
