---
type: User Guide
title: "ACL matrix"
description: "What a user with the installed Roles can do and see."
tags:
  - authorization
  - permissions
---

# ACL matrix

Find the user's Roles in the column headers, then read down. This page covers the **installed Roles** only. Roles and Statements that managers created are stored in your installation: for one person, read their [effective Statements](../product/people.md#user-ui-0004--effective-statements) or test them in the [Statement playground](../product/access.md#authorization-ui-0003--statement-playground) (both System Operator only).

The rules behind it are in [Access control](../product/access.md). The definitions are [`statements.yaml`](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/statements.yaml) and [`roles.yaml`](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/roles.yaml) for the Instance, and [`ScopeAdministratorTemplate`](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/provisioning/application/service/ScopeAdministratorTemplate.java) for Organizations and Projects. Change this page in the same pull request as those files.

## Roles

| Short | Role                       | Belongs to       | Installed on                                |
| ----- | -------------------------- | ---------------- | ------------------------------------------- |
| BU    | Basic User                 | Instance         | Everyone, through the Global Group          |
| AD    | Administrator              | Instance         | `admin`                                     |
| SO    | System Operator            | Instance         | `system`                                    |
| OA    | Organization Administrator | One Organization | `admin`, in the default Organization        |
| PA    | Project Administrator      | One Project      | Whoever is named when the Project is set up |

Every column includes BU. A Role of one Organization or Project gives nothing in another one, and an Organization Administrator has nothing in its Projects.

**Legend:** ✅ allowed · ❌ refused · a number points to a condition below the table.

## Combining Roles

Allows add up, and **any Deny wins**. A second Role can therefore take access away.

| Roles held   | Result                                                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AD + OA      | The AD columns in the Instance and the OA column in that Organization. This is the installed `admin`.                                                      |
| SO + AD      | ⚠️ **Less than SO alone.** AD's Denies remove the ACL log, the Statement playground, effective Statements, comment retention and seeing the `system` user. |
| SO + OA      | ⚠️ In that Organization, OA's Deny removes SO's view of the history of Tickets that somebody else created. PA does the same in its Project.                |
| Any + custom | Union of the Allows, minus every matching Deny of either.                                                                                                  |

## Instance

OA and PA add nothing here: they have the BU column.

| Area          | Operation                                 | BU   | AD    | SO    |
| ------------- | ----------------------------------------- | ---- | ----- | ----- |
| Own account   | Sign in, read and change own settings     | ✅   | ✅    | ✅    |
| Users         | List, view                                | ❌   | ✅ ¹  | ✅ ²  |
|               | Create                                    | ❌   | ✅ ³  | ✅    |
|               | Edit profile, Roles and Groups            | ❌   | ✅ ⁴  | ✅ ⁴  |
|               | Delete                                    | ❌   | ✅ ⁴  | ✅ ⁴  |
|               | Set password                              | ❌   | ❌    | ✅ ⁵  |
|               | Read effective Statements                 | ❌   | ❌    | ✅    |
|               | Set the managing Organization             | ❌   | ✅ ¹¹ | ✅ ¹¹ |
| Groups        | List                                      | ✅ ⁶ | ✅    | ✅    |
|               | View, create                              | ❌   | ✅ ³  | ✅    |
|               | Edit, delete                              | ❌   | ✅ ⁷  | ✅ ⁷  |
| Roles         | List, view, create                        | ❌   | ✅ ³  | ✅    |
|               | Edit, replace Statements, delete          | ❌   | ✅ ⁷  | ✅ ⁷  |
| Access rules  | List, create, delete Statements           | ❌   | ✅ ³  | ✅    |
|               | Statement playground                      | ❌   | ❌    | ✅    |
|               | ACL log                                   | ❌   | ❌    | ✅    |
| Organizations | List, view, history                       | ❌   | ✅    | ✅    |
|               | Create, rename, move, archive, restore    | ❌   | ✅    | ✅    |
| Audit history | Read                                      | ❌   | ✅    | ✅    |
| Configuration | Read and change, including user retention | ❌   | ✅    | ✅    |
|               | Read and change comment retention         | ❌   | ❌    | ✅    |

