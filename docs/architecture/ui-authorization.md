---
type: Architecture
title: UI authorization
description: Which parts of the workspace are protected by UI Statements, how they are named, and where each is declared.
tags:
  - architecture
  - authorization
  - client
---

# UI authorization

[UI Statements](../product/access.md#screen-visibility) decide what a User sees. The server decides; the client renders a protected part only when the [UI access read](../../client/packages/protocol/src/contracts/ui-access.ts) lists it. Visibility is never authorization: every operation is authorized again when it is called.

## Decisions

A UI Statement is a Statement of scope `ui` with a `target.ui.resource` pattern. It uses the same table, engine, Role grants and precedence as other Statements: default deny, Deny wins, and an evaluation error denies. UI identity stays apart from API identity; encoding a screen as an API path or keeping a second permission table were rejected for that reason. A UI Statement never counts as a call of an API route.

Only screens are protected. API responses are not redacted and writes are not refused because a part is hidden, so a hidden field value is still delivered by the operations that return it.

The check whether a User may set a given person's password and the edit, delete and restore flags of a comment remain: they concern one record, which a UI Statement cannot express.

## Names

| Part                    | ID                            |
| ----------------------- | ----------------------------- |
| A page and its menu row | `<area>.page`                 |
| A change                | `<area>.actions.<verb>`       |
| A card, tab or dialog   | `<area>.detail.<section>`     |
| A field of a record     | `<area>.detail.fields.<name>` |

An area of the Instance and the same area of an Organization have their own IDs, such as `groups` and `organization-groups`, so a Statement for one never changes the other.

The [generator](../../client/scripts/ui-resources.mjs) reads every declaration from the source into the [manifest](../../server/apps/web/src/main/resources/ui/ui-resources.json). Changes that have no element of their own are declared in [actions.ts](../../client/hosts/web/src/features/shared/ui-access/actions.ts).

## Identity

- An ID has two or more lower-case kebab-case parts joined by dots and at most 255 characters. The last part of a custom Field name is the Field key, kept as written.
- A target is one ID, or an ID in which a whole part is `*`: exactly one part in the middle, one or more at the end.
- Each part has a label and a context: `instance`, `organization`, `project`, or `work` for what Organizations and Projects show alike.
- An ID is never used again. A removed one is listed in [ui-resources-retired.json](../../client/hosts/web/ui-resources-retired.json), which the generator check compares with the base revision.
- A renamed part declares the old ID in `replaces` and lists it as removed; a later rename keeps replacing every earlier ID. The generator check refuses anything else. A Deny of the old ID also denies the new one, and lifting such a Deny needs delegation. An Allow does not carry over, so access can be lost, never gained.
- A target is matched only against the screens where its Statement is decided: parts of the Instance where it applies in the Instance, parts of an Organization or of a Project where it applies there, and parts of work in both.
- A stored target that matches nothing any more is kept, has no effect and is marked in the rule list.

## Declarations and manifest

A part is declared with literal values, as a `<UIResource>` element or with `defineUIResource` where there is no element; custom Fields use `defineUIResourceFamily`. The [generator](../../client/scripts/ui-resources.mjs) parses the source and writes the [manifest](../../server/apps/web/src/main/resources/ui/ui-resources.json) and the TypeScript union of IDs. It fails on a value that is not a literal, an invalid ID, conflicting declarations, a reused retired ID and a removed ID that is not retired. The client build fails when the committed files differ. The web server loads the manifest, and its hash is the manifest version.

Client and server can run different versions during an upgrade. Anything the answer does not list stays hidden, and the client offers a reload when the versions differ.

## API and decisions in the client

- `GET /api/v0/ui-access` answers any signed-in User about themselves with the manifest version and the allowed IDs of the Instance or of the selected Organization or Project. An Organization or Project that the caller cannot open is refused like an unknown one. Custom Field names are returned only to a caller who may list Tickets, Ticket Types or Ticket Fields there.
- `GET /api/v0/ui-resources` lists the parts for editors under ordinary Request authorization.
- UI decisions are not written to the ACL log one by one.
- The client reads the decisions for the Instance and the selected Organization or Project and keeps them for no other User or scope. It reads them again on navigation, window focus, a change and a 403 answer. Nothing is pushed, so an open, idle page follows at the next of these.
- Before the first answer protected parts are not rendered. A later read that fails keeps the last answer of the same scope, so typed input is not lost; a 403 answer empties it.

## Delegation

Giving a UI Allow and lifting a UI Deny give access, so both need a Delegation Allow like any other such change.

## Coverage

Protected are every workspace page with its navigation entry under one ID, every control that changes data, every tab or card that shows its own set of data, the fields on the person detail screen, and the custom Fields of a Ticket on each screen that shows them. Columns of the People list are not protected. Sign-in, sign-out, Overview, the User's own account, the language and the Organization switcher are not protected, so nobody can be locked out of them. The switcher lists Organizations from the data API.

A new screen, control or card that fits these rules declares a part, gets a row in the inventory and needs no change to the installed Roles that are allowed everything.

## Installed Roles

System Operator is allowed `*`. The administrator Roles are allowed `*` where their API Allows apply, with a UI Deny for each part whose operations they are refused. Basic User has no UI Allow: its API Allows let it read the Global Group, and it is shown no page for that. A Role that a manager creates shows nothing until it has UI Allows, and its API and UI rules can disagree. The [managed Statements](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/statements.yaml) own these rules.

## Inventory

Every operation of these screens that changes data has a row. Pages are listed by the [navigation](../../client/hosts/web/src/app/_layouts/workspace/navigation.ts).

| Screen                        | Control or section                        | ID                                                                                                                                                    |
| ----------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| People                        | Add user                                  | `people.actions.create`                                                                                                                               |
| People, Person                | Delete and the selection boxes            | `people.actions.delete`                                                                                                                               |
| Person                        | Edit                                      | `people.actions.edit`                                                                                                                                 |
| Person                        | Set password                              | `people.actions.set-password`                                                                                                                         |
| Person                        | Profile card                              | `people.detail.profile`                                                                                                                               |
| Person                        | First name                                | `people.detail.fields.first-name`                                                                                                                     |
| Person                        | Last name                                 | `people.detail.fields.last-name`                                                                                                                      |
| Person                        | Display name, also in the heading         | `people.detail.fields.display-name`                                                                                                                   |
| Person                        | Username, also in the heading             | `people.detail.fields.username`                                                                                                                       |
| Person                        | Email                                     | `people.detail.fields.email`                                                                                                                          |
| Person                        | Status, also in the heading               | `people.detail.fields.status`                                                                                                                         |
| Person                        | Retained at                               | `people.detail.fields.retained-at`                                                                                                                    |
| Person                        | Managed by card                           | `people.detail.managed-by`                                                                                                                            |
| Person                        | Change at Managed by                      | `people.actions.set-managing-organization`                                                                                                            |
| Person                        | Access card                               | `people.detail.access`                                                                                                                                |
| Person                        | Effective Statements                      | `people.detail.effective-statements`                                                                                                                  |
| Groups, Roles                 | Add                                       | `groups.actions.create`, `roles.actions.create`                                                                                                       |
| Groups, Group, Roles, Role    | Delete and the selection boxes            | `groups.actions.delete`, `roles.actions.delete`                                                                                                       |
| Group, Role                   | Edit                                      | `groups.actions.edit`, `roles.actions.edit`                                                                                                           |
| Group, Role                   | Details card                              | `groups.detail.details`, `roles.detail.details`                                                                                                       |
| Group, Role                   | Access card                               | `groups.detail.access`, `roles.detail.access`                                                                                                         |
| Organization groups and roles | The same five                             | `organization-groups.*`, `organization-roles.*`                                                                                                       |
| People of an Organization     | Add person, with the Users page           | `organization-people.actions.edit`, `organization-people.actions.manage-memberships`, `organization-people.actions.manage-engagements`, `people.page` |
| Access of a person            | Access card                               | `organization-people.detail.access`                                                                                                                   |
| Access of a person            | Save and the assignment controls          | `organization-people.actions.edit`                                                                                                                    |
| Person of an Organization     | Membership card                           | `organization-people.detail.memberships`                                                                                                              |
| Person of an Organization     | Engagements card                          | `organization-people.detail.engagements`                                                                                                              |
| Person of an Organization     | Add, edit, end and remove memberships     | `organization-people.actions.manage-memberships`                                                                                                      |
| Person of an Organization     | Add, edit, end and remove engagements     | `organization-people.actions.manage-engagements`                                                                                                      |
| Organization access rules     | Add access rule                           | `organization-rules.actions.create`                                                                                                                   |
| Statement playground          | Create Statement                          | `statement-playground.actions.create`                                                                                                                 |
| ACL log entry                 | Actor card                                | `acl-log.detail.actor`                                                                                                                                |
| ACL log entry                 | Input card                                | `acl-log.detail.input`                                                                                                                                |
| ACL log entry                 | Statement card                            | `acl-log.detail.statements`                                                                                                                           |
| Organizations                 | New organization                          | `organizations.actions.create`                                                                                                                        |
| Organizations                 | Rename                                    | `organizations.actions.rename`                                                                                                                        |
| Organizations                 | Move                                      | `organizations.actions.move`                                                                                                                          |
| Organizations                 | Archive                                   | `organizations.actions.archive`                                                                                                                       |
| Organizations                 | Restore                                   | `organizations.actions.restore`                                                                                                                       |
| Organizations                 | View history                              | `organizations.detail.history`                                                                                                                        |
| Projects                      | New project                               | `projects.actions.create`                                                                                                                             |
| Projects                      | Rename                                    | `projects.actions.rename`                                                                                                                             |
| Projects                      | Archive                                   | `projects.actions.archive`                                                                                                                            |
| Projects                      | Restore                                   | `projects.actions.restore`                                                                                                                            |
| Projects                      | View history                              | `projects.detail.history`                                                                                                                             |
| Projects                      | Organizations of a project                | `projects.detail.organizations`                                                                                                                       |
| Projects                      | Invite and withdraw                       | `projects.actions.invite`                                                                                                                             |
| Projects                      | Make contributor, leave and remove        | `projects.actions.participation`                                                                                                                      |
| Projects                      | Accept and decline invitations            | `projects.actions.invitations`                                                                                                                        |
| Members of a Project          | Add person; add, edit, end and remove     | `project-members.actions.manage-memberships`                                                                                                          |
| Person of a Project           | Add, edit, end and remove representations | `project-members.actions.manage-representations`                                                                                                      |
| Configuration                 | User retention card                       | `configuration.detail.user-retention`                                                                                                                 |
| Configuration                 | Deleted comment retention card            | `configuration.detail.comment-retention`                                                                                                              |
| Configuration                 | Saving the retention time                 | `configuration.actions.change-comment-retention`                                                                                                      |
| Email                         | The page                                  | `email.page`                                                                                                                                          |
| Email                         | Saving the mail server                    | `email.actions.change`                                                                                                                                |
| Email                         | Removing the mail server                  | `email.actions.remove`                                                                                                                                |
| Email                         | Sending a test email                      | `email.actions.test`                                                                                                                                  |
| Ticket types                  | Create ticket type                        | `ticket-types.actions.create`                                                                                                                         |
| Ticket type                   | General tab                               | `ticket-types.detail.general`                                                                                                                         |
| Ticket type                   | Templates tab                             | `ticket-types.detail.templates`                                                                                                                       |
| Ticket type                   | Saving properties and appearance          | `ticket-types.actions.edit`                                                                                                                           |
| Ticket type                   | Create new version                        | `ticket-types.actions.create-template-version`                                                                                                        |
| Ticket fields                 | Create ticket field                       | `ticket-fields.actions.create`                                                                                                                        |
| Ticket field                  | Properties card                           | `ticket-fields.detail.properties`                                                                                                                     |
| Ticket field                  | Query capabilities card                   | `ticket-fields.detail.capabilities`                                                                                                                   |
| Ticket field                  | Saving the labels                         | `ticket-fields.actions.edit`                                                                                                                          |
| Ticket field                  | Archive                                   | `ticket-fields.actions.archive`                                                                                                                       |
| Tickets                       | Create ticket                             | `tickets.actions.create`                                                                                                                              |
| Ticket                        | Edit ticket                               | `tickets.detail.actions.edit`                                                                                                                         |
| Ticket                        | Discussions tab                           | `tickets.detail.discussions`                                                                                                                          |
| Ticket                        | History tab                               | `tickets.detail.history`                                                                                                                              |
| Ticket                        | New discussion                            | `tickets.detail.actions.create-discussion`                                                                                                            |
| Ticket                        | Write a comment                           | `tickets.detail.actions.comment`                                                                                                                      |
| Ticket                        | Edit a comment                            | `tickets.detail.actions.edit-comment`                                                                                                                 |
| Ticket                        | Delete a comment                          | `tickets.detail.actions.delete-comment`                                                                                                               |
| Ticket                        | Restore a comment                         | `tickets.detail.actions.restore-comment`                                                                                                              |
| Ticket                        | Revision history of a comment             | `tickets.detail.comment-revisions`                                                                                                                    |

## Custom Ticket Fields

A custom Field has a name on each screen that uses it, made of the screen's family and the Field key, such as `tickets.edit.custom-fields.salary`. The families are `tickets.create.custom-fields`, `tickets.detail.custom-fields`, `tickets.edit.custom-fields`, `tickets.history.custom-fields`, `tickets.filter.custom-fields` and `tickets.sort.custom-fields`, declared in [ticket-parts.ts](../../client/hosts/web/src/features/ticketing/tickets/ticket-parts.ts).

- A form reads only the Fields that it shows, so a hidden Field sends nothing and keeps its value.
- A required Field that a form would not send a value for blocks the form, which says so.
- The Ticket list leaves a whole expression filter out when it reads a hidden Field, and each sort rule that uses one. It says so, and does not read the list before those decisions are known.

The pages that add or change a record are guarded by the same action as the control that leads to them. The User's own account is not protected.
