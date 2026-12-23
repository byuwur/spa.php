"use strict";
/*
 * File: _privacy.js
 * Desc: Manages consent choices and the shared privacy settings panel.
 * Deps: Browser DOM and storage APIs. Pair with _privacy.css.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

/** @param {Window} global Browser global. */
(function (global) {
  // ===== INITIALIZATION =====
  global.byPrivacy = global.byPrivacy || {};
  const byPrivacy = global.byPrivacy;
  if (byPrivacy.initialized) return;

  // ===== CONSTANTS =====
  const DISMISSAL_KEY = "byPrivacyDismissed";
  const DISMISSAL_DAYS = 180;
  const ALIASES = ["#privacy-controls", "#cookie-controls"];

  // ===== STATE =====
  const initialHash = location.hash;
  let controls;
  let language = "auto";
  let translate;

  // ===== PRIVACY LANGUAGES =====
  byPrivacy.locales = {
    en: {
      title: "Your privacy",
      message: "Choose whether to allow optional analytics.",
      settings: "Privacy settings",
      accept: "Accept",
      reject: "Reject",
      close: "Close",
      privacy: "Privacy",
      cookies: "Cookies",
      accepted: "You have accepted analytics.",
      rejected: "You have rejected analytics."
    },
    es: {
      title: "Tu privacidad",
      message: "Elige si permites la analítica opcional.",
      settings: "Configuración de privacidad",
      accept: "Aceptar",
      reject: "Rechazar",
      close: "Cerrar",
      privacy: "Privacidad",
      cookies: "Cookies",
      accepted: "Has aceptado la analítica.",
      rejected: "Has rechazado la analítica."
    },
    pt: {
      title: "Sua privacidade",
      message: "Escolha se deseja permitir a análise de uso opcional.",
      settings: "Configurações de privacidade",
      accept: "Aceitar",
      reject: "Recusar",
      close: "Fechar",
      privacy: "Privacidade",
      cookies: "Cookies",
      accepted: "Você aceitou a análise de uso.",
      rejected: "Você recusou a análise de uso."
    },
    fr: {
      title: "Votre vie privée",
      message: "Choisissez si vous autorisez la mesure d'audience facultative.",
      settings: "Paramètres de confidentialité",
      accept: "Accepter",
      reject: "Refuser",
      close: "Fermer",
      privacy: "Confidentialité",
      cookies: "Cookies",
      accepted: "Vous avez accepté la mesure d'audience.",
      rejected: "Vous avez refusé la mesure d'audience."
    },
    de: {
      title: "Ihre Privatsphäre",
      message: "Wählen Sie, ob Sie die optionale Nutzungsanalyse erlauben.",
      settings: "Datenschutzeinstellungen",
      accept: "Akzeptieren",
      reject: "Ablehnen",
      close: "Schließen",
      privacy: "Datenschutz",
      cookies: "Cookies",
      accepted: "Sie haben der Nutzungsanalyse zugestimmt.",
      rejected: "Sie haben die Nutzungsanalyse abgelehnt."
    },
    it: {
      title: "La tua privacy",
      message: "Scegli se consentire l'analisi facoltativa dell'utilizzo.",
      settings: "Impostazioni della privacy",
      accept: "Accetta",
      reject: "Rifiuta",
      close: "Chiudi",
      privacy: "Privacy",
      cookies: "Cookie",
      accepted: "Hai accettato l'analisi dell'utilizzo.",
      rejected: "Hai rifiutato l'analisi dell'utilizzo."
    },
    ja: {
      title: "プライバシーについて",
      message: "任意のアクセス解析を許可するか選択してください。",
      settings: "プライバシー設定",
      accept: "許可",
      reject: "拒否",
      close: "閉じる",
      privacy: "プライバシー",
      cookies: "Cookie",
      accepted: "アクセス解析を許可しています。",
      rejected: "アクセス解析を拒否しています。"
    },
    zh: {
      title: "您的隐私",
      message: "请选择是否允许进行可选的使用情况分析。",
      settings: "隐私设置",
      accept: "接受",
      reject: "拒绝",
      close: "关闭",
      privacy: "隐私",
      cookies: "Cookie",
      accepted: "您已允许使用情况分析。",
      rejected: "您已拒绝使用情况分析。"
    }
  };

  /** Use a language tag, or "auto" to follow the document again. */
  byPrivacy.setLanguage = function (lang = "auto") {
    language = lang;
    translate?.();
  };

  /** Reopen the active panel and return focus to the optional trigger on close. */
  byPrivacy.open = (trigger) => controls?.open(trigger);

  // ===== PUBLIC API =====
  /**
   * Mount one consent panel. The host owns the stored choice and any analytics.
   * @param {Object} [options] The first call creates the panel. Later calls can change its language.
   * @param {string} [options.policyURL] Privacy policy link. Omit to hide it.
   * @param {string} [options.cookiesURL] Cookie policy link. Omit to hide it.
   * @param {string} [options.dismissalDomain] Share dismissal across this domain via a secure cookie.
   * @param {"light"|"dark"} [options.theme] Override the host or system color scheme.
   * @param {string} [options.lang="auto"] Follow the page or use a language tag.
   * @param {string|Object} [options.message] Custom text or a map of messages by language.
   * @param {Function} [options.onChoice] Receives "yes" or "no". Omit for a tab-local preview.
   * @returns {{ open: Function, update: Function }} Use open(trigger) to show settings and update(enabled, saved) to reflect consent.
   * @example byPrivacy.init({ policyURL: "/privacy", lang: "es" });
   */
  byPrivacy.init = ({ policyURL, cookiesURL, message, onChoice, dismissalDomain, theme, lang = language } = {}) => {
    language = lang;
    if (controls) {
      translate();
      return controls;
    }

    // ===== PANEL MARKUP =====
    const panel = document.createElement("aside");
    panel.id = "privacy-controls";
    panel.className = "by-privacy-panel";
    panel.setAttribute("aria-labelledby", "by-privacy-title");
    panel.innerHTML = /* HTML */ `
      <header>
        <strong id="by-privacy-title"></strong>
        <button type="button" data-close></button>
      </header>
      <p data-message></p>
      <p data-links>
        <a data-policy></a>
        <span data-divider aria-hidden="true">·</span>
        <a data-cookies></a>
      </p>
      <p id="by-privacy-status" data-status role="status" hidden></p>
      <div class="by-privacy-actions">
        <button type="button" data-choice="yes"></button>
        <button type="button" data-choice="no"></button>
        <button type="button" data-settings aria-controls="by-privacy-status"></button>
      </div>
    `;
    const settings = panel.querySelector("[data-settings]");
    const status = panel.querySelector("[data-status]");
    const link = panel.querySelector("[data-policy]");
    const cookies = panel.querySelector("[data-cookies]");
    if (cookiesURL) cookies.href = cookiesURL;
    if (policyURL) link.href = policyURL;
    // The system preference applies when the host has no theme.
    try {
      const themeCookie = document.cookie.split("; ").find((cookie) => cookie === "theme=light" || cookie === "theme=dark");
      const storedTheme = themeCookie?.split("=")[1] || global.byStorage?.getItem("APP_THEME");
      if (["light", "dark"].includes(storedTheme)) panel.dataset.theme = storedTheme;
    } catch {
      // System colors and the host's theme attributes still work without storage.
    }
    if (theme === "light" || theme === "dark") panel.style.colorScheme = theme;
    const accept = panel.querySelector('[data-choice="yes"]');
    const reject = panel.querySelector('[data-choice="no"]');
    const close = panel.querySelector("[data-close]");

    // ===== DISMISSAL AND PREVIEW STORAGE =====
    const key = "byPrivacyPreview:" + (cookiesURL || policyURL || location.pathname);
    let preview = "",
      active = false,
      manual = false,
      dismissed = false,
      dismissedInline,
      opener,
      savedChoice;
    if (!onChoice) {
      try {
        preview = sessionStorage.getItem(key) || "";
      } catch {
        /* Storage can be disabled. */
      }
    }

    /** Check the optional shared cookie first, then this origin's expiry time. */
    function wasDismissed() {
      try {
        if (dismissalDomain && document.cookie.split("; ").includes(DISMISSAL_KEY + "=1")) return true;
        return Number(localStorage.getItem(DISMISSAL_KEY)) > Date.now();
      } catch {
        return false;
      }
    }

    /** Save dismissal separately from the visitor's analytics choice. */
    function rememberDismissal() {
      dismissed = true;
      try {
        if (dismissalDomain) {
          document.cookie = DISMISSAL_KEY + "=1; Domain=" + dismissalDomain + "; Path=/; Max-Age=" + DISMISSAL_DAYS * 86400 + "; Secure; SameSite=Lax";
          if (document.cookie.split("; ").includes(DISMISSAL_KEY + "=1")) return;
        }
        localStorage.setItem(DISMISSAL_KEY, String(Date.now() + DISMISSAL_DAYS * 86400000));
      } catch {
        // Dismiss for this document when storage is unavailable.
      }
    }
    // ===== PANEL STATE =====
    /** Wait for any Bootstrap modal to release focus before moving it to the panel. */
    function open(trigger) {
      if (!active) return;
      const modalElement = document.querySelector(".modal.show");
      const modal = modalElement && global.bootstrap?.Modal?.getInstance(modalElement);
      if (modal) {
        modalElement.addEventListener("hidden.bs.modal", () => open(trigger), { once: true });
        modal.hide();
        return;
      }
      opener = trigger;
      manual = true;
      update(active, savedChoice);
      accept.focus();
    }

    /** Restore the opener and clear only fragments owned by these controls. */
    function hide() {
      dismissedInline = panel.closest("[data-privacy-inline]");
      manual = false;
      if (ALIASES.includes(location.hash)) history.replaceState(history.state, "", location.pathname + location.search);
      dismissed = true;
      panel.hidden = true;
      if (opener?.isConnected && !panel.contains(opener)) opener.focus();
    }
    // ===== CONSENT DISPLAY =====
    /** Relabel the panel without changing consent, visibility or keyboard focus. */
    translate = () => {
      const tag = language === "auto" ? document.documentElement.lang || navigator.language || "en" : language;
      const code = tag.trim().toLowerCase().replace("_", "-").split("-")[0];
      const locales = byPrivacy.locales;
      const key = Object.hasOwn(locales, code) ? code : "en";
      const words = { ...locales.en, ...locales[key] };
      const custom = typeof message === "string" ? message : message?.[key] || message?.en;
      panel.lang = key;
      panel.querySelector("strong").textContent = words.title;
      panel.querySelector("[data-message]").textContent = custom || words.message;
      settings.textContent = words.settings;
      let choiceLabel = "";
      if (savedChoice === "yes") choiceLabel = words.accepted;
      if (savedChoice === "no") choiceLabel = words.rejected;
      status.textContent = choiceLabel;
      link.textContent = words.privacy;
      cookies.textContent = words.cookies;
      accept.textContent = words.accept;
      reject.textContent = words.reject;
      close.textContent = words.close;
    };
    new MutationObserver(() => {
      if (language === "auto") translate();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

    /** Reflect the current route and saved choice, reusing the panel for inline settings. */
    function update(enabled = true, saved = preview) {
      const inline = document.querySelector("[data-privacy-inline]");
      const parent = inline || document.body;
      if (panel.parentElement !== parent) parent.append(panel);
      active = enabled;
      if (!enabled) manual = false;
      savedChoice = saved;
      const expanded = manual || !!inline;
      if (inline?.dataset.privacyInline === "on-load") {
        panel.hidden = !manual && dismissedInline === inline;
      } else {
        panel.hidden = !enabled || (!manual && (Boolean(saved) || dismissed || wasDismissed()));
      }
      settings.hidden = expanded;
      settings.setAttribute("aria-expanded", String(expanded));
      status.hidden = !expanded || (saved !== "yes" && saved !== "no");
      translate();
      link.hidden = !policyURL;
      cookies.hidden = !cookiesURL;
      panel.querySelector("[data-divider]").hidden = !policyURL || !cookiesURL;
      panel.querySelector("[data-links]").hidden = !policyURL && !cookiesURL;
      accept.setAttribute("aria-pressed", String(saved === "yes"));
      reject.setAttribute("aria-pressed", String(saved === "no"));
    }

    // ===== PANEL EVENTS =====
    settings.onclick = () => open(settings);
    close.onclick = () => {
      rememberDismissal();
      hide();
    };
    panel.onkeydown = (event) => {
      if (event.key === "Escape" && !close.hidden) {
        event.preventDefault();
        close.click();
      }
    };
    for (const button of [accept, reject])
      button.onclick = () => {
        const value = button.dataset.choice;
        hide();
        // The host persists real consent. Previews remember only the banner dismissal across visits.
        if (onChoice) onChoice(value);
        else {
          rememberDismissal();
          preview = value;
          try {
            sessionStorage.setItem(key, value);
          } catch {
            /* Use the in-memory preview. */
          }
          update();
        }
      };
    document.addEventListener(
      "click",
      (event) => {
        if (!active || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const trigger = event.target.closest?.("a[href],button[href],button[data-bs-target],button[data-target]");
        if (!trigger || trigger.hasAttribute("download") || (trigger.target && trigger.target !== "_self")) return;
        if (trigger.hasAttribute("href")) {
          const fragment = trigger.getAttribute("href");
          const samePage = trigger.origin === location.origin && trigger.pathname === location.pathname && trigger.search === location.search;
          if (!ALIASES.includes(fragment) && !(samePage && ALIASES.includes(trigger.hash))) return;
        } else if (!ALIASES.includes(trigger.dataset.bsTarget || trigger.dataset.target)) return;
        event.preventDefault();
        event.stopPropagation();
        open(trigger);
      },
      true
    );
    global.addEventListener("hashchange", () => {
      if (ALIASES.includes(location.hash)) open();
    });
    /** Recheck dismissal when returning from another tab or the page cache. */
    const refresh = () => update(active, savedChoice);
    global.addEventListener("focus", refresh);
    global.addEventListener("pageshow", (event) => {
      if (event.persisted) dismissedInline = null;
      refresh();
    });
    global.addEventListener("storage", (event) => {
      if (event.key === DISMISSAL_KEY) refresh();
    });
    global.cookieStore?.addEventListener("change", (event) => {
      if ([...event.changed, ...event.deleted].some((cookie) => cookie.name === DISMISSAL_KEY)) refresh();
    });
    controls = { open, update };
    update();
    if (ALIASES.includes(initialHash) || ALIASES.includes(location.hash)) open();
    return controls;
  };

  // ===== EXPORT =====
  // Older standalone pages also use these names without loading _common.js.
  global.byCommon = global.byCommon || {};
  const byCommon = global.byCommon;
  byCommon.initPrivacyControls ??= byPrivacy.init;
  byCommon.openPrivacyControls ??= byPrivacy.open;
  byPrivacy.initialized = true;
})(typeof window !== "undefined" ? window : this);
