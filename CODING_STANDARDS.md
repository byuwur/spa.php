<!--
  File: CODING_STANDARDS.md
  Desc: Defines the canonical engineering policy for repository contributions.
  Deps: None.
  Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
-->

# Coding standards

**Simple is complicated enough.**

The aim is maximum clarity and maintainability for the minimum justified complexity. Complexity is a budget to spend on solving the problem, not evidence of sophistication.

**Local simplicity is not enough if several simple components create competing system-level ownership or hidden state rules.**

## Authority and scope

This document is the canonical engineering policy. [CONTRIBUTING.md](CONTRIBUTING.md) describes the contribution workflow; [AGENTS.md](AGENTS.md) orients automated contributors. Neither duplicates nor overrides this policy.

Resolve conflicts in this order:

1. Explicit repository or project requirements, including the authorized task scope.
2. This document.
3. Established local conventions.
4. General language and ecosystem conventions.

Existing public contracts take precedence over aesthetic consistency. Record intentional local departures from this standard where contributors will find them. Do not silently “correct” them.

Current user instructions override older preferences. Memory and skills summarize guidance; the current task and repository documents remain authoritative. Carry forward durable rules with their explicit exceptions, rather than turning a one-time instruction into a permanent convention.

## 1. Engineering identity and simplicity

Prefer direct control flow, explicit behavior, guard clauses, operational transparency, and low integration and deployment cost. Use language-native conventions, plain data formats where appropriate, and abstractions small enough to understand in context. Owning a small piece of infrastructure is reasonable when it reduces total maintenance cost. Remove mechanisms whose justification has disappeared.

Simplicity means:

> **The minimum number of concepts necessary to correctly understand, modify, test, and operate the behavior.**

Fewer lines or files do not necessarily mean fewer concepts. More abstractions do not necessarily improve architecture. Productive verbosity makes decisions visible; readable duplication can preserve locality. A long, cohesive function or module may be easier to maintain than a chain of small functions that must always be read together.

Distinguish essential complexity imposed by the problem from accidental complexity introduced by the implementation. Evaluate the whole workflow, including failures and operation, rather than only the code being edited.

## 2. Make abstractions earn their existence

Preserve working logic wherever it already meets the requirement. When a behavior must change, make the smallest readable edit to the code responsible and leave unrelated control flow intact.

Prefer improvements in this order:

1. Delete unnecessary code.
2. Simplify existing code.
3. Clarify an invariant, contract, or name.
4. Reuse an existing appropriate implementation.
5. Extract a small helper.
6. Reorganize an existing module.
7. Add a new abstraction.
8. Add a dependency or architectural layer.

The further down this list a change goes, the stronger its justification must be. Explain the concrete problem and why a simpler option is insufficient. Do not build extension mechanisms for imagined requirements.

Prefer descriptive names and direct data access over terse wrappers that hide ordinary behavior. Reuse existing utilities, platform APIs, and framework helpers when they are already available and make the code clearer; keep standalone libraries independent of host frameworks unless a dependency is part of their documented contract.

Similar syntax does not establish shared responsibility. Duplication can be appropriate when behavior changes independently, belongs to different hosts, has meaningful differences, or costs less to maintain than a shared dependency. Extract common policy when duplicated decisions must remain consistent and a small shared implementation makes that responsibility clearer.

## 3. Give system decisions one owner

Each system-level decision needs one authoritative owner. This applies to navigation, persistence, cache policy, autosave, lifecycle transitions, cleanup, recovery, asynchronous coordination, synchronization, and configuration precedence.

Other components may request, observe, transform, display, or enhance behavior. They must not independently enforce a competing version of the same policy. Multiple handlers or entry points are acceptable when their responsibilities compose explicitly.

Before adding a mechanism, identify who already makes the decision, how callers reach that owner, and what happens if two paths act at once. A small local implementation is not simpler if it creates a second coordinator elsewhere.

## 4. Make state authority explicit

For meaningful shared or persistent state, make these answers discoverable in the implementation or a short contract:

- Who owns the state, and who may mutate it?
- Which representation is authoritative, including after partial failure?
- What makes a copy stale, and how is it invalidated or refreshed?
- When is a fallback used, and what takes precedence during recovery?
- Can callers observe an incomplete transition?

> A fallback without an explicit precedence rule is a second source of truth.

Calling something a “single source of truth” is insufficient unless its authority actually survives the relevant transitions. Do not assume that successful reads imply successful writes, or that a cached success means the underlying operation completed.

Keep related state changes coherent. Use transactions, atomic replacement, version checks, or simpler serialization when the actual failure or concurrency model requires them. Avoid machinery that protects against no supported scenario.

## 5. Define lifecycle and asynchronous behavior

