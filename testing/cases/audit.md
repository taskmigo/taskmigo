# Audit history

Requirements: [audit.md](../../docs/product/audit.md).

## Record

- [x] AUDIT-TC-0001: A User change and its event succeed or fail together.\
      `@AUDIT-AC-0001` `@integration` `@high`
- [x] AUDIT-TC-0002: A Ticket change fails when its event cannot be recorded.\
      `@AUDIT-FR-0011` `@unit` `@high`
- [x] AUDIT-TC-0003: Creating and changing a Ticket each record one event with only the changed values.\
      `@AUDIT-FR-0011` `@unit` `@high`
- [x] AUDIT-TC-0004: A change without effect records nothing.\
      `@AUDIT-FR-0004` `@integration` `@medium`
- [x] AUDIT-TC-0005: A background job keeps the User who started the work as the actor.\
      `@AUDIT-FR-0004` `@unit` `@medium`
- [x] AUDIT-TC-0006: Creating, changing and deleting a Group records one event each.\
      `@AUDIT-FR-0010` `@integration` `@medium`
- [x] AUDIT-TC-0007: Starting a discussion and commenting each record one event with the text.\
      `@AUDIT-FR-0014` `@unit` `@high`
- [x] AUDIT-TC-0020: The event of a started discussion and of a comment names the User who wrote it.\
      `@AUDIT-FR-0014` `@integration` `@high`
- [ ] AUDIT-TC-0008: A discussion or comment is not stored when its event cannot be recorded.\
      `@AUDIT-FR-0014` `@integration` `@high`
- [x] AUDIT-TC-0022: Creating an Organization records one Create event with key and name, and each rename, move, archive and restore one Update event with only the changed value before and after, by the User who did it.\
      `@AUDIT-FR-0015` `@integration` `@high`
- [x] AUDIT-TC-0023: The Create event of an Organization below another one names that parent.\
      `@AUDIT-FR-0015` `@integration` `@medium`
- [x] AUDIT-TC-0024: Moving an Organization with others below it records one event, for the moved one only.\
      `@AUDIT-FR-0015` `@WORKSPACE-AC-0007` `@integration` `@medium`
- [x] AUDIT-TC-0025: A refused Organization change and one to the current name or parent record nothing.\
      `@AUDIT-FR-0015` `@WORKSPACE-FR-0003` `@integration` `@medium`
- [x] AUDIT-TC-0026: The loser of two Organization changes at once records nothing.\
      `@AUDIT-FR-0015` `@WORKSPACE-FR-0003` `@integration` `@medium`
- [x] AUDIT-TC-0027: An Organization change is not stored when its event cannot be recorded.\
      `@AUDIT-FR-0015` `@AUDIT-AC-0001` `@integration` `@high`

## Privacy

- [x] AUDIT-TC-0009: A sensitive change names the field and holds no value.\
      `@AUDIT-FR-0004` `@unit` `@high`
- [x] AUDIT-TC-0010: Credentials and email addresses inside a text are masked.\
      `@AUDIT-FR-0013` `@unit` `@high`
- [x] AUDIT-TC-0011: An erased User becomes Unknown user, and their old values are gone.\
      `@AUDIT-FR-0007` `@AUDIT-AC-0002` `@integration` `@high`

## Browse

- [x] AUDIT-TC-0012: User history is newest first, with a fixed order for equal times.\
      `@AUDIT-FR-0009` `@integration` `@medium`
- [x] AUDIT-TC-0013: A caller who is not signed in and an unsupported entity type are refused.\
      `@AUDIT-FR-0009` `@integration` `@medium`
- [ ] AUDIT-TC-0014: A caller who may see only some Users gets no history and no totals at all.\
      `@AUDIT-AC-0003` `@integration` `@high`
- [x] AUDIT-TC-0015: Ticket history lists before and after values, newest first.\
      `@AUDIT-FR-0012` `@integration` `@medium`
- [ ] AUDIT-TC-0016: A Ticket's creator sees its history. An Administrator who did not create it gets the same answer as for an unknown Ticket.\
      `@AUDIT-FR-0012` `@integration` `@high`
- [x] AUDIT-TC-0028: The history of an Organization lists only its own events in pages, newest first, and is refused without events or totals for a User who may not read it.\
      `@AUDIT-FR-0015` `@integration` `@high`
- [x] AUDIT-TC-0021: Events of an Organization with the same time keep one fixed order over all pages.\
      `@AUDIT-FR-0015` `@integration` `@low`
- [x] AUDIT-TC-0017: An unknown Ticket's history reads as not found.\
      `@AUDIT-FR-0012` `@integration` `@medium`
- [x] AUDIT-TC-0018: The User history page shows each time in the account's time zone with its offset.\
      `@AUDIT-UI-0001` `@GENERAL-FR-0004` `@browser` `@low`
- [ ] AUDIT-TC-0019: The User history page tells loading, empty, denied and failed apart.\
      `@AUDIT-UI-0001` `@browser` `@low`
