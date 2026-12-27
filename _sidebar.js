"use strict";
/*
 * File: _sidebar.js
 * Desc: Pins the sidebar, marks the current page and positions Bootstrap submenus.
 * Deps: jQuery, Bootstrap 5 (CSS and Collapse), _sidebar.css.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

/** @param {Window} global Browser window. */
(function (global) {
  // ===== INITIALIZATION =====
  global.bySidebar = global.bySidebar || {};
  const bySidebar = global.bySidebar;
  if (bySidebar.initialized) return;
  const $ = global.jQuery;
  if (typeof $ !== "function") return console.error("Init _sidebar.js FAILED. No jQuery found.");

  // ===== DEFAULTS =====
  // Set these selectors before init() when the host uses its own markup.
  bySidebar.SIDEBAR_ID ??= "#bywr-sidebar";
  bySidebar.SIDEBAR_TOGGLE_ID ??= "#bywr-sidebar-toggle";
  bySidebar.SIDEBAR_HIDDEN_ID ??= "#bywr-sidebar-hidden";
  bySidebar.APP_CONTAINER_SELECTOR ??= ".app-container";

  // ===== CONSTANTS =====
  const POSITIONS = ["top-left", "top-right", "bottom-left", "bottom-right"];
  const mobile = global.matchMedia?.("(max-width: 48rem)");
  const EXPANDED_CLASS = "bywr-sidebar-expanded";
  const FLYOUT_BUTTON = 'button[data-by-submenu="flyout"][aria-controls]';

  // ===== STATE =====
  let language = "auto";
  let languageObserver;
  let sidebarObserver;
  let submenusBound = false;

  // ===== SIDEBAR LANGUAGES =====
  // The application owns its routes and link text. Mark shared labels with data-sidebar.
  bySidebar.locales = {
    en: { name: "English", menu: "menu", toggle: "Toggle sidebar menu", language: "Language:", logo: "{name} logo", rights: "All rights reserved.", made_with: "Made with", love: "love", by: "by" },
    es: { name: "Español", menu: "menú", toggle: "Alternar menú lateral", language: "Idioma:", logo: "Logo de {name}", rights: "Derechos reservados.", made_with: "Hecho con", love: "amor", by: "por" },
    pt: { name: "Português", menu: "menu", toggle: "Alternar menu lateral", language: "Idioma:", logo: "Logotipo de {name}", rights: "Todos os direitos reservados.", made_with: "Feito com", love: "amor", by: "por" },
    fr: { name: "Français", menu: "menu", toggle: "Afficher ou masquer le menu latéral", language: "Langue\u00A0:", logo: "Logo de {name}", rights: "Tous droits réservés.", made_with: "Créé avec", love: "amour", by: "par" },
    de: { name: "Deutsch", menu: "Menü", toggle: "Seitenmenü ein- oder ausblenden", language: "Sprache:", logo: "Logo von {name}", rights: "Alle Rechte vorbehalten.", made_with: "Erstellt mit", love: "Liebe", by: "von" },
    it: { name: "Italiano", menu: "menu", toggle: "Mostra o nascondi il menu laterale", language: "Lingua:", logo: "Logo di {name}", rights: "Tutti i diritti riservati.", made_with: "Creato con", love: "amore", by: "da" },
    ja: { name: "日本語", menu: "メニュー", toggle: "サイドバーメニューを切り替え", language: "言語：", logo: "{name} のロゴ", rights: "無断転載を禁じます。", made_with: "たっぷりの", love: "愛", by: "を込めて制作：" },
    zh: { name: "中文", menu: "菜单", toggle: "切换侧边菜单", language: "语言：", logo: "{name} 的标志", rights: "保留所有权利。", made_with: "用", love: "爱", by: "制作：" }
  };

  /** Update only shared labels. Keep the open submenu, active page and keyboard focus. */
  function translate() {
    const lang = language === "auto" ? document.documentElement.lang || navigator.language || "en" : language;
    const code = lang.trim().toLowerCase().replace("_", "-").split("-")[0];
    const locales = bySidebar.locales;
    const key = Object.hasOwn(locales, code) ? code : "en";
    const words = { ...locales.en, ...locales[key] };
    const menu = $(bySidebar.SIDEBAR_ID);
    menu.find("[data-sidebar]").each(function () {
      const text = words[this.dataset.sidebar];
      if (typeof text === "string") $(this).attr("lang", key).text(text);
    });
    menu.find("[data-sidebar-label]").each(function () {
      const label = words[this.dataset.sidebarLabel];
      if (typeof label === "string") $(this).attr({ lang: key, "aria-label": label });
    });
    menu.find("[data-sidebar-logo]").attr("aria-label", function () {
      return words.logo.replace("{name}", () => this.dataset.sidebarLogo);
    });
    // Keep each language name in its own language.
    menu.find("[data-sidebar-language]").each(function () {
      const name = locales[this.dataset.sidebarLanguage]?.name;
      if (!name) return;
      $(this).attr("aria-label", name).find("img").attr("alt", name);
      if (!global.bootstrap?.Tooltip?.getInstance(this)) this.title = name;
    });

    const toggle = $(bySidebar.SIDEBAR_TOGGLE_ID);
    if (!toggle.length) return;
    const label = toggle.children("span").first();
    if (label.length) label.text(words.menu);
    else if (!toggle.children().length) toggle.text(words.menu);
    if (toggle.attr("aria-label") === words.toggle && toggle.attr("lang") === key) return;
    toggle.attr({ lang: key, "aria-label": words.toggle, "data-bs-title": words.toggle });
    const tooltip = global.bootstrap?.Tooltip?.getInstance(toggle[0]);
    if (tooltip) tooltip.setContent({ ".tooltip-inner": words.toggle });
    else toggle.attr("title", words.toggle);
  }

  /** Use a language tag, or "auto" to follow the document again. */
  bySidebar.setLanguage = function (lang = "auto") {
    language = lang;
    translate();
  };

  // ===== RESPONSIVE SUBMENUS =====

  /** A host can also expand its sidebar across the viewport above the mobile breakpoint. */
  function isFullWidth(sidebar) {
    return mobile.matches || sidebar?.offsetWidth >= document.documentElement.clientWidth;
  }

  /** Open a flyout toward the page and return with the opposite arrow. */
  function openArrow(button) {
    return button.closest('.bywr-sidebar[data-position$="-right"]').length ? "ArrowLeft" : "ArrowRight";
  }

  /** Resolve the literal panel ID, including dots or colons used in menu names. */
  function submenuPanel(button) {
    const id = $(button).attr("aria-controls");
    return id ? $("#" + $.escapeSelector(id)) : $();
  }

  /** Queue a close if Bootstrap is still sliding the panel open. */
  function dismissSubmenu(panel) {
    $(panel).data("dismissSubmenu", true).collapse("hide");
  }

  /** Position existing Bootstrap accordions beside their triggers on wide screens. */
  bySidebar.initSubmenus = function () {
    sidebarObserver?.disconnect();
    // Keep the links reachable while Collapse is unavailable. Only undo our own changes on a later init.
    const menu = $(bySidebar.SIDEBAR_ID);
    if (typeof $.fn?.collapse !== "function") {
      menu.find(".collapse:not(.show)").addClass("show bywr-sidebar-inline");
      menu.find('button[data-bs-toggle="collapse"]:enabled').addClass("bywr-sidebar-inline").attr("aria-expanded", "true").prop("disabled", true);
      return;
    }
    menu.find(".collapse.bywr-sidebar-inline").removeClass("show bywr-sidebar-inline");
    menu
      .find("button.bywr-sidebar-inline")
      .removeClass("bywr-sidebar-inline")
      .prop("disabled", false)
      .attr("aria-expanded", function () {
        return String(submenuPanel(this).hasClass("show"));
      });

    const buttons = $(FLYOUT_BUTTON);
    if (!buttons.length || !("showPopover" in HTMLElement.prototype) || !CSS.supports("position-area: right span-bottom")) return;
    if (!submenusBound) {
      submenusBound = true;
      $(mobile).on("change", bySidebar.initSubmenus);
      $(document)
        .on("click keydown bySPA:before-unload", (event) => {
          const keyboard = event.type === "keydown";
          if (keyboard && (event.isDefaultPrevented() || !["Escape", "ArrowLeft", "ArrowRight"].includes(event.key))) return;
          const target = $(event.target);
          for (const button of $(FLYOUT_BUTTON + '[aria-expanded="true"]')
            .get()
            .reverse()) {
            if (keyboard && event.key === openArrow($(button))) continue;
            const panel = submenuPanel(button);
            if (!panel.is("[popover]") || panel.data("dismissSubmenu")) continue;
            if (event.type === "click" && (target.closest(button).length || (target.closest(panel).length && !target.closest("a[href]").length))) continue;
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
    // A host can change the sidebar width without crossing the viewport breakpoint.
    const fullWidth = isFullWidth(menu[0]);
    if (menu.length && global.ResizeObserver) {
      sidebarObserver = new ResizeObserver(() => {
        if (isFullWidth(menu[0]) !== fullWidth) bySidebar.initSubmenus();
      });
      sidebarObserver.observe(menu[0]);
      sidebarObserver.observe(document.documentElement);
    }
    buttons.toggleClass("bywr-flyout-trigger", !fullWidth);
    buttons.each(function () {
      const button = $(this);
      const panel = submenuPanel(this);
      if (!panel.length) return;
      /** Anchor the same panel beside its button or restore the inline layout. */
      function position() {
        // A native popover would sit above the accessibility toolbar during loading.
        if (!button.hasClass("bywr-flyout-trigger") || menu.closest(".spa-over-loader").length) panel.removeAttr("popover");
        else {
          panel.attr("popover", "manual");
          panel[0].showPopover({ source: button[0] });
        }
      }
      if (panel.is(".show, .collapsing") && button.is(":visible")) {
        if (!fullWidth && button.closest("[inert]").length) dismissSubmenu(panel);
        else position();
      }
      if (panel.hasClass("bywr-flyout")) return;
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
        if (event.key !== openArrow(button) || !button.hasClass("bywr-flyout-trigger")) return;
        event.preventDefault();
        if (button.attr("aria-expanded") !== "true") button.trigger("click");
        panel.find("a[href], button:enabled")[0]?.focus({ preventScroll: true });
      });
    });
  };

  // ===== CURRENT PAGE =====
  /** Match the current content route, including localized links to the same page. */
  bySidebar.updatePage = function () {
    const spa = global.bySPA;
    const $links = $(bySidebar.SIDEBAR_ID).find(".bywr-sidebar-options a.bywr-sidebar-option[href]");
    if (!$links.length) return;
    $links.removeClass("active").filter("[data-bywr-current]").removeAttr("aria-current data-bywr-current");
    const $page = $links.filter('[aria-current="page"], [aria-current="location"]');
    if ($page.length) {
      $page.addClass("active");
      return;
    }

    if (!spa?.linkURL) {
      $links
        .not('[download], [href="#"]')
        .filter(function () {
          return (!this.target || this.target === "_self") && this.origin === location.origin && this.pathname === location.pathname && this.hash === location.hash;
        })
        .addClass("active")
        .attr({ "aria-current": "page", "data-bywr-current": "" });
      return;
    }

    const path = spa._GET.uri || spa.URI;
    const uri = spa.ROUTES[path]?.URI;
    const exact = [];
    const aliases = [];
    for (const link of $links) {
      const url = spa.linkURL(link);
      if (!url) continue;
      const target = spa.parseURL(url).path;
      if (target === path) exact.push(link);
      else if (uri && spa.ROUTES[target]?.URI === uri) aliases.push(link);
    }
    const matches = exact.length ? exact : aliases;
    if (exact.length || aliases.length === 1) $(matches).addClass("active").attr({ "aria-current": "page", "data-bywr-current": "" });
  };

  // ===== PINNING AND KEYBOARD CONTROLS =====
  /** Release the menu after following an in-page link on a narrow screen. */
  bySidebar.closeMobile = function () {
    if (isFullWidth($(bySidebar.SIDEBAR_ID)[0]))
      $(bySidebar.SIDEBAR_TOGGLE_ID)
        .filter("." + EXPANDED_CLASS)
        .trigger("click");
  };

  // ===== VERSION LABEL =====
  function version(value) {
    const text = String(value);
    return text[0]?.toLowerCase() === "v" ? text.slice(1) : text;
  }

  // ===== PUBLIC API =====
  /**
   * Apply the retained pin and corner before the incoming page can animate from its default padding.
   * @param {DocumentFragment} root Incoming page before insertion.
   */
  bySidebar.preparePage = function (root) {
    const menu = $(bySidebar.SIDEBAR_ID);
    if (!menu.length) return;
    $(root)
      .find(bySidebar.APP_CONTAINER_SELECTOR)
      .attr("data-sidebar-position", menu.attr("data-position") || "top-left")
      .toggleClass(EXPANDED_CLASS, $(bySidebar.SIDEBAR_TOGGLE_ID).hasClass(EXPANDED_CLASS));
  };

  /**
   * Refresh matching sidebar sections without replacing the frame or its controls.
   * @param {string|DocumentFragment} html Trusted sections keyed by ID or a complete translated sidebar from the router.
   * @returns {boolean} False for invalid sections. Accepted changes wait for any declared exits.
   */
  bySidebar.refresh = function (html) {
    const menu = $(bySidebar.SIDEBAR_ID);
    const current = menu.children(".bywr-sidebar-content").get();
    let sections;
    if (typeof html === "string") {
      sections = $($.parseHTML(html)).filter(".bywr-sidebar-content").get();
    } else if (html instanceof DocumentFragment) {
      // A translation must cover the same sections. Leave scripts and layout changes to the normal fragment loader.
      const menu = html.firstElementChild;
      if (html.childElementCount !== 1 || !menu.matches(bySidebar.SIDEBAR_ID) || html.querySelector("script")) return false;
      sections = $(menu).children(".bywr-sidebar-content").get();
      if (sections.length !== current.length || sections.some((section, index) => section.id !== current[index].id)) return false;
    } else return false;
    const targets = sections.map((section) => current.find((target) => target.id && target.id === section.id));
    // Validate the whole update before changing any live section.
    if (!sections.length || targets.includes(undefined) || new Set(targets).size !== sections.length) return false;

    const refresh = () => {
      sections.forEach((section, index) => {
        const update = (target) => {
          // Bootstrap mounts tooltips outside the sections being replaced.
          $(target).find("a, button").each((_, control) => global.bootstrap?.Tooltip?.getInstance(control)?.dispose());
          $(target).empty().append($(section).contents());
        };
        const target = targets[index];
        if (global.byTransition && !target.matches("[data-spa-in], [data-spa-children-in]")) global.byTransition(target, update);
        else update(target);
      });
      if (typeof html === "string") bySidebar.init();
    };
    // Translated fragments already belong to the router's exit and entrance sequence.
    if (typeof html === "string" && global.byTransition?.swap) global.byTransition.swap(menu[0], refresh);
    else refresh();
    return true;
  };

  /**
   * Bind the sidebar on DOM ready or after replacing its navigation.
   * @param {Object} [options]
   * @param {string} [options.lang="auto"] Follow the page language or choose a locale.
   * @param {"top-left"|"top-right"|"bottom-left"|"bottom-right"} [options.position] Override data-position for this document. Defaults to top-left.
   * @throws {RangeError} The requested corner is unsupported.
   * @example bySidebar.init({ position: "bottom-right" });
   */
  bySidebar.init = function ({ lang = language, position = bySidebar.POSITION } = {}) {
    if (position !== undefined) {
      if (!POSITIONS.includes(position)) throw new RangeError("Invalid sidebar position.");
      bySidebar.POSITION = position;
    }
    bySidebar.initSubmenus();
    const menu = $(bySidebar.SIDEBAR_ID);
    $(document).off(".bySidebar");
    $(global).off(".bySidebar");
    if (!menu.length) {
      $("body").removeAttr("data-sidebar-position data-sidebar-expanded");
      return;
    }

    // The page can live outside the navigation and be replaced independently.
    if (position) menu.attr("data-position", position);
    const content = $(bySidebar.APP_CONTAINER_SELECTOR);
    content.add("body").attr("data-sidebar-position", menu.attr("data-position") || "top-left");

    if (!languageObserver) {
      languageObserver = new MutationObserver(() => {
        if (language === "auto") translate();
      });
      languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }

    // The router uses 0.1by when an application has no configured release.
    const versions = [];
    const { APP_VERSION: app, VERSION: spa } = global.bySPA || {};
    if (app && app !== "0.1by") versions.push("app: v" + version(app));
    if (spa) versions.push("spa: v" + version(spa));
    menu.find("[data-sidebar-version]").text(versions.join(" · "));

    bySidebar.setLanguage(lang);
    bySidebar.updatePage();
    $(document).on("byCommon:language.bySidebar", bySidebar.updatePage);
    if (!global.bySPA?.linkURL) $(global).on("hashchange.bySidebar popstate.bySidebar", bySidebar.updatePage);

    const toggle = $(bySidebar.SIDEBAR_TOGGLE_ID);
    document.body.toggleAttribute("data-sidebar-expanded", menu.hasClass(EXPANDED_CLASS));
    if (!toggle.length) return;
    const hidden = $(bySidebar.SIDEBAR_HIDDEN_ID);

    /** A hover preview changes visibility without shifting the page. */
    function show(expanded) {
      if (!expanded) menu.find(".bywr-flyout[popover]").each((_, panel) => dismissSubmenu(panel));
      menu.toggleClass(EXPANDED_CLASS, expanded);
      document.body.toggleAttribute("data-sidebar-expanded", expanded);
      toggle.attr("aria-expanded", String(expanded));
      menu.find(".bywr-sidebar-content").prop("inert", !expanded);
    }

    /** A pinned menu reserves space in the page layout. */
    function pin(expanded) {
      toggle.add(content).toggleClass(EXPANDED_CLASS, expanded);
      show(expanded);
    }

    // Replace handlers only on the persistent shell. Fragment controls may be new.
    menu.off(".bySidebar").on("mouseleave.bySidebar", () => {
      if (!toggle.hasClass(EXPANDED_CLASS)) show(false);
    });
    toggle.off(".bySidebar").on("click.bySidebar", (event) => {
      event.preventDefault();
      const expanded = !toggle.hasClass(EXPANDED_CLASS);
      if (!expanded) menu.scrollTop(0);
      pin(expanded);
      // On desktop the toggle often follows the links, so a keyboard user would Tab straight to the page.
      if (expanded && event.originalEvent?.detail === 0 && !isFullWidth(menu[0])) {
        menu.find(".bywr-sidebar-content").find("a[href], button:enabled").filter(":visible").first().trigger("focus");
      }
      try {
        document.cookie = "SidebarExpand=" + (expanded ? "on" : "off") + ";max-age=31536000;path=/";
      } catch {
        // Pinning still works in a sandbox that blocks cookies.
      }
    });
    hidden.off(".bySidebar").on("mouseenter.bySidebar", () => show(true));
    $(document).on("keydown.bySidebar", (event) => {
      if (!["Escape", "Tab"].includes(event.key) || event.isDefaultPrevented() || !menu.hasClass(EXPANDED_CLASS)) return;
      if ($(".bywr-flyout[popover], .modal.show, .offcanvas.show").length) return;
      if ($(event.target).closest('dialog[open], [aria-modal="true"], .by-privacy-panel').length) return;
      const fullWidth = isFullWidth(menu[0]);
      if (event.key === "Escape") {
        if (!fullWidth && event.target !== document.body && !$(event.target).closest(menu).length) return;
        if (toggle.hasClass(EXPANDED_CLASS)) toggle.trigger("click");
        else show(false);
        toggle.trigger("focus");
        return;
      }
      if (!fullWidth) return;

      // Keep Tab on the visible menu and accessibility tools, even when the toggle comes last in the markup.
      const selector = "a[href], :input, summary, [tabindex], [contenteditable=true]";
      const controls = [toggle[0], ...menu.find(selector).not(toggle), ...$("#bywr-accessibility").find(selector)];
      const stops = controls.filter((el) => el.tabIndex >= 0 && !el.closest("[inert]") && $(el).is(":visible:not(:disabled)"));
      const index = stops.indexOf(event.target);
      event.preventDefault();
      const next = index + (event.shiftKey ? -1 : 1);
      (stops[next] || (event.shiftKey ? stops.at(-1) : stops[0]))?.focus();
    });

    // A hover preview stays open across page loads without reserving space for a pinned menu.
    if (!mobile.matches && hidden.length && menu.hasClass(EXPANDED_CLASS) && !toggle.hasClass(EXPANDED_CLASS)) {
      content.removeClass(EXPANDED_CLASS);
      show(true);
      return;
    }

    let expanded = !mobile.matches;
    try {
      if (document.cookie.split(";").some((cookie) => cookie.trim() === "SidebarExpand=off")) expanded = false;
    } catch {
      // Use the viewport default when cookies are blocked.
    }
    pin(expanded);
  };

  // ===== EXPORT =====
  bySidebar.initialized = true;
})(typeof window !== "undefined" ? window : this);