Keep new implementations sequential, linear, and predictable. Prefer direct calls, guard clauses, and an execution order that can be read from top to bottom.

Avoid Promises, `.then()` chains, `new Promise()` wrappers, jQuery Deferreds, and similar coordination mechanisms when direct code or an existing callback is sufficient. Use asynchronous coordination only for a real asynchronous operation or an existing API contract. Reuse the API's returned value instead of wrapping it again. When a Promise-based API is required, prefer sequential `await` calls; introduce parallel work only when independent operations have a concrete reason to run together. Preserve existing public contracts.

Every continuing mechanism needs an owner, a creation point, a useful lifetime, and an end condition. Timers, handlers, registrations, caches, requests, pending writes, and temporary resources must be disposed of, canceled, superseded, invalidated, or deliberately ignored when no longer relevant.

Object scope and garbage collection do not establish application lifetime. A registry can keep obsolete work reachable; a completed request can update a view that no longer owns its result.

Make ordering and overlap policy explicit: whether work is serialized, merged, replaced, or allowed concurrently. Use the smallest adequate mechanism, such as a generation counter or an existing cancellation facility. Cancellation does not undo effects already issued; prevent stale completion from committing state where necessary.

## 6. Organize by responsibility

Give functions and modules a responsibility that can be described without listing unrelated tasks. Keep dependencies and side effects visible at the level where they are coordinated.

Do not impose arbitrary line limits. A parser, algorithm, workflow, or state machine may remain cohesive at substantial length. Split when parts have different owners, lifecycles, dependencies, trust boundaries, testing needs, or reasons to change. Name the conceptual boundary before creating a new file.

Keep helpers near their consumers until broader reuse is real. Avoid utility modules that collect unrelated behavior merely because it lacks another home. Combine fragments when separation adds navigation without clarifying responsibility.

## 7. Keep control flow and naming readable

Validate preconditions early. Prefer guard clauses, explicit branches, visible failure paths, and understandable state transitions. Use concise expressions when their meaning is immediate; expand them when they conceal mutation, ordering, or failure behavior.

Prefer simple `if` statements over ternary expressions. Reserve a ternary for a short, genuinely binary choice that reads more clearly inline. Avoid nested or chained ternaries.

When a choice may gain more cases, set a default and use a separate `if` for each mutually exclusive alternative. For example, a reusable modal can choose its title by action.

```js
let title = "View item";
if (action === "edit") title = "Edit item";
if (action === "delete") title = "Delete item";
```

Express each decision in the simplest terms that preserve the intended behavior. Choose names and data structures that make it clear why a branch runs. When several branches would have to interpret the same input, resolve its meaning once where you read it. For example, `const { toolbar = true } = options` makes the default visible and lets the rendering code say `if (toolbar)`.

Declare fixed entries and ordered steps explicitly when their names, values, or sequence matter to the reader. For example, list each SPA route with its public path and destination so someone can find or change one entry directly. A few repeated lines are worthwhile when they make the result clear. Use loops to process collections or apply the same operation to each item.

Use `UPPER_SNAKE_CASE` for named constants such as fixed limits, selectors, defaults, and lookup tables. In Go, prefix private package constants with an underscore to keep them unexported, as in `_ASSET_DIR_PATH`. Follow the language and surrounding code for other names. Choose names that communicate responsibility, ownership, state, or units where relevant.

Rename when a name misleads, hides an important distinction, or makes related contracts difficult to recognize. Preserve established public names unless the benefit justifies migration. Avoid mass cosmetic renaming and prefixes that add no useful information.

In authored JavaScript and TypeScript, use `const` by default and `let` for reassignment. Avoid `var`. Keep runtime values, mutable state, and functions in `camelCase` even when declared with `const`. For example, `POSITIONS.includes(position)` checks the selected value against a fixed list.

Prefer direct comparisons and native string methods for simple checks. List fixed choices in explicit string arrays. Avoid splitting whitespace-packed strings into sets. Build a lookup set once when membership checks justify it. Use a regular expression when simpler checks would obscure the pattern. Add a short comment above the expression or related group explaining what it matches and any important boundary cases. Leave bundled third-party code unchanged.

Keep a literal or simple expression at its point of use when it reads clearly there. Repeating a short literal twice is fine. Introduce a variable when its name explains the value, a computation should run once, or its uses need a shared source of truth.

Use native interpolation when inserting values into a string. Reserve formatting functions such as `sprintf()` for work the format actually does, such as zero-padding a number, setting decimal precision, or filling a translated format supplied at runtime. A value already in scope can go directly in the literal.

