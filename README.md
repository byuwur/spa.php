# byuwur/spa.php

<!--
  File: README.md
  Desc: Introduces byuwur/spa.php and documents its usage and setup.
  Deps: None.
  Copyright (c) 2026 Andrés Trujillo [Mateus] byUwUr
-->

A PHP single-page application framework with server-side routing, jQuery page/component loading, shared UI, and request/session helpers.

![SPA.php demo preview](prev.jpg)

## Index

1. [Quick start](#quick-start)
2. [Try it](#try-it)
3. [Downloads](#downloads)
4. [Application layout](#application-layout)
5. [Navigation](#navigation)
6. [Runtime helpers](#runtime-helpers)
7. [Security basics](#security-basics)
8. [Maintenance](#maintenance)
9. [Related projects](#related-projects)
10. [License](#license)

## Quick start

Requires PHP 8.1+ and jQuery. Optional features need their bundled libraries.

```bash
git clone https://github.com/byuwur/spa.php.git
```

Serve the checkout with PHP and open `demo/`; the root entry points redirect there.

The [demo](demo/) is a working application. Copy its shell, initializer and route table into your own application.

## Try it

[Demo](https://spa.byuwur.co/) · [Local demo](demo/)

## Downloads

[Regular ZIP](https://github.com/byuwur/spa.php/releases/latest/download/spa.php.zip) · [Minified ZIP](https://github.com/byuwur/spa.php/releases/latest/download/spa.php.minified.zip) · [Bundled ZIP](https://github.com/byuwur/spa.php/releases/latest/download/spa.php.bundled.zip) · [Complete ZIP [EXPERIMENTAL]](https://github.com/byuwur/spa.php/releases/latest/download/spa.php.complete.zip). Filenames stay the same across releases; `manifest.json` records the version and source commit.

| Edition                     | Contents                                            |
| --------------------------- | --------------------------------------------------- |
| Regular ZIP                 | Authored framework and `demo/`.                     |
| Minified ZIP                | Minified authored JS/CSS and `demo/`.               |
| Bundled ZIP                 | Core JS/CSS bundles and `demo/`.                    |
| Complete ZIP [EXPERIMENTAL] | One reusable framework file and a separate `demo/`. |

Bundled builds need jQuery, optional UI dependencies, and the accompanying asset folders. Complete builds embed shipped libraries, CSS, fonts and framework error handling. The application still owns its pages, routes, dictionaries, credentials and external services.

### Complete PHP framework [EXPERIMENTAL]

`spa.complete.php` is the reusable framework; the application remains in `demo/`. It is an uncompressed native [PHP PHAR](https://www.php.net/manual/en/phar.php) with a PHP entry point, preserving framework include paths and assets without extracting files. Requires PHP 8.1+ with Phar. `phar.readonly=0` is used only by the build subprocess; the generated file runs with read-only archives enabled.

```php
require_once __DIR__ . "/../spa.complete.php";
$setLocalStorage = true;
require_once __DIR__ . "/_init.php";
require_once byspa_framework_path() . "/_functions.php";
require_once byspa_framework_path() . "/_common.php";
require_once __DIR__ . "/_routes.php";
require_once byspa_framework_path() . "/_router.php";
```

```html
<script src="../spa.complete.php?asset=spa.complete.js" defer></script>
```

The PHP endpoint serves allowlisted public assets. Phar is required at runtime; writable archives are needed only during packaging. Older cURL integrations use their configured system trust store.

## Application layout

Keep the application shell, configuration, pages, components, and dictionaries outside the framework submodule:

```text
application-root/
|-- home.php        # Shell and route entry point
|-- _init.php       # Application initializer
|-- _routes.php     # Route table
|-- .htaccess       # Rewrite rules, or equivalent Nginx configuration
`-- spa.php/        # Framework
```

1. Copy the demo shell and framework `_init.php` into your application. Each SPA needs its own initializer and routes.
2. Load `_init.php` and `_routes.php` (which defines `$routes`) before `_router.php`; map routes/components to PHP pages.
3. Route non-file requests to `home.php?uri=...`. Update server rules if you rename the shell.

The demo uses its parent as the framework root. Keep application `.env`, Composer files, and configuration outside the framework; use `.env.example` when needed.

| Files                                      | Purpose                                              |
| ------------------------------------------ | ---------------------------------------------------- |
| `_init.php`, `_router.php`                 | Bootstrap, route resolution, and browser state.      |
| `_spa.js`                                  | AJAX navigation, history, components, and lifecycle. |
| `_functions.php`, `_functions.js`          | Server/browser utilities and request helpers.        |
| `_common.php`, `_common.js`, `_common.css` | Defaults, shared UI, and styles.                     |
| `_load.js`                                 | Native ordered CSS/JavaScript dependency loading.    |
| `_transitions.css`, `_transitions.js`      | Shared page motion and opt-in content updates.       |
| `_fonts.css`                               | Bundled fonts; imported by `_common.css`.            |
| `_fonts.js`                                | Optional Google Fonts loading and pickers.           |
| `_auth.php`, `_config.php`, `_plugins.php` | Optional sessions/CSRF, MySQL, and Composer setup.   |
| `_error.php`                               | Standalone HTTP error page.                          |
| `css/`, `js/`, `img/`, `cacert.pem`        | Bundled libraries, assets, and cURL certificates.    |

Application `_common.php`, `_auth.php`, `_config.php`, and `_plugins.php` can extend framework setup. Load only needed libraries. Remote integrations need their services; shared CSS images live in the framework's `img/`.

Since v14, `_var.php` is `_init.php`; update old includes. No compatibility alias exists.

For a sidebar submenu, use a Bootstrap collapse button with `type="button"`, `aria-controls` and `data-bs-target` pointing to the same panel. Add `data-by-submenu="flyout"` to that button to open its list beside it on wide screens. Use the same markup inside a panel for another level, giving each panel a unique ID. Bootstrap handles the same slide and expanded state in both positions. Narrow screens and browsers without CSS anchor positioning or popovers use the inline accordion. `byCommon.init()` enhances page fragments. Call `byCommon.initSubmenus()` after inserting menu buttons dynamically.

After a page loads, the router applies `.active` to the matching `a.bywr-sidebar-option` inside `#bywr-sidebar .bywr-sidebar-options`. Matching uses the route path, ignoring the query and `/$/` parameters. To identify the current link for an alias, render it with `aria-current="page"`.

## Navigation

- Fragments use POST and path history. Route GET/POST values override `/$/` parameters, which override queries. Component GET values override URI queries; `uri=false` remains authoritative.
- Only the first `?` separates path/query; later question marks remain in values. `get_url_param()` also reads hash queries.
- Navigation emits `bySPA:before-unload`, then one `bySPA:load` or `bySPA:error`. Error details are `{ navigationId, url, status, error }`; status `0` means no transport status. `bySPA.REQUEST_TIMEOUT` defaults to 30 seconds.
- Superseded work stops, including when lifecycle listeners start another navigation. Unknown routes report one error; failed error-page loading adds none. FILE routes leave without a load event; initial routes rejected by PHP never begin a browser lifecycle.
- `HOME_PATH` resolves requests/history. Ordinary same-origin clicks route, including root-relative virtual paths. Modified/middle clicks, targets, downloads, hashes, and `custom-folder="true"` stay native. Smooth scrolling requires an existing ID in the same document, origin, path, and query.
- `bySPA.VERSION` identifies the framework; `bySPA.APP_VERSION` identifies the application.

Fragments are trusted application HTML. Ordered external/inline scripts, `defer`, and modules retain source order and attributes; explicit external `async` scripts run independently. Failures log and continue; stale fragments stop. `bySPA:load` waits for ordered page/component scripts. Sequencing uses `async`/`await`; public requests retain jQuery promises.

Error pages replace the document; Back reloads a clean runtime, even while error-page scripts load.

### Section links

Use an ordinary link such as `href="#resume"` and give its section `id="resume"`. On each page load, `byCommon.init()` tracks the section crossing the middle of the viewport and marks every matching link with `.active` and `aria-current="location"`. The sidebar is optional. Call `byCommon.initSections()` to refresh the links after adding sections dynamically.

Same-page links scroll the nearest scrollable panel or the document. Set `byCommon.GLOBAL_TRANSITION_DURATION = 0` for instant jumps. The accessibility motion setting also disables animation. Set `scroll-margin-top` in rem on a section to clear a fixed header. The existing `byCommon.SECTION_TOP_OVERHEAD` option accepts a numeric scroll offset. Hash routes such as `#/home` stay intact.

### Route metadata

Add an optional `METADATA` map alongside `COMPONENT`. The `title`, `description`, and `image` strings supply the matching Open Graph and Twitter Card tags. `canonical` also sets `og:url`. Set `robots` or individual social fields such as `og:title`, `og:type`, and `twitter:card` directly. Explicit social fields take precedence. Use absolute public URLs for links and images.

On navigation, the router updates the head before the fragment loads and reapplies declared values when the current route finishes. Leaving the route restores existing shell tags and removes tags it added. FILE routes keep the file's own response.

```php
"/kit" => ["URI" => "/kit.php", ...$ROOT_COMPONENTS, "METADATA" => ["title" => "UI Kit", "canonical" => "https://example.org/kit"]],
```

After `_router.php`, include `<?= render_route_metadata($routeMetadata, $defaults) ?>` inside `<head>`. Supply the site’s default fields in `$defaults`, or omit the second argument. Let the helper render those fields once. It writes the preview into the HTTP response and preserves defaults for later navigation. See `demo/home.php`.

## Runtime helpers

1. [Storage and shared UI](#storage-and-shared-ui)
2. [Compressed URL data](#compressed-url-data)
3. [Ordered assets](#ordered-assets)
4. [Page transitions](#page-transitions)
5. [Optional Google Fonts](#optional-google-fonts)

### Storage and shared UI

`byStorage` scopes keys to the application root and migrates legacy keys. A failed write or removal falls back in memory for that key until an explicit change succeeds. Consent defaults to dark mode and Spanish. Reimporting helpers preserves storage and active navigation.

Navigation calls `byCommon.init()` for new content. Call it yourself on standalone pages. Use `byCommon.INIT_WARNINGS` or `{ showWarn: true }` for diagnostics. `initSelect2Keyboard()` enables keyboard selection; `initBootstrap({ tooltipsOnly: true, root, refreshTooltips: true })` refreshes scoped tooltips. Single-select arrows commit the highlighted item and keep the list open; multi-selects require confirmation. Modal cleanup disposes controls owned by the closing element.

Load `_privacy.js` in the website shell. After the body is ready, call `const controls = byCommon.initPrivacyControls({ policyURL, cookiesURL, message, onChoice })`. The host applies `"yes"` or `"no"` in `onChoice` and calls `controls.update(true, savedChoice)` to reflect its stored preference. Call `controls.update(false)` on excluded routes. Omitting `onChoice` previews the UI in the current tab. Close dismisses the banner for 180 days without changing consent. Use `data-privacy-inline="on-load"` on a page fragment to show the banner once per visit even with a saved choice. Accept, Reject and Close dismiss it for that visit. The banner follows the host theme or system appearance. A fixed-theme host can pass an explicit `theme` of `light` or `dark`. By default dismissal is stored on the origin. Hosts can pass `dismissalDomain` to share dismissal through a secure first-party domain cookie. Open the banner with `byCommon.openPrivacyControls()`, `<a href="#privacy-controls">Privacy settings</a>`, or `<button type="button" data-target="#cookie-controls">Cookie settings</button>`. Both fragments also work in direct links.

`byCommon.accessibilityText("plus" | "minus")` changes the root font in 0.25rem steps from 0.5rem to 3rem. Call it without arguments to reset to 1rem. Data, escaping, CSRF and WebSocket transport run natively. UI and form helpers use jQuery, and modals need Bootstrap.

Place `<div data-privacy-inline></div>` on the privacy page to display the same controls in the page flow, including the current choice. Other pages show the compact cookie banner until the visitor chooses or dismisses it. Link to the privacy page or `#cookie-controls` from your site's navigation so visitors can change their choice later.

### Remember a page theme

Mark the page and any surfaces that should change with it. `byCommon` restores the preference on startup and updates new controls after navigation.

```html
<body data-theme-surface data-bs-theme="light">
  <button type="button" class="theme-toggle" data-theme-toggle></button>
</body>
```

A valid `?theme=dark` or `?theme=light` sets the initial preference. Otherwise the saved choice wins over the page default. A later click takes effect immediately, even when the URL still contains the original query. Use `data-theme-choice="light"` and `data-theme-choice="dark"` for separate buttons. Their `aria-pressed` values track the selection.

The first marked surface selects the storage key. The default is `APP_THEME`. With `set_cookie` from `_functions.js`, changes to that preference also update the `theme` cookie read by SPA.php. Give the surface a value such as `data-theme-surface="DEMO_THEME"` for a separate preference. Standalone pages in the same directory share the app's storage namespace. With storage blocked, the choice lasts for the current document.

Call `byCommon.initTheme()` after manually inserting controls. Leave independent previews unmarked and use `byCommon.toggleTheme(target, options)` to style them separately.

### Field variants

Wrap a `.form-label` and its `.form-control` in `.field-bootstrap`, `.field-shards` or `.field-material`. The same wrapper accepts `data-field="bootstrap"`, `data-field="shards"` or `data-field="material"`. Choose one spelling. Set `--field-accent` on the wrapper to customize the focus color.

`.form-label` defaults to `0.75rem` with a `0.25rem` gap. Add `.form-label-sm` for `0.625rem` or `.form-label-lg` for `0.875rem`. Material labels use the selected size when floating and `1rem` inside an empty field.

```html
<div class="field-material">
  <label class="form-label" for="username">Username</label>
  <input class="form-control" id="username" name="username" autocomplete="username" placeholder=" " />
</div>
```

For Material inputs and textareas, keep the placeholder space so the label can rest inside an empty field. Focus or a value lifts it. A `.form-select` keeps the label above its options. See the [UI kit source](demo/kit.html) for working examples.

### Compressed URL data

`compress_url_data(text)` and `decompress_url_data(token, maxBytes = 1048576)` return native Promises and use raw DEFLATE with unpadded Base64url, without jQuery or SPA initialization.

```js
const token = await compress_url_data(JSON.stringify(settings));
const restored = JSON.parse(await decompress_url_data(token));
```

Requires native `CompressionStream`/`DecompressionStream` support for `deflate-raw`. Decompression rejects malformed data/UTF-8 and output above the positive safe-integer UTF-8 byte limit. Callers own JSON, validation, URL parameters, and format markers.

### Ordered assets

```html
<p id="status" role="status">Loading...</p>
<script src="./spa.php/_load.js"></script>
<script>
  byLoad(["/css/bootstrap.min.css", "/js/jquery.min.js"], { host: "./spa.php" })
    .then(() => $("#status").text("Ready").addClass("text-success"))
    .catch((error) => {
      document.querySelector("#status").textContent = error.message;
    });
</script>
```

`byLoad(files, options)` returns a Promise for the loaded elements in order. Each stylesheet or classic script finishes loading before the next starts. Separate calls can overlap. Await the batch before using the libraries.

- **Paths.** `host` prefixes paths starting with `/`. Relative paths use `document.baseURI`. Absolute URLs and CSS or JavaScript data URLs also work. For jsDelivr, use `https://cdn.jsdelivr.net/gh/byuwur/spa.php@latest/_load.min.js` and set `host` to `https://cdn.jsdelivr.net/gh/byuwur/spa.php@latest`.
- **Timing.** The default `defer: true` waits for `DOMContentLoaded`. Use `defer: false` for early CSS. Pass a child of `document.head` as `before` to insert assets ahead of it.
- **Failures.** A required request failure stops the batch and keeps earlier successes. An entry such as `{ path: "./print.css", attributes: { media: "print" }, optional: true }` yields `null` on request failure. Invalid descriptors still reject. A repeated URL shares the first request and its attributes. Failed requests can be retried.

### Accessibility toolbar

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Reading tools</title>
    <link rel="stylesheet" href="./spa.php/_accessibility.css" />
  </head>
  <body>
    <p>Open the toolbar and increase the text size.</p>
    <script src="./spa.php/_accessibility.js"></script>
    <script>
      byAccessibility.init({ position: "bottom-right", offset: { x: 0.75, y: "1rem" } });
    </script>
  </body>
</html>
```

Focus the toolbar button and press Enter or Space. With focus inside the toolbar, press Escape to close it and return to the button. Change `<html lang="en">` to `<html lang="es">` to try the Spanish labels.

| Option     | Default                                             | How to use it                                                                                                            |
| ---------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `target`   | Existing parent or `document.body`                  | Pass a parent element or a selector that already matches. `init()` returns the toolbar and reuses `#bywr-accessibility`. |
| `position` | `"top-right"`                                       | Choose `top-left`, `top-right`, `bottom-left` or `bottom-right`. Bottom corners open upward in the same reading order.   |
| `offset`   | `x: 0`, `y: 12.5vh` at the top or `0` at the bottom | Pass one length for both axes or an object with `x` and `y`. Numbers use rem. Strings accept CSS lengths.                |
| `lang`     | `"auto"`                                            | Follow the page or set a [control language](#shared-ui-language) such as `"es"`.                                         |

- **Text size.** `_common.css` sets `html` to `16px`. Override it in your stylesheet with `html { font-size: 20px; }`. `byAccessibility.text("plus")` and `text("minus")` adjust that base in 12.5% steps from 50% to 300%. At `20px`, one increase gives `22.5px`. `text()` restores the original size. Save `byAccessibility.fontSize` as a multiplier (`1` by default).
- **Motion.** `byAccessibility.motion()` toggles `no-motion` on `<html>`.
- **Reading aids.** `dyslexia()`, `wordSpacing()`, `highlightLinks()` and `highContrast()` toggle the same settings as the toolbar. The dyslexia setting uses Open Dyslexic when available, then Verdana or the system sans-serif.
- **Icons and tooltips.** The stylesheet supplies symbols such as `A+` and `A-`. Font Awesome can replace them. Each button has a translated `aria-label` and native `title`. [Shared UI](#shared-ui-without-routing) upgrades the titles when Bootstrap Tooltip and Popper are available. Without that integration the browser handles the title.
- **Custom markup.** Keep existing `byCommon.accessibilityText()` calls with shared UI. Use `data-i18n-label` on custom controls and `byAccessibility.setLabels(labels, lang)` to supply their labels.

### Privacy settings

```html
<link rel="stylesheet" href="./spa.php/_privacy.css" />
<button type="button" data-target="#privacy-controls">Privacy settings</button>
<script src="./spa.php/_privacy.js"></script>
<script>
  const controls = byPrivacy.init({
    onChoice(choice) {
      localStorage.setItem("site-consent", choice);
      controls.update(true, choice);
    }
  });
  controls.update(true, localStorage.getItem("site-consent"));
</script>
```

Choose **Accept** or **Reject**, then reopen **Privacy settings** to see the saved choice. This example assumes writable local storage. Your application decides which services to run when it receives `"yes"` or `"no"` and when it restores the choice on startup. The panel never starts analytics.

- **Configure once.** The first `byPrivacy.init()` sets the callback, `policyURL`, `cookiesURL` and `message`. Omit a URL to hide its link. The panel follows the host or system theme unless you pass `theme: "light"` or `"dark"`. Later calls reuse the controller and can change its language.
- **Change pages.** Call `controls.update(true, savedChoice)` after replacing page content, or `controls.update(false)` on excluded routes. A link to `#privacy-controls` or `#cookie-controls` opens the panel, as does `byPrivacy.open()`. The aliases `byCommon.initPrivacyControls` and `byCommon.openPrivacyControls` remain available.
- **Show inline.** Place `<div data-privacy-inline></div>` where the panel belongs. Use `data-privacy-inline="on-load"` on a policy page to show it on each visit even with a saved choice. Accept, Reject and Close dismiss it for that visit.
- **Preview or dismiss.** Omit `onChoice` to preview choices in the current tab. Closing the banner leaves consent unchanged and remembers dismissal for 180 days where storage permits. By default dismissal applies to the current origin. `dismissalDomain` shares it through a secure first-party cookie.

### Page transitions

```html
<button type="button" id="add-result">Add result</button>
<ol id="results"></ol>
<script src="./spa.php/_transitions.js"></script>
<script>
  document.querySelector("#add-result").addEventListener("click", () => {
    byTransition("#results", (list) => {
      const item = document.createElement("li");
      item.textContent = "New result";
      list.append(item);
    });
  });
</script>
```

Each click adds one item and animates the list's height and opacity. Fetch data **before** calling `byTransition(target, update, options)`. It runs `update` synchronously once per matching element, even with motion disabled or the Web Animations API unavailable. It returns the animations started immediately.

- Pass an element or selector. Set `duration` in milliseconds and `easing` to a CSS timing function. By default the helper reads `--transition-duration` and `--transition-timing` on the target, falling back to `0.3s` and `ease`.
- If another script owns the update, use `const watcher = byTransition.watch("#results", { children: true, exclude: ".preview" })`. The watcher batches changes to the current matches. `children: true` observes descendants and animates direct children. `exclude` skips matching subtrees. Call `watcher.disconnect()` before discarding or rewatching a container.
- Add [`_transitions.css`](_transitions.css) for the shared curve and page-wide `*` rule. Checks, radios and switches use half the duration. Put `no-motion` on `<html>` to turn motion off. With shared UI, `byCommon.GLOBAL_TRANSITION_DURATION` sets loader fades and section scrolling in milliseconds (default `300`).

### Optional Google Fonts

```html
<p id="sample">A quick type sample</p>
<script src="./spa.php/_fonts.js"></script>
<script>
  document.querySelector("#sample").style.fontFamily = byFont.family("Inter");
</script>
```

| Method                                   | When to use it                                                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `byFont.stack(name, fallback)`           | Build a CSS font stack without requesting a font. The default fallback is `system-ui, sans-serif`.                                                                                  |
| `byFont.family(name, fallback)`          | Request a family from `byFont.families` and return the stack immediately. The page caches successful and failed requests.                                                           |
| `await byFont.ready(name, weight, text)` | Wait for a catalog font before measuring text. Use the fallback on `false` after failure or a three-second deadline. Non-catalog names return `true` without an installation check. |

For local fonts, [`_fonts.css`](_fonts.css) declares Archivo, Bahnschrift and Open Dyslexic. Keep `css/webfonts/` beside it. You can use these faces in CSS without loading any JavaScript.

#### Font picker

```html
<link rel="stylesheet" href="./spa.php/css/select2.min.css" />
<label for="family">Font family</label>
<input id="family" name="font" value="Georgia" data-font-picker />
<script src="./spa.php/js/jquery.min.js"></script>
<script src="./spa.php/js/select2.full.min.js"></script>
<script src="./spa.php/_fonts.js"></script>
<script>
  $(() => byFont.init());
</script>
```

Choose another family to update the sample. `byFont.init(container)` finds marked inputs and selects. Without jQuery or Select2 it leaves the fields alone, so you can call it again after the libraries load. For one field, `byFont.picker(field, { weight: 600 })` returns the enhanced select or the original field. Save the selected value in your app. Call `byFont.destroy(container)` before removing dynamic fields.

### Sidebar

```html
<link rel="stylesheet" href="./spa.php/css/bootstrap.min.css" />
<link rel="stylesheet" href="./spa.php/_sidebar.css" />
<nav id="bywr-sidebar" class="bywr-sidebar bywr-accordion">
  <div class="bywr-sidebar-header">Site</div>
  <button type="button" id="bywr-sidebar-toggle" class="bywr-sidebar-toggle" aria-controls="pages">Menu</button>
  <div id="pages" class="bywr-sidebar-content bywr-sidebar-options">
    <a class="bywr-sidebar-option" href="#home">Home</a>
    <a class="bywr-sidebar-option" href="#work">Work</a>
  </div>
</nav>
<main class="app-container">
  <h1 id="home">Home</h1>
  <h2 id="work">Work</h2>
</main>
<script src="./spa.php/js/jquery.min.js"></script>
<script src="./spa.php/js/bootstrap.min.js"></script>
<script src="./spa.php/_sidebar.js"></script>
<script>
  $(() => bySidebar.init());
</script>
```

Choose **Work** to mark the current link, then use **Menu** to pin or collapse the sidebar. Load jQuery before `_sidebar.js`. If jQuery is missing, load it and run the sidebar script again. For a flat list of links you can omit both Bootstrap files.

- **Placement.** Set `data-position="bottom-right"` on `.bywr-sidebar` or call `bySidebar.init({ position: "bottom-right" })`. Choose `top-left` (default), `top-right`, `bottom-left` or `bottom-right`. The option takes precedence across navigation. Keep the header and options directly inside the sidebar. The title and toggle move together while links keep their order.
- **State.** The toggle updates `aria-expanded` and hidden content becomes `inert`. The `SidebarExpand` cookie remembers a collapsed menu. An optional `#bywr-sidebar-hidden` previews it on hover. On phones the collapsed bar reserves space above or below the page.
- **Selectors.** Set `bySidebar.SIDEBAR_ID`, `SIDEBAR_TOGGLE_ID`, `SIDEBAR_HIDDEN_ID` and `APP_CONTAINER_SELECTOR` on `bySidebar` before initialization. Move any old selector settings from `byCommon`. Call `bySidebar.init()` again for replacement markup or `bySidebar.updatePage()` after editing links in place.
- **Selection.** An explicit `aria-current="page"` or `"location"` wins. Standalone links match the current path and fragment. Routed links match the route path, ignoring the query and `/$/` parameters. A single alias with the same page URI can match `/home` to `/`. The sidebar sets `.active` and `aria-current="page"`. [Section tracking](#section-links) also works outside the sidebar.
- **Submenus.** Use a Bootstrap button with `type="button"`, `data-bs-toggle="collapse"`, `aria-controls="topics"` and `data-bs-target="#topics"` for a panel with `id="topics" class="collapse"`. Give nested panels unique IDs. Add `data-by-submenu="flyout"` to open beside the trigger on wide screens with popovers and CSS anchor positioning. Other screens use inline accordions. Without the jQuery Collapse plugin, links stay visible and the triggers are disabled. Call `bySidebar.initSubmenus()` after loading the plugin or adding buttons.
- **Branding.** With `_common.css`, use a sized `<div class="has-background-contain" role="img" data-sidebar-logo="Site name"></div>` and set its `background-image` in CSS. Use `<strong class="wordmark">SPA<span>.php</span></strong>` inside `.bywr-sidebar-header` as in the [demo sidebar](demo/sidebar.php). In a routed app, `<small data-sidebar-version></small>` shows available versions such as `app: v1.2.3 · spa: v23`. It omits an empty or default `bySPA.APP_VERSION`.

### Shared UI without routing

Use this entry point when several controls share a page. Keep the sibling scripts and stylesheets in the same directory as `_common.js` and `_common.css`.

```html
<link rel="stylesheet" href="./spa.php/css/bootstrap.min.css" />
<link rel="stylesheet" href="./spa.php/_common.css" />
<div id="bywr-accessibility"></div>
<main class="bg-body text-body p-3" data-theme-surface data-bs-theme="light">
  <button type="button" class="theme-toggle" data-theme-toggle></button>
  <p>Try the theme switch and the reading tools.</p>
</main>
<script src="./spa.php/js/jquery.min.js"></script>
<script src="./spa.php/js/popper.min.js"></script>
<script src="./spa.php/js/bootstrap.min.js"></script>
<script src="./spa.php/_common.js"></script>
<script>
  byCommon.init();
</script>
```

`_common.js` loads the five control scripts in parallel, resolving paths from its own URL. `_common.css` imports their styles. Keep `css/webfonts/` and `img/` with them. Use Popper and Bootstrap for styled tooltips. Load `_load.js` and `_functions.js` separately if needed.

| What happened?                      | What can I do now?                                                                                                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `byCommon.initialized` is true      | The shared API is installed. You can call `byCommon.init()` immediately.                                                                                          |
| `await byCommon.ready` has finished | The imports have settled. Failed imports are logged. Before calling an optional API directly, check its own flag, such as `window.byPrivacy?.initialized`.        |
| The document and imports are ready  | `byCommon.init()` binds the sidebar, `#bywr-accessibility`, theme controls, section links and marked font fields. It schedules this work and returns immediately. |

The [SPA shell](#application-layout) waits for `byCommon.ready` before the first page and calls `byCommon.init()` after navigation. Call it yourself when you replace content outside the router. [Privacy settings](#privacy-settings) stay opt-in. Use `byPrivacy.init(options)` and set `data-privacy-controls` on `<body>` to skip the separate CookieConsent integration.

The bundled and complete editions already contain the shared modules and the loader. Load jQuery before `spa.bundle.js`. The complete edition includes jQuery.

## Security basics

Applications own authorization and must sanitize untrusted HTML. `_auth.php` uses strict sessions and regenerates login session IDs; require CSRF checks on state-changing endpoints. Browser request helpers prefer a meta token, then `sessionStorage.CSRF_TOKEN`:

```php
<meta name="csrf-token" content="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, "UTF-8") ?>" />
```

- `session_check()` preserves GET/POST. Initial form POST data is forwarded once, never stored in history. PHP `make_http_request()` does not retry ambiguous POST failures.
- Session-ID forwarding requires `ALLOW_POST_SESSION_ID` and a URL matching `APP_URL`. Behind proxies, set `APP_URL` or configure exact `TRUSTED_PROXIES` with `TRUST_PROXY`; validate outbound URLs.
- SQL UPDATE/DELETE needs a restrictive condition or explicit `allow_full_table => true`. Empty `NOT IN []` is not restrictive and strict mode rejects it. Trusted SQL fragments are not checked for tautologies.
- Block every `__tests__` path segment, including submodules; retain denial for `tests` in older pinned submodules. Nginx denial must precede PHP handling and sit outside overriding `^~` locations. Test scripts are CLI-only.
- Track application `composer.lock` for reproducible installs.

## Maintenance

Keep `_load.js`, `_transitions.css`, `_transitions.js`, `_fonts.css`, `_fonts.js`, `_functions.js`, `_privacy.js`, `_common.js`, and `_common.css` identical across both SPAs; SPA.php owns the shared source. `_spa.js`, routing, transport, history, and application bootstrap retain host-specific behavior.

For upgrades, review changes, reconcile application-owned `_init.php`/`_routes.php` without losing settings, and run framework/consumer checks. Submodule updates do not update copied initializers; neither repository synchronizes the other automatically.

### Checks

```sh
php __tests__/test_functions.php
node --test __tests__/common.test.js __tests__/fragment_scripts.test.js __tests__/routing.test.js __tests__/storage.test.js __tests__/fonts.test.js
node --test __tests__/browser.test.js __tests__/load.browser.test.js __tests__/transitions.browser.test.js
```

Set `NODE_PATH` to your installed Playwright modules. [CI](.github/workflows/ci.yml) runs Chromium, Firefox and WebKit by default. Select **extended** to also check cross-project parity. PHP lint, Composer, SQL, authentication, proxy and HTTP/API checks also run.

### Local preview

Use Node.js 22+ and PHP 8.1+ with Phar. From the repository root:

```sh
npm --prefix .github ci --ignore-scripts --no-audit --no-fund
node .github/scripts/build.mjs --tag v0.0.0-local
node .github/node_modules/playwright/cli.js install chromium
npm --prefix .github run release:test
```

Review `dist/RELEASE_NOTES.md` and `dist/assets/`. Use `--offline` for local minification. The [release workflow](.github/workflows/release.yml) checks the archives and publishes on a version tag. The manifest records sources and hashes.

## Related projects

[Static HTML version: SPA.js](https://github.com/byuwur/spa.js) · [MD.view](https://github.com/byuwur/md.view) · [JSON.view](https://github.com/byuwur/json.view) · [easy-http-error](https://github.com/byuwur/easy-http-error) · [easy-sidebar-bootstrap](https://github.com/byuwur/easy-sidebar-bootstrap)

Follow [CODING_STANDARDS.md](CODING_STANDARDS.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE.md) · Copyright (c) Andrés Trujillo [Mateus] byUwUr
