# byuwur/spa.php

<!--
  File: README.md
  Desc: Introduces byuwur/spa.php and documents its usage and setup.
  Deps: None.
  Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
-->

A PHP single-page application framework with server-side routing, jQuery page/component loading, shared UI, and request/session helpers.

Use [one control on a plain HTML page](#standalone-controls), [combine controls without routing](#shared-ui-without-routing), or [start a full SPA](#quick-start).

![SPA.php demo preview](prev.jpg)

## Index

1. [Quick start](#quick-start)
2. [Try it](#try-it)
3. [Downloads](#downloads)
4. [Standalone controls](#standalone-controls)
5. [Application layout](#application-layout)
6. [Navigation](#navigation)
7. [Runtime helpers](#runtime-helpers)
8. [Security basics](#security-basics)
9. [Maintenance](#maintenance)
10. [Related projects](#related-projects)
11. [License](#license)

## Quick start

The full application requires PHP 8.1+ and jQuery. Optional features use the libraries included with the demo.

```bash
git clone https://github.com/byuwur/spa.php.git
```

Serve the checkout with PHP and open `demo/`; the root entry points redirect there.

To start your own application, copy the demo [shell](demo/home.php), [initializer](demo/_init.php) and [route table](demo/_routes.php). Adjust the [framework paths](#application-layout) for your directory layout.

## Try it

[Demo](https://spa.byuwur.co/) · [Local demo](demo/) · [UI kit](demo/kit.html) · [dotview playground](demo/dotview.html)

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

## Standalone controls

Save the [toolbar example](#accessibility-toolbar) as `example.html` beside the `spa.php/` folder and serve the parent directory over HTTP(S). Use the files and README from the same checkout or [release](#downloads). Both the regular and minified ZIPs keep the filenames shown here. These examples need no PHP server, SPA initializer or routes.

| Feature                                         | Files to load once                                                                    | What else do I need?                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Accessibility toolbar](#accessibility-toolbar) | [`_accessibility.css`](_accessibility.css) + [`_accessibility.js`](_accessibility.js) | No library required. Icons and tooltips are optional.               |
| [Privacy settings](#privacy-settings)           | [`_privacy.css`](_privacy.css) + [`_privacy.js`](_privacy.js)                         | Your app saves and applies the choice.                              |
| [Content transitions](#page-transitions)        | [`_transitions.js`](_transitions.js)                                                  | [`_transitions.css`](_transitions.css) adds page-wide motion rules. |
| [Font loading](#optional-google-fonts)          | [`_fonts.js`](_fonts.js)                                                              | Only the [picker](#font-picker) needs jQuery and Select2.           |
| [Ordered asset loading](#ordered-assets)        | [`_load.js`](_load.js)                                                                | No library required. It can load jQuery itself.                     |
| [Sidebar](#sidebar)                             | [`_sidebar.css`](_sidebar.css) + [`_sidebar.js`](_sidebar.js)                         | jQuery. Bootstrap 5 adds accordion styling and Collapse.            |
| [Shared UI](#shared-ui-without-routing)         | [`_common.css`](_common.css) + [`_common.js`](_common.js)                             | jQuery and the sibling files. The loader stays separate.            |

Try each snippet on a fresh page with `<meta charset="utf-8" />` in the head. Keep the stylesheet links before the scripts. Reuse any libraries the page already loads. Run the setup after the markup and scripts are ready. In a routed app, put only the [page script](#page-scripts) in the fragment.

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

- Pass an element or selector. The read-only `byTransition.GLOBAL_TRANSITION_DURATION` reads `byCommon.GLOBAL_TRANSITION_DURATION` at playback and defaults to `500` ms when unavailable. Set `duration` in milliseconds to override it for one call. The default `easing` comes from the target's `--transition-timing` or `ease`.
- Both `byTransition()` and `byTransition.watch()` accept three independent flags, all off by default. `width: true` animates changes in container width. `translate: true` moves existing elements from their previous layout positions. Combine it with `children: true` to follow reordered items. `scale: true` grows each fading element from 96% to its normal size.
- If another script owns the update, use `const watcher = byTransition.watch("#results", { children: true, exclude: ".preview" })`. The watcher batches changes to the current matches. `children: true` observes descendants and animates direct children. `exclude` skips matching subtrees. Call `watcher.disconnect()` before discarding or rewatching a container.
- Add [`_transitions.css`](_transitions.css) for CSS transitions. `--transition-duration` controls their duration (default `0.3s`). Text, background, border and outline colors use the same `0.25s` fade as the page theme. Set `--transition-color-duration` on `:root` to adjust both. Motion stays on until the developer or accessibility tools set `no-motion` on `<html>`. With shared UI, `byCommon.GLOBAL_TRANSITION_DURATION` also sets the duration of loader entrances, exits and section scrolling.

#### Entrances, loops and exits

Use a loaded `@keyframes` name such as `fadeIn`, `pulse` or `shakeX`. The demos already load Animate.css. On a standalone page, load it once or supply your own keyframes.

```html
<link rel="stylesheet" href="./spa.php/css/animate.min.css" />
<button type="button" id="badge">Dismiss</button>
<script src="./spa.php/_transitions.js"></script>
<script>
  const badge = document.querySelector("#badge");
  byTransition.in(badge, "fadeIn");
  byTransition.loop(badge, "pulse", { duration: 2000 });

  badge.addEventListener("click", async () => {
    const exits = byTransition.out(badge, "fadeOut");
    await Promise.allSettled(exits.map((animation) => animation.finished));
    badge.hidden = true;
  }, { once: true });
</script>
```

- `.in()`, `.loop()` and `.out()` accept an element or selector and return an array of native `Animation` objects. Missing keyframes, hidden targets, zero duration and disabled motion produce no animation. Your code controls visibility and removal.
- `.loop()` waits for the entrance, then repeats until replaced or stopped. A new `.in()` or `.out()` replaces any pending or playing named effect. `byTransition.stop(badge)` cancels only named effects. Removing the target, setting `hidden` or enabling `no-motion` also stops them. A canceled animation's `finished` promise rejects with `AbortError`.
- Set `duration` and `delay` in milliseconds, `easing` to a CSS timing function and `exclude` to a selector. Entrances and exits use the global duration. Loops default to `2000` ms and `ease-in-out`. A global duration of `0` also skips loops unless you pass an explicit duration. Delay starts after any entrance.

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
- **Scrolling.** Use `app-container scroll-page` for document scrolling or `app-container vh-100` for an independently scrolling panel. In both layouts, give the header Bootstrap's `sticky-top` class. To land section links below the header, set `scroll-margin-top: calc(var(--app-sticky-top, 0rem) + var(--header-height))` on each section, using your header's height.
- **State.** The toggle updates `aria-expanded` and hidden content becomes `inert`. The `SidebarExpand` cookie remembers a collapsed menu. An optional `#bywr-sidebar-hidden` previews it on hover. On phones the collapsed bar reserves space above or below the page.
- **Keyboard.** Use Enter or Space on the menu button. While the sidebar fills the screen, Tab and Shift+Tab cycle through its controls and the accessibility tools. Escape closes the active flyout or the sidebar and returns focus to its button.
- **Selectors.** Set `bySidebar.SIDEBAR_ID`, `SIDEBAR_TOGGLE_ID`, `SIDEBAR_HIDDEN_ID` and `APP_CONTAINER_SELECTOR` on `bySidebar` before initialization. Move any old selector settings from `byCommon`. Call `bySidebar.init()` again for replacement markup or `bySidebar.updatePage()` after editing links in place.
- **Refresh sections.** Give each direct `.bywr-sidebar-content` child an ID. Pass trusted, script-free sections with the same IDs to `bySidebar.refresh(html)`. It accepts the update immediately and replaces the section contents together after any [declared exits](#loader-and-content-animations). It rebinds the controls and keeps the sidebar frame. It returns `false` without updating if no sections match or a requested ID is missing or repeated.
- **Selection.** An explicit `aria-current="page"` or `"location"` wins. Standalone links match the current path and fragment. Routed links match the route path, ignoring the query and `/$/` parameters. A single alias with the same page URI can match `/home` to `/`. The sidebar sets `.active` and `aria-current="page"`. [Section tracking](#section-links) also works outside the sidebar.
- **Submenus.** Use a Bootstrap button with `type="button"`, `data-bs-toggle="collapse"`, `aria-controls="topics"` and `data-bs-target="#topics"` for a panel with `id="topics" class="collapse"`. Give nested panels unique IDs. Add `data-by-submenu="flyout"` to open beside the trigger above `48rem` in browsers with popovers and CSS anchor positioning. Full-width sidebars always use inline accordions. Leaving a hover preview closes its flyouts. Without the jQuery Collapse plugin, links stay visible and the triggers are disabled. Call `bySidebar.initSubmenus()` after loading the plugin or adding buttons.
- **Branding.** With `_common.css`, use a sized `<div class="has-background-contain" role="img" data-sidebar-logo="Site name"></div>` and set its `background-image` in CSS. Use `<strong class="wordmark">SPA<span>.php</span></strong>` inside `.bywr-sidebar-header` as in the [demo sidebar](demo/sidebar.php). In a routed app, `<small data-sidebar-version></small>` shows available versions such as `app: v1.2.3 · spa: v24`. It omits an empty or default `bySPA.APP_VERSION`.

### Shared UI without routing

Use this entry point when several controls share a page. Keep the sibling scripts and stylesheets in the same directory as `_common.js` and `_common.css`.

```html
<link rel="stylesheet" href="./spa.php/css/bootstrap.min.css" />
<link rel="stylesheet" href="./spa.php/_common.css" />
<div id="bywr-accessibility"></div>
<main class="bg-body text-body p-3" data-theme-surface data-bs-theme="dark">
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

Place `#bywr-accessibility` beside `#spa-loader` in the shell to keep the tools available during the first request and across page changes.

The bundled and complete editions already contain the shared modules and the loader. Load jQuery before `spa.bundle.js`. The complete edition includes jQuery.

### Panel and menu motion

Use `byCommon.setVisibility([[panel, true], [other, false]], { resize: ".panel-group" })` to slide and fade elements together. Each pair takes one element or jQuery object and its desired visibility. Exiting content becomes inert before it is hidden. The promise resolves to `false` if a newer request supersedes an element or a target is missing.

- Omit `resize` for fixed layouts. Otherwise the nearest matching parent resizes once per batch. For a separate content change, pass `byCommon.resizeContainers()` a Map of parent elements to their pre-change heights from `getBoundingClientRect().height`.
- Pass `{ animate: false }` for initial state. The shared `no-motion` class on the root or body disables these effects.
- Call `byCommon.initSelect2Motion(select)` after initializing Select2 to slide its dropdown and sweep the highlighted option. Before destroying an open control, use `$(select).off(".byCommonMotion").select2("close").select2("destroy")`.
- Add `modal-slide` to a Bootstrap `.modal.fade` for a horizontal entrance and exit, or `collapse-fade` to a vertical `.collapse` for a fade while expanding.

## Application layout

Keep the application shell, initializer, routes, pages, components, dictionaries and assets outside the framework submodule.

```text
application-root/
|-- home.php        # Shell and route entry point
|-- _init.php       # Application initializer
|-- _routes.php     # Route table
|-- .htaccess       # Rewrite rules, or equivalent Nginx configuration
`-- spa.php/        # Framework
```

1. Start with the application files from the [quick start](#quick-start). Keep a separate initializer and route table for each app.
2. Load `_init.php` and `_routes.php` (which defines `$routes`) before `_router.php`; map routes/components to PHP pages.
3. Route non-file requests to `home.php?uri=...`. Update server rules if you rename the shell.
4. Load jQuery and any UI libraries before `_functions.js`, `_common.js` and `_spa.js`, in that order.

The demo uses its parent as the framework root. Keep application `.env`, Composer files, and configuration outside the framework; use `.env.example` when needed.

| Files                                      | Purpose                                              |
| ------------------------------------------ | ---------------------------------------------------- |
| `_init.php`, `_router.php`                 | Bootstrap, route resolution, and browser state.      |
| `_spa.js`                                  | AJAX navigation, history, components, and lifecycle. |
| `_functions.php`, `_functions.js`          | Server/browser utilities and request helpers.        |
| `_common.php`, `_common.js`, `_common.css` | Defaults, shared UI, and styles.                     |
| `_auth.php`, `_config.php`, `_plugins.php` | Optional sessions/CSRF, MySQL, and Composer setup.   |
| `_error.php`                               | Standalone HTTP error page.                          |
| `css/`, `js/`, `img/`, `cacert.pem`        | Bundled libraries, assets, and cURL certificates.    |

Application `_common.php`, `_auth.php`, `_config.php`, and `_plugins.php` can extend framework setup. See [standalone controls](#standalone-controls) for the files each feature requires. Remote integrations need their services.

Since v14, `_var.php` is `_init.php`; update old includes. No compatibility alias exists.

## Navigation

SPA v24 requires two containers in the application shell. The router creates either one if missing. An empty navigation container stays hidden and makes no request of its own.

```html
<nav id="spa-nav"></nav>
<main id="spa-content"></main>
```

- Fragments use POST and path history. Route GET/POST values override `/$/` parameters, which override queries. Component GET values override URI queries; `uri=false` remains authoritative.
- Only the first `?` separates path/query; later question marks remain in values. `get_url_param()` also reads hash queries.
- Navigation emits `bySPA:before-unload`, then one `bySPA:load` or `bySPA:error`. Error details are `{ navigationId, url, status, error }`; status `0` means no transport status. `bySPA.REQUEST_TIMEOUT` defaults to 30 seconds.
- Superseded work stops, including when lifecycle listeners start another navigation. Unknown routes report one error; failed error-page loading adds none. FILE routes leave without a load event; initial routes rejected by PHP never begin a browser lifecycle.
- `HOME_PATH` resolves requests/history. Ordinary same-origin clicks route, including root-relative virtual paths. Modified/middle clicks, targets, downloads, and `custom-folder="true"` stay native. Smooth scrolling requires an existing ID in the same document, origin, path, and query.
- `bySPA.VERSION` identifies the framework; `bySPA.APP_VERSION` identifies the application.

Fragments are trusted application HTML. Ordered external/inline scripts, `defer`, and modules retain source order and attributes; explicit external `async` scripts run independently. Failures log and continue; stale fragments stop. `bySPA:load` waits for ordered page/component scripts. Sequencing uses `async`/`await`; public requests retain jQuery promises.

Error pages replace the document; Back reloads a clean runtime, even while error-page scripts load.

### Loader and content animations

[`_transitions.js`](_transitions.js) reads the animation attributes with or without the SPA router. To set one from JavaScript, use `element.setAttribute("data-spa-in", "fadeIn")`. Load the stylesheet that defines the keyframes, such as [Animate.css](css/animate.min.css), and omit the `animate__` prefix.

```html
<div id="spa-loader" data-spa-in="none" data-spa-out="fadeOut">Loading…</div>

<div id="tracks" data-spa-children-out="fadeOutLeft" data-spa-children-in="fadeInRight">
  <strong>Track title</strong>
  <span>Artist</span>
</div>
```

| Target | Entrance | Exit | Loop after entrance |
| --- | --- | --- | --- |
| Element | `data-spa-in` | `data-spa-out` | `data-spa-loop` |
| Direct children | `data-spa-children-in` | `data-spa-children-out` | `data-spa-children-loop` |

The router applies these attributes to the shell, loader, pages and components, including retained sidebar sections. Each child can override a phase. For all six attributes, `"none"` or `""` turns off that phase, including any inherited effect. The same values work as names in `byTransition.in()`, `.out()` and `.loop()`.

Omitting `data-spa-out` on the loader keeps the built-in fade. Setting `data-spa-out="none"` hides it immediately when ready. An unrecognized exit name still falls back to the fade.

On first load the loader and its children appear immediately. Loops and the configured exit still run.

On later navigations the router starts requests immediately and keeps the outgoing page in place until the loader and its children finish entering. It then renders the new page as soon as the response is ready. A sidebar above the loader can refresh during the entrance. Loops never delay dismissal.

`byCommon.GLOBAL_TRANSITION_DURATION` sets milliseconds **per direction**. The default gives the loader 300 ms to enter and 300 ms to exit. Zero or `no-motion` skips both.

For your own updates, use `byTransition.swap()` so the old content can leave before the replacement appears. Repeated updates during the same exit share it and only the latest update runs. Without exits, the callback runs immediately.

```js
byTransition.swap("#tracks", (tracks) => {
  tracks.querySelector("strong").textContent = "Next track";
  tracks.querySelector("span").textContent = "Next artist";
});
```

Calling `byTransition.in(element)` without a name starts the declared entrances and loops in that subtree. `byTransition.out(element)` stops them and returns the exit animations. If another script changes the DOM, `byTransition.watch(element, { children: true })` can replay entrances and loops after changes. Disconnect the watcher when finished.

<details>
<summary>42 loader exits included in Animate.css</summary>

- **Slide** `slideOutDown`, `slideOutLeft`, `slideOutRight`, `slideOutUp`
- **Fade** `fadeOut`, `fadeOutDown`, `fadeOutLeft`, `fadeOutRight`, `fadeOutUp`
- **Long fade** `fadeOutDownBig`, `fadeOutLeftBig`, `fadeOutRightBig`, `fadeOutUpBig`
- **Diagonal fade** `fadeOutTopLeft`, `fadeOutTopRight`, `fadeOutBottomRight`, `fadeOutBottomLeft`
- **Zoom** `zoomOut`, `zoomOutDown`, `zoomOutLeft`, `zoomOutRight`, `zoomOutUp`
- **Bounce** `bounceOut`, `bounceOutDown`, `bounceOutLeft`, `bounceOutRight`, `bounceOutUp`
- **Rotate** `rotateOut`, `rotateOutDownLeft`, `rotateOutDownRight`, `rotateOutUpLeft`, `rotateOutUpRight`
- **Back** `backOutDown`, `backOutLeft`, `backOutRight`, `backOutUp`
- **Flip and roll** `flipOutX`, `flipOutY`, `hinge`, `rollOut`
- **Light speed** `lightSpeedOutRight`, `lightSpeedOutLeft`

</details>

### Persistent components

Persistence is optional. Add `data-spa-persist` to a component container to keep its DOM and scripts mounted across routes using the same file and language. On `#spa-nav`, the value `above-loader` keeps the sidebar above the loader and below accessibility tools until the loader exits.

```html
<nav id="spa-nav" data-spa-persist="above-loader"></nav>
```

When the language changes, the router requests translated content. A persistent `#spa-nav` keeps its sidebar frame and transitions the contents of its direct `.bywr-sidebar-content` sections when both versions use the same unique section IDs in the same order. Keep translated content inside those sections. Return a single sidebar without scripts. Other component layouts use normal replacement.

Ordinary page parameters do not invalidate a persistent component. Use this only for independent content. Call `bySPA.reloadComponent()` with the selector and file to force a refresh when application state changes. Set the route's `"nav#spa-nav"` component to `""` to clear it on public pages or logout. Omitting the slot leaves it untouched.

### Page scripts

Load libraries once in the shell. Each visit runs the fragment's script in the same document. Keep page variables inside a jQuery ready callback so a second visit can declare them again. The callback can run after `bySPA:load`. Code that needs to observe that event should subscribe in the shell.

```html
<button type="button" id="add-note">Add note</button>
<ul id="notes"></ul>
<script>
  $(() => {
    const notes = $("#notes");
    const watcher = byTransition.watch(notes[0]);
    $("#add-note").on("click", () => notes.append($("<li>").text("New note")));
    $(document).one("bySPA:before-unload", watcher.disconnect);
  });
</script>
```

The shell supplies jQuery and [`byTransition`](#page-transitions). Each click updates the current list. The one-time cleanup releases its observer before the next navigation. Use the same pattern for timers, players and listeners attached to `window` or `document`. See the [video fragment](demo/video.example.php) for a working page script.

### Section links

Use an ordinary link such as `href="#resume"` and give its section `id="resume"`. On each page load, `byCommon.init()` tracks the section crossing the middle of the viewport and marks every matching link with `.active` and `aria-current="location"`. The sidebar is optional. Call `byCommon.initSections()` to refresh the links after adding sections dynamically.

Same-page links scroll the nearest scrollable panel or the document. Set `byCommon.GLOBAL_TRANSITION_DURATION = 0` for instant jumps. The accessibility motion setting also disables animation. Set `scroll-margin-top` in rem on a section to clear a fixed header. The existing `byCommon.SECTION_TOP_OVERHEAD` option accepts a numeric scroll offset. Hash routes such as `#/home` stay intact.

### Route metadata

Add an optional `METADATA` map alongside `COMPONENT`. The `title`, `description`, and `image` strings supply the matching Open Graph and Twitter Card tags. `canonical` also sets `og:url`. Set `robots` or individual social fields such as `og:title`, `og:type`, and `twitter:card` directly. Explicit social fields take precedence. Use absolute public URLs for links and images.

On navigation, the router updates the head before the fragment loads and reapplies declared values when the current route finishes. Leaving the route restores existing shell tags and removes tags it added. FILE routes keep the file's own response.

```php
"/kit" => ["URI" => "/kit.php", ...$ROOT_COMPONENTS, "METADATA" => ["title" => "UI Kit", "canonical" => "https://example.org/kit"]],
```

After `_router.php`, include `<?= render_route_metadata($routeMetadata, $defaults) ?>` inside `<head>`. Supply the site's default fields in `$defaults`, or omit the second argument. Let the helper render those fields once. It writes the preview into the HTTP response and preserves defaults for later navigation. See `demo/home.php`.

## Runtime helpers

1. [Storage and shared UI](#storage-and-shared-ui)
2. [Shared UI language](#shared-ui-language)
3. [Remember a page theme](#remember-a-page-theme)
4. [Theme overrides](#theme-overrides)
5. [Field variants](#field-variants)
6. [Compressed URL data](#compressed-url-data)

### Storage and shared UI

`byStorage` scopes keys to the application root and migrates legacy keys. A failed write or removal falls back in memory for that key until an explicit change succeeds. Cookie consent defaults to light mode and uses the saved app language or the page language. Reimporting helpers preserves storage and active navigation.

For [shared UI](#shared-ui-without-routing) diagnostics, set `byCommon.INIT_WARNINGS = true` or call `byCommon.init({ showWarn: true })`. `byCommon.initSelect2Keyboard()` enables keyboard selection. `byCommon.initBootstrap({ tooltipsOnly: true, root, refreshTooltips: true })` refreshes scoped tooltips. Single-select arrows commit the highlighted item and keep the list open. Multi-selects require confirmation. Modal cleanup disposes controls owned by the closing element.

### Shared UI language

The controls follow `<html lang>`, then the browser language. Regional tags such as `es-CO` use their base language. Built-in languages are English (`en`), Spanish (`es`), Portuguese (`pt`), French (`fr`), German (`de`), Italian (`it`), Japanese (`ja`) and Simplified Chinese (`zh`). Missing labels fall back to English.

- Use `bySidebar.init({ lang: "pt" })` or `byPrivacy.init({ lang: "pt" })` to choose a language independently. The sidebar, privacy panel, font picker and accessibility toolbar each expose `setLanguage("fr")` and `setLanguage("auto")`. Extend a control's `locales` object before mounting it.
- The sidebar handles the menu button and its tooltip. Use `data-sidebar="language"`, `"rights"`, `"made_with"` or `"by"` on text spans, `<i class="fas fa-heart" role="img" data-sidebar-label="love"></i>` for a localized heart, `data-sidebar-logo="Site name"` on the logo, and `data-sidebar-language="es"` on a language link. The app still owns its routes and navigation text.
- Privacy accepts a plain `message` or a map such as `{ en: "Your message", es: "Tu mensaje" }`. Switching languages preserves the current choice.
- Load Select2 and Swiper before `_common.js` to localize searches and carousel announcements. Explicit widget options take precedence. For other widgets, use `i18n: byCommon.widgetLabels("pickr")` or spread `...byCommon.widgetLabels("dropzone")` into the widget options. Pass a second argument such as `"it"` to override the page language.
- `byCommon.initVideo()` sets Video.js labels, caption settings and shortcut tips when the player starts. A player-specific `language` takes precedence. Modal actions, request errors, theme switches and default button messages also follow the page language. Custom `byCommon.randomCTAMessage()` groups can include `locales` keyed by language alongside the fallback `messages` array. Application copy, media tracks and server responses stay with the application.

### Remember a page theme

Mark the page and any surfaces that should change with it. `byCommon` restores the preference on startup and updates new controls after navigation.

```html
<body data-theme-surface data-bs-theme="dark">
  <button type="button" class="theme-toggle" data-theme-toggle></button>
</body>
```

A valid `?theme=dark` or `?theme=light` sets the initial preference. Otherwise the saved choice wins over the page default. A later click overrides the original query. Use `data-theme-choice="light"` and `data-theme-choice="dark"` for separate buttons. Their `aria-pressed` values track the selection.

The first marked surface selects the storage key. The default is `APP_THEME`. With `set_cookie` from `_functions.js`, changes to that preference also update the `theme` cookie read by SPA.php. Give the surface a value such as `data-theme-surface="DEMO_THEME"` for a separate preference. Standalone pages in the same directory share the app's storage namespace. With storage blocked, the choice lasts for the current document.

Call `byCommon.initTheme()` after manually inserting controls. Leave independent previews unmarked and use `byCommon.toggleTheme(target, options)` to style them separately.

Page toggles fade the palette once over `0.25s` (`--transition-color-duration`) in browsers with typed view transitions. The switch moves on the shared curve. `byCommon.toggleTheme()` returns the selected theme immediately and applies it during the next view update. Explicit assignments, isolated previews and browsers without support apply synchronously. Pass `{ animate: false }` when a caller needs the updated attributes before returning.

### Theme overrides

Load your stylesheet after `_common.css` and override only the settings your app uses. For example, the sidebar accent controls both the hover and active indicators.

```css
:root {
  --page-bg: #000;
  --page-color: #eee;
  --sidebar-accent: #faa;
  --accessibility-top: 25vh;
}
```

Marked pages default to dark. Set `data-bs-theme="light"` on the first marked surface for a light default. Unmarked panels still inherit their parent's theme. Glass fields, accordions, sidebar flyouts, `.app-content`, Dropzone previews, scrollbars and `#spa-loader` follow the nearest theme.

Text and links wrap at word boundaries by default. Use Bootstrap's `.text-nowrap` to keep a label on one line or `.text-break` to split a long URL. Set `--page-line-height` on `:root` to adjust the spacing within wrapped text (default `1.25`). Use separate `<p>` elements for a paragraph gap and `<br>` for a line break within a paragraph.

Apply a size class to a component or a wrapper. Try **UI scale** in the kit. The closest preset sets `--ui-scale`, so a nested `.ui-md` restores the base sizes. The root font, body text and sidebar width stay independent.

| Class    | Multiplier | Setting      |
| -------- | ---------- | ------------ |
| `.ui-xs` | 0.75       | `--scale-xs` |
| `.ui-sm` | 0.85       | `--scale-sm` |
| `.ui-md` | 1          | Reset        |
| `.ui-lg` | 1.15       | `--scale-lg` |
| `.ui-xl` | 1.25       | `--scale-xl` |

For finer control, set `--ui-scale` directly. Headings, menus, buttons, fields and accordions also multiply it by `--heading-scale`, `--menu-scale`, `--button-scale`, `--control-scale` and `--accordion-scale`, respectively. Each defaults to 1.

```css
.checkout {
  --ui-scale: 1.25;
  --button-scale: 0.8; /* Keep button text and padding at their base sizes. */
  --form-control-height: 3rem; /* Inputs and pickers render at 3.75rem. */
}
```

Adjust panel spacing with `--content-spacing`, labels with `--field-label-gap` and icons with `--icon-gap` and `--inline-logo-height`. The same UI scale applies to `--spinner-size`, `--loader-size`, `--swiper-control-size` and `--dropzone-preview-size`.

Use a component modifier on the element or its parent for a local adjustment. At the default UI scale, `.accessibility-lg` adds 15% to `--accessibility-size`, so a `3rem` button becomes `3.45rem`.

| Component               | Small               | Large               | Base setting               |
| ----------------------- | ------------------- | ------------------- | -------------------------- |
| Accessibility buttons   | `.accessibility-sm` | `.accessibility-lg` | `--accessibility-size`     |
| Theme switch            | `.theme-toggle-sm`  | `.theme-toggle-lg`  | `--theme-toggle-font-size` |
| Floating action buttons | `.fab-sm`           | `.fab-lg`           | `--fab-font-size`          |
| Field labels            | `.form-label-sm`    | `.form-label-lg`    | `--field-label-scale`      |

Use `.btn` for buttons with wrapping labels and matching icons. Add `.bg-links` to a group of custom links with filled hover backgrounds to clear their shadows on hover.

Accordions use tinted glass by default. Open headers use the theme's primary foreground with `--accordion-active-tint` (20%). Keep padding and grid classes on the inner `.accordion-body` so Bootstrap can animate the outer `.accordion-collapse` all the way to zero.

Glass panels mix `--primary-color` into `--glass-light-color` or `--glass-dark-color`. Set `--glass-tint` to adjust the mix (default `5%`) or use `0%` for the base color. Opacity (`--glass-opacity: 75%`) and blur (`--backdrop-blur: 0.5rem`) are independent.

Use `.bg-glass` on a custom panel. Apply the following classes to a glass component or a parent. For example, `class="bg-glass glass-tint-25 glass-opacity-50 glass-blur-25"` gives the background a 25% primary tint, 50% opacity and a `0.25rem` blur.

| Class                               | Unit                | Available suffixes                            |
| ----------------------------------- | ------------------- | --------------------------------------------- |
| `.glass-tint-*`, `.glass-opacity-*` | Percent             | 0, 5, 10, 25, 50, 75, 90, 95, 100             |
| `.glass-blur-*`                     | Hundredths of a rem | 0, 5, 10, 25, 50, 60, 65, 75, 85, 90, 95, 100 |

`.glass-blur-10` sets `--backdrop-blur` to `0.1rem` and `.glass-blur-100` sets it to `1rem`. `.blurred` blurs the element itself. `.bg-blurred` blurs the backdrop. Both support `-subtle` and `-subtlest` for half and quarter strength through `--blur-scale`. Use `.no-blur` to disable both effects.

Use `--bywr-submenu-bg` and `--bywr-submenu-color` for a branded flyout, or `--loader-bg` and `--loader-color` for a custom loader.

### Field variants

Wrap a `.form-label` and its `.form-control` in `.field-bootstrap`, `.field-shards` or `.field-material`. The same wrapper accepts `data-field="bootstrap"`, `data-field="shards"` or `data-field="material"`. Choose one spelling. Set `--field-accent` on the wrapper to customize the focus color.

`.form-label` defaults to `0.75rem` with a `0.25rem` gap. Use `.form-label-sm` to reduce the label size by 15% or `.form-label-lg` to increase it by 15%. Material labels use the selected size when floating and `1rem` inside an empty field.

```html
<div class="field-material">
  <label class="form-label" for="username">Username</label>
  <input class="form-control" id="username" name="username" autocomplete="username" placeholder=" " />
</div>
```

Use `.field-material-glass` or `data-field="material-glass"` for a translucent Material field. It defaults to light and follows the nearest explicit Bootstrap theme. Add a decorative `.field-icon` with `aria-hidden="true"` inside the wrapper for a leading icon.

For Material inputs and textareas, keep the placeholder space so the label can rest inside an empty field. Focus or a value lifts it. A `.form-select` keeps the label above its options. See the [UI kit source](demo/kit.html) for working examples.

### Compressed URL data

Load [`_functions.js`](_functions.js) as a classic script. Its data and URL helpers work on a plain page. Route metadata, modals and HTTP helpers use jQuery. Modals also need Bootstrap, and the request and WebSocket helpers use `byStorage`.

```html
<output id="restored"></output>
<script src="./spa.php/_functions.js"></script>
<script type="module">
  const token = await compress_url_data(JSON.stringify({ theme: "dark" }));
  const settings = JSON.parse(await decompress_url_data(token));
  document.querySelector("#restored").textContent = settings.theme;
</script>
```

Both functions return Promises and require native `CompressionStream` and `DecompressionStream` with `deflate-raw`. The token uses unpadded Base64url. `decompress_url_data(token, maxBytes = 1048576)` rejects malformed input, invalid UTF-8 and expanded output above the byte limit. Supply a positive safe integer to change that limit. Validate restored values before using them in your app.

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

SPA.php owns the shared source. Keep `_load.js`, `_transitions.css`, `_transitions.js`, `_fonts.css`, `_fonts.js`, `_functions.js`, `_accessibility.css`, `_accessibility.js`, `_sidebar.css`, `_sidebar.js`, `_privacy.css`, `_privacy.js`, `_common.css`, and `_common.js` identical across both SPAs. `_spa.js`, routing, transport, history, and application bootstrap retain host-specific behavior.

Follow [`_common.js`](_common.js) when adding a shared module. Inside the wrapper, create or reuse the global, bind it to a local `const` and return if `initialized` is set. Check required libraries before attaching methods. Set `initialized = true` after installing the API. This keeps repeat imports safe while allowing `init()` to bind new markup. [`byLoad`](_load.js) and [`byTransition`](_transitions.js) keep callable globals. Only `_spa.js` sets `bySPA.initialized`, so the application can configure routes first.

For upgrades, review changes, reconcile application-owned `_init.php`/`_routes.php` without losing settings, and run framework/consumer checks. Submodule updates do not update copied initializers; neither repository synchronizes the other automatically.

### Checks

See [shared SPA checks](__tests__/SPA_PARITY.md) to compare working trees or run the pinned reference tests.

```sh
php __tests__/test_functions.php
node --test __tests__/common.test.js __tests__/fragment_scripts.test.js __tests__/routing.test.js __tests__/storage.test.js __tests__/fonts.test.js __tests__/parity.test.js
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

[MIT](LICENSE.md) · Copyright (c) Andrés Trujillo [Mateus] @byUwUr
