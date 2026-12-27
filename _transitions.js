"use strict";
/*
 * File: _transitions.js
 * Desc: Opt-in layout transitions and named CSS effects, without jQuery.
 * Deps: Web Animations API. Named effects use loaded CSS keyframes.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

/**
 * @typedef {Object} ByTransitionOptions
 * @property {number} [duration] Non-negative milliseconds. Defaults to byTransition.GLOBAL_TRANSITION_DURATION.
 * @property {string} [easing] CSS easing function. Defaults to --transition-timing.
 * @property {boolean} [width=false] Animate changes to the container's width.
 * @property {boolean} [translate=false] Move existing elements from their previous layout positions.
 * @property {boolean} [scale=false] Scale from 96% to full size during the fade.
 * @property {boolean} [children=false] Animate direct children too; watchers also observe descendant content changes.
 * @property {string} [exclude] CSS selector excluding matching elements and their descendants from effects.
 */

/**
 * @typedef {Object} ByTransitionEffectOptions
 * @property {number} [duration] Non-negative milliseconds. In and out use the global duration. Loops default to 2000.
 * @property {number} [delay=0] Non-negative milliseconds before playback, after any pending entrance.
 * @property {string} [easing] CSS timing function. Loops default to ease-in-out, other effects to the target's transition timing.
 * @property {string} [exclude] CSS selector excluding matching elements and their descendants.
 */

/**
 * @typedef {Object} ByTransitionWatcher
 * @property {function(): void} disconnect Stop observers, invalidate queued work, and cancel owned effects; safe to repeat.
 */

/**
 * Install the optional native-animation helper once per window.
 * Re-importing preserves active effects and watchers. Installation alone starts no observers.
 * @param {Window|Object} global Browser global receiving byTransition.
 * @returns {void}
 */
