# People, groups and retention

Requirements: [people.md](../../docs/product/people.md).

## Register a User

- [x] TKT-256: Names are trimmed, emails lowercased and deduplicated, and the display name derived.\
      `@USER-FR-0004` `@integration` `@medium`
- [x] TKT-257: The reserved username is refused.\
      `@USER-FR-0004` `@integration` `@medium`
- [x] TKT-258: An unknown Role or Group creates no User.\
      `@USER-AC-0001` `@integration` `@high`
- [ ] TKT-259: Two registrations of one username or email at once create one User, and the other conflicts.\
      `@USER-FR-0004` `@integration` `@medium`
- [x] TKT-260: A username that exists keeps everything entered.\
      `@USER-UI-0001` `@e2e` `@medium`
- [ ] TKT-261: The form keeps its Groups and Roles when saving fails.\
      `@USER-UI-0001` `@feature` `@medium`
- [x] TKT-262: A form that is submitted again while it is saving sends once.\
      `@USER-UI-0001` `@GROUP-UI-0002` `@feature` `@medium`
- [x] TKT-263: After a person is added, another click before the list opens sends nothing.\
      `@USER-UI-0001` `@feature` `@low`
- [x] TKT-264: Groups and Roles cannot be changed on the screen while a new person is sent, so that it never shows other access than the person gets.\
      `@USER-UI-0001` `@feature` `@medium`

## Update a User

- [x] TKT-265: Profile, Roles and Groups change together.\
      `@USER-AC-0011` `@integration` `@high`
- [x] TKT-266: An email of another User changes nothing.\
      `@USER-AC-0011` `@integration` `@high`
- [x] TKT-267: A retained or unknown User cannot be changed.\
      `@USER-FR-0008` `@integration` `@high`
- [ ] TKT-268: Nobody can change their own profile or access, or delete themselves, by a direct request.\
      `@USER-BR-0003` `@USER-BR-0004` `@integration` `@high`
- [x] TKT-269: Saving without a change records nothing.\
      `@USER-FR-0008` `@unit` `@low`
- [ ] TKT-270: The confirmation lists each changed value, assignment and lost inherited entry.\
      `@USER-UI-0005` `@feature` `@high`
- [ ] TKT-271: A refused save keeps every entered value and says why.\
      `@USER-AC-0011` `@feature` `@high`
- [x] TKT-272: With nothing changed, or every change undone, Save changes returns to the details without a question.\
      `@USER-UI-0005` `@feature` `@low`
- [x] TKT-273: After a person, Group or Role is saved, another click on Save changes before the details open does nothing.\
      `@USER-UI-0005` `@GROUP-UI-0002` `@feature` `@low`
- [x] TKT-274: After saving, the details show the new values.\
      `@USER-UI-0005` `@e2e` `@medium`

## Password

- [x] TKT-275: A temporary password opens only the change form.\
      `@USER-FR-0009` `@integration` `@high`
- [x] TKT-276: Setting a password ends earlier sessions and grants.\
      `@USER-AC-0012` `@integration` `@high`
- [x] TKT-277: A refused change keeps the credential, for a weak password and for oneself.\
      `@USER-AC-0012` `@integration` `@high`
- [x] TKT-278: No audit entry or log holds a password.\
      `@USER-AC-0012` `@integration` `@high`
- [x] TKT-279: The dialog explains a failure, stays open and clears the passwords.\
      `@USER-UI-0006` `@feature` `@medium`
- [x] TKT-280: A mismatch and a weak password are explained, and nothing is sent.\
      `@USER-UI-0006` `@feature` `@medium`
- [x] TKT-281: After Cancel, the dialog opens again empty, with Temporary password checked.\
      `@USER-UI-0006` `@feature` `@medium`
- [ ] TKT-282: After a success, the dialog opens again empty, with Temporary password checked.\
      `@USER-UI-0006` `@feature` `@medium`
- [x] TKT-283: After a refusal, the choice for Temporary password stays as the manager left it.\
      `@USER-UI-0006` `@feature` `@medium`

## Delete and retain

- [x] TKT-284: A positive period keeps the profile and ends all access at once.\
      `@USER-RETENTION-FR-0002` `@integration` `@high`
- [x] TKT-285: A period of zero erases the User at once.\
      `@USER-RETENTION-AC-0001` `@integration` `@high`
- [x] TKT-286: A second deletion fails and does not restart the period.\
      `@USER-RETENTION-FR-0002` `@integration` `@high`
- [x] TKT-287: The System User cannot be deleted.\
      `@USER-RETENTION-FR-0002` `@integration` `@high`
- [x] TKT-288: If the audit fails, the User keeps profile and session.\
      `@USER-RETENTION-FR-0002` `@integration` `@high`