Use straight ASCII apostrophes (`'`, U+0027) and hyphen-minus (`-`, U+002D) for ordinary punctuation and control labels such as `A-`. Avoid lookalikes such as U+2019 and U+2212. Write a required nonbreaking space (U+00A0) as `&nbsp;` in HTML markup or `\u00A0` in JavaScript, TypeScript, and JSON strings. Use a regular space where wrapping is allowed. Preserve meaningful Unicode in translations, mathematical notation, and source data. When the exact character matters, use an escape or entity that the receiving format decodes to that character.

### Embedded HTML

Write each fixed HTML fragment as one string across as many lines as it needs. Avoid arrays of markup lines followed by `join` or `implode`. Use double quotes around HTML attribute values in every host language. Choose a string delimiter that lets those quotes appear directly when the language permits. Escape dynamic values for their destination before interpolating them.

Use `/* HTML */` only when the literal contains a complete HTML fragment. Close comments, attribute quotes, and paired tags within that string, in nesting order. Void elements such as `<img>` are complete on their own. Leave parser tokens such as `<!--`, lone opening or closing tags, split markup, and jQuery constructors such as ``$(`<div>`)`` unannotated. Never add a closing tag just to satisfy the highlighter.

- **JavaScript.** For complete markup, place `/* HTML */` immediately before the opening backtick and interpolate with `${...}`. If an inline script generates a script element, keep `const END_SCRIPT = "</" + "script>";` and interpolate `${END_SCRIPT}` in a plain template literal. Interpolate the entire script element directly into any surrounding annotated HTML, as in ``${`<script src="json.js">${END_SCRIPT}`}``. This keeps the script in place and gives the editor a complete HTML fragment.
- **PHP.** Place the annotation immediately before complete markup. For a partial heredoc, use a neutral delimiter such as `FRAGMENT` because `HTML` itself activates highlighting. Use single quotes for static markup, as in `/* HTML */ '<a href="/work">Mateus\'s work</a>'`. Inside a single-quoted PHP string, escape apostrophes that belong to the content. Use a double-quoted string or heredoc when inserting variables. For example, given the rendered `$metadata`, write `$head->loadHTML(/* HTML */ "<html><head>{$metadata}</head></html>");`. Use a local variable for a value that needs calculation or escaping. Skip `%s` wrappers and `strtr()` placeholder maps for direct interpolation.
- **Other languages.** Use the native multiline string syntax and apply the same completeness rule to the editor's HTML annotation.

## 8. Keep APIs small and contracts precise

Every public function, option, event, configuration setting, and supported format is a maintenance obligation. Expose what callers need, and make the internal boundary recognizable.

Define accepted inputs, defaults, return values, side effects, mutation, and failure behavior. Distinguish missing, empty, null, false, invalid input, and operation failure wherever callers need that distinction. Keep equivalent operations consistent; explain necessary differences.

Add options for real variation, not to avoid deciding who owns behavior. Boolean switches and fallback combinations can create a large implicit state machine behind a small signature. Prefer fewer supported combinations with clear contracts.

Evolve APIs deliberately. Preserve behavior during refactoring. A requested bug correction may change defective behavior, but identify any observable compatibility impact rather than treating it as incidental cleanup.

For namespace-based libraries, use a local reference to the established library function or object and assign public members directly, including its `VERSION` when exposed. Preserve the existing public type; do not invent namespaces for unrelated standalone helpers. Expose documented entry points and reusable operations that callers actually need. Helpers invoked by those entry points stay private unless a concrete public use requires them.

## 9. Make errors and recovery understandable

Choose failure semantics appropriate to the boundary: return a result or sentinel, throw or reject, terminate, or present an error. Do not silently alternate between incompatible forms. Document cases callers must distinguish.

Catch errors where the code can recover, add useful context, translate the contract, or report the failure to its owner. Do not convert failure into success-shaped data or empty results without a defined reason. Keep logs useful without exposing sensitive information or reporting the same failure repeatedly at every layer.

Retry only when the failure is plausibly transient and repeating the operation is safe. An ambiguous failure may follow a successful side effect. Non-idempotent operations need an explicit duplicate-prevention or reconciliation strategy before automatic retry.

## 10. Enforce real trust boundaries

Validate where data crosses a trust boundary, before granting it the capabilities of the receiving context. Keep parsing, validation, and output encoding distinct. There is no universal sanitizer: safe text in one context may be executable or structurally meaningful in another.

Use safe defaults, allowlists where appropriate, prepared operations, resolved-path containment, least capability, and established cryptographic facilities. Apply authentication and authorization at the boundary that performs the action; use session and request-forgery protections where the application model requires them.

Bound input size, decoded or expanded resources, processing time, and recursion where untrusted input can exhaust resources. Preserve enough error context to diagnose rejected input without exposing secrets or internal resources.

Distinguish a demonstrated vulnerability from a plausible risk and optional hardening. Choose controls for realistic exposure and consequences. Added security machinery must reduce an actual risk enough to justify its operational and maintenance cost.

