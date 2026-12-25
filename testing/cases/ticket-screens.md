# Ticket screens

Requirements: [ticket-screens.md](../../docs/product/ticket-screens.md).

## Ticket list

- [x] The list tells populated, empty and failed apart, in both themes and on small screens. (TICKET-UI-0001; visual; medium)
  - `screens.spec.ts › Ticket list, empty and error states`
- [x] Basic and Expression do not mix, and Apply needs a valid expression. (TICKET-UI-0001; e2e; high)
  - `advanced-search.spec.ts › completes and validates registered fields without changing results until Apply`
  - `ticket-search-model.test.ts › uses the exact expression without hidden Basic criteria`
- [x] A search that the server refuses keeps the applied results and the draft. (TICKET-UI-0001; component; high)
  - `data-table.toolbar.browser.test.tsx › a rejected confirmation keeps the applied search and the panel open`
- [x] A late answer to an earlier filter does not replace the newer result. (TICKET-UI-0001; e2e; high)
  - `read-recovery.spec.ts › preserves applied results and serializes filter submissions during a delayed read`
- [ ] A later page that became empty offers Previous and First page, and keeps the filter. (TICKET-UI-0001; feature; medium)
- [ ] When Ticket Types cannot be loaded, the list says so and stays readable. (TICKET-UI-0001; feature; medium)
- [ ] Dates show the same UTC day in every device time zone. (TICKET-UI-0001; feature; medium)
- [ ] Column choices of one User do not appear for the next User of the same browser. (TICKET-UI-0001; feature; low)

## Create a Ticket

- [x] The form creates a Ticket and returns to the list. (TICKET-UI-0002; e2e; high)
  - `creation-and-editing.spec.ts › creates and edits a Ticket through the deployed workspace`
- [x] A failure keeps the input, and a retry creates one Ticket. (TICKET-AC-0001; e2e; high)
  - `submission-recovery.spec.ts › preserves Ticket creation input and permits explicit retry after`
- [x] A Ticket whose answer was lost is not shown as created, and is found after a reload. (TICKET-UI-0002; e2e; high)
  - `submission-recovery.spec.ts › recovers the committed Ticket after its creation response is lost`
- [x] A double click creates one Ticket. (TICKET-UI-0002; e2e; high)
  - `submission-recovery.spec.ts › does not submit a second Ticket while the first creation is pending`
- [x] A form whose Template was replaced fails and keeps its input. (TICKET-AC-0002; e2e; high)
  - `stale-template.spec.ts › rejects a stale create form without losing its input or creating a Ticket`
- [ ] Changing the Type clears the values of the earlier Type, and none of them is sent. (TICKET-UI-0002; feature; high)
- [ ] Failed Types offer a retry, and no eligible Type is said to be none. (TICKET-UI-0002; feature; medium)

## Description editor

- [x] Switching modes keeps the source byte for byte. (TICKET-UI-0002; component; high)
  - `markdown-table.browser.test.tsx › keeps original bytes across an unchanged mode switch`
- [x] Tables are created, pasted and edited with the keyboard. (TICKET-UI-0002; component; medium)
  - `markdown-table.browser.test.tsx › creates, navigates and edits a table through localized controls`
  - `markdown-table.browser.test.tsx › pastes Markdown, protects the header and final column, and restores deleted tables`
- [x] Unsupported Markdown stays in source mode. (TICKET-UI-0002; unit; high)
  - `markdown-document.test.ts › keeps unsupported tables in source mode`
- [ ] Typing Vietnamese or Japanese with an input method keeps every character and does not open a command menu. (TICKET-UI-0002; component; high)

## Ticket detail

- [x] The breadcrumb shows a skeleton, then the title. (TICKET-UI-0003; e2e; medium)
  - `read-recovery.spec.ts › shows a breadcrumb skeleton while the Ticket title is loading`
- [x] A failed read offers a retry. (TICKET-UI-0003; e2e; medium)
  - `read-recovery.spec.ts › recovers a failed Ticket detail read through explicit retry`
- [x] Raw HTML, unsafe links and images do nothing by themselves. (TICKET-UI-0003; component; high)
  - `markdown-content.browser.test.tsx › renders raw HTML as inert visible text`
  - `markdown-content.browser.test.tsx › links to images instead of requesting them`
