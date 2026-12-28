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
- [x] TKT-814: A new User belongs to Global once and inherits Basic User and nothing more, whether no Group, other Groups or Global itself was selected.\
      `@USER-BR-0005` `@USER-FR-0004` `@integration` `@high`
- [ ] TKT-815: A registration that cannot add Global membership is refused and leaves no User, assignment or audit entry.\
      `@USER-FR-0004` `@USER-AC-0001` `@integration` `@high`
- [x] TKT-816: The audit entry of a registration lists the Global Group, also when it was not selected.\
      `@USER-FR-0004` `@integration` `@medium`
- [x] TKT-825: Add person shows Global as assigned, offers no button to remove it and sends no Group for it.\
      `@USER-UI-0001` `@USER-FR-0004` `@feature` `@medium`
- [x] TKT-826: The Group picker of Add person shows Global as chosen and does not allow unchecking it.\
      `@USER-UI-0001` `@USER-BR-0005` `@feature` `@medium`
- [x] TKT-829: The server answers the request by which Add person looks up the Groups everyone belongs to, and returns Global marked as such.\
      `@USER-UI-0001` `@USER-BR-0005` `@integration` `@high`
- [x] TKT-827: A manager who may register people and has no Delegation Allow can register a User without selecting access.\
      `@USER-BR-0005` `@AUTHORIZATION-BR-0036` `@integration` `@high`

## See the Global Group

- [x] TKT-920: A User with only the installed access lists only the Global Group, with a total of one, also when filtering, sorting or paging while other Groups exist.\
      `@USER-BR-0005` `@AUTHORIZATION-BR-0004` `@integration` `@high`
- [x] TKT-921: A User with only the installed access cannot open, change or delete any Group, Global included, by a direct request.\
      `@USER-BR-0005` `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [x] TKT-922: A manager who may register people and has no Group grant of their own gets Global from the Group lookup of Add person and from its Group picker.\
      `@USER-BR-0005` `@USER-UI-0001` `@integration` `@high`
- [x] TKT-923: A User whose Role lets them see certain other Groups lists those and Global, and no others.\
      `@USER-BR-0005` `@AUTHORIZATION-BR-0004` `@integration` `@medium`
- [x] TKT-924: A User with only the installed access and no grant in an Organization or a Project is refused its Group list as before.\
      `@USER-BR-0005` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] TKT-925: A User with only the installed access whom a Deny keeps from listing Groups, or from seeing Global, no longer gets Global from the Group list.\
      `@USER-BR-0005` `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [ ] TKT-926: A User with only the installed access opens Groups from the navigation, sees Global alone, and on following it is told that the page is unavailable.\
      `@USER-BR-0005` `@GROUP-UI-0002` `@e2e` `@medium`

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
- [x] TKT-817: A direct change that leaves Global out of a User's Groups, with an empty or a replacing list, is refused also for a System Operator and changes nothing.\
      `@USER-BR-0005` `@USER-FR-0008` `@GROUP-FR-0003` `@integration` `@high`
- [x] TKT-818: Replacing other Groups and Roles, including removing a direct Basic User Role, keeps Global and the inherited Basic User.\
      `@USER-BR-0005` `@USER-FR-0008` `@integration` `@high`
- [ ] TKT-819: Replacing a User's Groups in an Organization or a Project keeps their Global membership.\
      `@USER-FR-0008` `@AUTHORIZATION-FR-0018` `@integration` `@medium`
- [x] TKT-820: Editing a person offers no way to remove Global or its Basic User, and saving other changes to their Groups and Roles succeeds.\
      `@USER-UI-0005` `@GROUP-FR-0003` `@feature` `@high`
- [ ] TKT-828: A Group that has Global as a child Group offers to remove it on its edit page, without saying that everyone belongs to that Group.\
      `@GROUP-UI-0002` `@feature` `@medium`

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
- [x] TKT-821: A User who belongs to Global can still be deleted, and the deletion ends the membership.\
      `@USER-BR-0005` `@USER-RETENTION-FR-0002` `@USER-RETENTION-AC-0001` `@integration` `@high`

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
- [x] TKT-822: Nobody, including a System Operator, can rename, edit or delete Global or change its Roles or child Groups by a direct request.\
      `@GROUP-FR-0003` `@GROUP-AC-0002` `@integration` `@high`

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
- [ ] TKT-823: A person registered without a selected Group shows Global as assigned and Basic User as inherited from Global.\
      `@USER-UI-0003` `@USER-AC-0010` `@e2e` `@medium`
