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
- [x] Updated shows the day of the account's time zone. (TICKET-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the Ticket list shows the date of the last update in the account's time zone, in rows and in cards`
- [x] On a compact screen, Updated shows the same day. (TICKET-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the Ticket list shows the date of the last update in the account's time zone, in rows and in cards`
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
- [x] Changing the Type clears the values of the earlier Type, and none of them is sent. (TICKET-UI-0002; feature; high)
  - `ticket-forms.browser.test.tsx › another Ticket type starts with empty fields and keeps the title and status`
- [x] Choosing the Type that is already chosen keeps every entered value. (TICKET-UI-0002; feature; high)
  - `ticket-forms.browser.test.tsx › another Ticket type starts with empty fields and keeps the title and status`
- [x] Zero, No and several options are sent as entered, and empty fields are left out. (TICKET-UI-0002, TICKET-FIELD-FR-0009; feature; high)
  - `ticket-forms.browser.test.tsx › a new Ticket sends the entered values once and leaves out the empty ones`
- [x] A value that the Template refuses is explained before anything is sent, and the message goes when the value changes. (TICKET-FIELD-BR-0002, TICKET-UI-0002; feature; medium)
  - `ticket-forms.browser.test.tsx › a value that the browser accepts but the Template does not is explained before it is sent`
- [x] After a Ticket is created, another click before the list opens sends nothing. (TICKET-UI-0002; feature; high)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`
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
- [x] A date-time shows in the account's time zone with its offset, with seconds only when it has some, and a date never changes. (TICKET-UI-0003, GENERAL-FR-0004; feature; high)
  - `screens.browser.test.tsx › a Ticket shows its DATETIME values, with seconds only when there are some, and leaves a DATE alone`
- [ ] A date-time that is edited or left alone saves the same instant in every device time zone, also over a clock change. (TICKET-UI-0004; feature; high)

## Edit a Ticket

- [x] Cancel changes nothing, and a refused save keeps the input. (TICKET-AC-0004; e2e; high)
  - `access-recovery.spec.ts › preserves unsaved changes when the Ticket update receives a forbidden response`
- [x] An edit of an older Ticket keeps its version and untouched values. (TICKET-TEMPLATE-AC-0004; e2e; high)
  - `historical-template.spec.ts › preserves historical values and constraints after Field archive and Template replacement`
- [x] After a save, title and breadcrumb show the new values. (TICKET-UI-0004; e2e; high)
  - `creation-and-editing.spec.ts › creates and edits a Ticket through the deployed workspace`
- [x] An edit sends each kind of field with its type, only where it changed, and clears what was emptied. (TICKET-UI-0004, TICKET-FIELD-FR-0009; feature; high)
  - `ticket-forms.browser.test.tsx › an edit sends each changed value with its type and clears the emptied ones`
- [x] Saving an unchanged Ticket returns to the detail and sends nothing. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › saving an unchanged Ticket closes the editor without a request`
- [x] A refused edit can be sent again without another change. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › a refused edit keeps every value and can be sent again unchanged`
- [x] A double click on Save changes saves a Ticket once. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › an edit sends each changed value with its type and clears the emptied ones`
- [x] An edit that follows a save at once sends no value that the user left alone, so the first save stays. (TICKET-UI-0004; feature; high)
  - `ticket-forms.browser.test.tsx › a saved Ticket can be edited again once its saved values are read back`
- [x] Edit ticket waits until the saved Ticket is loaded, and the form then shows the values just saved, so that adding to a text again keeps the first addition. (TICKET-UI-0004; feature; high)
  - `ticket-forms.browser.test.tsx › a saved Ticket can be edited again once its saved values are read back`
- [x] The same holds when the browser reports no connection between the save and the reload of the Ticket: a second edit does not undo the first one. (TICKET-UI-0004; feature; high)
  - `ticket-forms.browser.test.tsx › a Ticket saved while the connection drops can be edited again once it is read back online`
- [x] When the saved Ticket cannot be loaded again, the page says so with a retry, and no form opens with the values from before the save. (TICKET-UI-0004, TICKET-UI-0003; feature; medium)
  - `ticket-forms.browser.test.tsx › a saved Ticket that cannot be read back offers a retry and no form with the old values`
- [x] A stored text with line breaks in a one-line field is no change, so saving does not rewrite it. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › saving an unchanged Ticket closes the editor without a request`
- [ ] After a save, the history shows the new event without a reload. (TICKET-UI-0005; feature; medium)

## Ticket history

- [x] Event times and date-time values are in the account's time zone, and a date stays. (TICKET-UI-0005, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › history shows each time in the account's time zone and leaves a date alone`
- [x] Missing, empty, zero and false read differently. (TICKET-UI-0005; unit; medium)
  - `ticket-history-model.test.ts › keeps absent values distinct from empty text, zero and false`