## 11. Choose dependencies and compatibility deliberately

Assess a dependency by total benefit against conceptual, maintenance, update, security, deployment, compatibility, and build costs. A well-chosen dependency can be simpler than owned infrastructure. Do not reimplement complex, specialized, or security-sensitive behavior merely to avoid dependencies; do not add a large dependency for a small, stable operation that is clearer locally.

Reuse jQuery for DOM and event handling where it is already loaded. When Bootstrap is available, use its components for the interactions they support. Keep startup code independent of libraries loaded later. Standalone modules must work outside the SPA with only their documented dependencies.

Compatibility should protect real supported APIs, stored data, deployment environments, integrations, and formats. Document the supported scenario and the reason for non-obvious branches. Retire obsolete compatibility deliberately, with migration guidance when needed. Speculative compatibility is another mechanism to maintain.

For project CDN imports, use minified assets. Documentation and generated starter examples use `@latest` where supported. Actual integrations, companion imports, and CI checkouts use explicit versions drawn from the owning project's documented version authority or the agreed release plan, unless the user requests another policy. Preserve deliberately held pins and follow the [release reference rules](#22-versions-and-release-references) for coordinated upgrades.

## 12. Keep equivalent paths equivalent

Equivalent entry paths must satisfy the same contract: initial and later execution, direct and indirect calls, normal and recovery paths, primary and fallback storage, or corresponding frontend and backend behavior. Any intentional difference must be explicit.

Independent runtimes may remain independent. Do not introduce a package or shared architecture solely to eliminate copied text. For behavior that must match across modules or projects, use shared fixtures, parity checks, compatibility tables, or reproducible version pins as appropriate. Make the canonical owner of mirrored policy and the update path discoverable.

Test the actual entry points. A handwritten imitation of the implementation can pass while the real path diverges. When shared code changes, check integrations and copied initialization or configuration that a dependency update does not replace. Check relevant sibling implementations for parity by default, including those that ship independently.

For shared options in related components, keep equivalent names, defaults, validation, and dependency behavior aligned across the runtime API, form controls, configuration, generated exports, documentation, and tests wherever those paths exist. Dependent controls become unavailable without discarding their configured value. Keep component-specific and format-specific behavior local.

Expose every serializable public option in playground and showcase JSON editors, including optional settings and their explicit defaults. Preserve `false`, `0`, `""`, and `null`. Omit callbacks and other values JSON cannot represent.

## 13. Fix invariants and test actual risks

Before implementing a change, list the files you expect to edit and read each existing file in full at least once. Use that first pass to plan related edits and make them together. If another file becomes necessary, read it in full before editing it.

After editing, verify the expected behavior through functional checks, relevant test files, or both, including affected workflow paths. Commit or publish only after the applicable checks pass on the changes being delivered.

For a bug, identify the invariant that failed, reproduce the failure, check the nearest opposite or boundary case, and fix the owner of that invariant. Inspect adjacent transitions and equivalent entry paths before declaring the repair complete. Update the contract where clarification is needed.

Reuse an existing regression test when it demonstrates the failure before the fix and the expected behavior after it. Extend existing coverage or add a focused regression test when a meaningful case remains uncovered and automation is practical.

Choose tests for confidence, not count or coverage percentage. Prioritize public contracts, historical regressions, state transitions, lifecycle cleanup, trust boundaries, failure and recovery behavior, compatibility, and integration between owners.

Prefer the smallest suite that distinguishes correct behavior from plausible mistakes. Use focused unit tests for isolated rules and a few integration tests for wiring and real entry paths. Source checks can supplement execution; they do not establish runtime correctness. Avoid tests that merely restate the implementation.

Use the repository's actual validation tools and documented workflows. Run checks focused on the changed behavior and any project-required checks. Broaden testing when the impact or unresolved risks justify it. Report results and distinguish product failures from setup or network failures and material checks left unexecuted.

Start with the simplest setup that reproduces the failure. Before committing, test the implementation and run the affected test files and workflow commands from a clean checkout. Use the declared runner environment, tool versions and working directories. Verify that CI can fetch the pinned refs and install the locked dependencies. For steps that require credentials or publish externally, run the available dry runs and report what still needs a hosted run.

Keep browser setup reproducible and bounded. Reuse installed or cached tools, or a CI image whose browser and Playwright package versions match, instead of repeatedly installing operating-system packages. Distinguish test-contract defects, library regressions, and setup/network failures; increasing timeouts or weakening assertions does not resolve their cause. Local assets can validate an unpublished release, but report that substitution and verify remote publication separately.

## 14. Comment the decisions; document the contracts

