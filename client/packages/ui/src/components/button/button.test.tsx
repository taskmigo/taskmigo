// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { expect, expectTypeOf, test } from "vitest";

import { Button, buttonVariants, linkButtonVariants, type ButtonSize } from "./index";

test("md is the default and the size API has exactly four values", () => {
  expectTypeOf<ButtonSize>().toEqualTypeOf<"xs" | "sm" | "md" | "lg">();

  render(
    <>
      <Button>Omitted</Button>
      <Button size="md">Medium</Button>
    </>,
  );

  const medium = screen.getByRole("button", { name: "Medium" }).className;
  expect(screen.getByRole("button", { name: "Omitted" }).className).toBe(medium);
  expect(buttonVariants()).toBe(buttonVariants({ size: "md" }));
  expect(linkButtonVariants()).toBe(linkButtonVariants("default", undefined, "md"));
});

test("icon-only and text controls share the four size levels", () => {
  const sizes = ["xs", "sm", "md", "lg"] as const;
  const heights = ["h-6", "h-8", "h-9", "h-11"];
  const squares = ["size-6", "size-8", "size-9", "size-11"];
  for (const [index, size] of sizes.entries()) {
    const text = buttonVariants({ size }).split(" ");
    const icon = buttonVariants({ size, iconOnly: true }).split(" ");
    expect(text).toContain(heights[index]);
    expect(icon).toContain(squares[index]);
    for (const classes of [text, icon]) {
      expect(classes).toContain("pointer-coarse:min-h-11");
      expect(classes).toContain("pointer-coarse:min-w-11");
    }
    expect(linkButtonVariants("default", undefined, size, true)).toBe(buttonVariants({ size, iconOnly: true }));
  }
});

test("destructive Button and link styles inherit Shadcn appearance", () => {
  render(<Button variant="destructive">Delete</Button>);

  const expected = [
    "bg-destructive/10",
    "text-destructive",
    "hover:bg-destructive/20",
    "dark:bg-destructive/20",
    "dark:hover:bg-destructive/30",
  ];

  for (const styles of [
    screen.getByRole("button", { name: "Delete" }).className,
    buttonVariants({ variant: "destructive" }),
    linkButtonVariants("destructive"),
  ]) {
    const classes = styles.split(" ");
    expect(classes).toEqual(expect.arrayContaining(expected));
    expect(classes).not.toContain("bg-destructive");
    expect(classes).not.toContain("text-destructive-foreground");
    expect(classes).toContain("focus-visible:ring-ring");
  }
});
