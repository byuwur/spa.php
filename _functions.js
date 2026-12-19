"use strict";
/*
 * File: _functions.js
 * Desc: Standalone data, URL, UI, and request utilities shared by the SPAs.
 * Deps: Native browser APIs; jQuery for UI/HTTP helpers, Bootstrap for modals, byStorage for request/WebSocket helpers.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

// ===== ROUTE METADATA =====

/** Apply a route's head values, or restore the shell before the next route takes ownership. */
function apply_route_metadata(metadata) {
  const $ = window.jQuery;
  const head = $("head");
  if (!metadata) {
    head.find("[data-spa-metadata]").each(function () {
      const node = $(this);
      const original = node.attr("data-spa-default");
      if (original == null) {
        node.remove();
        return;
      }
      if (node.is("title")) node.text(original);
      else node.attr(node.is("link") ? "href" : "content", original);
      node.removeAttr("data-spa-default data-spa-metadata");
    });
    return;
  }

  const values = {
    "og:title": metadata.title,
    "twitter:title": metadata.title,
    "og:description": metadata.description,
    "twitter:description": metadata.description,
    "og:url": metadata.canonical,
    "og:image": metadata.image,
    "twitter:image": metadata.image,
    ...metadata
  };
  for (const [key, value] of Object.entries(values)) {
    const pageField = ["title", "canonical", "description", "robots"].includes(key);
    // Only Open Graph and Twitter metadata may use a colon-separated property name.
    const socialField = /^(og|twitter):[a-z0-9_:-]+$/.test(key);
    if (typeof value !== "string" || !(pageField || socialField)) continue;
    const tag = key === "title" ? "title" : key === "canonical" ? "link" : "meta";
    const attribute = tag === "link" ? "rel" : key.startsWith("og:") ? "property" : "name";
    const selector = tag === "title" ? "title" : `${tag}[${attribute}="${key}"]`;
    const content = tag === "link" ? "href" : "content";
    let node = head.find(selector).first();
    if (!node.length) {
      node = $("<" + tag + ">").appendTo(head);
      if (tag !== "title") node.attr(attribute, key);
    } else if (!node.is("[data-spa-metadata]")) {
      node.attr("data-spa-default", tag === "title" ? node.text() : (node.attr(content) ?? ""));
    }
    node.attr("data-spa-metadata", "");
    if (tag === "title") node.text(value);
    else node.attr(content, value);
  }
}

// ===== JSON =====

/**
 * Checks whether a value is valid JSON.
 * @param {any} json The data to check.
 * @return {boolean} Whether the input is a valid JSON string.
 */
function check_json(json) {
  if (typeof json !== "string") return false;
  try {
    JSON.parse(json);
    return true;
  } catch {
    return false;
  }
}

/**
 * Parse JSON text without throwing on malformed input.
 * @param {string} json JSON text to decode; non-string input is rejected.
 * @return {*} Parsed JSON value, or null for invalid/non-string input.
 */
