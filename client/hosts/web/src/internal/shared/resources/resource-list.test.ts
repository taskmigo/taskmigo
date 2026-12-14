import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ResourceListView, type ResourceDefinition } from "./ResourceList";

test("resource presentation follows the caller's contract rather than domain field names", () => {
  const definition: ResourceDefinition = {
    title: "Resources",
    description: "Example",
    endpoint: "examples",
    detailPath: (id) => "/examples/" + id,
    columns: [
      { key: "name", label: "Name" },
      { key: "customLink", label: "Link", presentation: "link" },
      { key: "status", label: "Status" },
      { key: "customBadge", label: "Badge", presentation: "badge" },
    ],
  };

  const markup = renderToStaticMarkup(
    createElement(ResourceListView, {
      definition,
      current: {
        value: {
          success: true,
          data: [
            { id: "one", name: "Plain name", customLink: "Open item", status: "Plain status", customBadge: "Flag" },
          ],
          meta: {},
        },
      },
      retry: () => {},
    }),
  );

  expect(markup).toContain('href="/examples/one">Open item</a>');
  expect(markup).not.toContain('href="/examples/one">Plain name</a>');
  expect(markup).toMatch(/data-slot="badge"[^>]*>Flag<\/span>/);
  expect(markup).not.toMatch(/data-slot="badge"[^>]*>Plain status<\/span>/);
});