- ¹ Not the `system` user. The Users list never shows the signed-in User.
- ² The Users list never shows the signed-in User.
- ³ Within [delegation limits](#giving-access).
- ⁴ Never yourself or `system`, and never a retained User. Editing also has the limits of ³.
- ⁵ Only an active User other than yourself and `system`.
- ⁶ Only the Global Group.
- ⁷ Not the built-in Roles and Groups, which nobody changes or deletes.

## Inside an Organization

This table covers the work that the Organization itself owns; without a selection it is the default Organization. The work of a Project is decided in the Project, as [Inside a Project](#inside-a-project) shows. AD and PA have the BU column here.

| Area                | Operation                                                 | BU  | SO    | OA    |
| ------------------- | --------------------------------------------------------- | --- | ----- | ----- |
| Tickets             | List, view, create, edit                                  | ❌  | ✅    | ✅    |
|                     | History of a Ticket you created                           | ⁸   | ✅    | ✅    |
|                     | History of a Ticket somebody else created                 | ❌  | ✅    | ❌    |
| Discussions         | List, view, start                                         | ❌  | ✅    | ✅    |
| Comments            | List, write, read revisions                               | ❌  | ✅    | ✅    |
|                     | Edit, delete, restore your own                            | ❌  | ✅    | ✅    |
|                     | Edit, delete, restore somebody else's                     | ❌  | ✅ ⁹  | ❌    |
| Ticket Types        | List, view, create, edit, add Template versions           | ❌  | ✅    | ✅    |
| Ticket Fields       | List, view, create, edit, archive                         | ❌  | ✅    | ✅    |
| People              | List, view                                                | ❌  | ✅    | ✅    |
|                     | Change somebody's Roles and Groups                        | ❌  | ✅ ¹⁰ | ✅ ¹⁰ |
|                     | Add, change, end memberships                              | ❌  | ✅    | ✅    |
|                     | Add, change, end engagements                              | ❌  | ✅    | ✅    |
|                     | Find an account by exact username                         | ❌  | ✅    | ✅    |
| Directory           | View the people and Projects here and below ¹²            | ❌  | ✅    | ✅    |
| Organization Groups | List, view, create, edit, delete                          | ❌  | ✅ ⁷  | ✅ ⁷  |
| Organization Roles  | List, view, create, edit, delete                          | ❌  | ✅ ⁷  | ✅ ⁷  |
| Access rules        | List, create, delete Statements                           | ❌  | ✅    | ✅ ³  |
| Projects            | List, create, rename, archive, restore, history, share ¹¹ | ❌  | ✅    | ✅    |

- ⁸ BU allows the history of a Ticket you created, but it also needs read access to that Ticket, which BU alone does not give.
- ⁹ This is what the product does. [Editing a comment](../product/access.md#installed-access-defaults) says that no installed Role can, and the same section says SO's Object Allow covers every action here; the two statements disagree.
- ¹⁰ Never your own. Only active Users other than `system` receive grants. OA also has the limits of ³.
- ¹¹ Never your own, `system`, a retained User or an account with Instance access beyond that of every User.
- ¹¹ Rename, archive, restore, history and inviting need an Organization that owns the Project. An Organization that only contributes can leave it. Accepting or declining is done in the invited Organization. Sharing gives nobody access in the Project.
- ¹² Opening the directory shows nothing by itself. It shows the people of an Organization only to who may list People there, a Project only through one where they may list Projects, and its members only to who may view them in that Project. A role in a parent Organization gives nothing below it.

## Inside a Project

A Project has members, its own Tickets, Ticket Types and Ticket Fields, and access management, but no pages for its Groups, Roles and access rules ([#703](https://github.com/taskmigo/taskmigo/issues/703)). AD and OA have nothing, and BU only what ⁸ says.

| Area                  | Operation                                       | SO    | PA    |
| --------------------- | ----------------------------------------------- | ----- | ----- |
| Tickets               | List, view, create, edit                        | ✅    | ✅    |
|                       | History of a Ticket you created                 | ✅    | ✅    |
|                       | History of a Ticket somebody else created       | ✅    | ❌    |
| Discussions           | List, view, start                               | ✅    | ✅    |
| Comments              | List, write, read revisions                     | ✅    | ✅    |
|                       | Edit, delete, restore your own                  | ✅    | ✅    |
|                       | Edit, delete, restore somebody else's           | ✅ ⁹  | ❌    |
| Ticket Types          | List, view, create, edit, add Template versions | ✅    | ✅    |
| Ticket Fields         | List, view, create, edit, archive               | ✅    | ✅    |
| People with access    | List, view, change Roles and Groups             | ✅ ¹⁰ | ✅ ¹⁰ |
| Project groups, roles | List, view, create, edit, delete                | ✅ ⁷  | ✅ ⁷  |
| Access rules          | List, create, delete Statements                 | ✅    | ✅ ³  |
| Members               | List, view                                      | ✅    | ✅    |
|                       | Add, change, end memberships                    | ✅    | ✅    |
|                       | Add, change, end representations                | ✅    | ✅    |
|                       | Find an account by exact username               | ✅    | ✅    |

## What they see

A screen or button needs a UI Allow; it never gives permission by itself.

| Role | In the Instance                                                                                                             | Inside its Organization or Project        |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| BU   | Nothing. The API still lists the Global Group to it.                                                                        | Nothing.                                  |
| AD   | Every page and action, except the ACL log, the Statement playground, a person's effective Statements and comment retention. | Nothing.                                  |
| SO   | Everything.                                                                                                                 | Everything.                               |
| OA   | Same as BU.                                                                                                                 | Every part of the Organization's screens. |
| PA   | Same as BU.                                                                                                                 | Every part of the Project's screens.      |

The sign-in page, overview, own account settings, language and the switcher of Organizations and Projects are never protected.

## Giving access

Creating a Statement, Role or Group, or assigning one, also needs a Delegation Allow for what it gives.

| Role   | May give                                                                                                                                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SO     | Anything, everywhere.                                                                                                                                                                                                         |
| AD     | Access in the Instance, except the System Operator Role, Statements that apply outside the Instance, more delegation than it has, and access to the ACL log, Statement playground, effective Statements or comment retention. |
| OA, PA | Access in its own Organization or Project, except more delegation than it has, and access to the ACL log or Statement playground.                                                                                             |
| BU     | Nothing.                                                                                                                                                                                                                      |

A new custom Role can do and see nothing. Depending on the operation it needs a Request Allow (call it), an Object Allow (which records), a UI Allow (see the screen) and a Delegation Allow (pass access on).