- [x] Long text shows a diff, and text that is too large shows both values. (TICKET-UI-0005; unit; low)
  - `ticket-history-model.test.ts › shows multiline or long text as a diff and short values as before and after`
  - `ticket-history-model.test.ts › refuses to compare oversized inputs`
- [ ] Changing the page closes the open event, and empty, denied and failed read differently. (TICKET-UI-0005; feature; medium)

## Ticket discussions

- [x] A new discussion opens after it is created, and a refused one keeps its text and says why. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › an empty Ticket invites the first discussion, which opens once it is created`
- [x] A discussion and its comment are there after a reload. (TICKET-FR-0008, TICKET-FR-0009; e2e; high)
  - `discussions.spec.ts › keeps a discussion and its comment for the next visit`
- [x] A new comment is shown on its page, and a refused one keeps its text. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a new comment is shown on its page, and a refused one keeps its text`
- [x] An unsent comment survives tabs and views and is dropped only when confirmed. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › an unsent comment survives other views and is dropped only when confirmed`
- [x] An unsent discussion survives editing the Ticket, and leaving the page asks. (TICKET-UI-0006; feature; high)
  - `ticket-editor.browser.test.tsx › a discussion sent before editing the Ticket is kept, sent once and opened`
- [x] A text that is being sent cannot be sent again after leaving and coming back. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a comment is sent once, and its answer is shown after coming back`
  - `ticket-editor.browser.test.tsx › a discussion sent before editing the Ticket is kept, sent once and opened`
- [x] A double click on the button that sends a text sends it once. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a comment is sent once, and its answer is shown after coming back`
- [x] A late answer leaves a text alone that was entered meanwhile. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a late answer clears only the text that was sent`
- [x] A comment refused after the user left and came back says why. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a refusal is explained to a user who left while the comment was sent`
- [x] A comment confirmed after the user left and came back is shown on its page. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › a comment is sent once, and its answer is shown after coming back`
- [ ] A confirmed comment is shown when somebody else comments right after it, and when the discussion cannot be loaded again. (TICKET-UI-0006; feature; medium)
- [ ] A comment confirmed while the list is shown updates its count and order there. (TICKET-UI-0006; feature; low)
- [x] A discussion confirmed after the user edited the Ticket opens, and no sent text stays in the form. (TICKET-UI-0006; feature; high)
  - `ticket-editor.browser.test.tsx › a discussion sent before editing the Ticket is kept, sent once and opened`
- [x] A blank description and a too long title or comment name the field, or the limit, before anything is sent. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › an empty Ticket invites the first discussion, which opens once it is created`
  - `ticket-discussions.browser.test.tsx › too long texts name the field and the limit before they are sent`
- [ ] A blank title, a blank comment and a too long description do the same. (TICKET-UI-0006; feature; low)
- [x] The list and the comments show 20 per page, and the next page can be reached. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › the next page of discussions is reached without losing focus`
  - `ticket-discussions.browser.test.tsx › a new comment is shown on its page, and a refused one keeps its text`
- [x] The list tells failed from denied, and a retry loads it. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › a failed load offers a retry, and a refused one says that there is no access`
- [x] Comments that may not be read say so. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › a failed load offers a retry, and a refused one says that there is no access`
- [x] When a comment is confirmed while the question about unsaved changes is open, the focus stays in the question. (TICKET-UI-0006, WORKSPACE-UI-0007; feature; medium)
  - `ticket-discussions.browser.test.tsx › an answer that arrives behind an open question leaves the focus in the question`
- [x] When a discussion is confirmed while the question about unsaved changes is open, the focus stays in the question. (TICKET-UI-0006, WORKSPACE-UI-0007; feature; medium)
  - `ticket-discussions.browser.test.tsx › an answer that arrives behind an open question leaves the focus in the question`
- [x] After a discarded draft, the focus is on the heading of the list or on Write a comment. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › too long texts name the field and the limit before they are sent`
  - `ticket-discussions.browser.test.tsx › an unsent comment survives other views and is dropped only when confirmed`
- [ ] An open discussion tells failed from denied, and comments that failed to load offer a retry. (TICKET-UI-0006; feature; medium)
- [x] The last activity in the list, the start of a discussion and each comment show their time in the account's time zone with its offset. (TICKET-UI-0006, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › Ticket discussions show when each was started, last active and commented on`

## Ticket Types

