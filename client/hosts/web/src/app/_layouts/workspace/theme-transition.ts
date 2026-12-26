let activeTransition: ViewTransition | undefined;
let revision = 0;

function applyWithoutFade(update: () => void) {
  // #637: The page may have its own color transitions (for example a hovered table row).
  // Finish newly created paint-color transitions in the fallback, not unrelated ongoing animations.
  if (typeof CSSTransition === "undefined" || typeof document.getAnimations !== "function") {
    update();

    return;
  }
  const previous = new Set(document.getAnimations());
  update();
  for (const animation of document.getAnimations()) {
    if (
      !previous.has(animation) &&
      animation instanceof CSSTransition &&
      /(?:^|-)color$|^(?:fill|stroke|box-shadow|text-shadow)$/.test(animation.transitionProperty)
    ) {
      animation.finish();
    }
  }
}

export function runThemeTransition(update: () => void, animate: boolean) {
  const current = ++revision;
  const root = document.documentElement;
  activeTransition?.skipTransition();
  activeTransition = undefined;
  delete root.dataset["themeTransition"];

  if (!animate) {
    update();

    return;
  }

  if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof document.startViewTransition !== "function") {
    applyWithoutFade(update);

    return;
  }

  // #637: Only theme snapshots use this fade. A skipped transition can still invoke its update callback.
  root.dataset["themeTransition"] = "";
  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(() => {
      if (current === revision) {
        update();
      }
    });
  } catch {
    delete root.dataset["themeTransition"];
    applyWithoutFade(update);

    return;
  }
  activeTransition = transition;

  function clear() {
    if (activeTransition === transition) {
      activeTransition = undefined;
      delete root.dataset["themeTransition"];
    }
  }

  // Skipping a transition can reject ready, without preventing its update callback.
  void transition.ready.catch(() => {});
  void transition.updateCallbackDone.catch(() => {});
  void transition.finished.then(clear, clear);
}
