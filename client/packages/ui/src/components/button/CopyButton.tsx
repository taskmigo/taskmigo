"use client";

import { Check, Copy, LoaderCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useUiLabels } from "../../labels/UiLabels";
import { Button } from "./Button";

type CopyState = "idle" | "copying" | "copied" | "failed";

const icons = {
  idle: <Copy />,
  copying: <LoaderCircle className="animate-spin" />,
  copied: <Check className="text-x-success" />,
  failed: <X className="text-destructive" />,
};

/** Browsers offer the clipboard only on a secure origin; elsewhere people select the text. */
export function CopyButton({ text, label }: { text: string | (() => string); label: string }) {
  const [state, setState] = useState<CopyState>("idle");
  const messages = useUiLabels().copy;

  useEffect(() => {
    if (state !== "copied") {
      return;
    }
    const timer = setTimeout(() => setState("idle"), 2000);

    return () => clearTimeout(timer);
  }, [state]);

  if (!globalThis.isSecureContext) {
    return;
  }

  // The browser copies in the background, and refuses when the page is no longer in focus or the
  // user has blocked the clipboard. A failure stays visible until the next attempt.
  async function copy() {
    if (state === "copying") {
      return;
    }
    setState("copying");
    try {
      await navigator.clipboard.writeText(typeof text === "string" ? text : text());
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <span className="inline-flex shrink-0 items-center">
      <span
        role="status"
        className={"font-sans text-xs not-empty:me-1 " + (state === "failed" ? "text-destructive" : "")}
      >
        {state === "idle" ? "" : messages[state]}
      </span>
      <Button type="button" variant="ghost" size="sm" iconOnly aria-label={label} onClick={() => void copy()}>
        {icons[state]}
      </Button>
    </span>
  );
}