function parse_json(json) {
  if (typeof json !== "string") return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * Returns a pretty-printed JSON string.
 * If the input is already JSON, it normalizes it.
 * @param {any} json The data to format.
 * @return {string|undefined} Formatted JSON, or undefined for unsupported top-level values.
 * @throws {TypeError} For circular references or BigInt values, as with JSON.stringify().
 */
function print_json(json) {
  // parse_json() cannot distinguish valid JSON null from invalid text; validate before choosing what to format.
  return JSON.stringify(check_json(json) ? JSON.parse(json) : json, null, 2);
}

// ===== VALUES AND PATHS =====

/**
 * Checks truthy values for non-array objects; falsy inputs pass through unchanged.
 * @param {any} value The data to check.
 * @return {*} Boolean for truthy inputs, otherwise the supplied falsy value.
 */
function is_object(value) {
  return value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Escapes a value for HTML text content.
 * @param {any} value The value to escape.
 * @return {string} HTML-safe string.
 */
function escape_html(value) {
  const element = document.createElement("div");
  element.textContent = value ?? "";
  return element.innerHTML;
}

/**
 * Replaces "\\" directory separators to "/"
 * @param {string} path String to convert
 * @return string Converted path
 */
function std_dir_separator(path) {
  return String(path || "").replaceAll("\\", "/");
}

/**
 * Removes the last slash-delimited segment after normalizing directory separators.
 * Slashless input is returned unchanged.
 * @param {string} path Path string to inspect.
 * @return {string} Remaining path, or "." when the result is empty.
 */
function dirname(path) {
  const normalized = std_dir_separator(path);
  const slash = normalized.lastIndexOf("/");
  return (slash < 0 ? normalized : normalized.slice(0, slash)) || ".";
}

/**
 * Logs formatted JSON, then throws an Error to stop the current call stack.
 * @param {any} json The data to output.
 * @return {never}
 * @throws {Error}
 */
function exit_json(json) {
  console.warn(print_json(json));
  throw new Error("exit_json: Script terminated after sending JSON response.");
}

// ===== URL COMPRESSION =====

/**
 * Compresses UTF-8 text to unpadded Base64url using native raw DEFLATE.
 * @param {string} value Text to compress; serialize JSON before calling.
 * @return {Promise<string>} URL-safe token. Rejects invalid input or unavailable native compression.
 * @throws {TypeError}
 */
async function compress_url_data(value) {
  if (typeof value !== "string") throw new TypeError("Expected a string to compress.");
  const stream = new Blob([value]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/**
 * Restores UTF-8 text from an unpadded Base64url raw-DEFLATE token.
 * @param {string} value Token returned by compress_url_data().
 * @param {number} [maxBytes=1048576] Positive safe-integer limit for decompressed UTF-8 bytes.
 * @return {Promise<string>} Original text. Rejects malformed data, exceeded limits, or unavailable native decompression.
 * @throws {TypeError}
 * @throws {RangeError}
 */
async function decompress_url_data(value, maxBytes = 1048576) {
  // Unpadded Base64url uses letters, digits, hyphen and underscore. A remainder of one character cannot encode a final byte.
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) throw new TypeError("Expected an unpadded Base64url token.");
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("maxBytes must be a positive safe integer.");
  const binary = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value: chunk, done } = await reader.read();
      if (done) break;
      // Bound expanded bytes before buffering them; compressed input size does not bound memory use.
      size += chunk.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new RangeError("Decompressed data exceeds maxBytes.");
      }
      chunks.push(chunk);
    }
  } finally {
    reader.releaseLock();
  }
  // Preserve a leading BOM as payload data and reject malformed UTF-8 rather than replacing it.
  return new TextDecoder("UTF-8", { fatal: true, ignoreBOM: true }).decode(await new Blob(chunks).arrayBuffer());
}

// ===== COOKIES AND QUERY PARAMETERS =====

/**
 * Creates or updates a path-wide cookie, encoding its value and setting its lifetime in seconds.
 * @param {string} name The name of the cookie.
 * @param {string} value The value of the cookie.
 * @param {number} [seconds=31536000] (Default 1y) The number of seconds until the cookie expires. A negative number expires the cookie.
 * @returns {void}
 */
function set_cookie(name, value, seconds = 31536000) {
  document.cookie = `${name}=${encodeURIComponent(value)};max-age=${seconds};path=/`;
}

/**
 * Retrieves the value of the cookie with the specified name.
 * @param {string} name The name of the cookie to retrieve.
 * @return {string | null} The value of the cookie or null if not found.
 */
function get_cookie(name) {
  return `; ${document.cookie}`.split(`; ${name}=`).pop().split(";").shift() || null;
}

/**
 * Retrieves the value of a URL param.
 * @param {string} name The name of the param to retrieve.
 * @return {string|null} The value of the param or null if not found.
 */
function get_url_param(name) {
  const href = (typeof window !== "undefined" && window.location?.href) || (typeof location !== "undefined" && location.href) || "";
  if (!href) return null;
  const locationURL = new URL(href);
  const directValue = locationURL.searchParams.get(name);
  if (directValue !== null) return directValue;
  const hash = locationURL.hash || "";
  if (!hash.startsWith("#/") || !hash.includes("?")) return null;
  return new URLSearchParams(hash.slice(hash.indexOf("?") + 1)).get(name);
}

// ===== EVENTS =====

/**
 * Runs func after calls have stopped for wait milliseconds, using the last call's receiver and arguments.
 * @param {Function} func Function to invoke after the delay.
 * @param {number} [wait=250] Delay in milliseconds, restarted by each call.
 * @return {Function} Debounced function; it does not return func's result.
 */
function debounce(func, wait = 250) {
  let timeout;
  return function () {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, arguments), wait);
  };
}

// ===== MODALS =====