- [x] Both administration lists start from their defaults on every visit and log no error. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-table.browser.test.tsx › list drops its filter and sorting when it is left, and reports no console error`
- [x] Retiring asks first, and Cancel changes nothing. (TICKET-TYPE-UI-0001; e2e; high)
  - `lifecycle.spec.ts › manages a Ticket Type lifecycle and preserves existing Tickets`
- [x] A wide-gamut color is kept until the manager chooses another. (TICKET-TYPE-UI-0001; e2e; low)
  - `appearance.spec.ts › validates and persists Type appearance without replacing its Template or Ticket`
- [x] Creating needs a key and a name, a refusal keeps both, and the next attempt opens the new Type. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › a refusal keeps the entries, and the next attempt opens the new Type`
- [x] A chosen Field that is not usable blocks creation. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › a chosen Field that is not usable blocks creation`
- [x] Saving sends only what changed, and Cancel then returns to the values saved last. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › saves only what changed and compares later edits with the saved values`
- [x] Clicking Confirm retirement twice sends one change, and the page then shows the result of that change. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › retirement is sent only after it is confirmed`
- [x] Leaving without saving asks first and keeps the stored appearance. (TICKET-TYPE-AC-0001; feature; medium)
  - `administration-forms.browser.test.tsx › resetting the appearance chooses the defaults without saving them`
- [x] After the appearance is saved, the form still shows the saved color and icon. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
- [x] Choosing another color or icon, or Reset appearance, removes the message of the save before. (TICKET-TYPE-UI-0001; feature; low)
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
- [x] A refused change of name or appearance keeps the input and claims no success. (TICKET-TYPE-AC-0002; feature; high)
  - `administration-forms.browser.test.tsx › a refused change keeps the entry, and an edit clears the message`
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
- [x] A refused retirement keeps Retired chosen, claims no success and asks again on the next attempt. (TICKET-TYPE-AC-0002; feature; medium)
  - `administration-forms.browser.test.tsx › a refused retirement keeps the choice and asks again`
- [x] Without a network connection, creating or saving a Type says that it failed, keeps the input and lets the user cancel. Nothing is sent later. (TICKET-TYPE-AC-0002, WORKSPACE-UI-0007; feature; high)
  - `offline-save.browser.test.tsx › a save without a connection fails at once and is not sent later`
  - `query-client.test.ts › does not hold a save back until the connection returns`
- [ ] Switching between General and Templates keeps unsaved changes. (TICKET-TYPE-UI-0001; feature; medium)
- [ ] After a rename, retirement or new color, the list and the Create ticket form show the new state. (TICKET-TYPE-AC-0005; feature; medium)

## Fields and Templates

- [x] Registering, relabeling and archiving work, and a taken key keeps the input. (TICKET-FIELD-UI-0001; e2e; medium)
  - `registration.spec.ts › Registers a field and renames it without changing identity or type`
- [x] Creating needs a key, a label and a data type, and a refusal keeps them for the next attempt. (TICKET-FIELD-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › a Field needs a key, a label and a data type, and a refusal keeps them`
- [x] A refused label keeps the input, and after a save Cancel returns to the label saved last. (TICKET-FIELD-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › renaming sends the changed label and starts again from the saved one`
- [x] An empty English label cannot be saved. (TICKET-FIELD-UI-0001; feature; low)
  - `administration-forms.browser.test.tsx › renaming sends the changed label and starts again from the saved one`
- [x] After a Field is created, another click before its page opens sends nothing. (TICKET-FIELD-UI-0001; feature; low)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`
- [x] A stale draft is kept, reviewed against the new version and activated only after a confirmation. (TICKET-FIELD-UI-0001; e2e; high)
  - `template-versions.spec.ts › activates field rules without rewriting Tickets and requires review after a stale activation`
- [x] An archived member blocks activation until it is removed. (TICKET-FIELD-UI-0001; e2e; medium)
  - `template-versions.spec.ts › blocks archived field activation and preserves a retired type`
- [x] A version shows its times and date-time limits in the account's time zone, and a date limit stays. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › a Template version shows its times and its DATETIME limits, and keeps DATE limits`
- [x] The list of versions shows the day of the account's time zone. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; low)
  - `screens.browser.test.tsx › the list of Template versions shows the date of each activation`
- [x] The review before an activation shows date-time limits in the account's time zone, before and after. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the review of a Template shows the DATETIME limits before and after, and an incomplete one as typed`
- [x] The comparison with a newer version stays readable while a date-time limit is typed. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the review of a Template shows the DATETIME limits before and after, and an incomplete one as typed`
- [x] The review lists each changed language, rule and option. (TICKET-FIELD-UI-0001; unit; medium)
  - `ticket-template-management-model.test.ts › reports each changed language, rule and bound but not number formatting`
- [ ] An activation whose answer is lost shows the version that is active now and does not activate twice. (TICKET-FIELD-UI-0001; feature; high)
- [ ] Archiving with unsaved labels archives only, and a second click sends nothing. (TICKET-FIELD-UI-0001; feature; medium)
- [ ] In Translations, Cancel, Escape and Close drop only the edits of the panel, Done keeps them, and focus returns. (TICKET-FIELD-UI-0002; feature; medium)
