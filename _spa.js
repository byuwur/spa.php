"use strict";
/*
 * File: _spa.js
 * Desc: Manages the Single Page Application (SPA) functionality, including routing, state management, and AJAX loading of content.
 * Deps: jQuery, _functions.js
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

/**
 * Initializes global object and assigns its properties.
 * This IIFE (Immediately Invoked Function Expression) ensures bySPA object exists globally
 * (typically on `window` in a browser) to avoid pollution and conflicts in the global namespace.
 * @param {Object} global - The global object, usually `window` in a browser.
 * @returns {unknown}
 */
(function (global) {
  // ===== INITIALIZATION =====
  global.bySPA = global.bySPA || {};
  const bySPA = global.bySPA;
  if (bySPA.initialized) return;
  const $ = global.jQuery;
  if (typeof $ !== "function") return console.error("Init _spa.js FAILED. No jQuery found.");

  // ===== METADATA =====
  bySPA.VERSION = "24"; // 2026-12-20

  // ===== STATE =====
  // Initializes values retrieved from localStorage and sets up environment variables.
  bySPA.URI = byStorage.getItem("URI") ?? "/";
  bySPA.URL = byStorage.getItem("URL") ?? bySPA.URI;
  bySPA._GET = parse_json(byStorage.getItem("_GET")) ?? {};
  bySPA._POST = parse_json(byStorage.getItem("_POST")) ?? {};
  bySPA.HISTORY_INDEX = -1;
  bySPA.APP_ENV = byStorage.getItem("APP_ENV") ?? "PROD";
  bySPA.APP_VERSION = byStorage.getItem("APP_VERSION") ?? "0.1by";
  bySPA.ROUTES = parse_json(byStorage.getItem("ROUTES")) ?? {};
  bySPA.TO_HOME = byStorage.getItem("TO_HOME");
  bySPA.HOME_PATH = byStorage.getItem("HOME_PATH");
  bySPA.HISTORY_PATH = [];
  bySPA.NAVIGATION_ID = 0;

  bySPA.REQUEST_TIMEOUT ??= 30000;
  const componentRequests = new WeakMap();
  let fileNavigation = false; // Flags if you come from a FILE route
  let errorNavigation = false; // A replaced document needs a clean runtime on Back.

  // ===== HELPERS =====
  /**
   * Replaces one fragment and executes its scripts in source order. Ordered external scripts
   * and modules are awaited, script failures are non-fatal, and stale navigation stops the work.
   * @param {Element} target Element whose contents will be replaced.
   * @param {string} html Trusted application fragment HTML.
   * @param {number} navigationId Navigation generation that owns the fragment.
   * @param {boolean} replaceDocument Whether to intentionally replace the full document.
   * @param {function(): boolean} isCurrent Whether the request still owns this target.
   * @return {Promise<string|null>} Inserted HTML, or null when navigation ownership was lost.
   */
  async function setHTML(target, html, navigationId, replaceDocument = false, isCurrent = () => navigationId === bySPA.NAVIGATION_ID) {
    if (!isCurrent()) return null;
    // Keep scripts inert until their turn. jQuery HTML insertion would execute them immediately.
    let root;
    if (replaceDocument) {
      target.innerHTML = html;
      root = target;
    } else {
      const template = document.createElement("template");
      template.innerHTML = html;
      root = template.content;
      if (target.firstChild && target.id !== "spa-content") {
        const exits = motion?.out(target);
        if (exits?.length) await Promise.allSettled(exits.map((animation) => animation.finished));
        if (!isCurrent()) return null;
      }
      if (target === retainedNav && global.bySidebar?.refresh?.(root)) {
        motion?.in(target);
        return html;
      }
      if (target.id === "spa-content" && retainedNav) global.bySidebar?.preparePage?.(root);
    }
    const scripts = [...root.querySelectorAll("script")].map(function (script) {
      const placeholder = document.createComment("bySPA script");
      script.replaceWith(placeholder);
      return { script, placeholder };
    });
    if (!replaceDocument) target.replaceChildren(root);

    for (const { script: original, placeholder } of scripts) {
      // Script failure -> continue. Stale navigation -> stop.
      if (!isCurrent() || !placeholder.isConnected) return null;
      const script = document.createElement("script");
      for (const attr of original.attributes) script.setAttribute(attr.name, attr.value);
      script.textContent = original.textContent;
      const hasSource = original.hasAttribute("src");
      const isModule = (original.getAttribute("type") || "").trim().toLowerCase() === "module";
      let settled;
      if (hasSource || isModule) {
        settled = new Promise((resolve) => {
          const finish = (event) => {
            script.removeEventListener("load", finish);
            script.removeEventListener("error", finish);
            if (event.type === "error" && hasSource && isCurrent()) console.error(`SPA fragment script failed to load: ${script.src || original.getAttribute("src")}`);
            resolve();
          };
          script.addEventListener("load", finish);
          script.addEventListener("error", finish);
        });
      }
      placeholder.replaceWith(script);
      // Explicit async external scripts keep independent timing and do not delay the route.
      if (settled && !(hasSource && original.hasAttribute("async"))) await settled;
    }
    if (!isCurrent()) return null;
    if (!replaceDocument) motion?.in(target);
    return html;
  }

  /** Keep a navigation container even on pages without a sidebar. */
  function ensureNavigation() {
    if ($("#spa-nav").length) return;
    console.warn("Navigation component (nav#spa-nav) missing. Creating it before #spa-content...");
    $("<nav>", { id: "spa-nav" }).insertBefore("#spa-content");
  }

  let motion;
  let loaderEntrance;
  let loaderExits = [];
  let retainedNav;

  /** Restore normal stacking before another navigation or a modal can cover the page. */
  function releaseNav() {
    retainedNav?.classList.remove("spa-over-loader");
    retainedNav = null;
  }

  /** The shell already shows the loader. Only animate it in on later navigations. */
  function showLoader() {
    const loader = $("#spa-loader");
    if (loader.hasClass("spa-loading") && !loaderExits.length) return;
    for (const animation of loaderExits) animation.cancel();
    loaderExits = [];
    loader.addClass("spa-loading").show();
    if (bySPA.NAVIGATION_ID === 1) {
      motion?.loop("#spa-loader");
      return;
    }
    const entrances = motion?.in("#spa-loader");
    // Capture finished now, before an accessibility change can cancel playback.
    if (entrances?.length) loaderEntrance = Promise.allSettled(entrances.map((animation) => animation.finished));
  }

  /** Wait for the loader and its children to enter, then exit together or use the built-in fade. */
  async function hideLoader() {
    const navigationId = bySPA.NAVIGATION_ID;
    if (loaderEntrance) {
      await loaderEntrance;
      if (navigationId !== bySPA.NAVIGATION_ID) return;
      loaderEntrance = null;
    }
    const loader = $("#spa-loader");
    const duration = byCommon.GLOBAL_TRANSITION_DURATION;
    const easing = loader.css("--transition-timing") || "ease-in-out";
    loaderExits = motion?.out("#spa-loader", undefined, { duration, easing }) ?? [];
    // An explicit opt-out also suppresses the fallback when optional motion scripts are unavailable.
    const exit = (loader.attr("data-spa-out") ?? loader.parent().attr("data-spa-children-out"))?.trim().toLowerCase();
    const fade = !loaderExits.length && exit !== "" && exit !== "none";
    if (fade && duration && !loader.closest(".no-motion").length && typeof loader[0]?.animate === "function") {
      loaderExits.push(loader[0].animate({ opacity: [1, 0] }, { duration, easing }));
    }
    if (loaderExits.length) await Promise.allSettled(loaderExits.map((animation) => animation.finished));
    // Disabling motion ends this exit. A newer navigation still needs the loader.
    if (navigationId !== bySPA.NAVIGATION_ID) return;
    loaderExits = [];
    loader.hide().removeClass("spa-loading");
    releaseNav();
  }

  /**
   * Keep the outgoing page in place while the loader enters and the next request runs.
   * @param {number} navigationId Navigation that owns the outgoing page.
   * @returns {Promise<void>} Resolves after the outgoing page and incoming loader finish moving.
   */
  async function clearContent(navigationId) {
    const content = $("#spa-content");
    const exits = content[0]?.firstChild && motion?.out(content[0]);
    if (exits?.length) await Promise.allSettled(exits.map((animation) => animation.finished));
    if (loaderEntrance) await loaderEntrance;
    if (navigationId === bySPA.NAVIGATION_ID) content.empty();
  }

  /**
   * Pushes the current state to the browser's history stack.
   * @param {string} url The URL to push to the history stack.
   * @returns {void}
   */
  function historyPush(url) {
    bySPA.HISTORY_PATH = bySPA.HISTORY_PATH.slice(0, bySPA.HISTORY_INDEX + 1);
    bySPA.HISTORY_INDEX++;
    bySPA.HISTORY_PATH[bySPA.HISTORY_INDEX] = url;
    history.pushState({ index: bySPA.HISTORY_INDEX, url }, "", `${bySPA.HOME_PATH}${url}`);
  }

  /**
   * Replaces the current history state without creating a new entry.
   * @param {string} url The URL to store in the current history entry.
   * @returns {void}
   */
  function historyReplace(url) {
    if (bySPA.HISTORY_INDEX < 0) bySPA.HISTORY_INDEX = 0;
    bySPA.HISTORY_PATH[bySPA.HISTORY_INDEX] = url;
    // Keep a direct section link until initSections can find its target in the first fragment.
    // The route in history.state stays independent of the section.
    const section = bySPA.NAVIGATION_ID === 1 && !window.location.hash.startsWith("#/") ? window.location.hash : "";
    history.replaceState({ index: bySPA.HISTORY_INDEX, url }, "", `${bySPA.HOME_PATH}${url}` + section);
  }

  /**
   * Routes the given URI within the SPA, managing state and navigation.
   * Route GET values override /$/ parameters, which override ordinary query values.
   * @param {string} [uri="/"] Application URI to resolve.
   * @return {Object|null} Resolved route/state data, or null for an unknown path.
   */
  function routeURL(uri = "/") {
    const { path, params, query, url } = bySPA.parseURL(uri);
    if (!Object.prototype.propertyIsEnumerable.call(bySPA.ROUTES, path)) return null;
    const route = bySPA.ROUTES[path] ?? {};
    // Application configuration is authoritative: route > /$/ params > query.
    const get = { ...query, ...params, ...(route?.GET ?? {}) };
    const post = { ...(route?.POST ?? {}) };
    // Routes with an empty URI keep the loaded page across repeated language changes.
    get.uri = path;
    if (route.URI === "") {
      const current = bySPA._GET.uri || bySPA.URI;
      get.uri = bySPA.ROUTES[current]?.URI ? current : "/";
    }
    bySPA.URI = path;
    bySPA.URL = url;
    bySPA._GET = get;
    bySPA._POST = post;
    const page = bySPA.ROUTES[get.uri];
    return { path, url, uri: page?.URI, file: route.FILE, get, post, component: route.COMPONENT, metadata: route.METADATA ?? page?.METADATA };
  }

  /**
   * Runs page/component lifecycle hooks after dynamic content is swapped.
   * @param {object} routing The loaded route data, including its navigationId.
   * @returns {void}
   */
  function afterLoad(routing) {
    if (typeof byCommon !== "undefined" && typeof byCommon.init === "function") byCommon.init();
    if (routing.navigationId !== bySPA.NAVIGATION_ID) return;
    if (routing.metadata) apply_route_metadata(routing.metadata);
    document.dispatchEvent(new CustomEvent("bySPA:load", { detail: routing }));
  }

  // ===== LIFECYCLE =====
  /**
   * Wait for shared controls before the first fragment can run its scripts.
   * @returns {Promise<void>}
   */
  async function init() {
    if (global.byCommon?.ready) await global.byCommon.ready;
    // Older standalone transition helpers require an explicit keyframe name.
    if (global.byTransition?.swap) motion = global.byTransition;
    console.log("SPA_VERSION=", bySPA.VERSION);
    console.log("APP_VERSION=", bySPA.APP_VERSION);
    if (bySPA.APP_ENV === "DEV") {
      console.log("TO_HOME=", bySPA.TO_HOME);
      console.log("HOME_PATH=", bySPA.HOME_PATH);
      console.log("URI=", bySPA.URI);
      console.log("URL=", bySPA.URL);
      console.log("ROUTES=", bySPA.ROUTES);
      console.log("_GET=", bySPA._GET);
      console.log("_POST=", bySPA._POST);
      console.log("HISTORY_INDEX=", bySPA.HISTORY_INDEX);
      console.log("HISTORY_PATH=", bySPA.HISTORY_PATH);
    }
    // Handles the popstate event for navigating through browser history.
    $(window).on("popstate.bySPA", function (event) {
      const e = event.originalEvent || event;
      if (errorNavigation) return window.location.reload();
      if (!e.state) return;
      bySPA.HISTORY_INDEX = e.state.index;
      bySPA.load(e.state.url ?? bySPA.HISTORY_PATH[bySPA.HISTORY_INDEX], { push: false });
      if (bySPA.APP_ENV === "DEV") console.log("HISTORY_INDEX=", bySPA.HISTORY_INDEX, "; HISTORY_PATH=", bySPA.HISTORY_PATH);
    });
    // Attaches click event handlers to links for SPA navigation.
    $(document).on("click", "a[href]", function (e) {
      if (e.defaultPrevented || (typeof e.isDefaultPrevented === "function" && e.isDefaultPrevented()) || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const nextURL = bySPA.linkURL(this);
      if (!nextURL) return;
      e.preventDefault();
      bySPA.load(nextURL);
    });
    // Reload the SPA when returning from a full FILE navigation via the browser cache.
    $(window).on("pageshow.bySPA", function (event) {
      const e = event.originalEvent || event;
      if (!e.persisted || !fileNavigation) return;
      fileNavigation = false;
      window.location.reload();
    });
    // Initial load of SPA content based on the stored URL.
    bySPA.load(`${bySPA.URL}`, { replace: true, post: bySPA._POST });
  }

  /** Keep relative requests inside the application directory, including nested deployments. */
  function homeDirectory() {
    const home = String(bySPA.HOME_PATH || window.location.origin);
    return home.endsWith("/") ? home : home + "/";
  }

  // ===== PUBLIC API =====
  /** Resolve an anchor to an application URL, or null for native browser navigation. */
  bySPA.linkURL = function (link) {
    const $link = $(link);
    const target = $link.prop("target");
    if (target || $link.is('[download], [custom-folder="true"]')) return null;
    const href = $link.attr("href");
    if (!href || href.startsWith("javascript:")) return null;
    if (href.startsWith("#")) return null;
    try {
      const absolute = new URL($link.prop("href"));
      if (absolute.origin != window.location.origin) return null;
      // Ordinary anchors belong to the browser/common scrolling handler.
      if (absolute.hash) return null;
      const home = new URL(homeDirectory(), document.baseURI);
      const insideHome = absolute.pathname === home.pathname.slice(0, -1) || absolute.pathname.startsWith(home.pathname);
      // Same-origin virtual routes may be root-relative, including unknown routes for SPA errors.
      return (insideHome ? absolute.pathname.slice(home.pathname.length - 1) || "/" : absolute.pathname) + absolute.search;
    } catch {
      return null;
    }
  };

  /**
   * Builds a fragment request URL while preserving query parameters already present in the route URI.
   * @param {string} path Route fragment path, optionally containing a query string.
   * @param {Object} [get={}] Additional GET values. These replace matching URI query values.
   * @return {string} Absolute request URL, safe for nested deployments.
   */
  bySPA.buildRequestURL = function (path, get = {}) {
    const base = homeDirectory();
    // Strip all leading slashes so a relative route cannot switch hosts or escape the mount.
    const target = new URL(String(path || "/null").replace(/^\/+/, ""), base);
    Object.entries(get).forEach(function ([key, value]) {
      if (value !== undefined && value !== null) target.searchParams.set(key, value);
    });
    return target.href;
  };

  /**
   * Parses the given URI into a path and associated parameters.
   * @param {string} uri The URI to parse.
   * @return {object} An object containing the path and parameters.
   */
  bySPA.parseURL = function (uri = "/") {
    uri = String(uri || "/").trim();
    if (uri.includes("://")) {
      try {
        const parsed = new URL(uri);
        uri = parsed.pathname + parsed.search;
      } catch (e) {
        uri = "/";
      }
    }
    uri = uri.split("#", 1)[0] || "/";
    const queryIndex = uri.indexOf("?");
    const pathInput = queryIndex < 0 ? uri : uri.slice(0, queryIndex);
    const queryInput = queryIndex < 0 ? "" : uri.slice(queryIndex + 1);
    // Ensure the URI starts with a "/" and doesn't end with one
    let pathUri = pathInput || "/";
    if (!pathUri.startsWith("/")) pathUri = "/" + pathUri;
    while (pathUri.length > 1 && pathUri.endsWith("/")) pathUri = pathUri.substring(0, pathUri.length - 1);
    const query = Object.fromEntries(new URLSearchParams(queryInput));
    const url = `${pathUri}${queryInput ? `?${queryInput}` : ""}`;
    // Handle URI parameters if present
    const separator = pathUri.indexOf("/$/");
    if (separator < 0) return { path: pathUri, params: {}, query, url };
    const path = pathUri.slice(0, separator);
    const keyValuePairs = pathUri.slice(separator + 3).split("/");
    const params = {};
    // Iterate over the parameters and store them as key-value pairs
    for (let i = 0; i < keyValuePairs.length; i += 2)
      if (keyValuePairs[i + 1] !== undefined) {
        try {
          params[decodeURIComponent(keyValuePairs[i])] = decodeURIComponent(keyValuePairs[i + 1]);
        } catch (e) {
          params[keyValuePairs[i]] = keyValuePairs[i + 1];
        }
      }
    return { path, params, query, url };
  };

  /**
   * Displays a standalone error page by intentionally replacing the full document.
   * Ordered scripts finish before temporary SPA error state is discarded.
   * @param {number} status HTTP status code.
   * @param {string} custom_error_message A custom error message to display.
   * @param {number} navigationId Navigation generation that owns the error.
   * @return {jQuery.Promise<string|null>} Error-fragment request result.
   */
  bySPA.errorPage = function (status, custom_error_message = "", navigationId = bySPA.NAVIGATION_ID) {
    const paths = [`${bySPA.HOME_PATH}/_error.php`, `${bySPA.HOME_PATH}/spa.php/_error.php`, `${bySPA.HOME_PATH}/../_error.php`];
    /**
     * Render the current accepted data into this component's owned DOM.
     * @param {unknown} data Data delivered to this operation.
     * @returns {Promise<unknown>} The resulting asynchronous value.
     */
    const render = async function (data) {
      // A late error must not replace content belonging to a newer route.
      if (navigationId !== bySPA.NAVIGATION_ID) return null;
      // Temporarily expose bySPA variables to the error page.
      bySPA.ERROR_STATUS = status;
      bySPA.ERROR_MESSAGE = custom_error_message;
      errorNavigation = true;
      // Full-document replacement is intentional.
      const inserted = await setHTML(document.documentElement, data, navigationId, true);
      // A newer navigation took ownership while error scripts were loading.
      if (inserted === null || navigationId !== bySPA.NAVIGATION_ID) return null;
      delete bySPA.ERROR_STATUS;
      delete bySPA.ERROR_MESSAGE;

      return inserted;
    };
    /**
     * Request the configured error document for the failed resource.
     * @param {string} path Path to normalize or resolve.
     * @returns {unknown}
     */
    const requestError = function (path) {
      return $.ajax({
        url: `${path}${path.includes("?") ? "&" : "?"}e=${status}`,
        type: "POST",
        data: { custom_error_message },
        dataType: "text",
        timeout: bySPA.REQUEST_TIMEOUT
      })
        .then(render)
        .catch(function (xhr, ajaxStatus, error) {
          if (navigationId !== bySPA.NAVIGATION_ID) return null;
          if (xhr?.responseText) return render(xhr.responseText);
          console.error(`Error (errorPage): ${xhr?.status} ${ajaxStatus} ${error}`, bySPA.APP_ENV == "DEV" ? xhr : "");
          return null;
        });
    };
    const loadError = async function () {
      for (const path of paths) {
        const exists = await remote_file_exists(`${path}?probe=1`);
        if (navigationId !== bySPA.NAVIGATION_ID) return null;
        if (exists) return requestError(path);
      }
      return null;
    };
    return $.when(loadError());
  };

  /**
   * Reloads a specific component to its elementID via an AJAX request.
   * @param {string} component The selector for the component to reload.
   * @param {string} file The file path to load the content from.
   * @param {object} get The GET parameters to pass.
   * @param {object} post The POST parameters to pass.
   * @param {number} navigationId Navigation generation that owns the component request.
   * @param {boolean} [reuse=false] Allow route navigation to retain a successfully mounted component.
   * @return {jQuery.Promise<string|null>|jQuery|undefined} Component request or immediate clear/validation result.
   */
  bySPA.reloadComponent = function (component, file, get, post, navigationId = bySPA.NAVIGATION_ID, reuse = false) {
    if (navigationId !== bySPA.NAVIGATION_ID) return;
    // A component keeps its identity by ID even when its classes or attributes change.
    // Attribute values can contain dots and hashes of their own.
    const selector = component.replace(/\[[^\]]*\]/g, "");
    const id = selector.match(/#([\w-]+)/)?.[1];
    if (!id) return console.warn(`Can't use Component: ID${bySPA.APP_ENV === "DEV" ? ` ${component}` : ""} isn't valid`);
    try {
      document.querySelector(component);
    } catch {
      return console.warn(`Can't use Component: ${bySPA.APP_ENV === "DEV" ? component : ""} isn't valid`);
    }

    let slot = $(`#${id}`);
    if (!slot.length) {
      console.warn(`Component ${bySPA.APP_ENV === "DEV" ? `(${component})` : " "} missing. Creating and appending to the body...`);
      // Missing slots support a tag, classes and single-quoted attributes.
      const tag = selector.match(/^[a-z]+/i)?.[0] ?? (id === "spa-nav" ? "nav" : "div");
      slot = $(`<${tag}>`).attr("id", id);
      for (const [, name] of selector.matchAll(/\.([\w-]+)/g)) slot.addClass(name);
      for (const [, name, value] of component.matchAll(/\[([\w-]+)='([^']*)'\]/g)) slot.attr(name, value);
      if ($("#spa-content").length) slot.insertBefore("#spa-content");
      else $("body").append(slot);
    }
    const target = slot[0];
    const previous = componentRequests.get(target);
    const lang = get?.lang || document.documentElement.lang;
    // Only route loads may reuse a live slot. A direct reload always replaces its request.
    const persistent = reuse && target.hasAttribute("data-spa-persist") && file && previous?.file === file && target.firstChild;
    if (persistent && id === "spa-nav") {
      retainedNav = target;
      if (target.dataset.spaPersist === "above-loader" && $("#spa-loader").length) slot.addClass("spa-over-loader");
      global.bySidebar?.closeMobile?.();
    } else if (target === retainedNav) releaseNav();
    if (persistent && previous.lang === lang) return;

    // A second language switch can arrive while the first translation is still loading.
    const request = persistent ? { ...previous } : {};
    componentRequests.set(target, request);
    const isCurrent = () => navigationId === bySPA.NAVIGATION_ID && componentRequests.get(target) === request && target.isConnected;
    if (!file || file === "null") return slot.empty();
    return $.ajax({
      url: bySPA.buildRequestURL(file, { ...get, uri: false }),
      type: "POST",
      data: { ...post },
      dataType: "text",
      timeout: bySPA.REQUEST_TIMEOUT
    })
      .then(async function (data) {
        // A retained sidebar above the loader can refresh while the loader enters.
        if (reuse && loaderEntrance && !slot.hasClass("spa-over-loader")) await loaderEntrance;
        if (!isCurrent()) return null;
        const inserted = await setHTML(target, data, navigationId, false, isCurrent);
        if (inserted !== null && isCurrent()) componentRequests.set(target, { file, lang });
        return inserted;
      })
      .catch(function (xhr, status, error) {
        if (!isCurrent()) return null;
        console.warn(`Error (component): ${xhr?.status} ${status} ${error}`, bySPA.APP_ENV == "DEV" ? xhr : "");
        slot.empty();
        return null;
      });
  };

  /**
   * Loads the SPA content for the given URL, optionally pushing the state to history.
   * @param {string} url The URL to load.
   * Each call owns a new navigation generation; older page, component, error, loader, and lifecycle results are prevented from mutating the current route.
   * Emits bySPA:before-unload, followed by bySPA:load or bySPA:error.
   * @param {object} mode History handling options (`push`, `replace`, and optional `post`).
   * @return {jQuery.Promise<string|null>|void} Page request, error request, or direct file navigation.
   */
  bySPA.load = function (url, mode = { push: true }) {
    const navigationId = ++bySPA.NAVIGATION_ID;
    const historyMode = typeof mode === "object" ? mode : {};
    document.dispatchEvent(new CustomEvent("bySPA:before-unload", { detail: { navigationId, url } }));
    // Public listeners can synchronously hand ownership to a newer navigation.
    if (navigationId !== bySPA.NAVIGATION_ID) return $.when(null);
    // Log debug information if in development mode
    if (bySPA.APP_ENV === "DEV") console.log(`loadSPA("${url}", ${parse_json(mode)})`);
    releaseNav();
    showLoader();
    if (navigationId === 1) motion?.in(document.body, undefined, { exclude: "#spa-loader" });
    const routing = routeURL(`${url}`);
    apply_route_metadata();
    if (routing?.metadata && !routing.file) apply_route_metadata(routing.metadata);
    // If routing fails, return early
    if (!routing) {
      const error = `Route "${url}" does not exist.`;
      if (historyMode.push) historyPush(`${url}`);
      if (historyMode.replace) historyReplace(`${url}`);
      document.dispatchEvent(new CustomEvent("bySPA:error", { detail: { navigationId, url, status: 404, error } }));
      if (navigationId !== bySPA.NAVIGATION_ID) return $.when(null);
      return bySPA.errorPage(404, error, navigationId).always(function () {
        if (navigationId === bySPA.NAVIGATION_ID) hideLoader();
      });
    }
    const { path, uri, file, get, post: routePost, component } = routing;
    // If a file is specified in the route, navigate to it directly
    if (file) {
      fileNavigation = true;
      return (window.location = `${bySPA.HOME_PATH}${path}`);
    }
    if (historyMode.push) historyPush(`${url}`);
    if (historyMode.replace) historyReplace(`${url}`);
    const cleared = clearContent(navigationId);
    const post = { ...routePost, ...(historyMode.post ?? {}) };
    if (bySPA.APP_ENV === "DEV") console.log("routeURL(): PATH=", path, "; URI=", uri, "; FILE=", file, "; _GET=", get, "; _POST=", post, "; COMPONENT=", component);
    // If the SPA container is missing, create the element
    if (!$("#spa-content").length) {
      if (!bySPA.reloadComponent) return window.location.reload();
      console.warn("Main Component (main#spa-content) missing. Creating and appending to the body...");
      $("<main>", { id: "spa-content" }).appendTo("body");
    }
    // Only automatic route loads may reuse a component.
    const componentLoads = [];
    for (const key in component || {}) componentLoads.push(bySPA.reloadComponent(key, component[key], get, post, navigationId, true));
    // A route may have created #spa-nav with its own classes and attributes.
    ensureNavigation();
    // Observe failures immediately while the page request and scripts continue independently.
    const componentsReady = Promise.allSettled(componentLoads);
    // Retrieve the page data
    return $.ajax({
      url: bySPA.buildRequestURL(uri ?? "/null", get),
      type: "POST",
      data: { ...post },
      dataType: "text",
      timeout: bySPA.REQUEST_TIMEOUT
    })
      .then(async function (data) {
        // Only the current navigation may insert content or complete the route lifecycle.
        await cleared;
        if (navigationId !== bySPA.NAVIGATION_ID) return null;
        const inserted = await setHTML($("#spa-content")[0], data, navigationId);
        if (inserted === null) return null;
        await componentsReady;
        if (navigationId === bySPA.NAVIGATION_ID) afterLoad({ ...routing, navigationId });
        return data;
      })
      .catch(function (xhr, status, error) {
        if (navigationId !== bySPA.NAVIGATION_ID) return null;
        apply_route_metadata();
        console.error(`Error (SPA): ${xhr?.status} ${status} ${error}`, bySPA.APP_ENV == "DEV" ? xhr : "");
        document.dispatchEvent(
          new CustomEvent("bySPA:error", {
            detail: { navigationId, url, status: xhr?.status || 0, error }
          })
        );
        if (navigationId !== bySPA.NAVIGATION_ID) return null;
        $("#spa-content").html(
          xhr?.responseText ||
            /* HTML */ `
              <pre>Error ${xhr?.status || 0}</pre>
            `
        );
        return null;
      })
      .always(function () {
        if (navigationId === bySPA.NAVIGATION_ID) hideLoader();
      });
  };

  // ===== STARTUP =====
  // Mark installed before initial loading can execute fragment scripts that import the runtime again.
  bySPA.initialized = true;
  init();
})(typeof window !== "undefined" ? window : this);
