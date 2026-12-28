# Audit history

Requirements: [audit.md](../../docs/product/audit.md).

## Record

- [x] TKT-180: A User change and its event succeed or fail together.\
      `@AUDIT-AC-0001` `@integration` `@high`
- [x] TKT-181: A Ticket change fails when its event cannot be recorded.\
      `@AUDIT-FR-0011` `@unit` `@high`
- [x] TKT-182: Creating and changing a Ticket each record one event with only the changed values.\
      `@AUDIT-FR-0011` `@unit` `@high`
- [x] TKT-183: A change without effect records nothing.\
      `@AUDIT-FR-0004` `@integration` `@medium`
- [x] TKT-184: A background job keeps the User who started the work as the actor.\
      `@AUDIT-FR-0004` `@unit` `@medium`
- [x] TKT-185: Creating, changing and deleting a Group records one event each.\
      `@AUDIT-FR-0010` `@integration` `@medium`
- [x] TKT-186: Starting a discussion and commenting each record one event with the text.\
      `@AUDIT-FR-0014` `@unit` `@high`
- [x] TKT-810: The event of a started discussion and of a comment names the User who wrote it.\
      `@AUDIT-FR-0014` `@integration` `@high`
- [ ] TKT-187: A discussion or comment is not stored when its event cannot be recorded.\
      `@AUDIT-FR-0014` `@integration` `@high`

## Privacy

- [x] TKT-188: A sensitive change names the field and holds no value.\
      `@AUDIT-FR-0004` `@unit` `@high`
- [x] TKT-189: Credentials and email addresses inside a text are masked.\
      `@AUDIT-FR-0013` `@unit` `@high`
- [x] TKT-190: An erased User becomes Unknown user, and their old values are gone.\
      `@AUDIT-FR-0007` `@AUDIT-AC-0002` `@integration` `@high`

## Browse

- [x] TKT-191: User history is newest first, with a fixed order for equal times.\
      `@AUDIT-FR-0009` `@integration` `@medium`
- [x] TKT-192: A caller who is not signed in and an unsupported entity type are refused.\
      `@AUDIT-FR-0009` `@integration` `@medium`
- [ ] TKT-193: A caller who may see only some Users gets no history and no totals at all.\
      `@AUDIT-AC-0003` `@integration` `@high`
- [x] TKT-194: Ticket history lists before and after values, newest first.\
      `@AUDIT-FR-0012` `@integration` `@medium`
- [ ] TKT-195: A Ticket's creator sees its history. An Administrator who did not create it gets the same answer as for an unknown Ticket.\
      `@AUDIT-FR-0012` `@integration` `@high`
- [x] TKT-196: An unknown Ticket's history reads as not found.\
      `@AUDIT-FR-0012` `@integration` `@medium`
- [x] TKT-197: The User history page shows each time in the account's time zone with its offset.\
      `@AUDIT-UI-0001` `@GENERAL-FR-0004` `@browser` `@low`
- [ ] TKT-198: The User history page tells loading, empty, denied and failed apart.\
      `@AUDIT-UI-0001` `@browser` `@low`
