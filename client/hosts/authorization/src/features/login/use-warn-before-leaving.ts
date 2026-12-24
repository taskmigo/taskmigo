import { useEffect, type RefObject } from "react";

/**
 * Lets the browser ask before the page closes while the form holds an entry. Sending the form, or following a link
 * inside it, leaves on purpose.
 */
export function useWarnBeforeLeaving(form: RefObject<HTMLFormElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = form.current;

    if (!enabled || !element) {
      return;
    }
    let leaving = false;

    const leave = () => {
      leaving = true;
    };

    // The page can stay or come back from the browser's cache, so the next entry is guarded again.
    const stay = () => {
      leaving = false;
    };

    const click = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]")) {
        leave();
      }
    };

    const unload = (event: BeforeUnloadEvent) => {
      const entered = [...element.querySelectorAll<HTMLInputElement>("input:not([type=hidden])")].some(
        (input) => input.value !== "",
      );

      if (entered && !leaving) {
        event.preventDefault();
      }
    };

    element.addEventListener("submit", leave);
    element.addEventListener("click", click);
    element.addEventListener("input", stay);
    window.addEventListener("beforeunload", unload);

    return () => {
      element.removeEventListener("submit", leave);
      element.removeEventListener("click", click);
      element.removeEventListener("input", stay);
      window.removeEventListener("beforeunload", unload);
    };
  }, [form, enabled]);
}
