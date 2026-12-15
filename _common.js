"use strict";
/*
 * File: _common.js
 * Desc: Contains common resources and functions that are initialized in a per-page basis instead of globally and can be used project-wide.
 * Deps: jQuery, /_functions.js
 * Copyright (c) 2026 Andrés Trujillo [Mateus] byUwUr
 */

/**
 * Initializes global object and assigns its properties.
 * This IIFE (Immediately Invoked Function Expression) ensures byCommon object exists globally
 * (typically on `window` in a browser) to avoid pollution and conflicts in the global namespace.
 * @param {Object} global - The global object, usually `window` in a browser.
 * @returns {unknown}
 */
(function (global) {
  // ===== INITIALIZATION =====
  global.byCommon = global.byCommon || {};
  const byCommon = global.byCommon;
  if (byCommon.initialized) return;
  const $ = global.jQuery;
  if (typeof $ !== "function") return console.error("Init _common.js FAILED. No jQuery found.");

  // ===== DEFAULTS =====
  // Common selectors
  byCommon.SIDEBAR_ID = "#bywr-sidebar";
  byCommon.SIDEBAR_TOGGLE_ID = "#bywr-sidebar-toggle";
  byCommon.SIDEBAR_HIDDEN_ID = "#bywr-sidebar-hidden";
  byCommon.APP_CONTAINER_SELECTOR = ".app-container";

  // These properties can be previously initialized to be overriden
  byCommon.GLOBAL_TRANSITION_DURATION ??= 300; // ms
  byCommon.COOKIE_CONSENT_READY = byCommon.COOKIE_CONSENT_READY || false;
  byCommon.SECTION_TOP_OVERHEAD = byCommon.SECTION_TOP_OVERHEAD || 0;
  byCommon.INIT_WARNINGS = byCommon.INIT_WARNINGS ?? false;
  byCommon.VIDEO_COMMON_OPTIONS = {
    controls: true,
    autoplay: true,
    preload: "auto",
    fluid: true,
    playbackRates: [0.5, 1, 1.5, 2],
    controlBar: {
      currentTimeDisplay: true,
      timeDivider: true,
      durationDisplay: true,
      remainingTimeDisplay: false,
      progressControl: true,
      fullscreenToggle: true,
      pictureInPictureToggle: true,
      playbackRateMenuButton: true,
      chaptersButton: true
    }
  };
  byCommon.fontSize = 1; // 1rem
  byCommon.CTA_BONYUR_BANK ??= {
    common: {
      weight: 65,
      messages: ["Let's do this", "You got this", "Ready when you are", "Your move", "Make it yours", "Go for it", "Have at it", "Here we go", "Let's roll", "Do your thing", "All yours", "Why wait?", "Take it away", "Go ahead"]
    },
    playful: {
      weight: 30,
      messages: [
        "Go on then",
        "Might as well",
        "Do the thing",
        "No pressure",
        "Press the thing",
        "There. That button.",
        "Well? We're waiting",
        "This counts as progress",
        "Very official",
        "Important business",
        "It'll be fine. Probably.",
        "Let's cook"
      ]
    },
    rare: {
      weight: 5,
      messages: ["Add a little BONYUR", "byUwUr was here", "Made easy, with love", "UwU responsibly", "Hágale pues", "De una", "Yogurt approves", "Peak engineering", "An important moment in computing", "For the bit", "Clip farming"]
    }
  };
  byCommon.ACCENT_COLOR_BANK ??= {
    light: { weight: 30, saturation: 35, lightness: 95 },
    neutral: { weight: 30, saturation: 10, lightness: 85 },
    pastel: { weight: 35, saturation: 55, lightness: 85 },
    dark: { weight: 5, saturation: 25, lightness: 25 }
  };

  // ===== SIDEBAR SUBMENUS =====
  const flyoutButton = 'button[data-by-submenu="flyout"][aria-controls]';
  let flyoutViewport;

  function dismissSubmenu(panel) {
    $(panel).data("dismissSubmenu", true).collapse("hide");
  }

  /** Position existing Bootstrap accordions beside their triggers on wide screens. */
  byCommon.initSubmenus = function () {
    const buttons = $(flyoutButton);
    if (!buttons.length || !("showPopover" in HTMLElement.prototype) || !CSS.supports("position-area: right span-bottom")) return;
    if (!flyoutViewport) {
      flyoutViewport = window.matchMedia("(min-width: 48rem)");
      $(flyoutViewport).on("change", byCommon.initSubmenus);
      $(document)
        .on("click keydown bySPA:before-unload", (event) => {
          const keyboard = event.type === "keydown";
          if (keyboard && (event.isDefaultPrevented() || (event.key !== "Escape" && event.key !== "ArrowLeft"))) return;
          for (const button of $(flyoutButton + '[aria-expanded="true"]')
            .get()
            .reverse()) {
            const panel = $(document.getElementById($(button).attr("aria-controls")));
            if (!panel.is("[popover]") || panel.data("dismissSubmenu")) continue;
            if (event.type === "click" && (button.contains(event.target) || (panel[0].contains(event.target) && !$(event.target).closest("a[href]").length))) continue;
            dismissSubmenu(panel);
            if (keyboard) {
              event.preventDefault();
              button.focus({ preventScroll: true });
              break;
            }
          }
        })
        .on("hide.bs.collapse", (event) => {
          $(event.target)
            .find(".bywr-flyout.show, .bywr-flyout.collapsing")
            .each((_, panel) => dismissSubmenu(panel));
        });
    }
    buttons.each(function () {
      const button = $(this);
      const panel = $(document.getElementById(button.attr("aria-controls")));
      if (!panel.length) return;
      function position() {
        if (flyoutViewport.matches) {
          panel.attr("popover", "manual");
          panel[0].showPopover({ source: button[0] });
        } else panel.removeAttr("popover");
      }
      if (panel.is(".show, .collapsing") && button.is(":visible")) position();
      if (panel.hasClass("bywr-flyout")) return;
      button.addClass("bywr-flyout-trigger");
      panel
        .addClass("bywr-flyout")
        .on("show.bs.collapse", (event) => {
          if (event.target === panel[0]) position();
        })
        .on("shown.bs.collapse", (event) => {
          // Bootstrap finishes an opening transition before it accepts a close request.
          if (event.target === panel[0] && panel.data("dismissSubmenu")) panel.collapse("hide");
        })
        .on("hidden.bs.collapse", (event) => {
          if (event.target === panel[0]) {
            panel.removeAttr("popover").removeData("dismissSubmenu");
          }
        });
      button.on("keydown", (event) => {
        if (event.key !== "ArrowRight" || !flyoutViewport.matches) return;
        event.preventDefault();
        if (button.attr("aria-expanded") !== "true") button.trigger("click");
        panel.find("a[href], button:enabled")[0]?.focus({ preventScroll: true });
      });
    });
  };

  // ===== HELPERS =====
  /**
   * Initializes the <Sidebar /> component in #spa-nav.
   * @param {Object} [options={}] Options that configure this operation.
   * @param {boolean} [options.showWarn=true] Log a warning when an optional dependency is unavailable.
   * @returns {void}
   */
  function initSidebar({ showWarn = true } = {}) {
    // Check it exists in the first place. Duh..
    const jqSidebar = $(byCommon.SIDEBAR_ID);
    if (!jqSidebar.length) {
      if (showWarn) console.warn("Can't load Sidebar if element ain't present.");
      return;
    }
    console.log(`Init <Sidebar />`);
    if (!get_cookie("SidebarExpand")) set_cookie("SidebarExpand", "on");
    // Init the rest of the elements
    const jqSidebarToggle = $(byCommon.SIDEBAR_TOGGLE_ID);
    if (!jqSidebarToggle.length && showWarn) console.warn(`Can't load Sidebar Element: "jqSidebarToggle". It doesn't exist.`);
    const jqSidebarHidden = $(byCommon.SIDEBAR_HIDDEN_ID);
    if (!jqSidebarHidden.length && showWarn) console.warn(`Can't load Sidebar Element: "jqSidebarHidden". It doesn't exist.`);
    const jqAppContainer = $(byCommon.APP_CONTAINER_SELECTOR);
    if (!jqAppContainer.length && showWarn) console.warn(`Can't load Sidebar Element: "jqAppContainer". It doesn't exist.`);
    // Ensure the overlay inside the sidebar follows it accordingly, due to being an absolute positioned inside another
    jqSidebar
      .off("scroll.byCommon")
      .on("scroll.byCommon", function () {
        const overlay = $(this).find(".overlay");
        if ($(overlay).length) $(overlay).height(`${this.scrollHeight}px`);
      })
      // Ensure the sidebar collapses when the mouse leaves the sidebar itself
      .off("mouseleave.byCommon")
      .on("mouseleave.byCommon", function () {
        if (!jqSidebarToggle.hasClass("bywr-sidebar-expanded")) jqSidebar.removeClass("bywr-sidebar-expanded");
      });
    // Toggle sidebar expansion when the sidebar toggle button is clicked
    jqSidebarToggle.off("click.byCommon").on("click.byCommon", function () {
      jqSidebarToggle.trigger("blur");
      $("#bywr-sidebar .overlay").css("height", "");
      if (!jqSidebarToggle.hasClass("bywr-sidebar-expanded")) {
        jqSidebarToggle.addClass("bywr-sidebar-expanded");
        jqSidebar.addClass("bywr-sidebar-expanded");
        jqAppContainer.addClass("bywr-sidebar-expanded");
        set_cookie("SidebarExpand", "on");
      } else {
        jqSidebarToggle.removeClass("bywr-sidebar-expanded");
        jqSidebar.removeClass("bywr-sidebar-expanded");
        jqAppContainer.removeClass("bywr-sidebar-expanded");
        jqSidebar.scrollTop(0);
        set_cookie("SidebarExpand", "off");
      }
    });
    // Expand sidebar when the hidden sidebar area is hovered
    jqSidebarHidden.off("mouseenter.byCommon").on("mouseenter.byCommon", function () {
      $("#bywr-sidebar .overlay").css("height", "");
      if (!jqSidebarToggle.hasClass("bywr-sidebar-expanded")) jqSidebar.addClass("bywr-sidebar-expanded");
    });
    // Collapse sidebar when the mouse leaves the hidden sidebar area
    jqSidebarHidden.off("mouseleave.byCommon").on("mouseleave.byCommon", function () {
      $("#bywr-sidebar .overlay").css("height", "");
      if (!jqSidebarToggle.hasClass("bywr-sidebar-expanded") && !jqSidebar.is(":hover")) jqSidebar.removeClass("bywr-sidebar-expanded");
    });
    // Expand the sidebar automatically on larger screens (min-width: 768px)
    if (window.innerWidth > 768 && get_cookie("SidebarExpand") == "on") {
      jqSidebarToggle.addClass("bywr-sidebar-expanded");
      jqSidebar.addClass("bywr-sidebar-expanded");
      jqAppContainer.addClass("bywr-sidebar-expanded");
    }
  }

  /**
   * Some other initializations for common resources in the page.
   * @returns {void}
   */
  function initMisc() {
    // Smooth scroll for links with hashes in their href (excluding empty hashes)
    $("a[href*='#']:not([href='#'])")
      .off("click.byCommon")
      .on("click.byCommon", function (event) {
        if (event.defaultPrevented || event.isDefaultPrevented() || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (this.target || $(this).is('[download], [custom-folder="true"]')) return;
        const targetURL = new URL(this.href, document.baseURI);
        const currentURL = new URL(window.location.href);
        if (targetURL.origin !== currentURL.origin || targetURL.pathname !== currentURL.pathname || targetURL.search !== currentURL.search) return;
        if (!targetURL.hash || targetURL.hash.startsWith("#/")) return;
        let target;
        try {
          target = document.getElementById(decodeURIComponent(targetURL.hash.slice(1)));
        } catch (_) {
          return;
        }
        if (!target) return;
        event.preventDefault();
        // Scroll to the target element if it exists on the same page
        $(`html, body, ${byCommon.APP_CONTAINER_SELECTOR}`)
          .stop()
          .animate({ scrollTop: $(target).offset().top - byCommon.SECTION_TOP_OVERHEAD }, byCommon.GLOBAL_TRANSITION_DURATION, "easeInOutExpo");
        // Collapse the navbar after clicking the link
        setTimeout(() => {
          $(".navbar-collapse").collapse("hide");
          if (window.innerWidth < 768 && $(byCommon.SIDEBAR_TOGGLE_ID).hasClass("bywr-sidebar-expanded")) {
            $(byCommon.SIDEBAR_TOGGLE_ID).removeClass("bywr-sidebar-expanded");
            $(byCommon.SIDEBAR_ID).removeClass("bywr-sidebar-expanded");
            $(byCommon.APP_CONTAINER_SELECTOR).removeClass("bywr-sidebar-expanded");
            $(byCommon.SIDEBAR_ID).scrollTop(0);
          }
        }, 333);
      });
    console.log("Init misc");
  }

  /**
   * Reloads Google ReCaptcha if present
   * @param {Object} [options={}] Options that configure this operation.
   * @param {boolean} [options.showWarn=true] Log a warning when an optional dependency is unavailable.
   * @returns {void}
   */
  function initCaptcha({ showWarn = true } = {}) {
    // Check it exists in the first place. Duh..
    if (typeof grecaptcha === "undefined" && !window.grecaptcha) {
      if (showWarn) console.warn("Can't load reCaptcha if script ain't present.");
      return;
    }
    try {
      $(".g-recaptcha").each((_, captchaEl) => {
        if (grecaptcha.render) grecaptcha.render(captchaEl);
        else if (showWarn) console.warn("grecaptcha not ready...");
      });
      console.log("Init captcha");
    } catch (e) {
      if (showWarn) console.warn("initCaptcha():", e);
    }
  }

  /**
   * Reloads Cookie Consent if present
   * @param {Object} [options={}] Options that configure this operation.
   * @param {boolean} [options.showWarn=true] Log a warning when an optional dependency is unavailable.
   * @returns {void}
   */
  function initCookieConsent({ showWarn = true } = {}) {
    if ($("body[data-privacy-controls]").length) return;
    if (typeof cookieconsent === "undefined" && !window.cookieconsent) {
      if (showWarn) console.warn("Can't load CookieConsent if script ain't present.");
      return;
    }
    if (byCommon.COOKIE_CONSENT_READY) return;
    try {
      cookieconsent.run({
        notice_banner_type: "simple",
        consent_type: "express",
        palette: byStorage.getItem("APP_THEME") ?? "light",
        language: byStorage.getItem("APP_LANG") || pageLanguage(),
        website_name: "[Mateus] byUwUr",
        change_preferences_selector: "#cookiePrefs"
      });
      byCommon.COOKIE_CONSENT_READY = true;
      console.log("Init CookieConsent");
    } catch (e) {
      if (showWarn) console.warn("initCookieConsent():", e);
    }
  }

  /**
   * Reloads Particles if present
   * @param {Object} [options={}] Options that configure this operation.
   * @param {boolean} [options.showWarn=true] Log a warning when an optional dependency is unavailable.
   * @returns {void}
   */
  function initParticles({ showWarn = true } = {}) {
    if (typeof particlesJS === "undefined" && !window.particlesJS) {
      if (showWarn) console.warn("Can't load Particles if script ain't present.");
      return;
    }
    const PARTICLES_CONTAINER_ID = "particles";
    if (!$(`#${PARTICLES_CONTAINER_ID}`).length) {
      if (showWarn) console.warn(`Can't find Particles.JS container (#${PARTICLES_CONTAINER_ID})`);
      return;
    }
    try {
      particlesJS(PARTICLES_CONTAINER_ID, {
        particles: {
          number: { value: 32, density: { enable: false, value_area: 0 } },
          shape: { type: "polygon", stroke: { width: 0, color: "#777" }, polygon: { nb_sides: 3 } },
          opacity: { value: 0.25 },
          size: { value: 2 },
          line_linked: { enable: true, distance: 192, color: "#777", opacity: 0.5, width: 1 },
          move: { enable: true, speed: 1, direction: "right", random: false, straight: false, out_mode: "out", bounce: false, attract: { enable: false } }
        },
        interactivity: {
          detect_on: "window",
          events: { onhover: { enable: true, mode: "grab" }, onclick: { enable: false } },
          modes: { grab: { distance: 256, line_linked: { opacity: 0.5 } } }
        }
      });
      console.log("Init Particles.JS");
    } catch (e) {
      if (showWarn) console.warn("initParticles():", e);
    }
  }

  // ===== CONTROLS =====
  /**
   * Show or hide the accessibility controls.
   * @returns {jQuery} Accessibility controls with the hide class toggled.
   */
  byCommon.accessibilityToggle = () => $("#bywr-accessibility-buttons").toggleClass("hide");

  /**
   * Accessibility text.
   * @param {string} [mode=""] Increase with plus/mas/+, decrease with minus/menos/-, or reset to 1rem.
   * @returns {void}
   */
  byCommon.accessibilityText = (mode = "") => {
    // 0.5rem min, 3rem max, 0.25rem step
    switch (mode) {
      case "plus":
      case "mas":
      case "+":
        byCommon.fontSize = Math.max(0.5, Math.min(3, byCommon.fontSize + 0.125));
        break;
      case "minus":
      case "menos":
      case "-":
        byCommon.fontSize = Math.max(0.5, Math.min(3, byCommon.fontSize - 0.125));
        break;
      default:
        byCommon.fontSize = 1;
        break;
    }
    $("html").css("font-size", `${16 * byCommon.fontSize}px`);
  };

  /**
   * Toggle the no-motion class on the document root.
   * @returns {jQuery} Root element after toggling the class.
   */
  byCommon.accessibilityMotion = () => $("html").toggleClass("no-motion");

  /**
   * Toggle the dyslexia font on the page body.
   * @returns {jQuery} Body element after toggling the class.
   */
  byCommon.accessibilityDyslexia = () => $("body").toggleClass("dyslexia");

  /**
   * Toggle extra letter spacing on the page body.
   * @returns {jQuery} Body element after toggling the class.
   */
  byCommon.accessibilityWordSpacing = () => $("body").toggleClass("word-spacing");

  /**
   * Toggle the page's link highlights.
   * @returns {jQuery} Root element after toggling the class.
   */
  byCommon.accessibilityHighlightLinks = () => $("html").toggleClass("highlight-links");

  /**
   * Keep one contrast/color-vision mode active; choosing it again clears that mode.
   * @param {string} [mode="high-contrast"] CSS class for the requested display mode.
   * @returns {jQuery|undefined} Root collection when clearing the current mode; otherwise no value.
   */
  byCommon.accessibilityHighContrast = (mode = "high-contrast") => {
    const root = $("html");
    if (root.hasClass(mode)) return root.removeClass(mode);
    root.removeClass("protanopia deuteranopia tritanopia monochropia invertchropia high-contrast").addClass(mode);
  };

  // ===== CONTROL LABELS =====
  byCommon.locales = {
    en: { light: "Switch to light theme", dark: "Switch to dark theme" },
    es: { light: "Cambiar al tema claro", dark: "Cambiar al tema oscuro" },
    pt: { light: "Mudar para o tema claro", dark: "Mudar para o tema escuro" },
    fr: { light: "Passer au thème clair", dark: "Passer au thème sombre" },
    de: { light: "Zum hellen Design wechseln", dark: "Zum dunklen Design wechseln" },
    it: { light: "Passa al tema chiaro", dark: "Passa al tema scuro" },
    ja: { light: "ライトテーマに切り替え", dark: "ダークテーマに切り替え" },
    zh: { light: "切换到浅色主题", dark: "切换到深色主题" }
  };

  /** Use the same base language for controls on a regional page. */
  function pageLanguage() {
    return (document.documentElement.lang || navigator.language || "en").trim().toLowerCase().replace("_", "-").split("-")[0];
  }

  function labelThemeToggle() {
    const lang = pageLanguage();
    const words = Object.hasOwn(byCommon.locales, lang) ? byCommon.locales[lang] : byCommon.locales.en;
    const title = $(this).attr("aria-pressed") === "true" ? words.light : words.dark;
    $(this).attr({ title, "aria-label": title });
  }

  // ===== THEME =====
  /** Mark the selected page theme, including choices in a newly loaded sidebar. */
  function syncThemeChoices(theme = $("html").attr("data-bs-theme") || "light") {
    $("[data-theme-choice]").attr("aria-pressed", function () {
      return String($(this).attr("data-theme-choice") === theme);
    });
  }

  // SPA.js can replace the document query with a hash route before DOM ready.
  const initialSearch = global.location?.search;
  let pageTheme;

  /** Restore the shared page theme and bind any newly mounted controls. */
  byCommon.initTheme = function () {
    const surfaces = $("[data-theme-surface]");
    if (!surfaces.length) {
      if ($("[data-theme-choice]").length) syncThemeChoices();
      return;
    }
    const key = surfaces.attr("data-theme-surface") || "APP_THEME";
    // Standalone demos share the storage namespace of the SPA in the same directory.
    const directory = location.pathname.slice(0, location.pathname.lastIndexOf("/")) || "/";
    const storageKey = global.byStorage ? key : `bySPA:${directory}:${key}`;
    const buttons = $("[data-theme-toggle]");

    function apply(theme, remember) {
      pageTheme = byCommon.toggleTheme("[data-theme-surface]", { theme, button: buttons });
      if (!remember) return;
      try {
        (global.byStorage || global.localStorage).setItem(storageKey, pageTheme);
        // SPA.php reads the application theme before rendering the next document.
        if (key === "APP_THEME") global.set_cookie?.("theme", pageTheme);
      } catch {
        // The current page still keeps its selection when storage is blocked.
      }
    }

    buttons
      .add("[data-theme-choice]")
      .off("click.byTheme")
      .on("click.byTheme", function () {
        apply(this.dataset.themeChoice, true);
      });

    if (pageTheme) return apply(pageTheme);
    const requested = global.bySPA?._GET?.theme ?? new URLSearchParams(initialSearch).get("theme");
    if (requested === "light" || requested === "dark") return apply(requested, true);
    let saved;
    try {
      saved = (global.byStorage || global.localStorage).getItem(storageKey);
    } catch {
      // Standalone pages can run without browser storage.
    }
    const fallback = surfaces.attr("data-bs-theme") === "dark" ? "dark" : "light";
    apply(saved === "light" || saved === "dark" ? saved : fallback);
  };

  /**
   * Applies a light/dark theme; omitting theme toggles the first target's current theme.
   * @param {string|Element} target Selector (all matches) or element.
   * @param {Object} [options={}] Theme, control, property, and stylesheet options.
   * @param {"light"|"dark"} [options.theme] Explicit theme.
   * @param {string|Element|jQuery} [options.button] Toggle button selector, element or jQuery collection.
   * @param {object} [options.properties] CSS property maps keyed by light/dark.
   * @param {string|HTMLLinkElement} [options.stylesheet] Existing stylesheet link.
   * @param {{light:string,dark:string}} [options.stylesheets] Full or relative theme URLs; omitted URLs are inferred from .light.css/.dark.css.
   * @returns {"light"|"dark"|null} Applied theme, or null if no target matches.
   * Use initTheme() for shared controls and persistence. Isolated panels keep their own state.
   * @throws {TypeError}
   */
  byCommon.toggleTheme = function (target, { theme, button, properties, stylesheet, stylesheets } = {}) {
    const elements = $(target);
    if (!elements.length) return null;
    const link = $(stylesheet).first();
    if ((stylesheet || stylesheets) && !link.is("link")) throw new TypeError("Provide an existing stylesheet link.");
    const href = link.attr("href") || "";
    // Match the mode just before the CSS extension and leave the query string or fragment intact when switching stylesheets.
    const THEME_SUFFIX = /\.(light|dark)\.css(?=[?#]|$)/i;
    if (link.length && !stylesheets && THEME_SUFFIX.test(href)) {
      stylesheets = {
        light: href.replace(THEME_SUFFIX, ".light.css"),
        dark: href.replace(THEME_SUFFIX, ".dark.css")
      };
    }
    if (link.length && (!stylesheets?.light || !stylesheets?.dark)) throw new TypeError("Provide both light/dark URLs or a .light.css/.dark.css stylesheet.");
    // The selected stylesheet owns the current theme when its URL matches a configured variant.
    const current = link.length
      ? ["light", "dark"].find((name) => {
          return new URL(stylesheets[name], document.baseURI).href === link.prop("href");
        })
      : null;
    const next = theme ?? ((current || elements.attr("data-bs-theme")) === "dark" ? "light" : "dark");
    if (next !== "light" && next !== "dark") throw new TypeError("Theme must be light or dark.");
    const keys = new Set([...Object.keys(properties?.light || {}), ...Object.keys(properties?.dark || {})]);
    elements.attr("data-bs-theme", next);
    for (const key of keys) elements.css(key, properties?.[next]?.[key] ?? "");
    if (elements.is("html, [data-theme-surface]")) syncThemeChoices(next);
    if (link.length) link.attr("href", stylesheets[next]);
    $(button)
      .attr({ "data-by-theme-toggle": "", "aria-pressed": String(next === "dark") })
      .each(labelThemeToggle);
    return next;
  };

  // ===== PUBLIC API =====
  // ===== SELECT2 KEYBOARD =====

  const select2KeyboardWidgets = new WeakSet();

  /** Commit single-select arrow navigation without closing the dropdown or selecting on hover. @returns {void} */
  byCommon.initSelect2Keyboard = () => {
    $(document)
      .off("select2:open.byCommonKeyboard", "select")
      .on("select2:open.byCommonKeyboard", "select", function () {
        const select = $(this),
          widget = select.data("select2");
        if (!widget || this.multiple || select2KeyboardWidgets.has(widget)) return;
        select2KeyboardWidgets.add(widget);
        const utils = $.fn.select2.amd.require("select2/utils");
        /** Apply the highlighted result through the existing adapter, including remote options and cancellation. @returns {void} */
        function selectHighlighted() {
          if (select.prop("disabled") || !widget.isOpen()) return;
          const highlighted = widget.results.getHighlightedResults()[0];
          const data = highlighted && utils.GetData(highlighted, "data");
          if (data?.id == null || data.disabled || String(data.id) === select.val()) return;
          const args = { data },
            selecting = { prevented: false, name: "select", args };
          widget.trigger("selecting", selecting);
          if (selecting.prevented || select.data("select2") !== widget) return;
          // The pinned Select2 adapter owns native options and input/change; bypass only close-on-select.
          widget.dataAdapter.select(data);
          if (select.data("select2") !== widget) return;
          widget.results.setClasses();
          select.trigger({ type: "select2:select", params: args });
        }
        widget.on("results:previous", selectHighlighted);
        widget.on("results:next", selectHighlighted);
      });
  };

  // ===== BOOTSTRAP LIFECYCLE =====

  /**
   * Initializes Bootstrap components, or only tooltips within a DOM subtree.
   * @param {Object} [options={}]
   * @param {boolean} [options.showWarn=true] Report missing Bootstrap or initialization failures.
   * @param {boolean} [options.tooltipsOnly=false] Skip other components and modal setup.
   * @param {Document|Element} [options.root=document] Tooltip subtree, including its root.
   * @param {boolean} [options.refreshTooltips=false] Recreate tooltips after their titles change.
   * @returns {void}
   */
  byCommon.initBootstrap = function ({ showWarn = true, tooltipsOnly = false, root = document, refreshTooltips = false } = {}) {
    if (typeof bootstrap === "undefined" && !window.bootstrap) {
      if (showWarn) console.warn("Can't load Bootstrap if script ain't present.");
      return;
    }
    try {
      // Initialize Tooltip components
      const tooltipSelector = "[data-bs-toggle='tooltip']";
      const tooltips = bootstrap.Tooltip ? $(root).find(tooltipSelector).addBack(tooltipSelector) : $();
      tooltips.each((_, tooltipEl) => {
        if (refreshTooltips) {
          // Bootstrap restores the old native title on disposal; keep the translated value.
          const title = $(tooltipEl).attr("title");
          const tooltip = bootstrap.Tooltip.getInstance(tooltipEl);
          if (tooltip && typeof tooltip.dispose === "function") tooltip.dispose();
          if (title !== undefined) $(tooltipEl).attr("title", title);
        }
        const tooltip = bootstrap.Tooltip.getInstance(tooltipEl) ?? new bootstrap.Tooltip(tooltipEl, { animation: false });
        $(tooltipEl)
          .off("pointerdown.tooltipDismiss pointerleave.tooltipDismiss")
          .on("pointerdown.tooltipDismiss pointerleave.tooltipDismiss", function () {
            tooltip.hide();
          });
      });
      if (tooltipsOnly) return;

      const route = String(window.bySPA?.URL || window.location.pathname);

      // Body-mounted modals outlive SPA content, so remove only those from the previous route.
      $("body > .modal[data-byspa-modal]")
        .filter(function () {
          return $(this).attr("data-byspa-route") !== route;
        })
        .each(function () {
          if (global.byFont && typeof global.byFont.destroy === "function") global.byFont.destroy(this);

          if (typeof $.fn.select2 === "function")
            $(this)
              .find("select.select2-hidden-accessible")
              .each((_, select) => $(select).select2("destroy"));
          const modal = bootstrap.Modal.getInstance(this);
          if (modal && typeof modal.dispose === "function") modal.dispose();

          $(this).remove();
        });

      if (!$("body > .modal.show").length) {
        $(".modal-backdrop").remove();
        $("body").removeClass("modal-open").css({ overflow: "", paddingRight: "" });
      }

      // Keep form modals above the SPA stacking context and Select2 inside its modal.
      $("#spa-content .modal").each(function () {
        const $modal = $(this).attr({ "data-byspa-modal": "true", "data-byspa-route": route }).appendTo("body");
        if (typeof $.fn.select2 !== "function") return;
        $modal.find("select:not(.select2-hidden-accessible)").each(function () {
          $(this).select2({ dropdownParent: $modal, width: "100%" });
        });
      });

      // Initialize Alert components
      $(".alert").each((_, alertEl) => bootstrap.Alert.getInstance(alertEl) ?? new bootstrap.Alert(alertEl));
      // Initialize Carousel components
      $(".carousel").each((_, carouselEl) => bootstrap.Carousel.getInstance(carouselEl) ?? new bootstrap.Carousel(carouselEl));
      // Initialize Collapse components
      $(".collapse").each((_, collapseEl) => bootstrap.Collapse.getInstance(collapseEl) ?? new bootstrap.Collapse(collapseEl, { toggle: false }));
      // Initialize Dropdown components
      $(".dropdown-toggle").each((_, dropdownEl) => bootstrap.Dropdown.getInstance(dropdownEl) ?? new bootstrap.Dropdown(dropdownEl));
      // Initialize Modal components
      $(".modal").each((_, modalEl) => bootstrap.Modal.getInstance(modalEl) ?? new bootstrap.Modal(modalEl));
      // Initialize Offcanvas components
      $(".offcanvas").each((_, offcanvasEl) => bootstrap.Offcanvas.getInstance(offcanvasEl) ?? new bootstrap.Offcanvas(offcanvasEl));
      // Initialize Popover components
      $("[data-bs-toggle='popover']").each((_, popoverEl) => bootstrap.Popover.getInstance(popoverEl) ?? new bootstrap.Popover(popoverEl, { animation: false }));
      // Initialize ScrollSpy components
      $(".scrollspy").each((_, scrollspyEl) => bootstrap.ScrollSpy.getInstance(scrollspyEl) ?? new bootstrap.ScrollSpy(scrollspyEl));
      // Initialize Tab components
      $(".nav-tabs .nav-link").each((_, tabEl) => bootstrap.Tab.getInstance(tabEl) ?? new bootstrap.Tab(tabEl));
      // Initialize Toast components
      $(".toast").each((_, toastEl) => bootstrap.Toast.getInstance(toastEl) ?? new bootstrap.Toast(toastEl));
      // Keep aria-pressed synchronized without creating a Button instance on tooltip elements
      $(".btn").each((_, buttonEl) => {
        $(buttonEl)
          .off("click.byCommonBootstrap")
          .on("click.byCommonBootstrap", function () {
            $(buttonEl).attr("aria-pressed", $(buttonEl).hasClass("active"));
          });
      });
      // Add more as needed, in case BS drops another class
      console.log("Init bootstrap");
    } catch (e) {
      if (showWarn) console.warn("initBootstrap():", e);
    }
  };

  /**
   * Initialize Google Translate in #g-translate when its script and container are available.
   * Missing dependencies and initialization failures are logged as warnings.
   * @returns {void}
   */
  byCommon.initTranslate = function () {
    if (typeof google === "undefined") return console.warn("initTranslate(): google object doesn't exist.");
    if (typeof google.translate === "undefined" && !window.google.translate) return console.warn("Can't load Google Translate if script ain't present.");
    const TRANSLATE_CONTAINER_ID = "g-translate";
    if (!$(`#${TRANSLATE_CONTAINER_ID}`).length) return console.warn(`Can't find Google Translate container (#${TRANSLATE_CONTAINER_ID})`);
    try {
      google.translate.TranslateElement({ pageLanguage: "en" }, TRANSLATE_CONTAINER_ID);
      console.log("Init Google Translate");
    } catch (e) {
      console.warn("initTranslate():", e);
    }
  };

  /**
   * Replace any existing Video.js player for this ID and attach its keyboard shortcuts.
   * Shortcuts apply only while the player is focused; this replaces the previous shared key handler.
   * Missing Video.js, missing elements, and initialization failures are logged as warnings.
   * @param {string} elementId Video element ID without #.
   * @param {Object} [optionsOverride={}] Video.js options overriding VIDEO_COMMON_OPTIONS.
   * @returns {void}
   */
  byCommon.initVideo = function (elementId, optionsOverride = {}) {
    if (typeof videojs === "undefined" && !window.videojs) return console.warn("Can't load Video.JS if script ain't present.");
    const VIDEO_CONTAINER = $(`#${elementId}`);
    if (!VIDEO_CONTAINER.length) return console.warn(`Can't find Video.JS container (#${elementId})`);
    try {
      let byVideoPlayer = videojs.getPlayer(elementId);
      if (byVideoPlayer) byVideoPlayer.dispose();
      byVideoPlayer = videojs(elementId, { ...byCommon.VIDEO_COMMON_OPTIONS, ...optionsOverride });
      console.log(`Init Video.JS("#${elementId}")`);
      // Bind keyboard shortcuts
      $(document)
        .off("keydown.byCommonVideo")
        .on("keydown.byCommonVideo", function (e) {
          if (!VIDEO_CONTAINER.is(":focus")) return; // Ignore if player is not focused
          if ($(":focus").is("input, textarea")) return; // Ignore if input is focused
          // Params
          const actions = {
              0: () => byVideoPlayer.currentTime(0), // Go to Start
              " ": () => (byVideoPlayer.paused() ? byVideoPlayer.play() : byVideoPlayer.pause()), // Spacebar
              k: () => (byVideoPlayer.paused() ? byVideoPlayer.play() : byVideoPlayer.pause()),
              arrowup: () => byVideoPlayer.volume(Math.min(1, volume + 0.1)), // Volume Up
              arrowdown: () => byVideoPlayer.volume(Math.max(0, volume - 0.1)), // Volume Down
              arrowleft: () => byVideoPlayer.currentTime(time - 5), // Seek -5s
              arrowright: () => byVideoPlayer.currentTime(time + 5), // Seek +5s
              j: () => byVideoPlayer.currentTime(time - 10), // Seek -10s
              l: () => byVideoPlayer.currentTime(time + 10), // Seek +10s
              m: () => byVideoPlayer.muted(!byVideoPlayer.muted()), // Mute
              f: () => (byVideoPlayer.isFullscreen() ? byVideoPlayer.exitFullscreen() : byVideoPlayer.requestFullscreen()) // Fullscreen
            },
            key = e.key.toLowerCase(),
            time = byVideoPlayer.currentTime(),
            duration = byVideoPlayer.duration(),
            volume = byVideoPlayer.volume();
          // Number (1-9) jump to its percentage
          if (!isNaN(key) && key > 0) {
            e.preventDefault();
            byVideoPlayer.currentTime(((key * 10) / 100) * duration);
          }
          // Execute action
          if (actions[key]) {
            e.preventDefault();
            actions[key]();
          }
        });
      // Video owns its shortcut labels; Bootstrap owns the tooltip instances.
      const controls = byVideoPlayer.el();
      $(controls).find(".vjs-play-control").attr({ "data-bs-toggle": "tooltip", "data-bs-title": "Play/Pause (K)" });
      $(controls).find(".vjs-volume-panel").attr({ "data-bs-toggle": "tooltip", "data-bs-title": "Mute (M)" });
      $(controls).find(".vjs-fullscreen-control").attr({ "data-bs-toggle": "tooltip", "data-bs-title": "Fullscreen (F)" });
      if (typeof byCommon.initBootstrap === "function") byCommon.initBootstrap({ showWarn: false, tooltipsOnly: true, root: controls });
    } catch (e) {
      console.warn("initVideo():", e);
    }
  };

  /**
   * Returns a random message from a weighted message bank.
   * Selects a group based on its weight, then randomly picks one of its messages.
   *
   * @param {Object} [options] Selection options.
   * @param {Object} [options.bank=byCommon.CTA_BONYUR_BANK] Weighted message bank.
   * @returns {string|null} Selected message, or null if no valid groups exist.
   */
  byCommon.randomCTAMessage = function ({ bank = byCommon.CTA_BONYUR_BANK } = {}) {
    const groups = Object.values(bank).filter((group) => group.weight > 0 && group.messages?.length);
    let roll = Math.random() * groups.reduce((total, group) => total + group.weight, 0);
    for (const { weight, messages } of groups) {
      roll -= weight;
      if (roll < 0) return messages[Math.floor(Math.random() * messages.length)];
    }
    return null;
  };

  /**
   * Generates a random accent color or harmonious CSS gradient.
   * @param {Object} [options] Color generation options.
   * @param {Object} [options.bank=byCommon.ACCENT_COLOR_BANK] Weighted saturation/lightness presets.
   * @param {"light"|"neutral"|"pastel"|"dark"|"random"} [options.tone="pastel"] Tone; random selects by weight.
   * @param {boolean} [options.gradient=false] Generate a gradient with hue offsets of 15 to 45 degrees.
   * @param {number} [options.angle=135] Gradient angle in degrees.
   * @returns {string|null} CSS color/gradient, or null for invalid gradient options or no valid preset.
   */
  byCommon.randomAccentColor = function ({ bank = byCommon.ACCENT_COLOR_BANK, tone = "pastel", gradient = false, angle = 135 } = {}) {
    if (typeof gradient !== "boolean" || !Number.isFinite(angle)) return null;
    const groups = Object.entries(bank ?? {}).filter(
      ([name, group]) =>
        (tone === "random" || tone === name) &&
        Number.isFinite(group?.weight) &&
        group.weight > 0 &&
        Number.isFinite(group.saturation) &&
        group.saturation >= 0 &&
        group.saturation <= 100 &&
        Number.isFinite(group.lightness) &&
        group.lightness >= 0 &&
        group.lightness <= 100
    );
    let roll = Math.random() * groups.reduce((total, [, group]) => total + group.weight, 0);
    const preset = groups.find(([, group]) => (roll -= group.weight) < 0)?.[1];
    if (!preset) return null;
    const hue = Math.floor(Math.random() * 360);
    /**
     * Format one color from the selected preset and hue offset.
     * @param {number} [offset=0] Hue offset in degrees.
     * @returns {string} CSS HSL color.
     */
    const color = (offset = 0) => `hsl(${(hue + offset) % 360} ${preset.saturation}% ${preset.lightness}%)`;
    return gradient ? `linear-gradient(${angle}deg, ${color()}, ${color(15 + Math.floor(Math.random() * 31))})` : color();
  };

  /**
   * Initializes all components that dynamically changes within the page
   * @param {Object} [options={}] Options that configure this operation.
   * @param {boolean} [options.showWarn=byCommon.INIT_WARNINGS] Log a warning when an optional dependency is unavailable.
   * @returns {void}
   */
  byCommon.init = function ({ showWarn = byCommon.INIT_WARNINGS } = {}) {
    $(() => {
      console.log("Init _common.js");
      initMisc();
      const options = { showWarn };
      initCaptcha(options);
      if (typeof byCommon.initBootstrap === "function") byCommon.initBootstrap(options);
      initSidebar(options);
      byCommon.initSubmenus();
      byCommon.initTheme();
      initCookieConsent(options);
      initParticles(options);
      if (typeof byCommon.initSelect2Keyboard === "function") byCommon.initSelect2Keyboard();
      //byCommon.initTranslate(); //// Callback invoked in ?cb= on <script>

      if (global.byFont && typeof global.byFont.init === "function") global.byFont.init();
    });
  };

  // ===== STARTUP =====
  $(byCommon.initTheme);
  if (global.MutationObserver) {
    new MutationObserver(() => $("[data-by-theme-toggle]").each(labelThemeToggle)).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  byCommon.initialized = true;
})(typeof window !== "undefined" ? window : this);
