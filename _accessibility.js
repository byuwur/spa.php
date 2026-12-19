"use strict";
/*
 * File: _accessibility.js
 * Desc: Generates and localizes the page's accessibility controls.
 * Deps: Browser DOM. Pair with _accessibility.css.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

/** @param {Window} global Browser window. */
(function (global) {
  // ===== INITIALIZATION =====
  global.byAccessibility = global.byAccessibility || {};
  const byAccessibility = global.byAccessibility;
  if (byAccessibility.initialized) return;

  // ===== CONSTANTS =====
  const POSITIONS = ["top-left", "top-right", "bottom-left", "bottom-right"];
  const FILTERS = ["high-contrast", "invertchropia", "monochropia", "protanopia", "deuteranopia", "tritanopia"];

  // ===== STATE =====
  let panel;
  let language = "auto";
  let textSize;

  // ===== TOOLBAR LANGUAGES =====
  // Applications can add translations independently of their routes.
  byAccessibility.locales = {
    en: {
      open_panel: "Open accessibility tools",
      increase_text: "Increase text size",
      reset_text: "Reset text size",
      decrease_text: "Decrease text size",
      toggle_motion: "Toggle animations",
      dyslexia: "Use dyslexia-friendly font",
      word_spacing: "Increase word spacing",
      highlight_links: "Highlight links",
      high_contrast: "Toggle high contrast",
      invert_colors: "Invert colors",
      grayscale: "Use grayscale filter",
      protanopia: "Use protanopia filter",
      deuteranopia: "Use deuteranopia filter",
      tritanopia: "Use tritanopia filter"
    },
    es: {
      open_panel: "Abrir herramientas de accesibilidad",
      increase_text: "Aumentar tamaño de texto",
      reset_text: "Restablecer tamaño de texto",
      decrease_text: "Disminuir tamaño de texto",
      toggle_motion: "Alternar animaciones",
      dyslexia: "Usar fuente apta para dislexia",
      word_spacing: "Aumentar espacio entre palabras",
      highlight_links: "Resaltar enlaces",
      high_contrast: "Alternar alto contraste",
      invert_colors: "Invertir colores",
      grayscale: "Usar filtro de escala de grises",
      protanopia: "Usar filtro de protanopía",
      deuteranopia: "Usar filtro de deuteranopía",
      tritanopia: "Usar filtro de tritanopía"
    },
    pt: {
      open_panel: "Abrir ferramentas de acessibilidade",
      increase_text: "Aumentar o tamanho do texto",
      reset_text: "Restaurar o tamanho do texto",
      decrease_text: "Diminuir o tamanho do texto",
      toggle_motion: "Ativar ou desativar animações",
      dyslexia: "Usar fonte para pessoas com dislexia",
      word_spacing: "Aumentar o espaço entre palavras",
      highlight_links: "Destacar links",
      high_contrast: "Ativar ou desativar o alto contraste",
      invert_colors: "Inverter cores",
      grayscale: "Usar escala de cinza",
      protanopia: "Usar filtro de protanopia",
      deuteranopia: "Usar filtro de deuteranopia",
      tritanopia: "Usar filtro de tritanopia"
    },
    fr: {
      open_panel: "Ouvrir les outils d'accessibilité",
      increase_text: "Agrandir le texte",
      reset_text: "Rétablir la taille du texte",
      decrease_text: "Réduire le texte",
      toggle_motion: "Activer ou désactiver les animations",
      dyslexia: "Utiliser une police adaptée à la dyslexie",
      word_spacing: "Augmenter l'espace entre les mots",
      highlight_links: "Mettre les liens en évidence",
      high_contrast: "Activer ou désactiver le contraste élevé",
      invert_colors: "Inverser les couleurs",
      grayscale: "Afficher en niveaux de gris",
      protanopia: "Utiliser le filtre de protanopie",
      deuteranopia: "Utiliser le filtre de deutéranopie",
      tritanopia: "Utiliser le filtre de tritanopie"
    },
    de: {
      open_panel: "Werkzeuge für Barrierefreiheit öffnen",
      increase_text: "Text vergrößern",
      reset_text: "Textgröße zurücksetzen",
      decrease_text: "Text verkleinern",
      toggle_motion: "Animationen ein- oder ausschalten",
      dyslexia: "Schriftart für Menschen mit Legasthenie verwenden",
      word_spacing: "Wortabstand vergrößern",
      highlight_links: "Links hervorheben",
      high_contrast: "Hohen Kontrast ein- oder ausschalten",
      invert_colors: "Farben umkehren",
      grayscale: "Graustufen verwenden",
      protanopia: "Protanopie-Filter verwenden",
      deuteranopia: "Deuteranopie-Filter verwenden",
      tritanopia: "Tritanopie-Filter verwenden"
    },
    it: {
      open_panel: "Apri gli strumenti di accessibilità",
      increase_text: "Aumenta le dimensioni del testo",
      reset_text: "Ripristina le dimensioni del testo",
      decrease_text: "Riduci le dimensioni del testo",
      toggle_motion: "Attiva o disattiva le animazioni",
      dyslexia: "Usa un carattere adatto alla dislessia",
      word_spacing: "Aumenta lo spazio tra le parole",
      highlight_links: "Evidenzia i link",
      high_contrast: "Attiva o disattiva il contrasto elevato",
      invert_colors: "Inverti i colori",
      grayscale: "Usa la scala di grigi",
      protanopia: "Usa il filtro per la protanopia",
      deuteranopia: "Usa il filtro per la deuteranopia",
      tritanopia: "Usa il filtro per la tritanopia"
    },
    ja: {
      open_panel: "アクセシビリティツールを開く",
      increase_text: "文字サイズを大きくする",
      reset_text: "文字サイズをリセット",
      decrease_text: "文字サイズを小さくする",
      toggle_motion: "アニメーションを切り替え",
      dyslexia: "読みやすいフォントを使用",
      word_spacing: "単語間隔を広げる",
      highlight_links: "リンクを強調表示",
      high_contrast: "高コントラストを切り替え",
      invert_colors: "色を反転",
      grayscale: "グレースケールフィルターを使用",
      protanopia: "1型色覚フィルターを使用",
      deuteranopia: "2型色覚フィルターを使用",
      tritanopia: "3型色覚フィルターを使用"
    },
    zh: {
      open_panel: "打开无障碍工具",
      increase_text: "放大文字",
      reset_text: "重置文字大小",
      decrease_text: "缩小文字",
      toggle_motion: "开关动画",
      dyslexia: "使用适合阅读障碍者的字体",
      word_spacing: "增大词间距",
      highlight_links: "突出显示链接",
      high_contrast: "开关高对比度模式",
      invert_colors: "反转颜色",
      grayscale: "使用灰度滤镜",
      protanopia: "使用红色盲滤镜",
      deuteranopia: "使用绿色盲滤镜",
      tritanopia: "使用蓝色盲滤镜"
    }
  };

  /** Update labels in place so the open state and keyboard focus survive a language change. */
  byAccessibility.setLabels = function (labels, lang) {
    const root = document.getElementById("bywr-accessibility");
    if (!root || !labels) return;
    if (lang) root.lang = lang;
    let changed = false;
    for (const link of root.querySelectorAll("[data-accessibility], [data-i18n-label]")) {
      const text = labels[link.dataset.accessibility || link.dataset.i18nLabel];
      if (typeof text !== "string" || !text || (link.dataset.bsTitle === text && link.getAttribute("aria-label") === text)) continue;
      link.setAttribute("aria-label", text);
      link.title = link.dataset.bsTitle = text;
      changed = true;
    }
    if (changed) root.dispatchEvent(new CustomEvent("byAccessibility:labels", { bubbles: true }));
  };

  /** Resolve a regional tag through its base language and fall back to English per label. */
  function translate() {
    if (!panel?.querySelector("[data-accessibility]")) return;
    const lang = language === "auto" ? document.documentElement.lang || navigator.language || "en" : language;
    const code = lang.trim().toLowerCase().replace("_", "-").split("-")[0];
    const locales = byAccessibility.locales;
    const key = Object.hasOwn(locales, code) ? code : "en";
    byAccessibility.setLabels({ ...locales.en, ...locales[key] }, key);
  }

  /**
   * @param {string} [lang="auto"] Toolbar language tag, or auto to follow the document again.
   */
  byAccessibility.setLanguage = function (lang = "auto") {
    language = lang;
    translate();
  };

  // ===== DISPLAY SETTINGS =====
  /** Keep keyboard access in sync with the panel's visibility. */
  byAccessibility.toggle = function () {
    const tools = document.getElementById("bywr-accessibility-buttons");
    if (!tools) return;
    tools.inert = tools.classList.toggle("hide");
    document.getElementById("accessibility-toggle")?.setAttribute("aria-expanded", String(!tools.inert));
  };

  // Save the multiplier independently of the host's root size.
  Object.defineProperty(byAccessibility, "fontSize", {
    get() {
      if (!textSize) return 1;
      const root = document.documentElement;
      if (root.style.fontSize === textSize.applied) return textSize.scale;
      // A host can also change the inline size while the toolbar is active.
      return parseFloat(getComputedStyle(root).fontSize) / parseFloat(textSize.base);
    }
  });

  /**
   * Adjust the host's root size in 12.5% steps, from 50% to 300%.
   * @param {string} [mode] plus/mas/+, minus/menos/-, or omit to restore the original size.
   */
  byAccessibility.text = function (mode) {
    const root = document.documentElement;
    let scale = byAccessibility.fontSize;
    if (["plus", "mas", "+"].includes(mode)) scale = Math.min(3, scale + 0.125);
    else if (["minus", "menos", "-"].includes(mode)) scale = Math.max(0.5, scale - 0.125);
    else scale = 1;

    if (scale === 1) {
      if (textSize) root.style.fontSize = textSize.inline;
      textSize = null;
      return;
    }

    // Read the unscaled base once and give control back to the stylesheet on reset.
    textSize ??= { base: getComputedStyle(root).fontSize, inline: root.style.fontSize };
    root.style.fontSize = `calc(${textSize.base} * ${scale})`;
    textSize.applied = root.style.fontSize;
    textSize.scale = scale;
  };

  /** Reflect changes from both the toolbar and direct API calls. */
  function syncModes() {
    if (!panel) return;
    for (const link of panel.querySelectorAll("[data-mode]")) {
      const mode = link.dataset.mode;
      link.setAttribute("aria-pressed", String(document.documentElement.classList.contains(mode) || document.body.classList.contains(mode)));
    }
  }

  /** Apply the preference on its owning element, then update pressed states. */
  function toggleClass(element, name) {
    element.classList.toggle(name);
    syncModes();
  }

  /** Toggle the page-wide no-motion preference. */
  byAccessibility.motion = () => toggleClass(document.documentElement, "no-motion");
  /** Toggle the reading font on the page body. */
  byAccessibility.dyslexia = () => toggleClass(document.body, "dyslexia");
  /** Toggle additional word and letter spacing. */
  byAccessibility.wordSpacing = () => toggleClass(document.body, "word-spacing");
  /** Toggle visible borders around links. */
  byAccessibility.highlightLinks = () => toggleClass(document.documentElement, "highlight-links");

  /** Apply one color filter at a time. Selecting it again restores the original colors. */
  byAccessibility.highContrast = function (mode = "high-contrast") {
    if (!FILTERS.includes(mode)) return;
    const classes = document.documentElement.classList;
    const active = classes.contains(mode);
    classes.remove(...FILTERS);
    if (!active) classes.add(mode);
    syncModes();
  };

  // ===== TOOLBAR MARKUP AND KEYBOARD CONTROLS =====
  /** The text symbol is a fallback for pages without an icon font. */
  function button(key, icon, symbol, action, mode) {
    const link = document.createElement("a");
    link.href = "#";
    link.setAttribute("role", "button");
    link.dataset.bsToggle = "tooltip";
    link.dataset.accessibility = key;
    if (mode) link.dataset.mode = mode;
    const glyph = document.createElement("i");
    glyph.className = "fas fa-" + icon;
    glyph.dataset.symbol = symbol;
    glyph.setAttribute("aria-hidden", "true");
    link.append(glyph);
    if (action) {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        action();
      });
    }
    return link;
  }

  /** Only the outer layout reverses for bottom corners. The tools stay in reading order. */
  function render() {
    const toggle = button("open_panel", "universal-access", "♿︎");
    toggle.id = "accessibility-toggle";
    toggle.setAttribute("aria-controls", "bywr-accessibility-buttons");
    toggle.setAttribute("aria-expanded", "false");
    const tools = document.createElement("div");
    tools.id = "bywr-accessibility-buttons";
    tools.className = "hide";
    tools.inert = true;
    tools.append(
      button("increase_text", "magnifying-glass-plus", "A+", () => byAccessibility.text("plus")),
      button("reset_text", "magnifying-glass", "A", byAccessibility.text),
      button("decrease_text", "magnifying-glass-minus", "A-", () => byAccessibility.text("minus")),
      button("toggle_motion", "wind", "Ⅱ", byAccessibility.motion, "no-motion"),
      button("dyslexia", "font", "Aa", byAccessibility.dyslexia, "dyslexia"),
      button("word_spacing", "text-width", "↔", byAccessibility.wordSpacing, "word-spacing"),
      button("highlight_links", "link", "↗", byAccessibility.highlightLinks, "highlight-links"),
      button("high_contrast", "circle-half-stroke", "◐", byAccessibility.highContrast, "high-contrast"),
      button("invert_colors", "droplet", "◑", () => byAccessibility.highContrast("invertchropia"), "invertchropia"),
      button("grayscale", "droplet-slash", "◍", () => byAccessibility.highContrast("monochropia"), "monochropia"),
      button("protanopia", "eye", "P", () => byAccessibility.highContrast("protanopia"), "protanopia"),
      button("deuteranopia", "eye-slash", "D", () => byAccessibility.highContrast("deuteranopia"), "deuteranopia"),
      button("tritanopia", "eye-low-vision", "T", () => byAccessibility.highContrast("tritanopia"), "tritanopia")
    );
    panel.classList.add("uncolor-links");
    panel.append(toggle, tools);
    syncModes();
  }

  /** Keep the anchor from changing the page fragment when opening the tools. */
  function togglePanel(event) {
    event.preventDefault();
    byAccessibility.toggle();
  }

  /** Support Space on link buttons and return focus to the toggle on Escape. */
  function onKey(event) {
    const toggle = panel.querySelector("#accessibility-toggle");
    if (event.key === " " && event.target.matches("a")) {
      event.preventDefault();
      event.target.click();
    } else if (event.key === "Escape" && toggle?.getAttribute("aria-expanded") === "true") {
      event.preventDefault();
      event.stopPropagation();
      byAccessibility.toggle();
      toggle.focus();
    }
  }

  // ===== PUBLIC API =====
  /**
   * Mount one toolbar after DOM ready. Repeated calls keep its controls and settings.
   * @param {Object} [options]
   * @param {string|Element} [options.target] Parent selector or element. Defaults to the existing panel's parent or the body.
   * @param {string} [options.lang="auto"] Toolbar language, independent of the application's supported routes.
   * @param {"top-left"|"top-right"|"bottom-left"|"bottom-right"} [options.position="top-right"] Viewport corner.
   * @param {string|number|{x?: string|number, y?: string|number}} [options.offset] Distance from both edges or per axis. Numbers are in rem.
   * @returns {HTMLElement} The mounted toolbar.
   * @throws If the requested parent is missing or the corner is invalid.
   * @example byAccessibility.init({ lang: "es", position: "bottom-left", offset: { y: 1 } });
   */
  byAccessibility.init = function ({ target, lang, position, offset } = {}) {
    const parent = typeof target === "string" ? document.querySelector(target) : target;
    if (target && !parent) throw new Error("Accessibility target not found.");
    if (position && !POSITIONS.includes(position)) throw new RangeError("Invalid accessibility position.");

    if (!panel) {
      // Observe only the page language, even on hosts that replace their content.
      new MutationObserver(() => {
        if (language === "auto") translate();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }

    let root = document.getElementById("bywr-accessibility");
    if (!root) {
      root = document.createElement("div");
      root.id = "bywr-accessibility";
      (parent || document.body).append(root);
    } else if (parent && parent !== root && root.parentElement !== parent) parent.append(root);

    const mounted = root !== panel || !root.childElementCount;
    panel = root;
    if (mounted) {
      if (!panel.childElementCount) render();
      panel.querySelector("#accessibility-toggle")?.addEventListener("click", togglePanel);
      panel.addEventListener("keydown", onKey);
    }
    if (position) panel.dataset.position = position;
    if (offset != null) {
      const edges = typeof offset === "object" ? offset : { x: offset, y: offset };
      for (const axis of ["x", "y"]) {
        const value = edges[axis];
        if (value != null) panel.style.setProperty("--accessibility-offset-" + axis, typeof value === "number" ? value + "rem" : value);
      }
    }
    if (mounted || lang !== undefined) byAccessibility.setLanguage(lang ?? language);
    return panel;
  };

  // ===== EXPORT =====
  byAccessibility.initialized = true;
})(typeof window !== "undefined" ? window : this);