/**
 * Hides and removes the front modal from the DOM after a short delay.
 * @param {string} $modalId The ID of the modal element
 * @param {boolean} $delay Whether delays its detruction or not.
 * @returns {void}
 */
function destroy_modal_front($modalId, $delay = true) {
  const $modal = $(`#${$modalId}`);
  if (!$modal.length) return console.log(`Modal #${$modalId} doesn't exist...`);
  $modal.modal("hide");
  // Capture the old modal so a delayed dismissal cannot remove its replacement.
  setTimeout(
    () => {
      if (!$modal[0].isConnected) return;

      if (window.byFont && typeof window.byFont.destroy === "function") window.byFont.destroy($modal[0]);

      $modal.remove();
    },
    $delay ? 333 : 1
  );
}

// Shared dialogs and request messages work even when the application omits _common.js.
show_modal_front.locales = {
  en: {
    info: "Information",
    message: "Message",
    cancel: "Cancel",
    ok: "OK",
    error: "Error",
    retry: "Something went wrong. Please try again.",
    connecting: "Connecting…",
    connected: "Connected.",
    closed: "Connection closed.",
    maxRetries: "Retry limit reached",
    failed: "Connection failed.",
    empty: "[no data]"
  },
  es: {
    info: "Información",
    message: "Mensaje",
    cancel: "Cancelar",
    ok: "Aceptar",
    error: "Error",
    retry: "Ocurrió un error. Inténtalo de nuevo.",
    connecting: "Conectando…",
    connected: "Conexión establecida.",
    closed: "Conexión cerrada.",
    maxRetries: "Límite de reintentos alcanzado",
    failed: "Error de conexión.",
    empty: "[sin datos]"
  },
  pt: {
    info: "Informações",
    message: "Mensagem",
    cancel: "Cancelar",
    ok: "OK",
    error: "Erro",
    retry: "Ocorreu um erro. Tente novamente.",
    connecting: "Conectando…",
    connected: "Conexão estabelecida.",
    closed: "Conexão encerrada.",
    maxRetries: "Limite de tentativas atingido",
    failed: "Falha na conexão.",
    empty: "[sem dados]"
  },
  fr: {
    info: "Information",
    message: "Message",
    cancel: "Annuler",
    ok: "OK",
    error: "Erreur",
    retry: "Une erreur est survenue. Veuillez réessayer.",
    connecting: "Connexion…",
    connected: "Connexion établie.",
    closed: "Connexion fermée.",
    maxRetries: "Nombre maximal de tentatives atteint",
    failed: "Échec de la connexion.",
    empty: "[aucune donnée]"
  },
  de: {
    info: "Information",
    message: "Nachricht",
    cancel: "Abbrechen",
    ok: "OK",
    error: "Fehler",
    retry: "Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.",
    connecting: "Verbindung wird hergestellt…",
    connected: "Verbunden.",
    closed: "Verbindung geschlossen.",
    maxRetries: "Maximale Anzahl an Versuchen erreicht",
    failed: "Verbindung fehlgeschlagen.",
    empty: "[keine Daten]"
  },
  it: {
    info: "Informazioni",
    message: "Messaggio",
    cancel: "Annulla",
    ok: "OK",
    error: "Errore",
    retry: "Si è verificato un errore. Riprova.",
    connecting: "Connessione in corso…",
    connected: "Connessione stabilita.",
    closed: "Connessione chiusa.",
    maxRetries: "Numero massimo di tentativi raggiunto",
    failed: "Connessione non riuscita.",
    empty: "[nessun dato]"
  },
  ja: {
    info: "お知らせ",
    message: "メッセージ",
    cancel: "キャンセル",
    ok: "確認",
    error: "エラー",
    retry: "エラーが発生しました。もう一度お試しください。",
    connecting: "接続中…",
    connected: "接続しました。",
    closed: "接続を閉じました。",
    maxRetries: "再試行回数の上限に達しました",
    failed: "接続に失敗しました。",
    empty: "[データなし]"
  },
  zh: {
    info: "提示",
    message: "消息",
    cancel: "取消",
    ok: "确定",
    error: "错误",
    retry: "发生错误，请重试。",
    connecting: "正在连接…",
    connected: "已连接。",
    closed: "连接已关闭。",
    maxRetries: "已达到重试次数上限",
    failed: "连接失败。",
    empty: "[无数据]"
  }
};

