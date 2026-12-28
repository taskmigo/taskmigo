import { expect, test } from "#/sdk";
import type { Request } from "@playwright/test";

test.describe("Advanced search", () => {
  test(
    "completes and validates registered fields without changing results until Apply",
    {
      // #594: Registering any field changes the search schema, which closes the open suggestions of this scenario.
      lock: "-exclusive-",
      annotation: [
        { type: "requirement", description: "TICKET-UI-0001" },
        { type: "requirement", description: "QUERY-FR-0001" },
        { type: "requirement", description: "QUERY-SORT-FR-0001" },
        { type: "requirement", description: "QUERY-AC-0001" },
        { type: "issue", description: "taskmigo/taskmigo#588" },
        { type: "testcase", description: "TKT-335:0HCmcpzy" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "search_" + crypto.randomUUID().replaceAll("-", "");
      const fieldKey = key + "_score";
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      await test.step("Given permitted Tickets with a shared numeric Field that is now archived", async () => {
        await taskmigo.signIn();
        const registered = await api.request.post(fieldsUrl, {
          headers,
          data: { key: fieldKey, labels: { en: "Search estimate" }, dataType: "NUMBER" },
        });
        expect(registered.status()).toBe(201);
        const field = (await registered.json()).data;
        const createdType = await api.request.post(typesUrl, {
          headers,
          data: { key, name: key, fields: [{ fieldId: field.id, required: false }] },
        });
        expect(createdType.status()).toBe(201);
        const type = (await createdType.json()).data;

        for (const item of [
          { title: key + " high", status: "Open", customFields: { [fieldKey]: 5 } },
          { title: key + " low", status: "Open", customFields: { [fieldKey]: 0 } },
          { title: key + " missing", status: "Open", customFields: {} },
          { title: key + " closed", status: "Closed", customFields: { [fieldKey]: 9 } },
        ]) {
          const created = await api.request.post(ticketsUrl, {
            headers,
            data: { ...item, ticketTypeId: type.id, expectedTemplateVersionId: type.currentTemplate.id },
          });
          expect(created.status()).toBe(201);
        }
        const archived = await api.request.patch(fieldsUrl + "/" + field.id, {
          headers,
          data: { status: "ARCHIVED" },
        });
        expect(archived.status()).toBe(200);
        await page.goto("/work/tickets");
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Search by title").fill(key);
        await page.getByLabel("Filter status").fill("Open");
        await page.getByRole("button", { name: "Apply filters" }).click();
        await expect(page.getByText("Showing 1–3 of 3 tickets")).toBeVisible();
      });

      const editor = page.getByLabel("Filter expression", { exact: true });
      const apply = page.getByRole("button", { name: "Apply filters" });

      await test.step("When the user completes a field and supplies an incompatible value", async () => {
        await page.getByRole("button", { name: "Filter (2)", exact: true }).click();
        await page.getByRole("tab", { name: "Expression", exact: true }).click();
        await editor.fill("object." + fieldKey.slice(0, -2));
        await page.getByRole("option", { name: new RegExp("object\\." + fieldKey + "\\s*NUMBER") }).click();
        await expect(editor).toHaveJSProperty("innerText", "object." + fieldKey);
        await expect(page.getByRole("option", { name: />=\s*NUMBER/ })).toBeVisible();
        await page.getByRole("option", { name: />=\s*NUMBER/ }).click();
        await expect(editor).toHaveJSProperty("innerText", "object." + fieldKey + " >= ");
        await editor.fill("object." + fieldKey + ' >= "five"');
      });

      await test.step("Then server diagnostics disable Apply and the existing authorized results remain", async () => {
        await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
        await expect(editor.locator(".cm-lintRange-error")).toBeVisible();
        await expect(apply).toBeDisabled();
        await expect(page.getByText("Showing 1–3 of 3 tickets")).toBeVisible();
      });

      const expression = `contains(object.title, "${key}") && object.status == "Open" && (object.${fieldKey} >= 2 || object.${fieldKey} == null)`;
      await test.step("When the user corrects the expression", async () => {
        await editor.fill("object.unknownField == 1");
        await editor.fill(expression);
        await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
        if (await page.getByRole("listbox").isVisible()) {
          await editor.press("Escape");
        }
      });

      await test.step("Then caret movement and warm completion stay local while the exact draft remains valid", async () => {
        const remoteCalls: string[] = [];

        function recordLanguageRequest(request: Request) {
          const { pathname } = new URL(request.url());
          if (pathname.startsWith("/api/bff/v0/language/")) {
            remoteCalls.push(pathname);
          }
        }

        page.on("request", recordLanguageRequest);
        try {
          const prefix = "contains(object.ti";
          await editor.press("Control+Home");
          for (const _character of prefix) {
            await editor.press("ArrowRight");
          }
          await expect
            .poll(() =>
              editor.evaluate((element) => {
                const selection = element.ownerDocument.getSelection();
                if (!selection?.anchorNode || !element.contains(selection.anchorNode)) {
                  return "";
                }
                const range = element.ownerDocument.createRange();
                range.selectNodeContents(element);
                range.setEnd(selection.anchorNode, selection.anchorOffset);
                return range.toString();
              }),
            )
            .toBe(prefix);
          await editor.press("Control+Space");
          await expect(page.getByRole("option", { name: /object\.title\s*STRING/ })).toBeVisible();
          await editor.press("Escape");
          await expect(apply).toBeEnabled();
          expect(remoteCalls).toEqual([]);
        } finally {
          page.off("request", recordLanguageRequest);
        }
      });

      await test.step("When the user applies the current expression and selects prioritized sorting", async () => {
        await expect(page.getByRole("region", { name: "Logical tree" }).getByText("OR", { exact: true })).toBeVisible();
        await expect(apply).toBeEnabled();
        await apply.click();
        await expect(page.getByText("Showing 1–2 of 2 tickets")).toBeVisible();
        await page.getByRole("button", { name: "Sort", exact: true }).click();
        await page.getByLabel("Sort field 1").click();
        await page.getByRole("option", { name: fieldKey + " · NUMBER", exact: true }).click();
        // #588: A closing popup stays mounted, so the next option locator could bind to it and never become clickable.
        await expect(page.getByRole("listbox")).toBeHidden();
        await expect(page.getByRole("button", { name: "Sort direction 1: Descending", exact: true })).toBeVisible();
        await page.getByRole("button", { name: "Add sort", exact: true }).click();
        await expect(page.getByLabel("Sort field 2")).toBeVisible();
        await page.getByLabel("Sort field 2").click();
        await page.getByRole("option", { name: "title · STRING", exact: true }).click();
        const [response] = await Promise.all([
          page.waitForResponse((result) => {
            const url = new URL(result.url());
            return (
              result.request().method() === "GET" &&
              url.pathname === "/api/bff/v0/tickets" &&
              url.searchParams.get("filterBy") === expression
            );
          }),
          page.getByRole("button", { name: "Apply sorting" }).click(),
        ]);
        expect(response.status()).toBe(200);
        const query = new URL(response.url()).searchParams;
        expect(query.get("quickFilterBy")).toBeNull();
        expect(query.getAll("sortBy")).toEqual(["-" + fieldKey, "title"]);
        const results = (await response.json()).data;
        expect(results.map((item: { title: string }) => item.title)).toEqual([key + " high", key + " missing"]);
      });

      await test.step("Then only the applied expression participates and the user can cancel another draft", async () => {
        await expect(page.getByText("Showing 1–2 of 2 tickets")).toBeVisible();
        await page.getByRole("button", { name: "Filter (1)", exact: true }).click();
        await page.getByRole("tab", { name: "Basic", exact: true }).click();
        await expect(page.getByLabel("Search by title")).toHaveValue(key);
        await expect(page.getByLabel("Filter status")).toHaveValue("Open");
        await page.getByRole("tab", { name: "Expression", exact: true }).click();
        await expect(editor).toHaveJSProperty("innerText", expression);
        await editor.fill("false");
        await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
        await expect(page.getByText("Showing 1–2 of 2 tickets")).toBeVisible();
      });

      await test.step("When the user applies a match-none expression and clearing it encounters a network failure", async () => {
        await page.getByRole("button", { name: "Filter (1)", exact: true }).click();
        await editor.fill("false");
        await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
        await apply.click();
        await expect(page.getByText("No tickets found", { exact: true })).toBeVisible();

        const clearRequest = (url: URL) => url.pathname === "/api/bff/v0/tickets" && !url.searchParams.has("filterBy");

        await page.context().route(clearRequest, (route) => route.abort(), { times: 1 });
        try {
          await page.getByRole("button", { name: "Clear filters", exact: true }).click();
          await expect(page.getByText("Unable to clear filters", { exact: true })).toBeVisible();
        } finally {
          await page.context().unroute(clearRequest);
        }
      });

      await test.step("Then the last applied filters and empty results remain until clearing succeeds", async () => {
        await expect(page.getByRole("button", { name: "Filter (1)", exact: true })).toBeVisible();
        await expect(page.getByText("No tickets found", { exact: true })).toBeVisible();
        await page.getByRole("button", { name: "Clear filters", exact: true }).click();
        await expect(page.getByRole("button", { name: "Filter", exact: true })).toBeVisible();
        await expect(page.getByText("Unable to clear filters", { exact: true })).toHaveCount(0);
        await expect(page.getByRole("link", { name: key + " high", exact: true })).toBeVisible();
      });
    },
  );
});
