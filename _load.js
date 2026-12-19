"use strict";
/*
 * File: _load.js
 * Desc: Loads ordered CSS and classic JavaScript dependencies without jQuery.
 * Deps: Browser DOM APIs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

/**
 * @typedef {Object} ByLoadAsset
 * @property {string} path CSS/classic-JavaScript path or a supported CSS/JavaScript data URL.
 * @property {Object<string, string>} [attributes={}] Extra element attributes applied on the first request for a URL.
 * @property {boolean} [optional=false] Warn and return null for request failures; descriptor validation still rejects.
 */

/**
 * Install the loader once and reuse its saved requests on later imports.
 * Does not require jQuery or replace existing event handlers.
 * @param {Window|Object} global Browser global receiving byLoad.
 * @returns {void}
 */
(function (global) {
  // ===== INITIALIZATION =====
  // Only a previously installed function owns the state used by this API.
  global.byLoad = global.byLoad?.initialized ? global.byLoad : load;
  const byLoad = global.byLoad;
  if (byLoad.initialized) return;

  // ===== STATE =====
  // Reuse loaded assets; remove failed requests so they can be retried.
  const requests = new Map();
  // Dynamic scripts do not delay DOMContentLoaded, even when their defer property is set.
  const ready = document.readyState === "loading" ? new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true })) : null;

  // ===== ASSET REQUESTS =====
  /** Insert one validated asset. Failed URLs can be retried by a later batch. */
  function requestAsset(url, stylesheet, attributes, before, defer) {
    return new Promise((resolve, reject) => {
      const element = document.createElement(stylesheet ? "link" : "script");
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
      if (stylesheet) {
        element.rel = "stylesheet";
        element.href = url;
      } else {
        element.src = url;
        element.charset = "UTF-8";
        element.async = false;
        element.defer = defer;
      }
      // Loading a script does not confirm its initialization succeeded; fonts may still be loading.
      element.onload = () => {
        element.onload = element.onerror = null;
        resolve(element);
      };
      element.onerror = () => {
        element.onload = element.onerror = null;
        element.remove();
        reject(new Error(`Unable to load dependency: ${url}`));
      };
      document.head.insertBefore(element, before);
    }).catch((error) => {
      requests.delete(url);
      throw error;
    });
  }

  // ===== PUBLIC API =====
  /**
   * Insert CSS and classic scripts into the head sequentially, awaiting each element's load event.
   * Required failures reject and stop this batch without removing earlier successful assets.
   * Duplicate URLs reuse the first request, including its attributes and insertion position.
   * Separate batches can overlap. Await this batch before using its assets.
   * @param {Array<string|ByLoadAsset>} files CSS/JS paths or descriptors, in loading order.
   * @param {Object} [options={}] Loading options.
   * @param {string} [options.host=""] Prefix for leading-slash paths; ./ and ../ resolve from document.baseURI.
   * @param {boolean} [options.defer=true] Wait for DOMContentLoaded; false begins loading during head parsing.
   * @param {Element|null} [options.before=null] Existing child of document.head before which each asset is inserted.
   * @returns {Promise<Array<HTMLLinkElement|HTMLScriptElement|null>>} Ordered loaded elements; optional request failures log and contribute null.
   * @throws {TypeError} Rejects for a non-array batch, empty path, unsupported asset/type, or invalid URL.
   * @throws {Error} Rejects for a required asset request or DOM insertion failure; a failed URL may be retried.
   * @example await byLoad(["./theme.css", { path: "./charts.js", optional: true }]);
   */
  async function load(files, { host = "", before = null, defer = true } = {}) {
    if (!Array.isArray(files)) throw new TypeError("byLoad expects an array of CSS/JS paths.");
    if (defer && ready) await ready;
    const base = host && host.endsWith("/") ? host.slice(0, -1) : host;
    const elements = [];
    for (const entry of files) {
      const { path, attributes = {}, optional = false } = typeof entry === "string" ? { path: entry } : entry || {};
      if (typeof path !== "string" || !path.trim()) throw new TypeError("Each dependency needs a non-empty path.");
      const url = new URL(base && path.startsWith("/") ? base + path : path, document.baseURI);
      const filename = url.pathname.toLowerCase();
      // The media type precedes any parameters and the comma separating the payload.
      const mime = url.protocol === "data:" && filename.includes(",") ? filename.split(",", 1)[0].split(";", 1)[0] : "";
      const stylesheet = filename.endsWith(".css") || mime === "text/css";
      const javascript = filename.endsWith(".js") || ["text/javascript", "application/javascript"].includes(mime);
      if (!stylesheet && !javascript) throw new TypeError(`Unsupported dependency: ${url.href}`);
      if (attributes.type && attributes.type !== "text/javascript" && attributes.type !== "text/css") throw new TypeError("byLoad supports classic scripts and stylesheets.");
      if (!requests.has(url.href)) requests.set(url.href, requestAsset(url.href, stylesheet, attributes, before, defer));
      try {
        elements.push(await requests.get(url.href));
      } catch (error) {
        if (!optional) throw error;
        console.warn(error);
        elements.push(null);
      }
    }
    return elements;
  }

  // ===== EXPORT =====
  byLoad.initialized = true;
})(typeof window !== "undefined" ? window : this);
