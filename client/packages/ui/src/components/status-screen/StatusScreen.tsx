import type { AnimationEvent, ReactNode, Ref } from "react";

/** Resolves once the screen has been on display for its minimum time, at once when it already has. A shorter show flickers. */
export async function statusScreenHeld(screen: HTMLElement) {
  const hold = screen
    .getAnimations()
    .find((animation) => animation instanceof CSSAnimation && animation.animationName === "status-screen-hold");

  try {
    await hold?.finished;
  } catch {
    // The browser dropped the animation, for example because the screen is hidden.
  }
}

/**
 * Covers the window with a soft color glow and one status line in the middle. The owner blurs the page behind it and
 * makes that page inert.
 */
export function StatusScreen({
  ref,
  status,
  tone = "progress",
  leaving = false,
  onLeft,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  status: string;
  /** Progress shimmers and is announced politely. A failure stands still and is announced at once. */
  tone?: "progress" | "failure";
  /** Fades the screen out and lets the page behind it be used. */
  leaving?: boolean;
  /** Called when the screen has faded out and can be removed. */
  onLeft?: () => void;
  /** Actions below the status line. */
  children?: ReactNode;
}) {
  function finish(event: AnimationEvent) {
    if (leaving && event.target === event.currentTarget) {
      onLeft?.();
    }
  }

  return (
    <div
      ref={ref}
      data-slot="status-screen"
      aria-hidden={leaving}
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-background/50 p-6 text-center${leaving ? " pointer-events-none animate-out fade-out fill-mode-forwards duration-180 ease-out" : " status-screen"}`}
      onAnimationEnd={finish}
    >
      <div aria-hidden="true" className="status-screen-glow" />
      <div className="relative flex flex-col items-center gap-5">
        <p
          role={tone === "failure" ? "alert" : "status"}
          className={`text-[clamp(1.25rem,calc(2.1vw+0.625rem),2.125rem)] leading-tight font-semibold tracking-tight text-balance ${
            // The shimmer needs relative colors. Without them its text would be invisible.
            tone === "failure"
              ? "text-foreground"
              : "text-foreground supports-[color:oklch(from_white_l_c_h)]:shimmer dark:text-muted-foreground"
          }`}
        >
          {status}
        </p>
        {children && <div className="flex flex-wrap items-center justify-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
