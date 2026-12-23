/**
 * TEMPORARY workaround for Firefox 127 and 128. Import it before any Base UI code.
 *
 * Problem: Base UI toggles checkboxes, switches and radios by dispatching `new PointerEvent("click")` on a hidden
 * input. Firefox 128 and older ignore that event, so the controls do not respond. They do act on
 * `new MouseEvent("click")`, so this file makes `new PointerEvent("click")` return a `MouseEvent`. It changes nothing
 * in browsers without the problem.
 *
 * Tested with Base UI 1.9.0 and 1.10.0: Firefox 127 and 128 have the problem, Firefox 131 and 159 do not.
 *
 * Remove it when one of these is true:
 * - The lowest Firefox version in `client/.browserslistrc` is above 128.
 * - Base UI no longer dispatches `new PointerEvent("click")` (`dispatchClickWithModifiers` in its source).
 *
 * How to remove it:
 * 1. Delete this file and its `./firefox-128-click-workaround` export in `client/packages/ui/package.json`.
 * 2. Delete its imports: search the repository for `firefox-128-click-workaround`.
 * 3. Delete its entry in `docs/engineering/client/native-typescript.md`.
 * 4. Run the component tests on the minimum Firefox. They fail if the workaround is still needed.
 *
 * @see https://github.com/mui/base-ui/blob/master/packages/react/src/utils/dispatchClickWithModifiers.ts
 * @see https://dom.spec.whatwg.org/#concept-event-dispatch
 */
if (!constructedPointerClickActivates()) {
  globalThis.PointerEvent = new Proxy(PointerEvent, {
    construct: (target, parameters: ConstructorParameters<typeof PointerEvent>, newTarget) =>
      parameters[0] === "click"
        ? new MouseEvent(...parameters)
        : (Reflect.construct(target, parameters, newTarget) as PointerEvent),
  });
}

function constructedPointerClickActivates() {
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.dispatchEvent(new PointerEvent("click"));

  return checkbox.checked;
}