New implementations must include key comments immediately above non-obvious logic. Explain intent, invariants, ownership, cleanup, trust boundaries, compatibility, ordering constraints, and important edge cases where the code alone does not explain them.

Avoid narrating obvious syntax, decorative verbosity, and comments that compensate for misleading names. A short explanation of why an unusual branch exists is more valuable than a paragraph describing each statement. Inaccurate comments are worse than absent ones. Keep wording plain and direct: `HTML element to measure.` is enough when no further detail is needed. Do not add generic filler or make simple behavior sound complicated.

Reserve new PHP file headers for public entry points with business rules or integration constraints that need explanation. Omit boilerplate from redirects, directory guards, templates, and routine handlers whose paths and imports explain their purpose. Preserve existing license and attribution notices.

Use single-line section headings at meaningful responsibility changes. Write `// ===== SECTION =====` in PHP, JavaScript and Go, `/* ===== SECTION ===== */` in CSS, and the equivalent native comment in other languages. Use uppercase, descriptive titles and align the order in sibling implementations. Keep `// === PHP ===` immediately after PHP bootstrap imports when application code follows. Use `//` for other single-line JavaScript comments. Retain necessary multiline file/license/documentation blocks and tool directives. The `/* HTML */` annotation is an explicit exception: place it directly before a complete literal as described in [Embedded HTML](#embedded-html).

Document every library function and method definition, including private helpers, and document longer functions and methods wherever they appear. Put the documentation immediately above the definition using JSDoc, PHPDoc, GoDoc, or the language's equivalent. For other short functions and ordinary inline callbacks, add explanation only where the behavior or contract needs it.

Describe purpose, parameters and defaults, return values, errors, and side effects as applicable. Include units, limits, ownership, and cleanup requirements when they matter. Use the language's type declarations where available and keep documentation for simple library functions short.

Code and documentation describe the same contract. Inspect both when changing behavior, including examples and configuration guidance. Do not preserve a polished explanation of behavior the implementation no longer provides.

Favor useful installation, API, lifecycle, limits, and integration information. Avoid repeating instructions already clear from the UI. Prefer concise CDN installation examples while retaining accurate local/offline requirements and optional dependency warnings.

## 15. Measure performance; bound resource use

Prioritize correctness, then clarity, then measurement, then optimization. Take obvious improvements when they preserve clarity, but justify complex caching, concurrency, or specialized representations with observed costs or a concrete capacity requirement.

Resource bounds are part of correctness when input can exhaust memory, storage, connections, or processing time. A small encoded input can expand into a large workload. Evaluate the resource actually consumed, not only the convenient size available at the boundary.

Keep the first useful draw immediate. Initial appearance motion is opt-in and separate from interaction animations. Prefer short CSS transitions on opacity, transforms, and a few background surfaces. Add JavaScript to coordinate transitions only when measurements show a meaningful benefit.

Avoid `transition: all` and document-wide font-size or layout animation. Scope transitions to the affected components by default. SPA.js and SPA.php may share a short, explicit `transition-property` list on `*`. Keep responsive resizing immediate. Limit transitions on width, height, margin, and padding to components that intentionally animate those properties.

When revealing editor syntax requires movement, limit it to the active block. When motion is configurable, an explicit enable/disable choice takes precedence over the system motion preference. Preserve the project's documented default. Avoid building hidden controls, animating every node, or introducing an animation framework for a few simple effects.

## 16. Refactor to reduce concepts

A refactor succeeds when ownership, contracts, state, or testability become easier to understand without unintended behavior changes. It may add lines, split or combine modules, or delete an abstraction. Explain the reduction in conceptual burden rather than appealing to architectural fashion.

Separate unrelated refactoring and broad formatting from behavior changes. Keep a necessary refactor close enough to its motivating change that reviewers can understand the connection. Preserve public behavior unless a change is authorized and its compatibility consequences are addressed.

## 17. Review the final implementation

After the last edit, format each authored file you created or changed. Use VS Code's **Format Document** (`Shift+Alt+F`) or an equivalent command with the same formatter and settings for that file type. Leave unrelated files untouched. Review the formatted diff and run the relevant checks before handing off or committing the change.

Before considering a change complete, read the resulting behavior and diff together:

- Is there one owner for the decision, with a defined lifetime and invariant?
- Do equivalent entry paths and adjacent state transitions still agree?
- Did a fallback, cache, or helper introduce another source of truth?
- Did each abstraction and dependency earn its cost?
- Are public behavior, documentation, and meaningful validation aligned?
- Are library and longer functions documented, with key comments above non-obvious implementation details?
- Is the control flow sequential and direct, with any asynchronous coordination justified?
- Can anything added now be deleted or simplified without losing the result?

Review integration as well as the edited functions. State validation limits honestly.

## 18. Commit standard

Use:

```text
[Type] [Area] Concrete behavior change
```

Use a specific area and a subject that remains useful years later. Use brackets for the type and area; do not separate them from the subject with a colon. The primary types are:

| Type     | Use                                                            |
| -------- | -------------------------------------------------------------- |
| Feature  | Add supported behavior.                                        |
| Fix      | Correct defective behavior.                                    |
| Refactor | Improve structure while preserving behavior.                   |
| Security | Correct or strengthen a concrete security boundary.            |
| Test     | Change validation without changing production behavior.        |
| Docs     | Change documentation.                                          |
| Update   | Maintain dependencies, tooling, or other existing support.     |
| Breaking | Intentionally change a supported public contract incompatibly. |

Reserve `Hotfix` for an urgent regression in released behavior, not routine fixes, cleanup, or formatting. `DX` is optional when developer experience is the primary outcome and the main types describe it poorly.

For example:

```text
[Fix] [Storage] Preserve the last valid document when replacement fails
[Refactor] [Navigation] Centralize transition ownership
[Docs] [Configuration] Explain fallback precedence
```

Commit one conceptual outcome, including its implementation, tests, and documentation. File count does not determine scope. Separate broad formatting and unrelated maintenance. For dependency or mirrored-code updates, identify the relevant consumer benefit or compatibility effect.

Commits require explicit authorization for the current task; pushing requires separate authorization. Stage only the authorized files and hunks. Build an understandable progression of reviewable changes that work at each boundary, including for an initial release. Separate implementation, demos, dependency updates, and release metadata when they are distinct outcomes; keep directly required tests and documentation with their behavior change. Use “Upgrade” in version subjects, and put the version upgrade last in the requested progression.

Avoid subjects that say only “Update,” “Tweaks,” “Changes,” “Final,” “Fix stuff,” or “Format.” No additional commit tooling or ceremony is required.

Use only the subject line by default. Add at most one short body line, separated by a blank line, only when essential context cannot fit in the subject. Do not add routine change summaries, file lists, test or validation logs, checklists, or generated commentary. Put detailed explanations and validation in the PR description or relevant documentation.

## 19. AI-assisted implementation

Human and automated contributions have the same accountability. Generated code must fit the existing architecture and carry evidence for its behavior.

Before changing significant behavior, inspect the implementation and relevant utilities, identify the owner and invariants, and understand existing contracts. Modify or delete existing mechanisms before replacing them. Preserve established public behavior unless its change is explicitly authorized.

Avoid speculative generalization, casual dependencies, and generated layers whose purpose cannot be explained concretely. Add meaningful tests and documentation where needed, run the existing validation workflow, and review the final diff for integration errors and removable complexity. Report what was verified and what remains uncertain.

> **Do not make the code look more sophisticated than the problem requires.**

> **Before adding something, check whether deleting or simplifying something solves the same problem.**

> **Do not introduce an abstraction merely because several lines look similar; determine whether they represent the same responsibility.**

> **A locally simple implementation is not acceptable if it creates competing system-level ownership.**

## 20. Complexity decision test

1. What concrete problem requires this mechanism?
2. Can deletion, simplification, or appropriate reuse solve it first?
3. Who owns the decision and state, and when does their authority end?
4. Does this reduce the concepts needed across the whole system, or merely move complexity out of sight?
5. Can another maintainer explain, test, change, and operate the result without reconstructing hidden rules?

## 21. Practical language and interface conventions

Apply language and interface conventions where they fit the project. Rules for a named project family or runtime apply within that scope. Preserve language-native conventions and documented project differences.

### JavaScript layout

For shared browser scripts, reuse the host's namespace and return early if its `initialized` flag is set. Apply defaults with `??=` so explicit values such as `false` and `0` survive. Set `initialized = true` only after exposing the public API. Repeated `init()` calls must handle newly mounted content without duplicating controls or event handlers.

Keep the established wrapper and section formatting. Within the guard, group the public version, shared and library-specific constants, controls and helpers, parsing, rendering, instance lifecycle, and public API in that order where dependencies allow. When a JavaScript library exposes its version, assign it directly to the public API with a `// YYYY-MM-DD` date beside it. Keep common controls and helpers in a comparable location across related libraries. Modules and other languages retain their native initialization and export mechanisms.

For source-based editors, the original document format remains authoritative, whether Markdown or another structured format. Preserve exact source, line endings, selection, undo/redo, IME ownership, and unaffected content during editing and mode changes. An HTML editing surface must not silently replace a different canonical source format. Editing work should affect the current caret/block, including empty lines, rather than a stale hovered block.

### CSS and layout

Use unprefixed CSS unless a supported browser requires a vendor prefix.

Use `rem` for authored interface lengths, including embedded styles, breakpoints and the landing and configurator UI. Follow the same unit conventions and exceptions in documentation, examples and technical discussions.

Keep an explicit design base on `html` or `:root` in pixels, typically `font-size: 16px`. Pages that inherit the browser default can omit this declaration. A 1px hairline is `0.0625rem` at the 16px reference size. Use `em` inside .view and .edit controls. Set the toolbar's base font size independently in `rem` so resizing the document leaves the controls usable. Keep content typography proportional to the viewer's text-size setting. Use absolute `px` for stream.HTML overlay and resource styles and their user-editable size parameters. Retain percentages, viewport units, grid fractions and unitless line heights and ratios where the layout depends on them. Preserve print dimensions, intrinsic artwork and coordinates measured by browser or canvas APIs.

Prefer powers of two such as 8, 16 and 32, followed by other even integers such as 12, 20 and 24. Keep a deliberate integer when rounding would materially change a layout or breakpoint. Round decimals within 0.1 of an integer to that integer. Prefer quarter steps (0.25, 0.5, 0.75), then eighths (including 0.125, 0.625 and 0.875) where the finer step matters. Write the leading zero. Preserve hairlines, responsive breakpoint boundaries and the units of settings supplied by users.

Write fixed CSS values directly. Reserve `calc()` for expressions that depend on variables or combine different units. Expose reusable base sizes as CSS custom properties and let size variants set unitless multipliers. For example, a large control using `var(--scale-lg)` at `1.15` stays 15% larger when the host changes its base size.

Use shorthand HEX and alpha HEX for authored UI colors. Choose a nearby shorthand color when contrast, distinct states and the intended palette survive the change. Keep the full value when a format or external color contract requires it, including native color inputs. Preserve user-supplied colors. For `color-mix()`, prefer multiples of 5% or simple fractions such as 12.5%, 25%, 33%, 50%, 66%, and 75%.

Use spacing, borders and background contrast to separate surfaces. Avoid decorative shadows. Reserve shadows for functional needs such as a visible focus ring or a fallback for text strokes.

Keep containers and controls consistent across related components: comparable spacing, size options, and alternative toolbar positions. Special content rules need a concrete reason; flowing documents can require different spacing from framed data/code panels. Tables may overflow horizontally; filters and copy-cell controls must preserve stable cell spacing and readable labels.

### Controls, accessibility, and motion

Favor a compact, organized default view with controls that are easy to operate and customization that meets user or host needs. Style equivalent controls consistently. Preserve native semantics, accessible names, keyboard operation, visible focus, and understandable feedback for actions and state changes. Small two- or three-choice settings can use accessible segmented controls.

Match single-line form controls, including third-party selects and pickers, to the height of a standard input at the same text size. Let multiline fields and wrapped selections grow. Make the whole visible surface of a single-action control interactive. For example, both the swatch and the displayed color value should open the picker.

In SPA.js and SPA.php, default field labels to `0.75rem` with a `0.25rem` gap above the field. Support `.form-label-sm` and `.form-label-lg` consistently across Bootstrap, Shards and Material. Apply the selected size to Material labels when they float.

In `.view` projects, make supported controls hideable through options.

In configurable playgrounds, group parameters as preview appearance, component controls, rendering, then extras where applicable. Make dependencies explicit: header controls depend on the header, panel status depends on its panel, and entry animation depends on animations. Preserve intentional differences when a component has no such container or header.

For embeddable content components, keep the outer background independent from inner content surfaces. Theme-based control/button and content-panel backgrounds must remain readable when the document is transparent or customized; attribution itself has no background. Explicit appearance options should work independently of whether their controls are shown.

Make hover, focus, pressed, active, and expanded states visually distinct. Preserve each link's text color on hover and use an underline, border, or similar cue. Keep feedback subtle and immediate. Entry effects for secondary lists must leave the page title and useful initial content visible immediately. Verify entering and leaving states, including after editor line breaks and reparsing.

### Themes and localization

Use CSS custom properties for shared theme values. Define the project's raw colors on `:root` and derive framework and component variables from them. Choose foreground colors for the actual background, including on solid controls and text selections. Provide a readable fallback when using `contrast-color()`.

Use `currentColor` for icons, disclosure arrows and similar indicators so they follow the surrounding text in every state. Override third-party colors through shared theme variables. Reserve accent colors for deliberate emphasis.

Keep structural styles before palette overrides. Core palettes belong at the end of the main stylesheet; expanded palettes belong in an optional theme stylesheet. When a feature needs an unavailable companion or a known extra palette is selected without its stylesheet, issue an actionable warning with the appropriate import or documentation link and retain the documented fallback. Avoid warning about unused optional features or valid custom palettes. Preserve built-in Light/Dark behavior, custom theme names, and instance isolation.

Localize controls, accessible labels, dialogs, and necessary messages within the component that owns them. Keep translated showcase content in the demo/playground. Use descriptive language data/access names rather than opaque shorthand helpers. Switching the interface language must preserve user-authored content.

### Playgrounds, imports, and examples

Start playgrounds and catalogs with a short title followed immediately by the working demo or resource list. Put longer explanations after it. Give independent showcase sections room to stand alone. When each demo should fill the viewport, prefer `min-height: 100dvh` so taller content can grow.

Maintain the SPA.js and SPA.php UI kits as working references for reusable components, their variants and meaningful states. Keep examples interactive and update the displayed and copied markup to match the selected options.

Keep analytics and privacy controls in the host page. The shared SPA privacy component supplies presentation and choices. Each participating site supplies its own notice links, localized copy and collection behavior. Keep SPA distributions, distributed .view and .edit libraries, and stream.HTML overlay or resource output free of measurement. The hosted viewer playground pages and the stream.HTML catalog and configurators may count visits and allowlisted actions. Use stable resource IDs and the country supplied by the host when available. Reject retains basic visits only. Browser Google Analytics loads after Accept. Show the notice until dismissed on ordinary pages and open the controls on every privacy or cookie notice load. Keep fixed controls clear of the footer and accessibility controls in both themes.

Keep standalone tools and resources isolated from their host pages. Easy tools must use vanilla JavaScript and work without their playground imports. Stream resources retain the shared and renderer-only imports they actually need, such as GSAP, MorphSVG, Font Awesome, or font helpers, while working without configurator-only dependencies. Playgrounds, landing pages, and configurators may use external libraries and should reuse their imported behavior. Declare shared, renderer-only, and editor-only dependencies separately, and verify each standalone runtime with only its required imports.

Prefer one cohesive embedded `<style>` block and one cohesive embedded executable `<script>` block per file wherever practical. Put stylesheet `<link href>` imports and external `<script src defer>` imports in the head or at the top of the body, according to the page or fragment contract, with stylesheets before scripts and dependency order preserved. Put inline styles at the bottom of the body and inline page JavaScript last; `defer` does not delay inline classic scripts. Apply the same order within SPA fragments.

Preserve real loading and ownership boundaries: startup loaders or configuration that must run early, explicit async/module contracts, error-page history recovery, inert data/templates, and generated or streamed documents. Keep Stream resource imports grouped in the body. Easy playgrounds load tool CSS/JS first, followed by the SPA loader and its setup script in the head, then page markup, one inline style block, and page JavaScript at the end. External libraries and shared source files retain their own ownership.

For source demonstrations, use an explicit `samples` object with one single-line entry per sample, normally `{ name, source }`; retain format-specific fields such as a second comparison source or options when needed. Store source as strings with escaped newlines. Use a narrow formatter directive when needed to retain this data layout. Keep samples safe inside HTML scripts, and never execute displayed source. Include meaningful demos alongside new supported languages or formats.

In HTML entry points, keep imports compact: stylesheets before scripts, with dependency and cascade order preserved within each group. Retain deliberate `defer`, script timing, and local/offline contracts. When a code viewer is already available, reuse it for starter displays with unnecessary controls and background disabled; preserve readable syntax colors in all supported site themes. Displayed, copied, and downloaded examples must agree.

Published landing pages need valid static titles, descriptions, canonical URLs, and social-preview metadata in the HTML head; a working JavaScript playground does not prove that a crawler can read them. When preview images are part of the requested work, update the relevant project preview and any explicitly maintained website or portfolio copy together.

## 22. Versions and release references

Keep one documented version authority in the owning source or project metadata. When an upgrade is requested, update that authority and its date comment where applicable; standalone JavaScript libraries that expose `VERSION` use that source value. Check every applicable reference: runtime attribution, versioned imports, companion integrations, documentation, examples, CI refs, and test expectations. Preserve deliberate `@latest` examples and explicitly held dependency pins. Do not change other libraries' versions unless they are part of the requested scope.

Publish a package only after the required checks and build pass both on the release tag and in the release branch's push workflow for the same commit. When the branch and tag are pushed together, wait for the branch result. A missing result, an unsuccessful run, or an unverifiable result must block publication. Apply the same checks to manual retries and verify that the published GitHub release belongs to the tagged commit before retrying npm.

During coordinated release preparation, use sibling source files for local development and validation when available. Before committing a consumer, verify that its pinned Git refs and package versions resolve from a clean checkout. Keep the last compatible published version until its replacement is available. Check the import paths against the release layout.

Use “Upgrade” in release descriptions. Honor an explicit request to leave the version unchanged. A required companion must be available before its consumer is published or deployed. Report pending publication and distinguish validation with local sibling files from verification of published imports.
