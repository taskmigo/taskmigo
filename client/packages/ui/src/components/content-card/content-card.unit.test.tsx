// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ContentCard } from "./index";
import { Features } from "../../../../../test/tags";

test(
  "renders its children on a bordered surface and accepts extra classes",
  {
    tags: [Features.General, Features.UiKit],
    meta: { requirement: ["WORKSPACE-UI-0006"], testcase: ["WORKSPACE-TC-0063:8UyTR6T4"] },
  },
  () => {
    render(
      <ContentCard aria-label="Content" className="extra">
        Body
      </ContentCard>,
    );

    const card = screen.getByLabelText("Content");
    expect(card.textContent).toBe("Body");
    expect(card.className).toContain("border");
    expect(card.className).toContain("extra");
  },
);

test(
  "renders without extra classes",
  { tags: [Features.General, Features.UiKit], meta: { requirement: ["WORKSPACE-UI-0006"] } },
  () => {
    render(<ContentCard aria-label="Plain" />);

    expect(screen.getByLabelText("Plain").className).not.toContain("undefined");
  },
);
