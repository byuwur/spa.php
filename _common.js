"use strict";
/*
 * File: _common.js
 * Desc: Initializes shared controls and navigation after each page or component load.
 * Deps: jQuery, _functions.js. Imports fonts, transitions, accessibility, privacy and sidebar controls.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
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

  // Load sibling scripts in parallel. Bundles and standalone controls may have installed them already.
  byCommon.ready = (async () => {
    // Classic scripts served from a CDN need an explicit base for import().
    const src = document.currentScript?.src;
    const base = src ? new URL(".", src) : "./";
    const suffix = src && new URL(src).pathname.endsWith("_common.min.js") ? ".min.js" : ".js";
    const controls = await Promise.allSettled([
      global.byFont?.initialized || import(`${base}_fonts${suffix}`),
      global.byTransition?.initialized || import(`${base}_transitions${suffix}`),
      global.byAccessibility?.initialized || import(`${base}_accessibility${suffix}`),
      global.byPrivacy?.initialized || import(`${base}_privacy${suffix}`),
      global.bySidebar?.initialized || import(`${base}_sidebar${suffix}`)
    ]);
    // A missing optional control should not prevent the first page from loading.
    for (const control of controls) if (control.status === "rejected") console.error(control.reason);
    initSelect2Language();
    // Resolve the language for each new slider before Swiper applies the host's options.
    global.Swiper?.use?.(({ extendParams }) => extendParams({ a11y: byCommon.widgetLabels("swiper") }));
  })();

  // ===== DEFAULTS =====
  byCommon.GLOBAL_TRANSITION_DURATION ??= 300; // ms
  byCommon.COOKIE_CONSENT_READY ??= false;
  byCommon.SECTION_TOP_OVERHEAD ??= 0;
  byCommon.INIT_WARNINGS ??= false;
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
  byCommon.CTA_BONYUR_BANK ??= {
    common: {
      weight: 65,
      messages: ["Let's do this", "You got this", "Ready when you are", "Your move", "Make it yours", "Go for it", "Have at it", "Here we go", "Let's roll", "Do your thing", "All yours", "Why wait?", "Take it away", "Go ahead"],
      locales: {
        es: ["Vamos a hacerlo", "Tú puedes", "Cuando quieras", "Te toca", "Hazlo tuyo", "¡Anímate!", "Adelante", "Allá vamos", "En marcha", "A tu manera", "Todo tuyo", "¿Para qué esperar?", "Toma la iniciativa", "Dale"],
        pt: ["Vamos nessa", "Você consegue", "Quando quiser", "Sua vez", "Deixe com a sua cara", "Vai fundo", "Fique à vontade", "Lá vamos nós", "Bora lá", "Do seu jeito", "É todo seu", "Pra que esperar?", "Manda ver", "Pode ir"],
        fr: ["On y va", "Tu peux le faire", "Quand tu veux", "À toi de jouer", "À ta façon", "Lance-toi", "Vas-y", "C'est parti", "En route", "Fais comme tu le sens", "C'est à toi", "Pourquoi attendre\u00A0?", "À toi la main", "En avant"],
        de: [
          "Los geht's",
          "Du schaffst das",
          "Wenn du bereit bist",
          "Du bist dran",
          "Mach es zu deinem",
          "Trau dich",
          "Nur zu",
          "Auf geht's",
          "Legen wir los",
          "Mach dein Ding",
          "Ganz deins",
          "Warum warten?",
          "Übernimm das Steuer",
          "Leg los"
        ],
        it: ["Facciamolo", "Ce la fai", "Quando vuoi", "Tocca a te", "Fallo tuo", "Buttati", "Accomodati", "Ci siamo", "Partiamo", "A modo tuo", "È tutto tuo", "Perché aspettare?", "Prendi il comando", "Avanti"],
        ja: [
          "やってみよう",
          "きっとできる",
          "準備ができたらどうぞ",
          "あなたの番です",
          "自分らしくアレンジ",
          "挑戦してみよう",
          "ご自由にどうぞ",
          "さあ始めよう",
          "出発しよう",
          "思いのままに",
          "あとはお任せ",
          "待つ必要ある？",
          "お手並み拝見",
          "どうぞ"
        ],
        zh: ["开始吧", "你能行", "准备好了就开始", "轮到你了", "打造你的风格", "大胆试试", "尽管来吧", "我们出发", "动起来", "按你的方式来", "交给你了", "还等什么？", "该你出手了", "请继续"]
      }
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
      ],
      locales: {
        es: [
          "Pues dale",
          "Ya que estamos",
          "Haz lo tuyo",
          "Sin presión",
          "Pulsa el botoncito",
          "Ahí. Ese botón.",
          "¿Y entonces? Te esperamos",
          "Esto cuenta como avance",
          "Muy oficial",
          "Asunto importante",
          "Todo saldrá bien. Creo.",
          "Manos a la obra"
        ],
        pt: ["Vai lá", "Já que estamos aqui", "Faz a mágica", "Sem pressão", "Aperta o botão", "Ali. Esse botão.", "E aí? Estamos esperando", "Isso já é progresso", "Muito oficial", "Assunto sério", "Vai dar certo. Acho.", "Mãos à obra"],
        fr: [
          "Allez, vas-y",
          "Tant qu'on y est",
          "Fais ton truc",
          "Aucune pression",
          "Appuie sur le machin",
          "Là. Ce bouton.",
          "Alors\u00A0? On attend",
          "Ça compte comme un progrès",
          "Très officiel",
          "Affaire importante",
          "Ça ira. Enfin, je crois.",
          "Aux fourneaux"
        ],
        de: [
          "Na los",
          "Wenn schon, denn schon",
          "Mach das Ding",
          "Kein Druck",
          "Drück das Ding",
          "Da. Dieser Knopf.",
          "Na? Wir warten",
          "Das zählt als Fortschritt",
          "Ganz offiziell",
          "Wichtige Angelegenheit",
          "Wird schon. Wahrscheinlich.",
          "Ran ans Werk"
        ],
        it: [
          "Dai, su",
          "Già che ci siamo",
          "Fai la magia",
          "Senza pressioni",
          "Premi quel coso",
          "Lì. Quel pulsante.",
          "Allora? Ti aspettiamo",
          "Conta come progresso",
          "Ufficialissimo",
          "Affari importanti",
          "Andrà bene. Forse.",
          "Mettiamoci all'opera"
        ],
        ja: [
          "さあどうぞ",
          "せっかくだから",
          "例のやつをお願い",
          "気楽にいこう",
          "あれを押して",
          "そこ。そのボタン。",
          "まだかな？ 待ってるよ",
          "これも一歩前進",
          "とっても公式",
          "大事なお仕事",
          "きっとうまくいく。たぶん。",
          "腕の見せどころ"
        ],
        zh: ["来吧", "来都来了", "露一手吧", "别有压力", "按一下那个", "对，就是那个按钮", "怎么样？等着呢", "这也算进步", "相当正式", "正经大事", "会顺利的。大概吧。", "开工啦"]
      }
    },
    rare: {
      weight: 5,
      messages: ["Add a little BONYUR", "byUwUr was here", "Made easy, with love", "UwU responsibly", "Hágale pues", "De una", "Yogurt approves", "Peak engineering", "An important moment in computing", "For the bit", "Clip farming"],
      locales: {
        es: [
          "Un toque de BONYUR",
          "Aquí estuvo byUwUr",
          "Fácil y con cariño",
          "Haz UwU con responsabilidad",
          "Hágale pues",
          "De una",
          "Yogurt lo aprueba",
          "Ingeniería de alto nivel",
          "Un hito en la informática",
          "Por el chiste",
          "A sacar clips"
        ],
        pt: [
          "Um toque de BONYUR",
          "byUwUr esteve aqui",
          "Fácil e com carinho",
          "Use UwU com responsabilidade",
          "Bora, então",
          "Pra já",
          "Yogurt aprova",
          "O auge da engenharia",
          "Um marco na computação",
          "Só pela piada",
          "Bora fazer clipes"
        ],
        fr: [
          "Une touche de BONYUR",
          "byUwUr est passé par ici",
          "Simple et fait avec amour",
          "UwU avec modération",
          "Allez, c'est parti",
          "Tout de suite",
          "Yogurt approuve",
          "Le summum de l'ingénierie",
          "Un grand moment de l'informatique",
          "Pour la blague",
          "À la chasse aux clips"
        ],
        de: [
          "Ein Hauch BONYUR",
          "byUwUr war hier",
          "Einfach und mit Liebe gemacht",
          "UwU mit Verantwortung",
          "Na dann mal los",
          "Bin dabei",
          "Yogurt ist dafür",
          "Ingenieurskunst vom Feinsten",
          "Ein Meilenstein der Informatik",
          "Nur zum Spaß",
          "Auf Clipjagd"
        ],
        it: [
          "Un tocco di BONYUR",
          "Qui è passato byUwUr",
          "Semplice e fatto con amore",
          "Usa UwU con moderazione",
          "E allora andiamo",
          "Ci sto",
          "Yogurt approva",
          "Il massimo dell'ingegneria",
          "Un traguardo per l'informatica",
          "Per la battuta",
          "A caccia di clip"
        ],
        ja: ["BONYUR をひとさじ", "byUwUr 参上", "愛を込めてシンプルに", "UwU はほどほどに", "それじゃ行こう", "今すぐやろう", "Yogurt のお墨付き", "技術の結晶", "コンピューター史に残る瞬間", "ネタのために", "切り抜き狙い"],
        zh: ["加一点 BONYUR", "byUwUr 到此一游", "简单又用心", "适度使用 UwU", "那就上吧", "马上安排", "Yogurt 点赞了", "工程技术的巅峰", "计算机史上的重要时刻", "为了这个梗", "来点精彩片段"]
      }
    }
  };
  byCommon.ACCENT_COLOR_BANK ??= {
    light: { weight: 30, saturation: 35, lightness: 95 },
    neutral: { weight: 30, saturation: 10, lightness: 85 },
    pastel: { weight: 35, saturation: 55, lightness: 85 },
    dark: { weight: 5, saturation: 25, lightness: 25 }
  };

  // ===== STANDALONE CONTROLS =====
  // Keep the original entry points for hosts that supply their own links and save visitor preferences.
  /** @see bySidebar.initSubmenus */
  byCommon.initSubmenus = () => global.bySidebar?.initSubmenus();
  /** @see byAccessibility.toggle */
  byCommon.accessibilityToggle = () => global.byAccessibility?.toggle();
  /** @see byAccessibility.text */
  byCommon.accessibilityText = (mode) => global.byAccessibility?.text(mode);
  /** @see byAccessibility.motion */
  byCommon.accessibilityMotion = () => global.byAccessibility?.motion();
  /** @see byAccessibility.dyslexia */
  byCommon.accessibilityDyslexia = () => global.byAccessibility?.dyslexia();
  /** @see byAccessibility.wordSpacing */
  byCommon.accessibilityWordSpacing = () => global.byAccessibility?.wordSpacing();
  /** @see byAccessibility.highlightLinks */
  byCommon.accessibilityHighlightLinks = () => global.byAccessibility?.highlightLinks();
  /** @see byAccessibility.highContrast */
  byCommon.accessibilityHighContrast = (mode) => global.byAccessibility?.highContrast(mode);
  /** @see byAccessibility.setLabels */
  byCommon.setAccessibilityLabels = (labels, lang) => global.byAccessibility?.setLabels(labels, lang);
  Object.defineProperty(byCommon, "fontSize", { get: () => global.byAccessibility?.fontSize });

  // ===== SECTION LINKS =====
  let sectionObserver;
  let scrollAnimation;
  let $scrollArea;
  let $currentLinks;

  /** Resolve a document fragment by ID. The SPA router owns #/ paths. */
  function hashTarget(hash) {
    if (!hash || hash.startsWith("#/")) return null;
    try {
      return $("#" + $.escapeSelector(decodeURIComponent(hash.slice(1))))[0];
    } catch {
      return null;
    }
  }

  /** Leave routes, Bootstrap controls and links to other pages alone. */
  function sectionTarget(link) {
    if (link.target && link.target !== "_self") return null;
    if (link.origin !== location.origin || link.pathname !== location.pathname || link.search !== location.search) return null;
    if ($(link).is('[download], [custom-folder="true"], [data-bs-toggle]:not([data-bs-toggle="tooltip"]), [data-bs-slide], [data-bs-slide-to], [role="tab"]')) return null;
    return hashTarget(link.hash);
  }

  function stopSectionScroll() {
    scrollAnimation?.stop();
    $scrollArea?.off("scroll.byCommonSections");
    $scrollArea = null;
  }

  /** Scroll only the panel containing the section, or the document for a full page. */
  function scrollToSection(target, resume) {
    stopSectionScroll();
    const panel = $(target)
      .parentsUntil("body")
      .get()
      .find((el) => el.scrollHeight > el.clientHeight && ["auto", "scroll"].includes($(el).css("overflow-y")));
    const scroller = panel || document.scrollingElement;
    const offset = panel ? panel.getBoundingClientRect().top + panel.clientTop : 0;
    const padding = parseFloat($(scroller).css("scroll-padding-top")) || 0;
    const margin = parseFloat($(target).css("scroll-margin-top")) || 0;
    const top = scroller.scrollTop + target.getBoundingClientRect().top - offset - padding - margin - byCommon.SECTION_TOP_OVERHEAD;
    const destination = Math.max(0, Math.min(top, scroller.scrollHeight - scroller.clientHeight));
    const duration = $("html").hasClass("no-motion") ? 0 : byCommon.GLOBAL_TRANSITION_DURATION;
    // A short section may never reach the midpoint. Follow the viewport again once the user scrolls on.
    $scrollArea = $(panel || document).on("scroll.byCommonSections", () => {
      if (scrollAnimation || Math.abs(scroller.scrollTop - destination) < 1) return;
      stopSectionScroll();
      resume();
    });
    // Keep Bootstrap's smooth scrolling from restarting the animation on every frame.
    const scroll = (top) => scroller.scrollTo({ top, behavior: "instant" });
    if (!duration) return scroll(destination);
    const easing = $.easing.easeInOutExpo ? "easeInOutExpo" : "swing";
    scrollAnimation = $({ y: scroller.scrollTop });
    scrollAnimation.animate(
      { y: destination },
      {
        duration,
        easing,
        step: scroll,
        always() {
          scrollAnimation = null;
        }
      }
    );
  }

  /** Release the outgoing page's links, observer and in-flight scroll before the next scan. */
  function clearSections() {
    $(document).off("click.byCommonSections");
    stopSectionScroll();
    sectionObserver?.disconnect();
    $currentLinks?.removeClass("active").removeAttr("aria-current");
    sectionObserver = $currentLinks = null;
  }

  /** Track all links to each section, including links outside the sidebar. */
  byCommon.initSections = function () {
    clearSections();
    const sections = new Map();
    const visible = new Set();

    function select(target) {
      const $previous = $currentLinks;
      $previous?.removeClass("active").removeAttr("aria-current");
      $currentLinks = $(sections.get(target)).addClass("active").attr("aria-current", "location");
      if ($previous?.is(".bywr-sidebar-option") || $currentLinks.is(".bywr-sidebar-option")) global.bySidebar?.updatePage();
    }

    function follow() {
      if (!$scrollArea) select([...visible].at(-1));
    }

    function observe(entries, observer) {
      if (observer !== sectionObserver) return;
      // Keep both sections while reversing direction at a boundary.
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      follow();
    }

    function track(link) {
      const target = sectionTarget(link);
      if (!target) return;
      if (!sections.has(target)) {
        sections.set(target, []);
        if (global.IntersectionObserver) {
          sectionObserver ??= new IntersectionObserver(observe, { rootMargin: "-45% 0% -45%" });
          sectionObserver.observe(target);
        }
      }
      const links = sections.get(target);
      if (!links.includes(link)) links.push(link);
      return target;
    }

    function goTo(target) {
      select(target);
      scrollToSection(target, follow);
    }

    const SECTION_SELECTOR = 'a[href*="#"]';
    $(SECTION_SELECTOR).each((_, link) => track(link));
    const initial = hashTarget(location.hash);
    if (initial) goTo(initial);

    $(document).on("click.byCommonSections", SECTION_SELECTOR, function (event) {
      if (event.isDefaultPrevented() || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = track(this);
      if (!target) return;
      event.preventDefault();
      $(".navbar-collapse.show").collapse?.("hide");
      global.bySidebar?.closeMobile();
      goTo(target);
    });
  };

  // ===== HELPERS =====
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
        palette: pageTheme ?? byStorage.getItem("APP_THEME") ?? "dark",
        language: byStorage.getItem("APP_LANG") || pageLanguage(),
        website_name: "[Mateus] @byUwUr",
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
    const container = $(`#${PARTICLES_CONTAINER_ID}`);
    if (!container.length) {
      if (showWarn) console.warn(`Can't find Particles.JS container (#${PARTICLES_CONTAINER_ID})`);
      return;
    }
    // The persistent shell keeps its canvas across route changes.
    if (container.children(".particles-js-canvas-el").length || container.css("visibility") === "hidden") return;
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
  let pendingTheme;

  /** Keep theme changes synchronous without the matching CSS, browser support or motion. */
  function canFadeTheme() {
    if (!document.startViewTransition || !CSS.supports("selector(:active-view-transition-type(by-theme))")) return false;
    return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--transition-color-duration")) > 0;
  }

  /** Capture the old palette once and leave the live page available for input during the fade. */
  function fadeTheme(theme, apply) {
    const queued = pendingTheme;
    pendingTheme = { theme, apply };
    if (queued) return;

    const transition = document.startViewTransition({
      types: ["by-theme"],
      update() {
        transition.types.add("by-theme-live");
        const selection = pendingTheme;
        pendingTheme = null;
        selection?.apply();
      }
    });
    transition.ready.catch(() => {
      // A skipped snapshot still runs the update.
    });
  }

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

    /** Update all mounted surfaces, saving only explicit choices. */
    function apply(theme, { remember, animate } = {}) {
      pageTheme = byCommon.toggleTheme("[data-theme-surface]", { theme, button: buttons, animate });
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
        apply(this.dataset.themeChoice, { remember: true, animate: true });
      });

    if (pageTheme) return apply(pageTheme);
    const requested = global.bySPA?._GET?.theme ?? new URLSearchParams(initialSearch).get("theme");
    if (requested === "light" || requested === "dark") return apply(requested, { remember: true });
    let saved;
    try {
      saved = (global.byStorage || global.localStorage).getItem(storageKey);
    } catch {
      // Standalone pages can run without browser storage.
    }
    const fallback = surfaces.attr("data-bs-theme") === "light" ? "light" : "dark";
    apply(saved === "light" || saved === "dark" ? saved : fallback);
  };

  /**
   * Applies a light/dark theme; omitting theme toggles the first target's current theme.
   * @param {string|Element} target Selector (all matches) or element.
   * @param {Object} [options={}] Theme, control, property, and stylesheet options.
   * @param {"light"|"dark"} [options.theme] Explicit theme.
   * @param {boolean} [options.animate] Defaults to true for page toggles and false for explicit assignments.
   * @param {string|Element|jQuery} [options.button] Toggle button selector, element or jQuery collection.
   * @param {object} [options.properties] CSS property maps keyed by light/dark.
   * @param {string|HTMLLinkElement} [options.stylesheet] Existing stylesheet link.
   * @param {{light:string,dark:string}} [options.stylesheets] Full or relative theme URLs; omitted URLs are inferred from .light.css/.dark.css.
   * @returns {"light"|"dark"|null} Selected theme, or null if no target matches. A fade applies it in the browser's next view update.
   * Use initTheme() for shared controls and persistence. Isolated panels keep their own state.
   * @throws {TypeError}
   */
  byCommon.toggleTheme = function (target, { theme, button, properties, stylesheet, stylesheets, animate = theme === undefined } = {}) {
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
    const page = elements.is("html, [data-theme-surface]");
    const previous = current || (page && pendingTheme?.theme) || elements.attr("data-bs-theme");
    const next = theme ?? (previous === "dark" ? "light" : "dark");
    if (next !== "light" && next !== "dark") throw new TypeError("Theme must be light or dark.");
    const keys = new Set([...Object.keys(properties?.light || {}), ...Object.keys(properties?.dark || {})]);

    /** Apply the palette and its control state in the same frame. */
    function apply() {
      elements.attr("data-bs-theme", next);
      for (const key of keys) elements.css(key, properties?.[next]?.[key] ?? "");
      if (page) syncThemeChoices(next);
      if (link.length) link.attr("href", stylesheets[next]);
      $(button)
        .attr({ "data-by-theme-toggle": "", "aria-pressed": String(next === "dark") })
        .each(labelThemeToggle);
    }

    if (page && animate && !link.length && (pendingTheme || previous !== next) && canFadeTheme()) {
      fadeTheme(next, apply);
    } else {
      if (page) pendingTheme = null;
      apply();
    }
    return next;
  };

  // ===== PUBLIC API =====
  // ===== PANEL MOTION =====
  /**
   * Measure changed containers together, interpolate their heights, then restore natural sizing.
   * Bootstrap retains height ownership during collapse transitions; newer measurements supersede old ones.
   * @param {Map<HTMLElement, number>} containers Open containers mapped to their heights before content changes.
   * @returns {void}
   */
  byCommon.resizeContainers = function (containers) {
    const targets = [...containers].map(([element, previousHeight]) => ({ container: $(element), previousHeight })).filter(({ container }) => container.is(":visible") && !container.closest(".collapsing").length);
    targets.forEach(({ container }) => container.removeData("byHeightEffect").removeClass("motion-resize").css("height", ""));
    const changed = targets.map((target) => ({ ...target, height: target.container[0].getBoundingClientRect().height })).filter(({ height, previousHeight }) => Math.abs(height - previousHeight) >= 0.5);
    if (!changed.length) return;
    changed.forEach(({ container, previousHeight }) => container.css("height", `${previousHeight.toFixed(2)}px`));
    void changed[0].container[0].offsetHeight;
    changed.forEach(({ container, height }) => container.addClass("motion-resize").css("height", `${height.toFixed(2)}px`));
    changed.forEach(({ container }) => {
      const animations = container[0].getAnimations().filter((item) => item.transitionProperty === "height");
      const effect = Promise.allSettled(animations.map((item) => item.finished)).then(() => {
        if (container.data("byHeightEffect") !== effect) return;
        container.removeData("byHeightEffect").removeClass("motion-resize").css("height", "");
      });
      container.data("byHeightEffect", effect);
    });
  };

  /**
   * Slide and fade panels in one layout pass. Exiting panels become inert until they are hidden.
   * @param {Array<[HTMLElement|jQuery, boolean]>} changes Each pair contains one element and its requested visibility.
   * @param {Object} [options={}] Visibility options.
   * @param {string} [options.resize] Resize the closest matching parent of each panel as content changes.
   * @param {boolean} [options.animate=true] Set false to apply initial visibility immediately.
   * @returns {Promise<boolean>} Whether every request completed without being superseded.
   */
  byCommon.setVisibility = function (changes, { resize, animate = true } = {}) {
    const targets = [];
    const pending = [];
    const containers = new Map();
    for (const [element, visible] of changes) {
      const target = $(element);
      if (!target.length) {
        pending.push(false);
        continue;
      }
      const effect = target.data("byVisibilityEffect");
      if (!animate) {
        if (effect) target.removeData("byVisibilityEffect").removeClass("motion-offset motion-slide").css("block-size", "");
        target.prop({ hidden: !visible, inert: !visible });
        continue;
      }
      const showing = !target.prop("hidden") && !target.hasClass("motion-offset");
      if (showing === visible) {
        if (effect) pending.push(effect);
        continue;
      }
      const container = resize && target.parent().closest(resize)[0];
      if (visible && container && !containers.has(container)) containers.set(container, container.getBoundingClientRect().height);
      targets.push({ target, visible, container, height: visible ? 0 : target[0].getBoundingClientRect().height });
    }
    if (!targets.length) return Promise.all(pending).then((results) => results.every(Boolean));

    // Only fresh entries need a starting position. An interrupted slide reverses in place.
    for (const { target, visible, height } of targets) {
      if (visible && target.prop("hidden")) target.addClass("motion-offset");
      target.css("block-size", visible ? "" : `${height.toFixed(2)}px`).prop({ hidden: false, inert: !visible });
    }
    void targets[0].target[0].offsetWidth;
    for (const { target, visible } of targets) target.addClass("motion-slide").toggleClass("motion-offset", !visible);
    byCommon.resizeContainers(containers);

    // Wait for both properties, including when an explicit no-motion setting cancels them.
    const animations = targets.flatMap(({ target }) => target[0].getAnimations().filter((item) => item.transitionProperty === "opacity" || item.transitionProperty === "translate"));
    const finished = Promise.allSettled(animations.map((item) => item.finished)).then(() => {
      const current = targets.filter((item) => item.target.data("byVisibilityEffect") === item.effect);
      const heights = new Map();
      for (const { visible, container } of current) {
        if (!visible && container && !heights.has(container)) heights.set(container, container.getBoundingClientRect().height);
      }
      for (const item of current) {
        item.target.prop("hidden", !item.visible).css("block-size", "").removeClass("motion-offset motion-slide").removeData("byVisibilityEffect");
        item.finished = true;
      }
      byCommon.resizeContainers(heights);
    });
    for (const item of targets) {
      item.effect = finished.then(() => Boolean(item.finished));
      item.target.data("byVisibilityEffect", item.effect);
      pending.push(item.effect);
    }
    return Promise.all(pending).then((results) => results.every(Boolean));
  };

  // ===== SELECT2 =====
  /**
   * Slide an initialized Select2 menu in and out while Select2 owns positioning and selection.
   * @param {HTMLSelectElement|jQuery} select The underlying select control.
   * @returns {void}
   */
  byCommon.initSelect2Motion = function (select) {
    const field = $(select);
    const widget = field.data("select2");
    if (!widget) return;
    const dropdown = widget.dropdown.$dropdown.addClass("select2-slide");
    let finishClosing = false;
    field
      .off(".byCommonMotion")
      .on("select2:open.byCommonMotion", () => {
        if (field.data("select2") !== widget) return;
        // Select2 reuses a detached node. Replay entry after it has positioned the menu.
        dropdown.prop("hidden", true);
        byCommon.setVisibility([[dropdown, true]]);
      })
      .on("select2:closing.byCommonMotion", (event) => {
        if (finishClosing || event.isDefaultPrevented() || field.data("select2") !== widget) return;
        event.preventDefault();
        if (dropdown.prop("inert")) return;
        // Collapse the accessible control and its arrow as soon as the menu becomes inert.
        widget.$selection.attr("aria-expanded", "false");
        byCommon.setVisibility([[dropdown, false]]).then((finished) => {
          if (!finished || field.data("select2") !== widget) return;
          finishClosing = true;
          field.select2("close");
          finishClosing = false;
          dropdown.prop({ hidden: false, inert: false });
        });
      });
  };

  /** Keep host and per-field translations ahead of the framework defaults. */
  function initSelect2Language() {
    const defaults = $.fn?.select2?.defaults;
    if (defaults && global.byFont?.select2Language && $.isEmptyObject(defaults.defaults.language)) defaults.set("language", global.byFont.select2Language);
  }

  const select2KeyboardWidgets = new WeakSet();

  /** Commit single-select arrow navigation without closing the dropdown or selecting on hover. @returns {void} */
  byCommon.initSelect2Keyboard = () => {
    initSelect2Language();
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
      // Keep native titles when a host loads Bootstrap without Popper.
      const TOOLTIP_SELECTOR = "[data-bs-toggle='tooltip'], .bywr-sidebar a[title], .bywr-sidebar button[title]";
      const tooltips = bootstrap.Tooltip && global.Popper?.createPopper ? $(root).find(TOOLTIP_SELECTOR).addBack(TOOLTIP_SELECTOR) : $();
      tooltips.each((_, tooltipEl) => {
        if (refreshTooltips) {
          // Bootstrap restores the old native title on disposal; keep the translated value.
          const title = $(tooltipEl).attr("title");
          const tooltip = bootstrap.Tooltip.getInstance(tooltipEl);
          if (tooltip && typeof tooltip.dispose === "function") tooltip.dispose();
          if (title !== undefined) $(tooltipEl).attr("title", title);
        }
        const options = { animation: false };
        const panel = tooltipEl.closest("#bywr-accessibility, .bywr-sidebar, #bywr-sidebar");
        if (panel) {
          const corner = panel.id === "bywr-accessibility" ? "top-right" : "top-left";
          if (panel.id === "bywr-accessibility") options.container = panel;
          // A full-width sidebar puts its toggle on the other edge. Only flip horizontally.
          options.fallbackPlacements = ["left", "right"];
          options.placement = (tip) => {
            // A body tooltip needs the browser's top layer to appear above a native flyout.
            if (tooltipEl.closest(".bywr-flyout[popover]")) {
              tip.popover = "manual";
              tip.showPopover();
            }
            // Leave room for the control and arrow when a translated label needs to wrap.
            const { left, right } = tooltipEl.getBoundingClientRect();
            const viewport = document.documentElement.clientWidth;
            const inset = Math.min(right, viewport - left);
            if (inset < viewport) tip.style.maxWidth = `calc(100% - ${inset}px - var(--bs-tooltip-arrow-height))`;
            return (panel.dataset.position || corner).endsWith("-left") ? "right" : "left";
          };
          options.popperConfig = (config) => ({
            strategy: "fixed",
            // Keep a full-width menu row's tooltip inside the viewport.
            modifiers: [...config.modifiers, { name: "preventOverflow", options: { altAxis: true } }]
          });
        }
        const tooltip = bootstrap.Tooltip.getOrCreateInstance(tooltipEl, options);
        $(tooltipEl)
          .off("pointerdown.tooltipDismiss pointerleave.tooltipDismiss")
          .on("pointerdown.tooltipDismiss pointerleave.tooltipDismiss", () => tooltip.hide());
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

      $(".alert").each((_, el) => bootstrap.Alert.getOrCreateInstance(el));
      $(".carousel").each((_, el) => bootstrap.Carousel.getOrCreateInstance(el));
      $(".collapse").each((_, el) => bootstrap.Collapse.getOrCreateInstance(el, { toggle: false }));
      $(".dropdown-toggle").each((_, el) => bootstrap.Dropdown.getOrCreateInstance(el));
      $(".modal").each((_, el) => bootstrap.Modal.getOrCreateInstance(el));
      $(".offcanvas").each((_, el) => bootstrap.Offcanvas.getOrCreateInstance(el));
      $("[data-bs-toggle='popover']").each((_, el) => bootstrap.Popover.getOrCreateInstance(el, { animation: false }));
      $(".scrollspy").each((_, el) => bootstrap.ScrollSpy.getOrCreateInstance(el));
      $(".nav-tabs .nav-link").each((_, el) => bootstrap.Tab.getOrCreateInstance(el));
      $(".toast").each((_, el) => bootstrap.Toast.getOrCreateInstance(el));

      // Keep aria-pressed synchronized without creating a Button instance on tooltip elements.
      $(".btn")
        .off("click.byCommonBootstrap")
        .on("click.byCommonBootstrap", function () {
          $(this).attr("aria-pressed", $(this).hasClass("active"));
        });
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
      google.translate.TranslateElement({ pageLanguage: pageLanguage() }, TRANSLATE_CONTAINER_ID);
      console.log("Init Google Translate");
    } catch (e) {
      console.warn("initTranslate():", e);
    }
  };

  // ===== WIDGET LANGUAGES =====
  // Keep each library's native option keys. Video.js uses its English labels as keys.
  byCommon.widgetLocales = {
    swiper: {
      prevSlideMessage: { en: "Previous slide", es: "Diapositiva anterior", pt: "Slide anterior", fr: "Diapositive précédente", de: "Vorherige Folie", it: "Diapositiva precedente", ja: "前のスライド", zh: "上一张幻灯片" },
      nextSlideMessage: { en: "Next slide", es: "Diapositiva siguiente", pt: "Próximo slide", fr: "Diapositive suivante", de: "Nächste Folie", it: "Diapositiva successiva", ja: "次のスライド", zh: "下一张幻灯片" },
      firstSlideMessage: {
        en: "This is the first slide",
        es: "Esta es la primera diapositiva",
        pt: "Este é o primeiro slide",
        fr: "C'est la première diapositive",
        de: "Dies ist die erste Folie",
        it: "Questa è la prima diapositiva",
        ja: "最初のスライドです",
        zh: "这是第一张幻灯片"
      },
      lastSlideMessage: {
        en: "This is the last slide",
        es: "Esta es la última diapositiva",
        pt: "Este é o último slide",
        fr: "C'est la dernière diapositive",
        de: "Dies ist die letzte Folie",
        it: "Questa è l'ultima diapositiva",
        ja: "最後のスライドです",
        zh: "这是最后一张幻灯片"
      },
      paginationBulletMessage: {
        en: "Go to slide {{index}}",
        es: "Ir a la diapositiva {{index}}",
        pt: "Ir para o slide {{index}}",
        fr: "Aller à la diapositive {{index}}",
        de: "Zu Folie {{index}} wechseln",
        it: "Vai alla diapositiva {{index}}",
        ja: "スライド {{index}} に移動",
        zh: "转到第 {{index}} 张幻灯片"
      },
      slideLabelMessage: {
        en: "{{index}} of {{slidesLength}}",
        es: "{{index}} de {{slidesLength}}",
        pt: "{{index}} de {{slidesLength}}",
        fr: "{{index}} sur {{slidesLength}}",
        de: "{{index}} von {{slidesLength}}",
        it: "{{index}} di {{slidesLength}}",
        ja: "全 {{slidesLength}} 枚中 {{index}} 枚目",
        zh: "第 {{index}} 张，共 {{slidesLength}} 张"
      }
    },
    pickr: {
      "ui:dialog": { en: "Color picker", es: "Selector de color", pt: "Seletor de cores", fr: "Sélecteur de couleur", de: "Farbauswahl", it: "Selettore colore", ja: "カラーピッカー", zh: "颜色选择器" },
      "btn:toggle": {
        en: "Toggle color picker",
        es: "Abrir o cerrar el selector de color",
        pt: "Abrir ou fechar o seletor de cores",
        fr: "Afficher ou masquer le sélecteur de couleur",
        de: "Farbauswahl ein- oder ausblenden",
        it: "Mostra o nascondi il selettore colore",
        ja: "カラーピッカーを切り替え",
        zh: "切换颜色选择器"
      },
      "btn:swatch": { en: "Color swatch", es: "Muestra de color", pt: "Amostra de cor", fr: "Échantillon de couleur", de: "Farbmuster", it: "Campione di colore", ja: "色見本", zh: "色样" },
      "btn:last-color": {
        en: "Use previous color",
        es: "Usar el color anterior",
        pt: "Usar a cor anterior",
        fr: "Utiliser la couleur précédente",
        de: "Vorherige Farbe verwenden",
        it: "Usa il colore precedente",
        ja: "前の色を使用",
        zh: "使用上一个颜色"
      },
      "btn:save": { en: "Save", es: "Guardar", pt: "Salvar", fr: "Enregistrer", de: "Speichern", it: "Salva", ja: "保存", zh: "保存" },
      "btn:cancel": { en: "Cancel", es: "Cancelar", pt: "Cancelar", fr: "Annuler", de: "Abbrechen", it: "Annulla", ja: "キャンセル", zh: "取消" },
      "btn:clear": { en: "Clear", es: "Borrar", pt: "Limpar", fr: "Effacer", de: "Löschen", it: "Cancella", ja: "クリア", zh: "清除" },
      "aria:btn:save": { en: "Save and close", es: "Guardar y cerrar", pt: "Salvar e fechar", fr: "Enregistrer et fermer", de: "Speichern und schließen", it: "Salva e chiudi", ja: "保存して閉じる", zh: "保存并关闭" },
      "aria:btn:cancel": { en: "Cancel and close", es: "Cancelar y cerrar", pt: "Cancelar e fechar", fr: "Annuler et fermer", de: "Abbrechen und schließen", it: "Annulla e chiudi", ja: "キャンセルして閉じる", zh: "取消并关闭" },
      "aria:btn:clear": { en: "Clear and close", es: "Borrar y cerrar", pt: "Limpar e fechar", fr: "Effacer et fermer", de: "Löschen und schließen", it: "Cancella e chiudi", ja: "クリアして閉じる", zh: "清除并关闭" },
      "aria:input": { en: "Color value", es: "Valor del color", pt: "Valor da cor", fr: "Valeur de la couleur", de: "Farbwert", it: "Valore del colore", ja: "色の値", zh: "颜色值" },
      "aria:palette": {
        en: "Color selection area",
        es: "Área de selección de color",
        pt: "Área de seleção de cor",
        fr: "Zone de sélection de couleur",
        de: "Farbauswahlbereich",
        it: "Area di selezione del colore",
        ja: "色の選択範囲",
        zh: "颜色选择区域"
      },
      "aria:hue": { en: "Hue", es: "Tono", pt: "Matiz", fr: "Teinte", de: "Farbton", it: "Tonalità", ja: "色相", zh: "色相" },
      "aria:opacity": { en: "Opacity", es: "Opacidad", pt: "Opacidade", fr: "Opacité", de: "Deckkraft", it: "Opacità", ja: "不透明度", zh: "不透明度" }
    },
    dropzone: {
      dictDefaultMessage: {
        en: "Drop files here to upload",
        es: "Suelta los archivos aquí para subirlos",
        pt: "Solte os arquivos aqui para enviar",
        fr: "Déposez les fichiers ici pour les envoyer",
        de: "Dateien zum Hochladen hier ablegen",
        it: "Trascina qui i file da caricare",
        ja: "ここにファイルをドロップしてアップロード",
        zh: "将文件拖放到此处上传"
      },
      dictFallbackMessage: {
        en: "Your browser does not support drag and drop.",
        es: "Tu navegador no admite arrastrar y soltar.",
        pt: "Seu navegador não permite arrastar e soltar.",
        fr: "Votre navigateur ne prend pas en charge le glisser-déposer.",
        de: "Ihr Browser unterstützt kein Drag-and-drop.",
        it: "Il browser non supporta il trascinamento.",
        ja: "このブラウザーではドラッグ＆ドロップを利用できません。",
        zh: "浏览器不支持拖放。"
      },
      dictFallbackText: {
        en: "Choose files below.",
        es: "Selecciona los archivos abajo.",
        pt: "Selecione os arquivos abaixo.",
        fr: "Sélectionnez les fichiers ci-dessous.",
        de: "Wählen Sie unten Dateien aus.",
        it: "Seleziona i file qui sotto.",
        ja: "以下でファイルを選択してください。",
        zh: "请在下方选择文件。"
      },
      dictFileTooBig: {
        en: "File too large. Maximum size is {{maxFilesize}} MiB.",
        es: "Archivo demasiado grande. El máximo es {{maxFilesize}} MiB.",
        pt: "Arquivo muito grande. O limite é {{maxFilesize}} MiB.",
        fr: "Fichier trop volumineux. La limite est de {{maxFilesize}} Mio.",
        de: "Datei zu groß. Maximal {{maxFilesize}} MiB.",
        it: "File troppo grande. Il limite è {{maxFilesize}} MiB.",
        ja: "ファイルが大きすぎます。上限は {{maxFilesize}} MiB です。",
        zh: "文件过大。上限为 {{maxFilesize}} MiB。"
      },
      dictInvalidFileType: {
        en: "Unsupported file type.",
        es: "Tipo de archivo no admitido.",
        pt: "Tipo de arquivo não aceito.",
        fr: "Type de fichier non pris en charge.",
        de: "Dateityp wird nicht unterstützt.",
        it: "Tipo di file non supportato.",
        ja: "対応していないファイル形式です。",
        zh: "不支持此文件类型。"
      },
      dictResponseError: {
        en: "Server error ({{statusCode}}).",
        es: "Error del servidor ({{statusCode}}).",
        pt: "Erro do servidor ({{statusCode}}).",
        fr: "Erreur du serveur ({{statusCode}}).",
        de: "Serverfehler ({{statusCode}}).",
        it: "Errore del server ({{statusCode}}).",
        ja: "サーバーエラー（{{statusCode}}）。",
        zh: "服务器错误（{{statusCode}}）。"
      },
      dictCancelUpload: { en: "Cancel upload", es: "Cancelar subida", pt: "Cancelar envio", fr: "Annuler l'envoi", de: "Hochladen abbrechen", it: "Annulla caricamento", ja: "アップロードをキャンセル", zh: "取消上传" },
      dictUploadCanceled: {
        en: "Upload canceled.",
        es: "Subida cancelada.",
        pt: "Envio cancelado.",
        fr: "Envoi annulé.",
        de: "Upload abgebrochen.",
        it: "Caricamento annullato.",
        ja: "アップロードをキャンセルしました。",
        zh: "已取消上传。"
      },
      dictCancelUploadConfirmation: {
        en: "Cancel this upload?",
        es: "¿Cancelar esta subida?",
        pt: "Cancelar este envio?",
        fr: "Annuler cet envoi\u00A0?",
        de: "Diesen Upload abbrechen?",
        it: "Annullare questo caricamento?",
        ja: "アップロードをキャンセルしますか？",
        zh: "取消此次上传吗？"
      },
      dictRemoveFile: { en: "Remove file", es: "Quitar archivo", pt: "Remover arquivo", fr: "Retirer le fichier", de: "Datei entfernen", it: "Rimuovi file", ja: "ファイルを削除", zh: "移除文件" },
      dictMaxFilesExceeded: {
        en: "File limit reached.",
        es: "Alcanzaste el límite de archivos.",
        pt: "Limite de arquivos atingido.",
        fr: "Nombre maximal de fichiers atteint.",
        de: "Maximale Dateianzahl erreicht.",
        it: "Numero massimo di file raggiunto.",
        ja: "ファイル数の上限に達しました。",
        zh: "已达到文件数量上限。"
      }
    },
    video: {
      "Video Player": { es: "Reproductor de video", pt: "Reprodutor de vídeo", fr: "Lecteur vidéo", de: "Videoplayer", it: "Lettore video", ja: "動画プレーヤー", zh: "视频播放器" },
      "{1} is loading.": { es: "Cargando {1}.", pt: "Carregando {1}.", fr: "Chargement de {1}.", de: "{1} wird geladen.", it: "Caricamento di {1}.", ja: "{1} を読み込み中です。", zh: "正在加载{1}。" },
      "Play Video": { es: "Reproducir video", pt: "Reproduzir vídeo", fr: "Lire la vidéo", de: "Video abspielen", it: "Riproduci video", ja: "動画を再生", zh: "播放视频" },
      Play: { es: "Reproducir", pt: "Reproduzir", fr: "Lire", de: "Wiedergabe", it: "Riproduci", ja: "再生", zh: "播放" },
      Pause: { es: "Pausar", pt: "Pausar", fr: "Pause", de: "Pause", it: "Pausa", ja: "一時停止", zh: "暂停" },
      Replay: { es: "Volver a reproducir", pt: "Reproduzir novamente", fr: "Revoir", de: "Erneut abspielen", it: "Riproduci di nuovo", ja: "もう一度再生", zh: "重播" },
      "Skip Backward": { es: "Retroceder", pt: "Voltar", fr: "Reculer", de: "Zurückspringen", it: "Torna indietro", ja: "巻き戻す", zh: "快退" },
      "Skip Forward": { es: "Avanzar", pt: "Avançar", fr: "Avancer", de: "Vorspringen", it: "Vai avanti", ja: "早送り", zh: "快进" },
      Mute: { es: "Silenciar", pt: "Silenciar", fr: "Couper le son", de: "Stummschalten", it: "Disattiva audio", ja: "ミュート", zh: "静音" },
      Unmute: { es: "Activar sonido", pt: "Ativar som", fr: "Rétablir le son", de: "Ton einschalten", it: "Attiva audio", ja: "ミュート解除", zh: "取消静音" },
      "Volume Level": { es: "Volumen", pt: "Volume", fr: "Volume", de: "Lautstärke", it: "Volume", ja: "音量", zh: "音量" },
      "Current Time": { es: "Tiempo actual", pt: "Tempo atual", fr: "Temps écoulé", de: "Aktuelle Zeit", it: "Tempo attuale", ja: "現在の時間", zh: "当前时间" },
      "Remaining Time": { es: "Tiempo restante", pt: "Tempo restante", fr: "Temps restant", de: "Verbleibende Zeit", it: "Tempo rimanente", ja: "残り時間", zh: "剩余时间" },
      Duration: { es: "Duración", pt: "Duração", fr: "Durée", de: "Dauer", it: "Durata", ja: "再生時間", zh: "时长" },
      "Progress Bar": { es: "Barra de progreso", pt: "Barra de progresso", fr: "Barre de progression", de: "Fortschrittsbalken", it: "Barra di avanzamento", ja: "進行状況", zh: "进度条" },
      Loaded: { es: "Cargado", pt: "Carregado", fr: "Chargé", de: "Geladen", it: "Caricato", ja: "読み込み済み", zh: "已加载" },
      "Stream Type": { es: "Tipo de transmisión", pt: "Tipo de transmissão", fr: "Type de flux", de: "Streamtyp", it: "Tipo di trasmissione", ja: "配信の種類", zh: "流类型" },
      LIVE: { es: "EN VIVO", pt: "AO VIVO", fr: "DIRECT", de: "LIVE", it: "IN DIRETTA", ja: "ライブ", zh: "直播" },
      "Seek to live, currently playing live": { es: "Ya estás en vivo", pt: "Já está ao vivo", fr: "Déjà en direct", de: "Bereits live", it: "Sei già in diretta", ja: "ライブ再生中", zh: "正在直播" },
      "Seek to live, currently behind live": { es: "Ir al directo", pt: "Ir para a transmissão ao vivo", fr: "Revenir au direct", de: "Zur Liveübertragung springen", it: "Vai alla diretta", ja: "ライブに移動", zh: "跳到直播" },
      "Playback Rate": { es: "Velocidad de reproducción", pt: "Velocidade de reprodução", fr: "Vitesse de lecture", de: "Wiedergabegeschwindigkeit", it: "Velocità di riproduzione", ja: "再生速度", zh: "播放速度" },
      ", selected": { es: ", seleccionado", pt: ", selecionado", fr: ", sélectionné", de: ", ausgewählt", it: ", selezionato", ja: "、選択中", zh: "，已选择" },
      Chapters: { es: "Capítulos", pt: "Capítulos", fr: "Chapitres", de: "Kapitel", it: "Capitoli", ja: "チャプター", zh: "章节" },
      Descriptions: { es: "Descripciones", pt: "Descrições", fr: "Descriptions", de: "Beschreibungen", it: "Descrizioni", ja: "音声解説", zh: "音频描述" },
      "descriptions off": { es: "Sin descripciones", pt: "Sem descrições", fr: "Désactiver les descriptions", de: "Beschreibungen aus", it: "Descrizioni disattivate", ja: "音声解説オフ", zh: "关闭音频描述" },
      Subtitles: { es: "Subtítulos", pt: "Legendas", fr: "Sous-titres", de: "Untertitel", it: "Sottotitoli", ja: "字幕", zh: "字幕" },
      Captions: { es: "Subtítulos descriptivos", pt: "Legendas descritivas", fr: "Sous-titres descriptifs", de: "Untertitel für Hörgeschädigte", it: "Sottotitoli descrittivi", ja: "字幕ガイド", zh: "隐藏式字幕" },
      "captions and subtitles off": { es: "Sin subtítulos", pt: "Sem legendas", fr: "Désactiver les sous-titres", de: "Untertitel aus", it: "Sottotitoli disattivati", ja: "字幕オフ", zh: "关闭字幕" },
      "captions off": { es: "Sin subtítulos descriptivos", pt: "Sem legendas descritivas", fr: "Sans sous-titres descriptifs", de: "Untertitel aus", it: "Sottotitoli disattivati", ja: "字幕ガイドオフ", zh: "关闭隐藏式字幕" },
      "subtitles off": { es: "Sin subtítulos", pt: "Sem legendas", fr: "Sans sous-titres", de: "Untertitel aus", it: "Sottotitoli disattivati", ja: "字幕オフ", zh: "关闭字幕" },
      "subtitles settings": { es: "Ajustes de subtítulos", pt: "Configurações de legendas", fr: "Réglages des sous-titres", de: "Untertiteleinstellungen", it: "Impostazioni sottotitoli", ja: "字幕設定", zh: "字幕设置" },
      "captions settings": {
        es: "Ajustes de subtítulos descriptivos",
        pt: "Configurações de legendas descritivas",
        fr: "Réglages des sous-titres descriptifs",
        de: "Untertiteleinstellungen",
        it: "Impostazioni sottotitoli descrittivi",
        ja: "字幕ガイド設定",
        zh: "隐藏式字幕设置"
      },
      ", opens subtitles settings dialog": {
        es: ", abre los ajustes de subtítulos",
        pt: ", abre as configurações de legendas",
        fr: ", ouvre les réglages des sous-titres",
        de: ", öffnet die Untertiteleinstellungen",
        it: ", apre le impostazioni dei sottotitoli",
        ja: "、字幕設定を開く",
        zh: "，打开字幕设置"
      },
      ", opens captions settings dialog": {
        es: ", abre los ajustes de subtítulos descriptivos",
        pt: ", abre as configurações de legendas descritivas",
        fr: ", ouvre les réglages des sous-titres descriptifs",
        de: ", öffnet die Untertiteleinstellungen",
        it: ", apre le impostazioni dei sottotitoli descrittivi",
        ja: "、字幕ガイド設定を開く",
        zh: "，打开隐藏式字幕设置"
      },
      "Audio Track": { es: "Pista de audio", pt: "Faixa de áudio", fr: "Piste audio", de: "Tonspur", it: "Traccia audio", ja: "音声トラック", zh: "音轨" },
      "Picture-in-Picture": { es: "Imagen en imagen", pt: "Imagem em imagem", fr: "Incrustation vidéo", de: "Bild im Bild", it: "Immagine nell'immagine", ja: "ピクチャーインピクチャー", zh: "画中画" },
      "Exit Picture-in-Picture": {
        es: "Salir de imagen en imagen",
        pt: "Sair de imagem em imagem",
        fr: "Quitter l'incrustation",
        de: "Bild im Bild beenden",
        it: "Esci da immagine nell'immagine",
        ja: "ピクチャーインピクチャーを終了",
        zh: "退出画中画"
      },
      Fullscreen: { es: "Pantalla completa", pt: "Tela cheia", fr: "Plein écran", de: "Vollbild", it: "Schermo intero", ja: "全画面", zh: "全屏" },
      "Exit Fullscreen": { es: "Salir de pantalla completa", pt: "Sair da tela cheia", fr: "Quitter le plein écran", de: "Vollbild beenden", it: "Esci da schermo intero", ja: "全画面を終了", zh: "退出全屏" },
      "Modal Window": { es: "Ventana modal", pt: "Janela modal", fr: "Fenêtre modale", de: "Dialogfenster", it: "Finestra modale", ja: "ダイアログ", zh: "对话框" },
      "This is a modal window.": {
        es: "Esta es una ventana modal.",
        pt: "Esta é uma janela modal.",
        fr: "Ceci est une fenêtre modale.",
        de: "Dies ist ein Dialogfenster.",
        it: "Questa è una finestra modale.",
        ja: "ダイアログが開いています。",
        zh: "这是一个对话框。"
      },
      "Caption Settings Dialog": { es: "Ajustes de subtítulos", pt: "Configurações de legendas", fr: "Réglages des sous-titres", de: "Untertiteleinstellungen", it: "Impostazioni sottotitoli", ja: "字幕設定", zh: "字幕设置" },
      "Close Modal Dialog": { es: "Cerrar ventana", pt: "Fechar janela", fr: "Fermer la fenêtre", de: "Dialog schließen", it: "Chiudi finestra", ja: "ダイアログを閉じる", zh: "关闭对话框" },
      "Beginning of dialog window. Escape will cancel and close the window.": {
        es: "Inicio del diálogo. Pulsa Esc para cancelar y cerrar.",
        pt: "Início da janela. Pressione Esc para cancelar e fechar.",
        fr: "Début de la fenêtre. Échap annule et ferme la fenêtre.",
        de: "Anfang des Dialogs. Esc bricht ab und schließt das Fenster.",
        it: "Inizio della finestra. Premi Esc per annullare e chiudere.",
        ja: "ダイアログの先頭です。Esc キーでキャンセルして閉じます。",
        zh: "对话框开始。按 Esc 取消并关闭。"
      },
      "End of dialog window.": { es: "Fin del diálogo.", pt: "Fim da janela.", fr: "Fin de la fenêtre.", de: "Ende des Dialogs.", it: "Fine della finestra.", ja: "ダイアログの末尾です。", zh: "对话框结束。" },
      Text: { es: "Texto", pt: "Texto", fr: "Texte", de: "Text", it: "Testo", ja: "テキスト", zh: "文本" },
      Color: { es: "Color", pt: "Cor", fr: "Couleur", de: "Farbe", it: "Colore", ja: "色", zh: "颜色" },
      White: { es: "Blanco", pt: "Branco", fr: "Blanc", de: "Weiß", it: "Bianco", ja: "白", zh: "白色" },
      Black: { es: "Negro", pt: "Preto", fr: "Noir", de: "Schwarz", it: "Nero", ja: "黒", zh: "黑色" },
      Red: { es: "Rojo", pt: "Vermelho", fr: "Rouge", de: "Rot", it: "Rosso", ja: "赤", zh: "红色" },
      Green: { es: "Verde", pt: "Verde", fr: "Vert", de: "Grün", it: "Verde", ja: "緑", zh: "绿色" },
      Blue: { es: "Azul", pt: "Azul", fr: "Bleu", de: "Blau", it: "Blu", ja: "青", zh: "蓝色" },
      Yellow: { es: "Amarillo", pt: "Amarelo", fr: "Jaune", de: "Gelb", it: "Giallo", ja: "黄", zh: "黄色" },
      Magenta: { es: "Magenta", pt: "Magenta", fr: "Magenta", de: "Magenta", it: "Magenta", ja: "マゼンタ", zh: "品红色" },
      Cyan: { es: "Cian", pt: "Ciano", fr: "Cyan", de: "Cyan", it: "Ciano", ja: "シアン", zh: "青色" },
      Opacity: { es: "Opacidad", pt: "Opacidade", fr: "Opacité", de: "Deckkraft", it: "Opacità", ja: "不透明度", zh: "不透明度" },
      Opaque: { es: "Opaco", pt: "Opaco", fr: "Opaque", de: "Deckend", it: "Opaco", ja: "不透明", zh: "不透明" },
      "Semi-Transparent": { es: "Semitransparente", pt: "Semitransparente", fr: "Semi-transparent", de: "Halbtransparent", it: "Semitrasparente", ja: "半透明", zh: "半透明" },
      Transparent: { es: "Transparente", pt: "Transparente", fr: "Transparent", de: "Transparent", it: "Trasparente", ja: "透明", zh: "透明" },
      "Text Background": { es: "Fondo del texto", pt: "Fundo do texto", fr: "Arrière-plan du texte", de: "Texthintergrund", it: "Sfondo del testo", ja: "テキストの背景", zh: "文本背景" },
      "Caption Area Background": {
        es: "Fondo del área de subtítulos",
        pt: "Fundo da área de legendas",
        fr: "Arrière-plan des sous-titres",
        de: "Untertitelhintergrund",
        it: "Sfondo dell'area sottotitoli",
        ja: "字幕領域の背景",
        zh: "字幕区域背景"
      },
      "Font Size": { es: "Tamaño de letra", pt: "Tamanho da fonte", fr: "Taille de la police", de: "Schriftgröße", it: "Dimensione del carattere", ja: "フォントサイズ", zh: "字号" },
      "Text Edge Style": { es: "Estilo del borde del texto", pt: "Estilo da borda do texto", fr: "Style de contour du texte", de: "Textumrandung", it: "Stile del contorno del testo", ja: "文字の縁取り", zh: "文字边缘样式" },
      None: { es: "Ninguno", pt: "Nenhum", fr: "Aucun", de: "Keine", it: "Nessuno", ja: "なし", zh: "无" },
      Raised: { es: "Relieve", pt: "Elevado", fr: "En relief", de: "Erhaben", it: "In rilievo", ja: "浮き出し", zh: "凸起" },
      Depressed: { es: "Hundido", pt: "Rebaixado", fr: "En creux", de: "Vertieft", it: "Incassato", ja: "彫り込み", zh: "凹陷" },
      Uniform: { es: "Uniforme", pt: "Uniforme", fr: "Uniforme", de: "Gleichmäßig", it: "Uniforme", ja: "均一", zh: "统一" },
      "Drop shadow": { es: "Sombra", pt: "Sombra", fr: "Ombre portée", de: "Schlagschatten", it: "Ombra", ja: "影付き", zh: "阴影" },
      "Font Family": { es: "Familia tipográfica", pt: "Família tipográfica", fr: "Famille de polices", de: "Schriftfamilie", it: "Famiglia di caratteri", ja: "フォントファミリー", zh: "字体系列" },
      "Proportional Sans-Serif": {
        es: "Proporcional sin serifa",
        pt: "Proporcional sem serifa",
        fr: "Sans empattement proportionnelle",
        de: "Proportional ohne Serifen",
        it: "Proporzionale senza grazie",
        ja: "可変幅ゴシック体",
        zh: "非等宽无衬线体"
      },
      "Monospace Sans-Serif": {
        es: "Monoespaciada sin serifa",
        pt: "Monoespaçada sem serifa",
        fr: "Sans empattement à chasse fixe",
        de: "Nichtproportional ohne Serifen",
        it: "Monospazio senza grazie",
        ja: "等幅ゴシック体",
        zh: "等宽无衬线体"
      },
      "Proportional Serif": { es: "Proporcional con serifa", pt: "Proporcional com serifa", fr: "Avec empattement proportionnelle", de: "Proportional mit Serifen", it: "Proporzionale con grazie", ja: "可変幅明朝体", zh: "非等宽衬线体" },
      "Monospace Serif": { es: "Monoespaciada con serifa", pt: "Monoespaçada com serifa", fr: "Avec empattement à chasse fixe", de: "Nichtproportional mit Serifen", it: "Monospazio con grazie", ja: "等幅明朝体", zh: "等宽衬线体" },
      Casual: { es: "Informal", pt: "Informal", fr: "Informelle", de: "Informell", it: "Informale", ja: "カジュアル", zh: "休闲体" },
      Script: { es: "Manuscrita", pt: "Manuscrita", fr: "Manuscrite", de: "Schreibschrift", it: "Corsivo", ja: "手書き風", zh: "手写体" },
      "Small Caps": { es: "Versalitas", pt: "Versalete", fr: "Petites capitales", de: "Kapitälchen", it: "Maiuscoletto", ja: "スモールキャップ", zh: "小型大写字母" },
      "restore all settings to the default values": {
        es: "Restablecer los valores predeterminados",
        pt: "Restaurar as configurações padrão",
        fr: "Rétablir les réglages par défaut",
        de: "Standardeinstellungen wiederherstellen",
        it: "Ripristina i valori predefiniti",
        ja: "すべての設定を初期値に戻す",
        zh: "恢复所有默认设置"
      },
      Reset: { es: "Restablecer", pt: "Redefinir", fr: "Réinitialiser", de: "Zurücksetzen", it: "Ripristina", ja: "リセット", zh: "重置" },
      Done: { es: "Listo", pt: "Concluído", fr: "Terminé", de: "Fertig", it: "Fine", ja: "完了", zh: "完成" },
      "No compatible source was found for this media.": {
        es: "No se encontró una fuente compatible para este contenido.",
        pt: "Nenhuma fonte compatível encontrada para esta mídia.",
        fr: "Aucune source compatible pour ce média.",
        de: "Keine kompatible Quelle für dieses Medium gefunden.",
        it: "Nessuna sorgente compatibile per questo contenuto.",
        ja: "対応するメディアソースが見つかりません。",
        zh: "未找到兼容的媒体源。"
      }
    }
  };

  /** Build the requested widget's labels at creation time so a host can override individual entries. */
  byCommon.widgetLabels = function (widget, lang = pageLanguage()) {
    const code = lang.trim().toLowerCase().replace("_", "-").split("-")[0];
    const labels = {};
    for (const [key, translations] of Object.entries(byCommon.widgetLocales[widget])) {
      labels[key] = Object.hasOwn(translations, code) ? translations[code] : (translations.en ?? key);
    }
    return labels;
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
      const options = { ...byCommon.VIDEO_COMMON_OPTIONS, ...optionsOverride };
      const language = options.language || VIDEO_CONTAINER.attr("lang") || pageLanguage();
      const code = language.toLowerCase().replace("_", "-").split("-")[0];
      if (code !== "en") options.languages = { ...options.languages, [code]: { ...byCommon.widgetLabels("video", code), ...options.languages?.[code] } };
      byVideoPlayer = videojs(elementId, { ...options, language });
      console.log(`Init Video.JS("#${elementId}")`);
      $(document)
        .off("keydown.byCommonVideo")
        .on("keydown.byCommonVideo", function (e) {
          if (!VIDEO_CONTAINER.is(":focus") || VIDEO_CONTAINER.is("input, textarea")) return;
          const key = e.key.toLowerCase();
          switch (key) {
            case " ":
            case "k":
              if (byVideoPlayer.paused()) byVideoPlayer.play();
              else byVideoPlayer.pause();
              break;
            case "arrowup":
              byVideoPlayer.volume(Math.min(1, byVideoPlayer.volume() + 0.1));
              break;
            case "arrowdown":
              byVideoPlayer.volume(Math.max(0, byVideoPlayer.volume() - 0.1));
              break;
            case "arrowleft":
              byVideoPlayer.currentTime(byVideoPlayer.currentTime() - 5);
              break;
            case "arrowright":
              byVideoPlayer.currentTime(byVideoPlayer.currentTime() + 5);
              break;
            case "j":
              byVideoPlayer.currentTime(byVideoPlayer.currentTime() - 10);
              break;
            case "l":
              byVideoPlayer.currentTime(byVideoPlayer.currentTime() + 10);
              break;
            case "m":
              byVideoPlayer.muted(!byVideoPlayer.muted());
              break;
            case "f":
              if (byVideoPlayer.isFullscreen()) byVideoPlayer.exitFullscreen();
              else byVideoPlayer.requestFullscreen();
              break;
            case "0":
              byVideoPlayer.currentTime(0);
              break;
            default:
              if (!/^[1-9]$/.test(key)) return;
              byVideoPlayer.currentTime((Number(key) / 10) * byVideoPlayer.duration());
          }
          e.preventDefault();
        });
      // Video owns its shortcut labels; Bootstrap owns the tooltip instances.
      const controls = byVideoPlayer.el();
      const play = byVideoPlayer.localize("Play");
      const pause = byVideoPlayer.localize("Pause");
      $(controls)
        .find(".vjs-play-control")
        .attr({ "data-bs-toggle": "tooltip", "data-bs-title": `${play}/${pause} (K)` });
      $(controls)
        .find(".vjs-volume-panel")
        .attr({ "data-bs-toggle": "tooltip", "data-bs-title": byVideoPlayer.localize("Mute") + " (M)" });
      $(controls)
        .find(".vjs-fullscreen-control")
        .attr({ "data-bs-toggle": "tooltip", "data-bs-title": byVideoPlayer.localize("Fullscreen") + " (F)" });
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
   * @param {Object} [options.bank=byCommon.CTA_BONYUR_BANK] Weighted groups with messages and optional per-language locales.
   * @returns {string|null} Selected message, or null if no valid groups exist.
   */
  byCommon.randomCTAMessage = function ({ bank = byCommon.CTA_BONYUR_BANK } = {}) {
    const groups = Object.values(bank).filter((group) => group.weight > 0 && group.messages?.length);
    let roll = Math.random() * groups.reduce((total, group) => total + group.weight, 0);
    for (const group of groups) {
      roll -= group.weight;
      if (roll < 0) {
        const localized = group.locales?.[pageLanguage()];
        const messages = Array.isArray(localized) && localized.length ? localized : group.messages;
        return messages[Math.floor(Math.random() * messages.length)];
      }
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

  /** Use the host's toolbar when present, including one supplied by a new fragment. */
  function initAccessibility() {
    if ($("#bywr-accessibility").length) global.byAccessibility?.init();
  }

  /**
   * Initialize the active fragment and any optional controls in the persistent shell.
   * @param {Object} [options={}] Options that configure this operation.
   * @param {boolean} [options.showWarn=byCommon.INIT_WARNINGS] Log a warning when an optional dependency is unavailable.
   * @returns {void}
   */
  byCommon.init = function ({ showWarn = byCommon.INIT_WARNINGS } = {}) {
    $(async () => {
      await byCommon.ready;
      console.log("Init _common.js");
      const options = { showWarn };
      initCaptcha(options);
      initAccessibility();
      global.bySidebar?.init();
      if (typeof byCommon.initBootstrap === "function") byCommon.initBootstrap(options);
      byCommon.initTheme();
      byCommon.initSections();
      initCookieConsent(options);
      initParticles(options);
      if (typeof byCommon.initSelect2Keyboard === "function") byCommon.initSelect2Keyboard();
      //byCommon.initTranslate(); //// Callback invoked in ?cb= on <script>

      if (global.byFont && typeof global.byFont.init === "function") global.byFont.init();
    });
  };

  // ===== STARTUP =====
  $(byCommon.initTheme);
  // The first page can still be loading when the shared controls are ready.
  $(async () => {
    if (!$("#spa-loader").length) return;
    await byCommon.ready;
    initAccessibility();
  });
  if (global.MutationObserver) {
    new MutationObserver(() => $("[data-by-theme-toggle]").each(labelThemeToggle)).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  $(document)
    .on("show.bs.collapse.byCommon hide.bs.collapse.byCommon", ".motion-resize", function (event) {
      // Bootstrap takes over the height until its collapse transition finishes.
      if (event.target === this) $(this).removeData("byHeightEffect").removeClass("motion-resize");
    })
    .on("click.byCommon", 'input[type="date"]:enabled:not([readonly])', function (event) {
      if (!this.showPicker || !event.originalEvent?.isTrusted || event.isDefaultPrevented()) return;
      try {
        this.showPicker();
        // The native icon would otherwise toggle the picker a second time.
        event.preventDefault();
      } catch (error) {
        // Keep the browser's default action when an embedded page cannot open the picker.
        if (error.name !== "SecurityError" && error.name !== "NotAllowedError") throw error;
      }
    })
    .on("byAccessibility:labels.byCommon", (event) => {
      // Bootstrap caches titles. Refresh only the controls whose language changed.
      byCommon.initBootstrap({ root: event.target, tooltipsOnly: true, refreshTooltips: true, showWarn: false });
    })
    .on("byCommon:language.byCommon", (event) => {
      const { lang, strings } = event.originalEvent?.detail || {};
      if (strings && $("#bywr-accessibility [data-i18n-label]").length) byCommon.setAccessibilityLabels(strings, lang);
    })
    .on("bySPA:before-unload.byCommon", clearSections);
  byCommon.initialized = true;
})(typeof window !== "undefined" ? window : this);