- [x] Task checkboxes have a name for screen readers. (TICKET-UI-0003; component; medium)
  - `markdown-content.browser.test.tsx › shows the state of each task and keeps its links`
- [x] An older Ticket shows its own fields, labels and values. (TICKET-TEMPLATE-AC-0003; unit; high)
  - `ticket-form-values.test.ts › shows each stored key with the label of its own Template version`
- [ ] A date-time shows and saves the same instant in every device time zone, also over a clock change. (TICKET-UI-0003; feature; high)

## Edit a Ticket

- [x] Cancel changes nothing, and a refused save keeps the input. (TICKET-AC-0004; e2e; high)
  - `access-recovery.spec.ts › preserves unsaved changes when the Ticket update receives a forbidden response`
- [x] An edit of an older Ticket keeps its version and untouched values. (TICKET-TEMPLATE-AC-0004; e2e; high)
  - `historical-template.spec.ts › preserves historical values and constraints after Field archive and Template replacement`
- [x] After a save, title and breadcrumb show the new values. (TICKET-UI-0004; e2e; high)
  - `creation-and-editing.spec.ts › creates and edits a Ticket through the deployed workspace`
- [ ] After a save, the history shows the new event without a reload. (TICKET-UI-0005; feature; medium)

## Ticket history

- [x] Missing, empty, zero and false read differently. (TICKET-UI-0005; unit; medium)
  - `ticket-history-model.test.ts › keeps absent values distinct from empty text, zero and false`
- [x] Long text shows a diff, and text that is too large shows both values. (TICKET-UI-0005; unit; low)
  - `ticket-history-model.test.ts › shows multiline or long text as a diff and short values as before and after`
  - `ticket-history-model.test.ts › refuses to compare oversized inputs`
- [ ] Changing the page closes the open event, and empty, denied and failed read differently. (TICKET-UI-0005; feature; medium)

## Ticket Types

- [x] Both administration lists start from their defaults on every visit and log no error. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-table.browser.test.tsx › list drops its filter and sorting when it is left, and reports no console error`
- [x] Retiring asks first, and Cancel changes nothing. (TICKET-TYPE-UI-0001; e2e; high)
  - `lifecycle.spec.ts › manages a Ticket Type lifecycle and preserves existing Tickets`
- [x] A wide-gamut color is kept until the manager chooses another. (TICKET-TYPE-UI-0001; e2e; low)
  - `appearance.spec.ts › validates and persists Type appearance without replacing its Template or Ticket`
- [ ] Leaving without saving asks first and keeps the stored appearance. (TICKET-TYPE-AC-0001; feature; medium)
- [ ] A refused change of name, status or appearance keeps the input and claims no success. (TICKET-TYPE-AC-0002; feature; high)
- [ ] Switching between General and Templates keeps unsaved changes. (TICKET-TYPE-UI-0001; feature; medium)
- [ ] After a rename, retirement or new color, the list and the Create ticket form show the new state. (TICKET-TYPE-AC-0005; feature; medium)

## Fields and Templates

- [x] Registering, relabeling and archiving work, and a taken key keeps the input. (TICKET-FIELD-UI-0001; e2e; medium)
  - `registration.spec.ts › Registers a field and renames it without changing identity or type`
- [x] A stale draft is kept, reviewed against the new version and activated only after a confirmation. (TICKET-FIELD-UI-0001; e2e; high)
  - `template-versions.spec.ts › activates field rules without rewriting Tickets and requires review after a stale activation`
- [x] An archived member blocks activation until it is removed. (TICKET-FIELD-UI-0001; e2e; medium)
  - `template-versions.spec.ts › blocks archived field activation and preserves a retired type`
- [x] The review lists each changed language, rule and option. (TICKET-FIELD-UI-0001; unit; medium)
  - `ticket-template-management-model.test.ts › reports each changed language, rule and bound but not number formatting`
- [ ] An activation whose answer is lost shows the version that is active now and does not activate twice. (TICKET-FIELD-UI-0001; feature; high)
- [ ] Archiving with unsaved labels archives only, and a second click sends nothing. (TICKET-FIELD-UI-0001; feature; medium)
- [ ] In Translations, Cancel, Escape and Close drop only the edits of the panel, Done keeps them, and focus returns. (TICKET-FIELD-UI-0002; feature; medium)