show_modal_front.labels = function () {
  const lang = globalThis.document?.documentElement?.lang || globalThis.navigator?.language || "en";
  const code = lang.trim().toLowerCase().replace("_", "-").split("-")[0];
  const locales = show_modal_front.locales;
  return Object.hasOwn(locales, code) ? locales[code] : locales.en;
};

/**
 * Displays a Bootstrap modal with a customizable message and actions.
 * @param {string} $modalId The ID of the modal element
 * @param {string} $state The state of the modal (e.g., success, danger, info, warning).
 * @param {string} $title The title of the modal.
 * @param {string} $message The message to display in the modal.
 * @param {boolean} $hideCancelBtn Whether to hide the cancel button.
 * @param {string} $redirect The URL to redirect to when "OK" is clicked.
 * @returns {void}
 */
function show_modal_front($modalId, $state = "success", $title, $message, $hideCancelBtn = false, $redirect = `javascript:destroy_modal_front('${$modalId}');`) {
  const words = show_modal_front.labels();
  $title ??= escape_html(words.info);
  $message ??= escape_html(words.message);
  // Replace any existing modal immediately.
  if ($(`#${$modalId}`).length) destroy_modal_front($modalId, false);
  // HTML structure for the modal
  const modal_front = /* HTML */ `
    <div id="${$modalId}" class="modal fade" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-labelledby="${$modalId}_title">
      <div id="${$modalId}_container" class="modal-dialog modal-dialog-scrollable">
        <div class="modal-content">
          <div id="${$modalId}_title" class="modal-header m-0 fs-5 alert alert-${$state}">${$title}</div>
          <div id="${$modalId}_body" class="modal-body text-dark">${$message}</div>
          <div class="modal-footer">
            <a id="${$modalId}_back" class="btn btn-dark" href="javascript:destroy_modal_front('${$modalId}');" onclick="javascript:destroy_modal_front('${$modalId}');">${escape_html(words.cancel)}</a>
            <a id="${$modalId}_ok" class="btn btn-success" href="${$redirect}">${escape_html(words.ok)}</a>
          </div>
        </div>
      </div>
    </div>
  `;
  // Append it to the <body>
  $("body").append(modal_front);
  $hideCancelBtn ? $(`#${$modalId}_back`).addClass("d-none") : $(`#${$modalId}_back`).removeClass("d-none");
  // Center if window size merits and show
  $(`#${$modalId}_container`).toggleClass("modal-dialog-centered", window.matchMedia("(width < 62rem)").matches);
  $(`#${$modalId}`).modal("show");
}

// ===== REQUESTS =====
/** Keep response details as text when a request fails. */
show_modal_front.error = function (detail) {
  const words = show_modal_front.labels();
  return show_modal_front("modal_front", "danger", escape_html(words.error), `${escape_html(words.retry)}<br /><code>(${escape_html(detail)})</code>`, true);
};

/**
 * Returns the CSRF token provided by the consuming application.
 * @returns {string} CSRF token or an empty string.
 */
function get_csrf_token() {
  return document.querySelector("meta[name='csrf-token']")?.getAttribute("content") || sessionStorage.getItem("CSRF_TOKEN") || "";
}

/**
 * Adds the CSRF token to a serialized form when one is available.
 * @param {Array} formData Serialized form data.
 * @param {string} method HTTP method.
 * @returns {Array} Serialized form data.
 */
function add_csrf_token(formData, method = "POST") {
  if (["GET", "HEAD", "OPTIONS"].includes(String(method).toUpperCase())) return formData;
  const token = get_csrf_token();
  if (token && !formData.some((field) => field?.name === "_csrf")) formData.push({ name: "_csrf", value: token });
  return formData;
}

/**
 * Makes an HTTP request to check if a remote URL responds correctly (200 - 299).
 * @param {string} url The URL to check.
 * @return {jQuery.Promise<boolean>|undefined} The resource existence, or no result without jQuery.
 */
function remote_file_exists(url) {
  if (typeof jQuery === "undefined" && !window.jQuery) return console.error("remote_file_exists() FAILED. No jQuery found.");
  try {
    url = new URL(url, window.location.href).href;
  } catch {
    console.error("HTTP ERROR: Invalid URL.");
    return $.when(false);
  }
  return $.ajax({
    url,
    type: "HEAD"
  })
    .then(function () {
      return true;
    })
    .catch(async function (xhr) {
      if (![405, 501].includes(xhr?.status)) return false;
      try {
        await $.ajax({ url, type: "GET" });
        return true;
      } catch {
        return false;
      }
    });
}

