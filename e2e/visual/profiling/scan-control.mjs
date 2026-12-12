import { createElement, memo, useState } from "react";
import { createRoot } from "react-dom/client";

function work() {
  const end = performance.now() + 2;
  while (performance.now() < end) {
    // Keep the diagnostic controls above the clock resolution.
  }
}

function ChangingChild({ value }) {
  work();
  return createElement("span", null, "Changed: " + value);
}

function StableChild() {
  work();
  return createElement("span", null, "Stable");
}

const MemoChild = memo(function MemoChild() {
  work();
  return createElement("span", null, "Memo");
});

function ControlParent() {
  const [value, setValue] = useState(0);
  return createElement(
    "div",
    null,
    createElement("button", { onClick: () => setValue((current) => current + 1) }, "Update"),
    createElement(ChangingChild, { value }),
    createElement(StableChild),
    createElement(MemoChild),
  );
}

createRoot(document.getElementById("root")).render(createElement(ControlParent));