- [x] TKT-289: A sign-in that races the deletion leaves no usable session.\
      `@USER-RETENTION-FR-0010` `@integration` `@high`
- [x] TKT-290: Only expired Users are erased, by the period in force now.\
      `@USER-RETENTION-AC-0002` `@integration` `@high`
- [x] TKT-291: Erasing a User also erases their account settings, and a late change does not bring them back.\
      `@USER-RETENTION-FR-0010` `@integration` `@high`
- [x] TKT-292: A retained User is read-only, and an erased one keeps the date of its retention.\
      `@USER-BR-0001` `@unit` `@medium`
- [x] TKT-293: Two workers erase a User once, and one failure does not stop the others.\
      `@USER-RETENTION-FR-0008` `@integration` `@high`
- [ ] TKT-294: A Ticket and its history stay readable after their creator is erased.\
      `@USER-RETENTION-FR-0010` `@integration` `@medium`

## Retention setting

- [x] TKT-295: The default is 30 days, and an omitted value stays.\
      `@USER-RETENTION-FR-0011` `@integration` `@medium`
- [x] TKT-296: A negative, fractional or unknown setting is refused.\
      `@USER-RETENTION-BR-0008` `@integration` `@high`
- [ ] TKT-297: The Configuration page shows the period in force, and offers a retry when loading fails.\
      `@USER-RETENTION-UI-0001` `@feature` `@low`

## Groups

- [x] TKT-298: Creating accepts children and Roles, and refuses a code that exists or an unknown link.\
      `@GROUP-FR-0002` `@integration` `@medium`
- [x] TKT-299: Saving replaces the profile and links, and a cycle changes nothing.\
      `@GROUP-FR-0003` `@GROUP-AC-0001` `@integration` `@high`
- [ ] TKT-300: Two edits that are each valid but form a cycle together leave no cycle.\
      `@GROUP-BR-0001` `@integration` `@medium`
- [x] TKT-301: Deleting removes the Group, its links and the access its members had through it. An installed Group is refused.\
      `@GROUP-AC-0002` `@integration` `@high`
- [x] TKT-302: Select all skips built-in Groups, and a failed deletion stays selected.\
      `@GROUP-UI-0001` `@feature` `@medium`
- [x] TKT-303: A refused save keeps the form, and a hidden Group reads the same as a missing one.\
      `@GROUP-UI-0002` `@feature` `@medium`
- [x] TKT-304: After a Group is added, another click before the list opens sends nothing.\
      `@GROUP-UI-0002` `@feature` `@medium`
- [x] TKT-305: The access of a new Group or Role cannot be changed while it is sent and before the list opens, and the list opens.\
      `@GROUP-UI-0002` `@AUTHORIZATION-UI-0002` `@feature` `@medium`

## People list

- [x] TKT-306: Filter, sorting and columns work, and columns are remembered.\
      `@USER-UI-0001` `@e2e` `@medium`
- [x] TKT-307: Retained people and the signed-in person cannot be selected.\
      `@USER-UI-0001` `@unit` `@high`
- [ ] TKT-308: When some deletions fail, each failure is named, and only those people stay selected.\
      `@USER-UI-0001` `@feature` `@high`
- [ ] TKT-309: Changing the page clears the selection, so nobody out of sight is deleted.\
      `@USER-UI-0001` `@feature` `@high`
- [ ] TKT-310: After the last people of the last page are deleted, the list offers a page that has people.\
      `@USER-UI-0001` `@feature` `@medium`
- [x] TKT-311: Selecting moves neither the table nor the pagination.\
      `@USER-UI-0002` `@visual` `@low`

## Person details

- [x] TKT-312: The retention time shows in the account's time zone with its offset, in the list and on the page.\
      `@USER-UI-0001` `@USER-UI-0003` `@GENERAL-FR-0004` `@feature` `@low`
- [x] TKT-313: The name opens the person, the checkbox does not, and an unknown person reads as unavailable.\
      `@USER-UI-0003` `@USER-AC-0008` `@e2e` `@medium`
- [x] TKT-314: Assigned and inherited access are apart, and each inherited entry names every source.\
      `@USER-AC-0010` `@integration` `@medium`
- [x] TKT-315: Effective Statements are listed once with code and description.\
      `@USER-UI-0004` `@integration` `@medium`
- [ ] TKT-316: An Administrator sees no Effective Statements section and gets no Statement data by a direct request.\
      `@USER-AC-0009` `@integration` `@high`
- [ ] TKT-317: After an edit, the same person opened again shows the new access, not the earlier one.\
      `@USER-UI-0004` `@feature` `@medium`
