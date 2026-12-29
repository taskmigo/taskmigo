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

## Names

| Part                    | ID                            |
| ----------------------- | ----------------------------- |
| A page and its menu row | `<area>.page`                 |
| A change                | `<area>.actions.<verb>`       |
| A card, tab or dialog   | `<area>.detail.<section>`     |
| A field of a record     | `<area>.detail.fields.<name>` |

An area of the Instance and the same area of an Organization have their own IDs, such as `groups` and `organization-groups`, so a Statement for one never changes the other.

The [generator](../../client/scripts/ui-resources.mjs) reads every declaration from the source into the [manifest](../../server/apps/web/src/main/resources/ui/ui-resources.json). Changes that have no element of their own are declared in [actions.ts](../../client/hosts/web/src/features/shared/ui-access/actions.ts).

## Inventory

Every operation of these screens that changes data has a row. Pages are listed by the [navigation](../../client/hosts/web/src/app/_layouts/workspace/navigation.ts).

| Screen                        | Control or section                | ID                                               |
| ----------------------------- | --------------------------------- | ------------------------------------------------ |
| People                        | Add person                        | `people.actions.create`                          |
| People                        | Delete and the selection boxes    | `people.actions.delete`                          |
| Person                        | Edit                              | `people.actions.edit`                            |
| Person                        | Set password                      | `people.actions.set-password`                    |
| Person                        | Profile card                      | `people.detail.profile`                          |
| Person                        | First name                        | `people.detail.fields.first-name`                |
| Person                        | Last name                         | `people.detail.fields.last-name`                 |
| Person                        | Display name, also in the heading | `people.detail.fields.display-name`              |
| Person                        | Username, also in the heading     | `people.detail.fields.username`                  |
| Person                        | Email                             | `people.detail.fields.email`                     |
| Person                        | Status, also in the heading       | `people.detail.fields.status`                    |
| Person                        | Retained at                       | `people.detail.fields.retained-at`               |
| Person                        | Access card                       | `people.detail.access`                           |
| Person                        | Effective Statements              | `people.detail.effective-statements`             |
| Groups, Roles                 | Add                               | `groups.actions.create`, `roles.actions.create`  |
| Groups, Roles                 | Delete and the selection boxes    | `groups.actions.delete`, `roles.actions.delete`  |
| Group, Role                   | Edit                              | `groups.actions.edit`, `roles.actions.edit`      |
| Group, Role                   | Details card                      | `groups.detail.details`, `roles.detail.details`  |
| Group, Role                   | Access card                       | `groups.detail.access`, `roles.detail.access`    |
| Organization groups and roles | The same five                     | `organization-groups.*`, `organization-roles.*`  |
| People with access            | Add person                        | `organization-people.actions.edit`               |
| Access of a person            | Access card                       | `organization-people.detail.access`              |
| Access of a person            | Save and the assignment controls  | `organization-people.actions.edit`               |
| Organization access rules     | Add access rule                   | `organization-rules.actions.create`              |
| Statement playground          | Create Statement                  | `statement-playground.actions.create`            |
| ACL log entry                 | Actor card                        | `acl-log.detail.actor`                           |
| ACL log entry                 | Input card                        | `acl-log.detail.input`                           |
| ACL log entry                 | Statement card                    | `acl-log.detail.statements`                      |
| Organizations                 | New organization                  | `organizations.actions.create`                   |
| Organizations                 | Rename                            | `organizations.actions.rename`                   |
| Organizations                 | Move                              | `organizations.actions.move`                     |
| Organizations                 | Archive                           | `organizations.actions.archive`                  |
| Organizations                 | Restore                           | `organizations.actions.restore`                  |
| Organizations                 | View history                      | `organizations.detail.history`                   |
| Configuration                 | User retention card               | `configuration.detail.user-retention`            |
| Configuration                 | Deleted comment retention card    | `configuration.detail.comment-retention`                |
| Configuration                 | Saving the retention time         | `configuration.actions.change-comment-retention` |
| Ticket types                  | Create ticket type                | `ticket-types.actions.create`                    |
| Ticket type                   | General tab                       | `ticket-types.detail.general`                    |
| Ticket type                   | Templates tab                     | `ticket-types.detail.templates`                  |
| Ticket type                   | Saving properties and appearance  | `ticket-types.actions.edit`                      |
| Ticket type                   | Create new version                | `ticket-types.actions.create-template-version`   |
| Ticket fields                 | Create ticket field               | `ticket-fields.actions.create`                   |
| Ticket field                  | Properties card                   | `ticket-fields.detail.properties`                |
| Ticket field                  | Query capabilities card           | `ticket-fields.detail.capabilities`              |
| Ticket field                  | Saving the labels                 | `ticket-fields.actions.edit`                     |
| Ticket field                  | Archive                           | `ticket-fields.actions.archive`                  |
| Tickets                       | Create ticket                     | `tickets.actions.create`                         |
| Ticket                        | Edit ticket                       | `tickets.detail.actions.edit`                    |
| Ticket                        | Discussions tab                   | `tickets.detail.discussions`                     |
| Ticket                        | History tab                       | `tickets.detail.history`                         |
| Ticket                        | New discussion                    | `tickets.detail.actions.create-discussion`       |
| Ticket                        | Write a comment                   | `tickets.detail.actions.comment`                 |
| Ticket                        | Edit a comment                    | `tickets.detail.actions.edit-comment`            |
| Ticket                        | Delete a comment                  | `tickets.detail.actions.delete-comment`          |
| Ticket                        | Restore a comment                 | `tickets.detail.actions.restore-comment`         |
| Ticket                        | Revision history of a comment     | `tickets.detail.comment-revisions`               |

## Custom Ticket Fields

A custom Field has a name on each screen that uses it, made of the screen's family and the Field key, such as `tickets.edit.custom-fields.salary`. The families are `tickets.create.custom-fields`, `tickets.detail.custom-fields`, `tickets.edit.custom-fields`, `tickets.history.custom-fields`, `tickets.filter.custom-fields` and `tickets.sort.custom-fields`, declared in [ticket-parts.ts](../../client/hosts/web/src/features/ticketing/tickets/ticket-parts.ts).

- A form reads only the Fields that it shows, so a hidden Field sends nothing and keeps its value.
- A required Field that a form would not send a value for blocks the form, which says so.
- The Ticket list leaves a whole expression filter out when it reads a hidden Field, and each sort rule that uses one. It says so, and does not read the list before those decisions are known.

The pages that add or change a record are guarded by the same action as the control that leads to them. The User's own account is not protected.
