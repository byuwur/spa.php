# Shared SPA contract checks

<!--
  File: __tests__/SPA_PARITY.md
  Desc: Documents Shared SPA contract checks.
  Deps: None.
  Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
-->

SPA.php owns the shared sources. Keep the files listed in `parity.test.js` and the three parity files in `__tests__` synchronized across both projects.

## Compare current edits

From either repository, run the suite with `SPA_COMPARE_TREE` set to the other working tree. It checks the 14 shared runtime files and the parity files, including uncommitted changes. Only line endings are normalized. The check reports differing paths and never writes to either project.

```sh
# From spa.php
SPA_COMPARE_TREE=../spa.js node --test __tests__/parity.test.js

# From spa.js
SPA_COMPARE_TREE=../spa.php node --test __tests__/parity.test.js
```

In PowerShell, set `$env:SPA_COMPARE_TREE = '../spa.js'` or `'../spa.php'`, run `node --test __tests__/parity.test.js`, then clear the variable with `Remove-Item Env:SPA_COMPARE_TREE`.

## Check reviewed revisions

The behavior checks use spa.php `e899d4fec55e8a596120118f4d83344983f3d368` and spa.js `6b37270c852cd9393e645227df122523548ecd11`. The previous spa.js baseline, `8a3df8aca9e92b5dcfa32f495f9ce005ccbbfb69`, predates F8 and F10b.

Without a reference variable, each project tests its local implementation. `SPA_JS_TREE` and `SPA_PHP_TREE` supply Git objects for the pinned checks. They ignore the companion checkout's branch, HEAD and local edits. Change a reviewed revision only after reviewing the corresponding baseline and updating both copies of `parity-source.js` and this record.

The SPA.js harness keeps its own initializer and router. From spa.js, run the helper checks against the PHP framework's shared JavaScript.

```sh
SPA_PHP_TREE=../spa.php node --test __tests__/parity.test.js
```

The SPA.php harness can also exercise the SPA.js initializer and navigation. From spa.php, with PHP on PATH (or `PHP_BINARY` set) and Playwright available through `NODE_PATH`, run the local and reference checks.

```sh
node --test __tests__/parity.test.js __tests__/storage.test.js
node --test __tests__/browser.test.js
SPA_JS_TREE=../spa.js node --test __tests__/parity.test.js __tests__/storage.test.js
SPA_JS_TREE=../spa.js node --test --test-name-pattern='shared:' __tests__/browser.test.js
```

Current helper vectors cover public globals, JSON/WebSocket behavior, compressed URLs, and query parsing. Storage checks execute the PHP-emitted root/demo initializers and the recorded static initializer. The reduced browser suite covers safe HTML/CSRF helpers, navigation outcomes and stale work, lifecycle recovery, and duplicate imports. It no longer exercises every request widget, consent control, or click permutation. Browser fixtures supply host-specific bootstrap/transport configuration; runtime decisions remain in the actual framework. The historical baseline below records the broader checks that existed at that time.

## Recorded differences and follow-up

- A. SPA.php owns `_load.js`, `_transitions.css`, `_transitions.js`, `_fonts.css`, `_fonts.js`, `_functions.js`, `_accessibility.css`, `_accessibility.js`, `_sidebar.css`, `_sidebar.js`, `_privacy.css`, `_privacy.js`, `_common.css`, and `_common.js`. Both projects run the same isolated startup checks for the standalone scripts. Browser tests exercise the toolbar, privacy panel, asset loader and transitions without a framework. Sidebar checks cover jQuery, Bootstrap Collapse and the inline fallback. The pinned reference covers its original query and helper contracts.
- B. Shared behavioral contracts with host-specific implementations: `_spa.js` and storage in `_init.php` / `_init.js`. Local browser checks cover current navigation ownership, script ordering, and lifecycle recovery; the immutable comparison baseline remains unchanged.
- C. Host-specific: `_router.php` / `_router.js`, PHP/static transport, history, route modes, error handoff, and bootstrap configuration; no source-byte parity is required.
- D. Copied-initializer responsibility: application-owned `_init.php` / `_init.js` copies must be reviewed separately when the framework or parity baseline changes.
- PHP uses POST fragments, path history and PHP error candidates. Static SPA uses GET fragments, hash/path modes and an optional `ERROR_PATH` before HTML fallback candidates. Bounded fallback and success-only load events are shared requirements, not equal request URLs or source text.
- Static SPA accepts `#/` routing, explicit `_self` targets, and configured route paths outside its mount. PHP preserves native handling for hashes/any target and routes ordinary same-origin paths, including root-relative virtual routes. Both preserve external URLs, sibling-document fragments, and modified/download/named-target clicks.
- PHP can reject an initial route server-side before a browser lifecycle starts. Static bootstrap has its own route-error handoff. Both runtimes stop stale navigation after synchronous lifecycle listeners and require a clean reload when leaving full-document error pages, including while their scripts are loading.
- stream.FGC F16 remains a separate consumer follow-up: review its actual pinned framework revision, reconcile its copied `_init.js` storage/bootstrap behavior, preserve application configuration, and run its integration tests before recording an upgrade. No consumer repository was modified here.

Passing these selected vectors does not establish full runtime equivalence or automatically reconcile application copies.

## Historical SPA.php baseline validation

The local Node suite passed 18 tests, including query suffixes, request ownership, consent, routing, fragment scripts, storage, and parity vectors. Against spa.js `6b37270c852cd9393e645227df122523548ecd11`, the reference helper and storage suite passed all 3 tests, including F8. The reference browser suite was attempted but could not start because the local environment has no Playwright module; F10b is therefore locally unverified, not a pass or an accepted alternative. PHP SQL tests passed 386 assertions; proxy, HTTP, and API response checks passed; JavaScript syntax checks and Composer validation passed. Checked PHP entrypoints passed lint. `git diff --check` passed. Xdebug log-path warnings were environmental and non-fatal. The CI browser environment (downloaded Chromium) was not executed locally; no new dependency was installed. Consumer integration tests and the static repository's full host-specific suite were not run.