(function (global) {
  // ===== INITIALIZATION =====
  // Only a previously installed function owns the state used by this API.
  global.byTransition = global.byTransition?.initialized ? global.byTransition : transition;
  const byTransition = global.byTransition;
  if (byTransition.initialized) return;

  // ===== STATE =====
  // One layout effect per element, including children animated by a watcher.
  const active = new WeakMap();
  // Keep each watcher's natural layout separate from its running effects.
  const watched = new WeakMap();
  // Named effects have their own lifetime, independent of content updates.
  const named = new Map();
  const swaps = new WeakMap();
  const disabled = ".no-motion, [hidden]";
  const noEffect = /^\s*(?:none)?\s*$/i;
  let probe;
  let motionObserver;

  // ===== ANIMATION TARGETS =====
  /**
   * Check whether an element or its parent is excluded.
   * @private
   * @param {Element} element HTML element to check.
   * @param {ByTransitionOptions|ByTransitionEffectOptions} options Transition options.
   * @returns {boolean} Whether the element is excluded.
   * @throws {DOMException} The exclusion selector is invalid CSS.
   */
  function excluded(element, options) {
    return Boolean(options.exclude && element.closest(options.exclude));
  }

  /**
   * Find matching elements, or return the supplied element.
   * @private
   * @param {string|Element} target CSS selector or HTML element.
   * @returns {Element[]} Matching elements.
   * @throws {TypeError} The target is neither a selector string nor an element.
   * @throws {DOMException} The selector is invalid CSS.
   */
  function elements(target) {
    if (typeof target === "string") return [...document.querySelectorAll(target)];
    if (target?.nodeType === 1) return [target];
    throw new TypeError("byTransition expects a CSS selector or element.");
  }

  /**
   * Measure the container in rem. Layout offsets ignore scrolling and running transforms.
   * @private
   * @param {HTMLElement} element Container to measure.
   * @param {ByTransitionOptions} options Requested dimensions and movement.
   * @param {Object} [box] Fill missing measurements without replacing the first layout in a watched batch.
   * @returns {Object} Container size and optional positions keyed by child identity.
   */
  function measure(element, options, box = {}) {
    const style = getComputedStyle(element);
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    box.height ??= Number.parseFloat(style.height) / rem || 0;
    if (options.width) box.width ??= Number.parseFloat(style.width) / rem || 0;
    if (!options.translate || (box.left != null && (!options.children || box.children))) return box;

    const left = element.offsetLeft / rem;
    const top = element.offsetTop / rem;
    box.left ??= left;
    box.top ??= top;
    if (options.children) {
      box.children = new WeakMap();
      const parent = element.offsetParent;
      for (const child of element.children) {
        if (excluded(child, options)) continue;
        // A moving parent already carries its children with it.
        const shared = child.offsetParent === parent;
        box.children.set(child, {
          left: child.offsetLeft / rem - (shared ? left : 0),
          top: child.offsetTop / rem - (shared ? top : 0)
        });
      }
    }
    return box;
  }

  // ===== MOTION SETTINGS =====
  // Shared UI can load after this script or change the duration between transitions.
  Object.defineProperty(byTransition, "GLOBAL_TRANSITION_DURATION", { get: () => global.byCommon?.GLOBAL_TRANSITION_DURATION ?? 500 });

  /**
   * Read and validate transition options.
   * @private
   * @param {Element} element HTML element providing --transition-timing.
   * @param {ByTransitionOptions|ByTransitionEffectOptions} options Options overriding the global duration and CSS easing.
   * @returns {{duration: number, easing: string}} Duration in milliseconds and CSS easing.
   * @throws {RangeError} The effective duration is negative, non-numeric, or non-finite.
   * @throws {TypeError} A flag, exclusion, or easing has an unsupported type/value.
   * @throws {DOMException} The exclusion selector is invalid CSS.
   */
  function settings(element, options) {
    const duration = options.duration ?? byTransition.GLOBAL_TRANSITION_DURATION;
    const easing = options.easing ?? (getComputedStyle(element).getPropertyValue("--transition-timing").trim() || "ease");
    for (const flag of ["children", "width", "translate", "scale"]) {
      if (options[flag] !== undefined && typeof options[flag] !== "boolean") throw new TypeError(`Transition ${flag} must be a boolean.`);
    }
    if (options.exclude !== undefined && typeof options.exclude !== "string") throw new TypeError("Transition exclude must be a CSS selector.");
    if (options.exclude) element.matches(options.exclude);
    if (!Number.isFinite(duration) || duration < 0) throw new RangeError("Transition duration must be non-negative milliseconds.");
    if (typeof easing !== "string" || !CSS.supports("transition-timing-function", easing)) throw new TypeError("Invalid transition easing.");
    return { duration, easing };
  }

  // ===== ELEMENT ANIMATIONS =====
  /**
   * Carry an interrupted effect's visible values into the next layout.
   * @private
   * @param {Element} element Animation target.
   * @param {Object} start Layout before the update.
   * @returns {void}
   */
  function interrupt(element, start) {
    const previous = active.get(element);
    if (!previous) return;
    const { animation, frames, x, y, scale } = previous;
    // A finished animation can still be waiting for its finish event.
    const progress = animation.effect?.getComputedTiming().progress;
    if (progress != null) {
      const remaining = 1 - progress;
      start.opacity = frames.opacity[0] * remaining + frames.opacity[1] * progress;
      if (frames.height || frames.width) {
        const current = measure(element, { width: Boolean(frames.width) });
        if (frames.height) start.height = current.height;
        if (frames.width) start.width = current.width;
      }
      if (start.left != null) start.left += x * remaining;
      if (start.top != null) start.top += y * remaining;
      if (scale !== 1) start.scale = 1 + (scale - 1) * remaining;
    }
    animation.cancel();
    active.delete(element);
  }

  /**
   * Animate a container and optionally its direct children.
   * @private
   * @param {Element} element Updated HTML container.
   * @param {Object} before Layout before the update.
   * @param {ByTransitionOptions} options Transition options.
   * @returns {Animation[]} Started animations. Hidden, excluded, and disabled targets are skipped.
   */
  function animateGroup(element, before, options) {
    const record = watched.get(element);
    const group = [{ element, start: before }];
    if (options.children) {
      for (const child of element.children) group.push({ element: child, start: before.children?.get(child) ?? {} });
    }
    for (const item of group) interrupt(item.element, item.start);

    // Read styles for the whole group before starting individual effects.
    const after = measure(element, options);
    if (record) record.layout = after;
    const effects = group.map((item) => prepare(item, item.element === element ? after : null, options));
    const root = effects[0];
    let positions = after;
    if (options.translate && (root?.frames.width || root?.frames.height)) {
      // Resizing can move centered containers and reflow children. Only translate the remaining distance.
      root.animation = element.animate(root.frames, root.timing);
      positions = measure(element, options);
    }
    const animations = [];
    for (const effect of effects) {
      if (!effect) continue;
      const end = effect.element === element ? positions : positions.children?.get(effect.element);
      animations.push(animate(effect, end, record?.animations));
    }
    return animations;
  }

  /**
   * Build keyframes for a fade and the requested layout changes.
   * @private
   * @param {Object} item Element and starting layout.
   * @param {Object|null} end Natural container size, or null for a child.
   * @param {ByTransitionOptions} options Transition options.
   * @returns {Object|null} Effect settings, or null when the element cannot be animated.
   */
  function prepare({ element, start }, end, options) {
    const timing = settings(element, options);
    if (!timing.duration || element.closest(".no-motion") || typeof element.animate !== "function") return null;
    if (!element.isConnected || excluded(element, options) || !element.getClientRects().length) return null;
    if (noEffect.test(declaredName(element, "in"))) return null;

    const style = getComputedStyle(element);
    const frames = { opacity: [start.opacity ?? 0, Number.parseFloat(style.opacity)] };
    for (const size of ["height", "width"]) {
      if (start[size] != null && end?.[size] != null && start[size] !== end[size]) frames[size] = [`${start[size]}rem`, `${end[size]}rem`];
    }
    if (frames.height || frames.width) frames.overflow = ["hidden", "hidden"];

    const transform = options.translate || options.scale ? style.transform : "none";
    const scale = options.scale ? (start.scale ?? 0.96) : 1;
    return { element, start, frames, timing, transform, scale };
  }

  /**
   * Start a prepared effect and keep enough state to resume it on interruption.
   * @private
   * @param {Object} effect Prepared keyframes, timing and optional running resize.
   * @param {Object|undefined} end Layout at the start of the size animation.
   * @param {Set<Animation>} [owned] Animations to cancel when the watcher disconnects.
   * @returns {Animation} Running effect.
   */
  function animate(effect, end, owned) {
    const { element, start, frames, timing, transform, scale } = effect;
    const x = start.left != null && end?.left != null ? start.left - end.left : 0;
    const y = start.top != null && end?.top != null ? start.top - end.top : 0;
    if (x || y || scale !== 1) {
      // Move in layout coordinates and scale locally, preserving the host transform.
      const base = transform === "none" ? "" : transform;
      const move = x || y ? `translate(${x}rem, ${y}rem)` : "";
      const grow = scale !== 1 ? `scale(${scale})` : "";
      frames.transform = [`${move} ${base} ${grow}`.trim(), transform];
      effect.animation?.effect.setKeyframes(frames);
    }
    const animation = effect.animation ?? element.animate(frames, timing);
    active.set(element, { animation, frames, x, y, scale });
    owned?.add(animation);
    /** Clear this animation's saved state after finish or cancellation. @returns {void} */
    const cleanup = () => {
      owned?.delete(animation);
      // Ignore finish/cancel events from an older animation.
      if (active.get(element)?.animation !== animation) return;
      active.delete(element);
      const record = watched.get(element);
      if (record) record.layout = measure(element, record.options);
    };
    animation.addEventListener("finish", cleanup, { once: true });
    animation.addEventListener("cancel", cleanup, { once: true });
    return animation;
  }

  // ===== NAMED EFFECTS =====
  /**
   * Read the browser's resolved keyframes, including those from cross-origin stylesheets.
   * @private
   * @param {string} name CSS animation name, without an Animate.css class prefix.
   * @returns {Keyframe[]} Frames to compose with the target, or an empty list if unavailable.
   */
  function keyframes(name) {
    if (!probe) {
      probe = document.createElement("span");
      probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;animation:1s linear paused";
    }
    probe.style.animationName = name;
    document.documentElement.append(probe);
    try {
      const animation = probe.getAnimations().find((item) => item.animationName === name);
      const frames = animation?.effect.getKeyframes() ?? [];
      for (const frame of frames) {
        // Keep host transforms and visibility. Additive opacity would brighten a partially transparent target.
        delete frame.composite;
        delete frame.visibility;
        if (frame.opacity !== undefined) {
          frame.filter = `opacity(${frame.opacity}) ${frame.filter ?? ""}`.trim();
          delete frame.opacity;
        }
      }
      return frames;
    } finally {
      probe.remove();
    }
  }

  /**
   * Cancel only the named effects on one element, including a waiting loop.
   * @private
   * @param {Element} element Animation target.
   * @returns {void}
   */
  function stop(element) {
    const effects = named.get(element);
    if (!effects) return;
    for (const animation of Object.values(effects)) animation.cancel();
    named.delete(element);
    if (!named.size) motionObserver.disconnect();
  }

  /**
   * Check active targets only after a removal or a new motion opt-out.
   * @private
   * @param {MutationRecord[]} changes Document mutations during named playback.
   * @returns {void}
   */
  function stopDisabled(changes) {
    const affected = changes.some((change) =>
      change.type === "attributes" ? change.target.matches(disabled) : change.removedNodes.length && change.removedNodes[0] !== probe
    );
    if (!affected) return;
    for (const target of named.keys()) {
      if (!target.isConnected || target.closest(disabled)) stop(target);
    }
  }

  /**
   * Track playback until completion, cancellation, removal or an explicit motion opt-out.
   * @private
   * @param {Element} element Animation target.
   * @param {"in"|"loop"|"out"} phase Requested effect.
   * @param {Animation|null} animation Replacement, or null for zero duration.
   * @returns {void}
   */
  function track(element, phase, animation) {
    const current = named.get(element);
    const waiting = phase === "loop" && current?.in && current.in.playState !== "idle";
    if (waiting) current.loop?.cancel();
    else stop(element);
    if (!animation) return;

    if (!named.size) {
      motionObserver ??= new MutationObserver(stopDisabled);
      motionObserver.observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ["class", "hidden"] });
    }
    const effects = waiting ? current : {};
    if (waiting) {
      // A paused animation can still apply its first frame over the entrance.
      animation.pause();
      animation.effect.target = null;
    }
    effects[phase] = animation;
    named.set(element, effects);

    /** Release only this playback and start a queued loop after a successful entrance. @returns {void} */
    const release = () => {
      if (named.get(element) !== effects || effects[phase] !== animation) return;
      delete effects[phase];
      if (phase === "in" && effects.loop && effects.loop.playState !== "idle") {
        if (animation.playState === "finished") {
          effects.loop.effect.target = element;
          effects.loop.play();
        } else effects.loop.cancel();
      }
      if (!Object.keys(effects).length) stop(element);
    };
    animation.finished.then(release, release);
  }

  /**
   * Resolve one CSS animation for the current matches. Validate before replacing any playback.
   * @private
   * @param {"in"|"loop"|"out"} phase Playback and replacement policy.
   * @param {string|Element} target Selector or element.
   * @param {string} [name] CSS keyframe name. Omit to read the markup.
   * @param {ByTransitionEffectOptions} [options={}] Timing and exclusions.
   * @param {Map<string, Keyframe[]>} [cache] Share resolved keyframes across siblings in one update.
   * @returns {Animation[]} New effects, including loops waiting for an entrance.
   * @throws {TypeError|RangeError|DOMException} Invalid target, name, timing or selector.
   */
  function play(phase, target, name, options = {}, cache) {
    if (name === undefined) return declared(phase, target, options);
    if (typeof name === "string" && noEffect.test(name)) {
      for (const element of elements(target)) {
        if (excluded(element, options)) continue;
        if (phase === "out") stop(element);
        else named.get(element)?.[phase]?.cancel();
      }
      return [];
    }
    if (typeof name !== "string" || !/^[a-z_][\w-]*$/i.test(name)) throw new TypeError("Expected a CSS keyframe name.");
    const { delay = 0 } = options;
    if (!Number.isFinite(delay) || delay < 0) throw new RangeError("Transition delay must be non-negative milliseconds.");
    const loop = phase === "loop";
    if (loop) {
      const duration = byTransition.GLOBAL_TRANSITION_DURATION === 0 ? 0 : 2000;
      options = { ...options, duration: options.duration ?? duration, easing: options.easing ?? "ease-in-out" };
    }
    const targets = [];
    for (const element of elements(target)) {
      const timing = settings(element, options);
      if (!element.isConnected || excluded(element, options) || element.closest(disabled)) continue;
      if (typeof element.animate !== "function" || typeof element.getAnimations !== "function" || !element.getClientRects().length) continue;
      targets.push({ element, timing });
    }
    if (!targets.length) return [];
    const frames = cache?.get(name) ?? keyframes(name);
    cache?.set(name, frames);
    if (!frames.length) return [];
    const animations = [];
    for (const { element, timing } of targets) {
      const playback = {
        ...timing,
        delay,
        composite: "add",
        iterations: loop ? Infinity : 1,
        fill: phase === "in" ? "backwards" : "none"
      };
      // Let the browser validate the replacement before interrupting a working effect.
      const animation = timing.duration ? element.animate(frames, playback) : null;
      track(element, phase, animation);
      if (animation) animations.push(animation);
    }
    return animations;
  }

  // ===== DECLARATIVE MOTION =====
  /**
   * Resolve the element's override before the parent default.
   * @private
   * @param {Element} element Target of the effect.
   * @param {"in"|"out"|"loop"} phase Animation phase.
   * @returns {string|undefined} The chosen name or opt-out, or undefined when unset.
   */
  function declaredName(element, phase) {
    return (element.getAttribute(`data-spa-${phase}`) ?? element.parentElement?.getAttribute(`data-spa-children-${phase}`))?.trim();
  }

  /**
   * Read effects on a subtree. A child's own choice overrides its parent's direct-child default.
   * @private
   * @param {"in"|"loop"|"out"} phase Entrances also start the declared loops.
   * @param {string|Element} target Selector or root element.
   * @param {ByTransitionEffectOptions} options Playback settings.
   * @param {Set<Animation>} [owned] Collect effects that must stop when a watcher disconnects.
   * @returns {Animation[]} Animations for the requested phase only. Entrances never wait on loops.
   */
  function declared(phase, target, options, owned) {
    const selector = "[data-spa-in], [data-spa-out], [data-spa-loop], :is([data-spa-children-in], [data-spa-children-out], [data-spa-children-loop]) > *";
    const targets = new Set();
    for (const root of elements(target)) {
      if (root.matches(selector)) targets.add(root);
      for (const item of root.querySelectorAll(selector)) targets.add(item);
    }

    if (!targets.size) return [];
    const animations = [];
    const frames = new Map();
    for (const element of targets) {
      if (excluded(element, options)) continue;
      // An element can have a loop without an exit, especially inside a reused loader.
      if (phase === "out") stop(element);
      for (const step of phase === "in" ? ["in", "loop"] : [phase]) {
        const name = declaredName(element, step);
        if (name === undefined) continue;
        try {
          // A queued loop keeps its own timing even when the entrance is short.
          const timing = step === phase || options.duration === 0 ? options : {};
          const effects = play(step, element, name, timing, frames);
          if (step === phase) animations.push(...effects);
          if (owned) {
            for (const effect of effects) {
              owned.add(effect);
              const release = () => owned.delete(effect);
              effect.finished.then(release, release);
            }
          }
        } catch (error) {
          // A typo in the markup must not block a navigation or content update.
          console.warn(`Invalid byTransition ${step} effect "${name}".`, error);
        }
      }
    }
    return animations;
  }

  /**
   * Wait for declared exits, update each matching container, then play its entrances and loops.
   * A newer swap of the same element supersedes any pending update. Without exits the update runs immediately.
   * @param {string|Element} target Selector or element.
   * @param {function(Element): void} update Synchronous content replacement.
   * @returns {Promise<void>} Resolves after the new effects start. Callback errors reject the promise.
   */
  byTransition.swap = async function (target, update) {
    if (typeof update !== "function") throw new TypeError("byTransition.swap expects a synchronous update callback.");
    const targets = elements(target);
    const request = {};
    const pending = [];
    for (const element of targets) {
      // A rapid stream of updates must not keep restarting the same exit.
      const exits = swaps.get(element)?.exits ?? byTransition.out(element).map((animation) => animation.finished);
      swaps.set(element, { request, exits });
      pending.push(...exits);
    }
    if (pending.length) await Promise.allSettled(pending);
    for (const element of targets) {
      if (swaps.get(element)?.request !== request) continue;
      swaps.delete(element);
      if (!element.isConnected) continue;
      update(element);
      const watcher = watched.get(element);
      if (watcher) watcher.request(element);
      else byTransition.in(element);
    }
  };

  // ===== PUBLIC API =====
  /**
   * Replace named playback with a single entrance. The caller controls visibility.
   * @param {string|Element} target Selector or element.
   * @param {string} [name] CSS keyframes, e.g. "fadeIn". Omit for declared entrances and loops in the subtree.
   * @param {ByTransitionEffectOptions} [options] Timing and exclusions.
   * @returns {Animation[]} Entrance animations, empty if unavailable or disabled.
   */
  byTransition.in = (target, name, options) => play("in", target, name, options);

  /**
   * Repeat a named effect after any active entrance, replacing the previous loop.
   * @param {string|Element} target Selector or element.
   * @param {string} [name] CSS keyframes, e.g. "pulse". Omit for declared loops in the subtree.
   * @param {ByTransitionEffectOptions} [options] Timing and exclusions.
   * @returns {Animation[]} Repeating animations, paused while waiting for an entrance.
   */
  byTransition.loop = (target, name, options) => play("loop", target, name, options);

  /**
   * Replace named playback with a single exit. Hide or remove the element after it finishes.
   * @param {string|Element} target Selector or element.
   * @param {string} [name] CSS keyframes, e.g. "fadeOut". Omit for declared exits in the subtree.
   * @param {ByTransitionEffectOptions} [options] Timing and exclusions.
   * @returns {Animation[]} Exit animations, empty if unavailable or disabled.
   */
  byTransition.out = (target, name, options) => play("out", target, name, options);

  /**
   * Cancel named playback without affecting layout transitions, watchers or other animations.
   * @param {string|Element} target Selector or element.
   * @returns {void}
   */
  byTransition.stop = function (target) {
    for (const element of elements(target)) stop(element);
  };

  /**
   * Run a synchronous update once per matched container, then animate the content change.
   * Updates still run with motion disabled or excluded. This helper neither clones nodes nor awaits promises.
   * A callback failure propagates without rolling back changes already made to this or earlier containers.
   * @param {string|Element} target Current document selector or existing container; no matches is a no-op.
   * @param {function(Element): void} update Synchronous DOM update receiving each matched container.
   * @param {ByTransitionOptions} [options={}] Timing, direct-child effects, and resource-owned exclusions.
   * @returns {Animation[]} Effects started immediately; watched containers queue effects instead and add no entries.
   * @throws {TypeError} The target, callback, or supported options are invalid.
   * @throws {RangeError} The effective duration is invalid.
   * @throws {DOMException} A target or exclusion selector is invalid CSS.
   * @example byTransition("#status", (box) => { box.textContent = "Ready"; }, { duration: 300 });
   */
  function transition(target, update, options = {}) {
    if (typeof update !== "function") throw new TypeError("byTransition expects a synchronous update callback.");
    const targets = elements(target);
    for (const element of targets) settings(element, options);
    const animations = [];
    for (const element of targets) {
      const record = watched.get(element);
      // A nested update can replace the options before the watcher runs.
      if (record) record.next = { ...record.options, ...options };
      const before = measure(element, record?.next ?? options, record?.layout);
      try {
        update(element);
      } finally {
        // Use the watcher queue to avoid animating the same update twice.
        record?.request(element);
      }
      if (!record) animations.push(...animateGroup(element, before, options));
    }
    return animations;
  }

  // ===== WATCHERS =====
  /**
   * Watch content changes in a fixed set of containers and coalesce each batch into one effect per container.
   * With children:false, observe the container's own child-list changes; children:true also observes its subtree.
   * Attributes remain ordinary CSS concerns. Excluded roots are skipped, and excluded mutation targets are ignored.
   * Explicit byTransition() calls on watched roots share this queue instead of starting a duplicate effect.
   * @param {string|Element} target Current document selector or existing container; later matches are not enrolled.
   * @param {ByTransitionOptions} [options={}] Same timing, exclusions, and direct-child effects as byTransition().
   * @returns {ByTransitionWatcher} Controller to disconnect before discarding roots or attaching another watcher.
   * @throws {Error} A selected, non-excluded root already has a watcher.
   * @throws {TypeError} The target or supported options are invalid.
   * @throws {RangeError} The effective duration is invalid.
   * @throws {DOMException} A target or exclusion selector is invalid CSS.
   * @example
   * const watcher = byTransition.watch("#results", { children: true });
   * watcher.disconnect(); // Before replacing the container.
   */
  byTransition.watch = function (target, options = {}) {
    const targets = elements(target).filter((element) => !excluded(element, options));
    for (const element of targets) {
      if (watched.has(element)) throw new Error("This container already has a transition watcher.");
      settings(element, options);
    }
    let pending = new Set();
    const animations = new Set();
    let disconnected = false;

    /** Apply each container's update once per batch. @returns {void} */
    const flush = () => {
      const batch = pending;
      pending = new Set();
      for (const element of batch) {
        const record = watched.get(element);
        const next = record.next ?? options;
        record.next = null;
        animateGroup(element, record.layout, next);
        // Observers see the new contents only. Use swap() when the old contents need an exit.
        declared("in", element, next, animations);
      }
    };

    /**
     * Queue one container for animation. Ignore calls after disconnect.
     * @private
     * @param {Element} element Watched container.
     * @returns {void}
     */
    const request = (element) => {
      if (disconnected) return;
      if (!pending.size) queueMicrotask(flush);
      pending.add(element);
    };
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        // Looking up keyframes must not trigger a content transition on the document root.
        if (probe && (mutation.addedNodes[0] === probe || mutation.removedNodes[0] === probe)) continue;
        const node = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
        if (!node || excluded(node, options)) continue;
        for (const element of targets) if (element.contains(node)) request(element);
      }
    });
    const resize =
      typeof ResizeObserver === "function"
        ? new ResizeObserver((entries) => {
            for (const { target: element } of entries) {
              const record = watched.get(element);
              if (record && !active.has(element)) record.layout = measure(element, options);
            }
          })
        : null;
    for (const element of targets) {
      watched.set(element, { layout: measure(element, options), options, animations, request });
      observer.observe(element, {
        childList: true,
        characterData: true,
        subtree: options.children ?? false
      });
      resize?.observe(element);
    }
    return {
      /**
       * Stop watching, cancel active animations, and clear saved references.
       * Call before removing the containers. Repeated calls are safe.
       * @returns {void}
       */
      disconnect() {
        if (disconnected) return;
        disconnected = true;
        pending.clear();
        observer.disconnect();
        resize?.disconnect();
        for (const animation of animations) animation.cancel();
        animations.clear();
        for (const element of targets) watched.delete(element);
        targets.length = 0;
      }
    };
  };

  // ===== EXPORT =====
  byTransition.initialized = true;
})(typeof window !== "undefined" ? window : this);