/**
 * Makes an HTTP POST request to a given URL with optional GET and POST parameters.
 * @param {Object} options The options for the HTTP request.
 * @param {string} options.$elementId The element selector triggering the request (debug identification only).
 * @param {string} options.$url The URL to which the HTTP request is sent.
 * @param {string} [options.$type="POST"] The query type (e.g., "POST", "GET", "PUT").
 * @param {string} [options.$returnType="json"] The expected return type (e.g., "json", "text", "html").
 * @param {Object} [options.$_get={}] An object representing the GET parameters to append to the URL.
 * @param {Array} [options.$_post=[]] An array of additional POST parameters to include in the request.
 * @param {Object} [options.ajaxOpts={}] Additional options added to the AJAX request if needed (e.g., async)
 * @param {boolean} [options.loudFail=false] (Default False) Defines if the error is displayed with the modal or console only.
 * @returns {jQuery.Promise<*>|undefined} Response data, or null after a handled failure; invalid elements return undefined.
 */
function make_http_request(options) {
  const { $elementId, $url, $type = "POST", $returnType = "json", $_get = {}, $_post = [], ajaxOpts = {}, loudFail = false } = options;
  // Developer mode?
  const appIsDEV = byStorage.getItem("APP_ENV") === "DEV";
  // Check if $elementId is a valid ID (#id)
  const inputId = $elementId.match(/#[a-zA-Z0-9-_]+/);
  if (!inputId) return console.warn(`Insert a valid element ID.`);
  // Look up ID existence
  const elementId = inputId[0];
  if (!$(elementId).length) return console.warn(`Element ID (${elementId}) doesn't exist.`);
  // Prepare URL for callback
  if ($url.includes("?")) console.warn(`URL (${elementId}) shouldn't have GET in itself since they're ignored. Use $_get Object instead.`);
  const inputUrl = $url.split("?", 1)[0];
  const urlGet = `${inputUrl}?${new URLSearchParams($_get).toString()}`;
  // Start request
  const formData = [];
  $_post.forEach((post) => {
    formData.push({
      name: post?.name,
      value: post?.value
    });
  });
  add_csrf_token(formData, $type);
  if (appIsDEV) {
    console.log(`element_make_http_request():`, options);
    console.log(`HTTP (${elementId}):${$returnType} to ${urlGet} `, formData);
  }
  return $.ajax({
    ...ajaxOpts,
    url: urlGet,
    type: $type,
    data: formData,
    dataType: $returnType
  })
    .then(function (response) {
      if (appIsDEV) console.log(`Response (${elementId}):`, response);
      if (loudFail && ![200, 201, 202].includes(response?.status)) return show_modal_front.error(response?.message);
      return response?.data ?? response;
    })
    .catch(function (xhr, status, error) {
      console.error(`Error (${elementId}): ${xhr?.status} ${status} ${error} "${xhr?.responseJSON?.message ?? xhr?.responseText}"`, appIsDEV ? xhr : "");
      if (loudFail) show_modal_front.error(xhr?.responseJSON?.message ?? xhr?.responseText);
      return null;
    });
}

/**
 * Assign an AJAX callback which makes an HTTP POST request to a given URL with optional GET and POST parameters.
 * Since this is for the frontend we specify the element and what trigger is associated to.
 * Originally meant for use with <forms />
 * @param {Object} options The options for the HTTP request.
 * @param {string} options.$elementId The element selector to serialize and send.
 * @param {string} [options.$trigger="submit"] Whitespace-separated event tokens; rebinding replaces only their helper-owned .byRequest listeners.
 * @param {string} options.$url The URL to which the HTTP request is sent.
 * @param {string} [options.$type="POST"] The query type (e.g., "POST", "GET", "PUT").
 * @param {string} [options.$returnType="json"] The expected return type (e.g., "json", "text", "html").
 * @param {Object} [options.$_get={}] An object representing the GET parameters to append to the URL.
 * @param {Array} [options.$_post=[]] An array of additional POST parameters to include in the request.
 * @param {Function} [options.beforeFn=()=>{}] A callback function to be executed before the request happens.
 * @param {Function} [options.doneFn=()=>{}] A callback function to be executed if the request succeeds.
 * @param {Function} [options.failFn=()=>{}] A callback function to be executed if the request fails.
 * @param {Function} [options.alwaysFn=()=>{}] A callback function to be executed after the request happens.
 * @param {Object} [options.ajaxOpts={}] Additional options added to the AJAX request if needed (e.g., async)
 * @param {boolean} [options.loudFail=true] (Default True) Defines if the error is displayed with the modal or console only.
 * @returns {jQuery|undefined} Bound elements, or undefined when the target ID is invalid or missing.
 */
function element_make_http_request(options) {
  const { $elementId, $trigger = "submit", $url, $type = "POST", $returnType = "json", $_get = {}, $_post = [], beforeFn = () => {}, doneFn = () => {}, failFn = () => {}, alwaysFn = () => {}, ajaxOpts = {}, loudFail = true } = options;
  // Developer mode?
  const appIsDEV = byStorage.getItem("APP_ENV") === "DEV";
  if (appIsDEV) console.log(`element_make_http_request():`, options);
  // Check if $elementId is a valid ID (#id)
  const inputId = $elementId.match(/#[a-zA-Z0-9-_]+/);
  if (!inputId) return console.warn(`Insert a valid element ID.`);
  // Look up ID existence
  const elementId = inputId[0];
  if (!$(elementId).length) return console.warn(`Element ID (${elementId}) doesn't exist.`);
  // Look up the submit button inside the form
  const submitBtn = $(elementId).find("button[type='submit'], input[type='submit'], [type='submit']");
  if (!submitBtn.length) console.warn(`Submit (${elementId}) not found.`);
  // Look up the spinner inside the submit button
  const spinner = submitBtn.find(".spinner-border, .spinner-grow");
  // Prepare URL for callback
  if ($url.includes("?")) console.warn(`URL (${elementId}) shouldn't have GET in itself since they're ignored. Use $_get Object instead.`);
  const inputUrl = $url.split("?", 1)[0];
  const urlGet = `${inputUrl}?${new URLSearchParams($_get).toString()}`;
  const events = $trigger
    .trim()
    .split(/\s+/)
    .map((event) => `${event}.byRequest`)
    .join(" ");
  // Rebinding replaces only this helper's listeners for the requested events.
  $(elementId)
    .off(events)
    .on(events, function (event) {
      event.preventDefault();
      submitBtn.attr("disabled", true);
      spinner.fadeIn(111);
      const formData = $(this).serializeArray();
      $_post.forEach((post) => {
        formData.push({
          name: post?.name,
          value: post?.value
        });
      });
      add_csrf_token(formData, $type);
      if (appIsDEV) console.log(`HTTP (${elementId}):${$returnType} to ${urlGet} `, formData);
      beforeFn(this);
      return $.ajax({
        ...ajaxOpts,
        url: urlGet,
        type: $type,
        data: formData,
        dataType: $returnType
      })
        .then(function (response) {
          if (appIsDEV) console.log(`Response (${elementId}):`, response);
          if (loudFail && ![200, 201, 202].includes(response?.status)) return show_modal_front.error(response?.message);
          doneFn(response?.data ?? response);
          return response?.data ?? response;
        })
        .catch(function (xhr, status, error) {
          console.error(`Error (${elementId}): ${xhr?.status} ${status} ${error} "${xhr?.responseJSON?.message ?? xhr?.responseText}"`, appIsDEV ? xhr : "");
          if (loudFail) show_modal_front.error(xhr?.responseJSON?.message ?? xhr?.responseText);
          failFn();
          return null;
        })
        .always(function (response) {
          submitBtn.removeAttr("disabled");
          spinner.fadeOut(111);
          alwaysFn(response?.data ?? response);
        });
    });
}

// ===== WEBSOCKETS =====

/**
 * Creates one WebSocket controller with bounded reconnect attempts and optional DOM logging.
 * The caller owns its lifetime: close() cancels delayed retries and closes the transport.
 * retry() re-enables reconnection after a manual close; send() serializes values through print_json().
 * @param {object} options Options for the websocket connection.
 * @param {string} options.host The host where you wish to connect.
 * @param {number} options.port The port of the host.
 * @param {string} options.path The path where the websocket is exposed.
 * @param {string} options.elementId The element where you want to render the websocket.
 * @param {boolean} [options.autoConnect=true] Open immediately; false returns an idle controller.
 * @param {boolean} [options.logging=false] Log websocket data on the element.
 * @param {Function} [options.onOpen=()=>{}] onOpen trigger for websocket.
 * @param {Function} [options.onClose=()=>{}] onClose trigger for websocket.
 * @param {Function} [options.onError=()=>{}] onError trigger for websocket.
 * @param {Function} [options.onMessage=()=>{}] onMessage trigger for websocket.
 * @param {number} [options.reconnDelay=3000] How long to wait between reconnections in ms.
 * @param {number} [options.maxRetries=3] How many reconnections tries.
 * @return {Object|undefined} Controller with ws/readyState getters and connect/close/retry/send methods, or undefined for an invalid target.
 */
function init_websocket(options) {
  const { host, port, path, elementId, autoConnect = true, logging = false, onOpen = () => {}, onClose = () => {}, onError = () => {}, onMessage = () => {}, reconnDelay = 3000, maxRetries = 3 } = options;
  // Developer mode?
  const appIsDEV = byStorage.getItem("APP_ENV") === "DEV";
  if (appIsDEV) console.log(`init_websocket():`, options);
  // Check if elementId is a valid ID (#id)
  const inputId = elementId.match(/#[a-zA-Z0-9-_]+/);
  if (!inputId) return console.warn(`Insert a valid element ID.`);
  // Look up ID existence
  const elId = inputId[0];
  if (!$(elId).length) return console.warn(`Element ID (${elId}) doesn't exist.`);
  // Init websocket

  const ws_protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const ws_path = `${ws_protocol}://${host}:${port}/${path}`;
  let ws = undefined;
  let retries = 0;
  let closedManually = false;
  let retryTimer;

  const logToEl = (label, data = "") => {
    if (!logging) return;
    const now = new Date().toISOString().replace("T", "_").replaceAll(":", "-").split(".")[0];
    const $pre = $(/* HTML */ `
      <pre></pre>
    `).text(`${label}: [${now}]\n${data}`);
    $(elId).append($pre);
  };

  /**
   * Open a transport only when no connection is open or still connecting.
   * @returns {void}
   */
  function connect() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    if (ws && [WebSocket.CONNECTING, WebSocket.OPEN].includes(ws.readyState)) return;
    console.log(`ws${appIsDEV ? `: ${ws_path}` : `.`}`);
    ws = new WebSocket(ws_path);
    logToEl(`ws`, show_modal_front.labels().connecting);

    ws.onopen = (e) => {
      if (appIsDEV) console.log("ws.onopen:", e);
      retries = 0;
      logToEl(`ws.onopen`, show_modal_front.labels().connected);
      onOpen(e);
    };
    ws.onclose = (e) => {
      if (appIsDEV) console.log("ws.onclose:", e);
      logToEl(`ws.onclose`, `${show_modal_front.labels().closed} (${e.code})`);
      onClose(e);
      if (!closedManually && retries < maxRetries) retry();
      else logToEl(`ws.retry`, `${show_modal_front.labels().maxRetries} (${maxRetries})`);
    };
    ws.onerror = (e) => {
      if (appIsDEV) console.log("ws.onerror:", e);
      logToEl(`ws.onerror`, show_modal_front.labels().failed);
      onError(e);
      ws.close();
    };
    ws.onmessage = (e) => {
      if (appIsDEV) console.log("ws.onmessage:", e);
      logToEl(`ws.onmessage`, e.data || show_modal_front.labels().empty);
      onMessage(e);
    };
  }

  /**
   * Replace any pending reconnect timer while preserving the retry limit.
   * @returns {void}
   */
  function retry() {
    if (retries > maxRetries) {
      logToEl(`ws.retry`, `Max retries reached (${maxRetries})`);
      return;
    }
    retries++;
    logToEl(`ws.retry`, `Reconnection attempt (${retries}) in ${reconnDelay / 1000} seconds...`);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, reconnDelay);
  }

  if (autoConnect) connect();

  return {
    get ws() {
      return ws;
    },
    get readyState() {
      return ws?.readyState;
    },
    connect,
    close: () => {
      clearTimeout(retryTimer);
      retryTimer = undefined;
      closedManually = true;
      retries = maxRetries;
      if (ws && typeof ws.close === "function") ws.close();
    },
    retry: () => {
      closedManually = false;
      retries = 0;
      retry();
    },
    send: (data) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn("⚠️ Cannot send = socket not open");
        return;
      }
      const parsedData = print_json(data);
      if (ws && typeof ws.send === "function") ws.send(parsedData);
    }
  };
}
