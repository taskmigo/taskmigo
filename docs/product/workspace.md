---
type: Product Specification
title: "Workspace, authentication and installation"
description: "Sign-in, workspace navigation and installation behavior."
tags:
  - workspace
  - authentication
  - installation
---

# Workspace, authentication and installation

## Overview

Taskmigo helps software teams find and track work, understand team organization and configure their workspace. The [design system](../../DESIGN.md) defines shared visual identity.

## Actors and Permissions

Unauthenticated visitors may reach Home and sign-in. Authenticated active Users can enter the workspace and use only permitted capabilities. Service identities are subject to their linked active-user and permission rules.

## Business Model

### WORKSPACE-BR-0001 — Own work at an Organization or Project

One Taskmigo Instance is one application deployment, not a tenant. An Organization is a business owner of work: a startup, a company, a subsidiary or a group of companies all use the same Organization. An Instance has any number of Organizations, arranged as described in [WORKSPACE-BR-0003](#workspace-br-0003--arrange-organizations-in-a-hierarchy). A Project has one or more owning Organizations and any number of contributing ones ([WORKSPACE-BR-0005](#workspace-br-0005--share-a-project-between-organizations)). Organization and Project keys are stable machine identities of one to 100 lowercase ASCII letters or digits separated by single hyphens; input is trimmed and lowercased before validation. Organization keys are unique in the Instance, also across archived Organizations. A Project key is unique among the Projects in which an Organization takes part, so it may be reused only where no Organization would see it twice. Names are display values and may be changed independently of keys.

### WORKSPACE-BR-0002 — Keep Organization and Project permissions separate

This is the approved model; [memberships of an Organization and of a Project](people.md#user-br-0006--keep-membership-engagement-and-access-apart) and work that a Project owns ([WORKSPACE-BR-0004](#workspace-br-0004--keep-the-work-of-each-organization-apart)) exist. An Organization and each Project independently own their work, membership assignments, access rules, roles, configuration and applicable domain resources. User accounts, credentials, sessions and system-wide settings belong to the Taskmigo Instance. Sharing a User identity or the deployment does not share permissions. Membership or administration in one scope grants no access to its parent, child or sibling scopes unless the User receives a separate explicit grant there.

[Access control](access.md#access-scopes) defines how access rules of the Instance and of a scope work together.

An authorized Organization administrator may create Projects and provision their initial Project administrators, and archive or restore those that the Organization owns. That authority does not grant access to Project work. A Project administrator acts only within that Project. The creator of a Project receives a Project administrator grant when they are named as one of its first administrators and may be; no Organization membership, other Project grant, resource or setting is copied into the new Project. Any capability-specific Project defaults are provisioned inside that Project.

### WORKSPACE-BR-0005 — Share a Project between Organizations

A Project is one work scope, whatever the number of its Organizations: one identity and key, one set of Tickets, Ticket Fields, Types and Templates, one set of members, access rules and configuration, and one history. Sharing never copies, moves or divides them. Each participating Organization takes part once, as **Owner** or **Contributor**. The Organization in which a Project is created is its first owner. Owners may be anywhere in the hierarchy, also under unrelated roots.

A Project always has at least one owner. Owners are equal: they manage its name, its status and which Organizations take part. A contributor only takes part; it lists the Project and manages none of it. No owner ends the participation of another owner.

Taking part gives no membership, Role, grant or access, neither inside the Project nor in an Organization. Ending it therefore removes none: people keep what they have in the Project until a Project administrator changes it. It ends only the [representations](people.md#user-br-0008--represent-participating-organizations) that name that Organization.

A Project is read-only while it is archived, and while every one of its owners is an archived Organization. An archived contributor, or an archived owner beside an active one, changes nothing for the Project: whether it accepts changes does not depend on the Organization in its address. An archived Organization manages none of its Projects and invites, accepts and leaves nothing until it is restored.

### WORKSPACE-BR-0003 — Arrange Organizations in a hierarchy

An Organization is a root or has exactly one parent Organization. A hierarchy has at most five levels, and a root is level one. An Organization is never its own ancestor. Archived Organizations count as levels.

The hierarchy describes how companies relate. It passes on nothing: an Organization inherits no work, Field, Type, Template, permission or membership from its parent, and its work never appears in the lists, searches or counts of another Organization.

### WORKSPACE-BR-0004 — Keep the work of each Organization apart

Every Ticket, Ticket Field, Ticket Type and Template of an Organization belongs to exactly one Organization and stays there. Discussions, comments, values and history follow their Ticket. Field and Type keys are unique within one Organization, so two Organizations may use the same key for unrelated definitions. A Ticket uses a Type of its own Organization, and a Template uses Fields of its own Organization. A new Organization starts without Fields, Types and Tickets.

A Project owns work of its own in the same way, and it is not the work of any of its Organizations. Every Ticket, Field, Type and Template belongs to an Organization itself or to one Project, keys are unique within that owner, and a Ticket or Template never uses a definition of another owner, also not between a Project and its Organization. A new Project starts without them. Work of an Organization needs no Project.

Every Organization also has its own Groups, Roles, access rules and grants, and access to its work is decided there ([AUTHORIZATION-BR-0034](access.md#access-scopes)). A role in a parent, in another Organization or in the Instance gives none by itself. User accounts, credentials, sessions, account settings, People, the ACL log and system configuration stay shared by the Instance. Work that existed before Organizations could be managed belongs to the default Organization.

### WORKSPACE-BR-0006 — Read across the hierarchy without joining it

The directory of an Organization reads the Organization itself and, when asked, every Organization below it, on every level and also archived ones. These are its sources. It is a view: it creates no membership, engagement or access, copies nothing and lets nobody open anything that was closed before. The hierarchy decides only which Organizations are asked for; each of them decides for itself what a User sees of it.

- Opening the directory of an Organization is an operation of that Organization. Its access rules decide it, and it shows nothing by itself: the Organization Administrator has it, as part of every operation there, and it does not make an Organization one that a User can open ([WORKSPACE-FR-0005](#workspace-fr-0005--work-directly-in-an-organization)).
- The people of a source are shown only to a User who may list the people of that Organization, and only those whom that list would show them for their memberships and engagements there.
- A Project is shown only through a source in which the User may list Projects and that takes part in it. Its members appear only when the User may also view the members of that Project; that Project decides whom they see there, so what an Organization hides in its own list of people does not hide a membership of a Project.
- Everything is decided before people and Projects are merged, counted and divided into pages, so nothing that a User may not see changes a number, a page or a filter.
- A source that the User may not read is left out without a trace: it is not named, counted or offered, and no parent is named for one below it. A Project names only the Organizations through which the User sees it.

The directory follows the current hierarchy, so moving an Organization moves what it shows from one directory to another, and changes no record. Work is not part of it: there is no list of Tickets across Organizations, and the Tickets of an Organization stay as [WORKSPACE-BR-0004](#workspace-br-0004--keep-the-work-of-each-organization-apart) says.

## Functional Requirements

### WORKSPACE-FR-0001 — Select and validate a work scope

After sign-in, a User selects an accessible Organization and, when needed, one of its Projects in the workspace. Sign-in remains instance-wide and does not select an Organization. Existing unscoped workspace flows continue to operate in the deterministic default Organization. A scoped link or operation names its Organization and optional Project explicitly, and navigation keeps that selection. A selected scope never grants permission by itself. Before each operation, the system checks that the Organization and Project exist, that the Organization takes part in the Project, and that the User currently has permission in the exact selected scope. Revoked permission stops later reads and changes, including from an already open page. Missing required scope, unknown scope, mismatched parent and denied access are refused; none falls back to the default Organization or another Project, and the user-facing result does not reveal whether an inaccessible scope exists.

### WORKSPACE-FR-0003 — Create, rename and move Organizations

An authorized manager lists all Organizations of the Instance, views one, creates one as a root or under a parent, renames it, moves it under another parent and detaches it to become a root. This is a permission of the Instance. It gives no access to the work or the access rules of any Organization. A name has 1 to 200 characters as defined in [GENERAL-FR-0001](general.md#general-fr-0001--support-unicode-text), counted after it is normalized and checked as [GENERAL-FR-0006](general.md#general-fr-0006--normalize-and-check-names-that-people-read) says, and may repeat. The key is chosen at creation and never changes.

Creating an Organization names at least one ACTIVE User as its administrator and sets up its access as described in [AUTHORIZATION-FR-0019](access.md#authorization-fr-0019--set-up-an-access-scope). The creator receives nothing unless they are named, and neither do the administrators of the parent. An administrator who is unknown, not ACTIVE or the protected System User is refused with one and the same reason, and nothing is created.

Moving an Organization takes everything below it along. Identity, key, work and history stay the same. A move is refused when the new parent is the Organization itself, one of its descendants, unknown or archived, or when any Organization would end up below level five. Creating under such a parent is refused for the same reasons. When people reorganize at the same time, the result still follows [WORKSPACE-BR-0003](#workspace-br-0003--arrange-organizations-in-a-hierarchy); a move that no longer fits is refused. A refused change leaves every Organization as it was, and a change of an active Organization to its current name or parent changes nothing.

### WORKSPACE-FR-0004 — Archive and restore Organizations

An authorized manager archives an Organization that has no active child, and restores it later. The default Organization is never archived, and no Organization is deleted.

An archived Organization keeps its identity, place, work and history. Users who may read its work or access rules still can. Every change to it, its work or its access rules is refused: renaming, moving, adding a child, creating or changing Tickets, discussions, Fields, Types and Templates, and adding, editing, deleting or restoring comments. A deleted comment is still removed when its [retention time](tickets.md#ticket-fr-0015--keep-deleted-comments-only-for-the-retention-time) ends, because that deadline was fixed at its deletion. Its access rules are those that belong to the Organization itself. A rule of the Instance that names or applies to an archived Organization belongs to the Instance, so it can still be created and deleted. Restoring needs an active parent or no parent. Archiving an archived Organization or restoring an active one changes nothing. Work that is saved while the Organization is being archived is either completely kept or refused.

### WORKSPACE-FR-0005 — Work directly in an Organization

A User manages Tickets, discussions, Ticket Fields, Ticket Types and Templates in the selected Organization with the same rules as before ([Tickets](tickets.md)). A Project is not needed. A resource of another Organization is treated as unknown, also when its identity is given directly. In a Project a User manages the same things of that Project alone, and everything in this section about an Organization holds for the Project. Filters, sorting, counts, expression suggestions and access rules use only the Fields and work of the selected Organization; an access rule that names a Field which that Organization does not have, or has with another type, cannot be evaluated there and therefore refuses access, whether it is an Allow or a Deny ([Effective permissions](access.md#effective-permissions)).

A User sees which Organizations they can open: those in which they may list Tickets, Ticket Types, Ticket Fields, the people of the Organization, Projects, Groups, Roles or access rules, also archived ones. The parent of such an Organization is named only when the User can open it too. An Organization that the User cannot open and one that does not exist are refused alike, so nobody learns that it exists. Losing the last permission takes the Organization out of the list at once.

### WORKSPACE-FR-0008 — Find people across an Organization and those below it

A User who may open the directory of an Organization sees its people: everybody who has a current relationship with a source, as [WORKSPACE-BR-0006](#workspace-br-0006--read-across-the-hierarchy-without-joining-it) allows. By default the only source is the Organization itself; the User can include the Organizations below. Each ACTIVE User other than the protected System User appears once, however many relationships they have, with every relationship that the User may see:

- a membership, or an engagement of one of its types, of a source;
- a membership of a Project in which a source takes part, with the sources that take part, and the sources that the person represents there today.

Records that have ended or have not started are not relationships of the directory. A person is **Direct** when a relationship that the User sees is a membership or an engagement of the Organization itself, and **Indirect** otherwise, so the mark never tells of a record that the User may not read. Groups, Roles and access are no relationships. Entries of the directory are not links. People are searched by name and username, and narrowed to one source or to one kind of relationship, which keeps those who have such a relationship and still shows all of theirs. They are ordered by name.

### WORKSPACE-FR-0009 — Find Projects across an Organization and those below it

The directory lists the Projects in which its sources take part, as [WORKSPACE-BR-0006](#workspace-br-0006--read-across-the-hierarchy-without-joining-it) allows. A Project appears once, also when several sources take part in it, with each of those sources and whether it owns or contributes, also archived Projects. Projects are searched by name and key, narrowed to one source, and ordered by name. Two Projects can have the same key when no Organization takes part in both, so the Organizations tell them apart.

### WORKSPACE-FR-0006 — Organizations are part of every installation

Organizations are a core capability and no optional feature. Every installation has the default Organization. An authorized User creates more of them without changing a setting or restarting, and a workspace with a single Organization offers no choice to somebody without Instance administration ([WORKSPACE-UI-0010](#workspace-ui-0010--switch-the-organization)). No setting, page or deployment option turns Organizations off; access rules alone decide who may use what.

### WORKSPACE-FR-0007 — Invite Organizations to a Project and end their participation

**Actor:** A person authorized to manage the Projects of an Organization. It is a permission of that Organization, given by its Organization Administrator Role, and it gives no access in any Project.

**Invite.** For a Project that their Organization owns, the actor invites another active Organization by its exact key, as Owner or Contributor. An unknown and an archived Organization get one and the same answer; no list of Organizations is offered. A Project has at most one open invitation for an Organization. Nobody is invited in a role that they already have, and an owner is not invited at all: only it can become a contributor. An owner withdraws an open invitation. An open invitation also ends when the Organization that sent it stops being an owner, or when an invited contributor leaves. An invitation does not tell whether the invited Organization has a Project with the same key.

**Accept or decline.** A person authorized to manage the Projects of the invited Organization sees the name and key of the Project, the offered role and the owning Organizations, and accepts or declines. Accepting is refused, and nothing changes, when the Organization takes part in another Project with the same key, when it is archived or when the Project is read-only. A person who may manage the Projects of both Organizations adds the other one at once, without an open invitation.

**Change the role.** A contributor becomes an owner by an invitation as above. An owner becomes a contributor only by its own decision.

**End participation.** An Organization ends its own participation. An owner also ends that of a contributor. To hand a Project over, an owner invites the new owner and, after it accepted, ends its own participation.

**Business rules (WORKSPACE-FR-0007):** The last owner neither leaves nor becomes a contributor, and neither does the last owner that is not archived while another owner is archived. Changes of participation made at the same time never leave a Project without such an owner; archiving an Organization is not limited by this rule and may leave a Project read-only. A read-only Project accepts no change of participation, except that an invitation is declined or withdrawn and that an Organization ends its own participation; the owner rule above does not keep a contributor from leaving. A refused change changes nothing. The history of the Project says who invited, accepted, declined, withdrew, changed a role or ended a participation, when, and for which Organization. Only owners read it; the history of an Organization does not repeat it.

Taking part is visible to the others: whoever manages the Projects of a participating or invited Organization sees the names and keys of the owners and of the other participating Organizations, and whether they are archived, also of those that they cannot open. Whoever may view the members of the Project sees the same of the participating Organizations ([USER-FR-0013](people.md#user-fr-0013--record-representations)). A key is part of the address of a shared Project. An invitation by exact key tells the inviter that the Organization exists.

### WORKSPACE-FR-0002 — Provision and archive Projects

Every new Project starts active with an explicit administrator grant for at least one named User, who may be its creator. Nobody receives an automatic membership or grant, and Organization resources, roles, access rules and settings are not copied into it. Authorized Organization administrators can create a Project and provision its initial Project administrators. Those of an owning Organization can rename it and archive or restore it. An archived Project retains its identity, resources, membership, access rules and history. Users who still have read permission can read archived data; resource, membership, access-rule and configuration changes are refused while the Project is archived. Project administration lists show its archived state to authorized Organization administrators. V1 does not delete Projects or transfer resources between scopes; a change of owners ([WORKSPACE-FR-0007](#workspace-fr-0007--invite-organizations-to-a-project-and-end-their-participation)) moves no resource.

A Project has a name of 1 to 200 characters that follows the same rules as the name of an Organization ([WORKSPACE-FR-0003](#workspace-fr-0003--create-rename-and-move-organizations)), and a key that never changes ([WORKSPACE-BR-0001](#workspace-br-0001--own-work-at-an-organization-or-project)). An authorized Organization administrator lists every Project in which the Organization takes part, and for those that it owns renames them and reads who changed their name, status and participating Organizations, when and how. Managing a Project gives no access in it. An archived Organization shows its Projects and manages none of them; a Project of which it is the only owner is read-only ([WORKSPACE-BR-0005](#workspace-br-0005--share-a-project-between-organizations)).

The **Projects** page of an Organization lists its Projects with name, key and status. **New project** opens a dialog with name, key and administrators, which suggests the key and the creator as the dialog for an Organization does ([WORKSPACE-UI-0011](#workspace-ui-0011--organizations)). Somebody who may not list People names an administrator by their exact username ([USER-FR-0012](people.md#user-fr-0012--find-a-person-by-username)). Each Project has the actions Open members for Users who can open it, Rename, View history and Archive or Restore. Archive asks for confirmation and says that the Project becomes read-only. When an action is refused, the dialog stays open with the reason and the entered values.

### INSTALLATION-FR-0007 — Provision the default Organization

Every successful first installation provisions exactly one Organization with stable identity and no required Project, with its [managed administrator Role and the admin account as its administrator](access.md#authorization-fr-0019--set-up-an-access-scope). A supported existing installation gains that same default Organization through a versioned data upgrade. Repeated or concurrent migration does not create duplicates or change existing business data. Before the first public release, databases with an earlier pre-release V1 checksum follow the repository's reset path; the product does not promise automatic upgrades from arbitrary development schemas.

### AUTHENTICATION-FR-0001 — Authenticate and maintain access

**AUTHENTICATION-FR-0001, AUTHENTICATION-FR-0002, AUTHENTICATION-FR-0003, AUTHENTICATION-FR-0004, AUTHENTICATION-FR-0005, AUTHENTICATION-BR-0001, AUTHENTICATION-BR-0002, AUTHENTICATION-BR-0003, AUTHENTICATION-BR-0004, AUTHENTICATION-BR-0005, AUTHENTICATION-BR-0006:** Only ACTIVE Users with valid credentials sign in; ACTIVE alone does not imply a usable password. The protected System User receives its initial credential during installation; the declared admin account has no initial password. Do not advertise admin as immediately able to sign in by default. A System Operator gives newly registered Users and the declared admin account their first password ([USER-FR-0009](people.md#user-fr-0009--set-a-persons-password)); other onboarding remains tracked in [#454](https://github.com/taskmigo/taskmigo/issues/454). Protected actions require valid identity and [access permission](access.md). Missing/invalid authentication requires authentication; authenticated but unauthorized actions are denied. Retention/deletion invalidates usable sign-in state; concurrent or stale credentials cannot restore access. Service identities cannot bypass the linked active-user and permission rules. Do not disclose secrets. The interactive sign-in session has a default inactivity limit of 30 minutes (AUTHENTICATION-FR-0003); this is not a universal expiry duration for every browser or service credential. Session continuity never replaces current User eligibility or authorization. No organization/realm selection, social login, SAML, MFA enrollment or integration self-registration is promised.

### INSTALLATION-FR-0001 — Install and maintain managed resources

**INSTALLATION-FR-0001, INSTALLATION-FR-0002, INSTALLATION-FR-0003, INSTALLATION-FR-0004, INSTALLATION-FR-0005, INSTALLATION-FR-0006, INSTALLATION-BR-0001, INSTALLATION-BR-0002:** Initialize declared managed identities, access and integrations coherently. Preserve stable managed identities and valid references on repeat execution; never adopt unmanaged integrations or expose credentials. Default resources include protected system User, admin User, global Group and associated Roles/Statements. Invalid/duplicate references cannot leave partial installation; unchanged secrets remain stable. Explicitly removed managed declarations are reconciled according to their lifecycle and protection rules; ordinary workspace data is not continuously managed. A supported upgrade preserves existing business data and applies only required historical transformations. A successful installation or upgrade records the installed product version; a downgrade to an older product version is rejected. The first-install decision is based on successful installation history, not merely presence of the System User. Pre-release historical database compatibility is not promised; released versions require an approved supported upgrade path preserving user data.

Always initialize declared shared Fields and Types on first installation, independent of example Ticket choice. Default: optional Description (text), Task Type with an initial Template referencing it without extra constraints. By default create one ordinary Task Ticket with System User creator, title Hello World! 👋, status OPEN and description:

> Welcome to Taskmigo!
>
> Your workspace is ready. This is your first ticket, created automatically during installation.
>
> Feel free to edit this ticket, explore custom fields, create your own ticket types, and start organizing your work.
>
> Happy tasking!

Disable only the example, not Fields or Types. Types referencing the same declared Field share identity. System Operator and Administrator may update Tickets through ordinary authorization; Basic User receives no special edit grant. Failure/concurrency cannot create partial or duplicate seed data. Restart, upgrade, later option changes and ordinary editing/deletion do not restore, duplicate or backfill business data. [Migration lifecycle](../architecture/migration-lifecycle.md) owns technical realization.

### AUTHENTICATION-FR-0006 — Mandatory password change

A temporary password that a System Operator set cannot establish normal workspace access. A valid temporary credential redirects sign-in to a dedicated password change form, which asks only for a different new password and its confirmation. The form opens only after the temporary password was accepted at sign-in and stops working when a System Operator sets another password. A successful change clears the requirement and requires fresh sign-in. Invalid input, cancellation and concurrent resets never clear or bypass the requirement. The shared policy requires at least 15 Unicode code points and at most 72 UTF-8 bytes with the current encoder. Previous interactive sessions and grants cannot be restored by stale credentials; unrelated service identities remain governed by their own linked-user eligibility and ACL. See [People](people.md).

## User Experience

### WORKSPACE-UI-0001 — Home

Present Taskmigo brand, Work, made clear. and clear Sign in action. Neutral space and indigo primary emphasis; wide layout gives message and brand visual room, compact prioritizes text and action. [Desktop](../design/screens/home/desktop-light.webp), [mobile](../design/screens/home/mobile-light.webp).

### AUTHENTICATION-UI-0001 — Sign in

Focused form, shown in the language the sign-in provider or browser prefers, with labeled username/password, primary Sign in, visible focus and safe error feedback. Wide screens pair form and brand/vision panel; compact hides secondary panel. Respect both themes and touch usability. No unsupported social sign-in/registration. [Desktop](../design/screens/login/desktop-light.webp), [dark](../design/screens/login/desktop-dark.webp), [mobile](../design/screens/login/mobile-light.webp).

### AUTHENTICATION-UI-0002 — Change password

A person who signs in with a temporary password sees **Change password** in the style of Sign in: new password with its requirements, confirmation, **Change password** and **Return to sign in**. A failure names no cause that reveals account data and clears the fields. While a field holds an entry, the browser asks with its own text before the page is closed, reloaded or left with Back; **Change password** and **Return to sign in** leave without asking. Success returns to Sign in with a confirmation.

### WORKSPACE-UI-0002 — Workspace shell

Overview is the signed-in entry. The shell shows one scope at a time, Instance administration or one Organization ([WORKSPACE-UI-0010](#workspace-ui-0010--switch-the-organization)). Instance administration shows permitted Users, Global groups and Global roles under Team, then Organizations and System settings. An Organization shows permitted Tickets, then People, Directory ([WORKSPACE-UI-0013](#workspace-ui-0013--organization-directory)), Groups and Roles under Team, and Organization settings. A Project shows permitted Tickets, then Members under Team, and Project settings. Users are accounts of the Instance; the People of an Organization are those with a membership, an engagement, Groups or Roles in it ([USER-FR-0011](people.md#user-fr-0011--list-the-people-of-an-organization)). Current destination has readable accent treatment. Desktop uses persistent collapsible sidebar and top bar; tablet compact rail; mobile navigation drawer. Content uses the full available width. Account menu offers account access, System/Light/Dark appearance, Theme color (Indigo or Blue) and Sign out. Theme color belongs to the account ([GENERAL-FR-0003](general.md#general-fr-0003--keep-display-preferences-on-the-account)). The desktop sidebar is 256 pixels wide. Sign out ends the user's current signed-in access. Show only the destinations that UI Statements show to the User ([AUTHORIZATION-BR-0039](access.md#screen-visibility)); a refused or failed decision never grants access. When the decisions cannot be read, say so and offer to try again ([AUTHORIZATION-UI-0007](access.md#authorization-ui-0007--parts-that-are-not-shown)). [Desktop](../design/screens/workspace/desktop-light.webp), [mobile](../design/screens/workspace/mobile-light.webp).

### WORKSPACE-UI-0003 — Overview

Show relevant destinations of the current scope for Tickets, Team and its Settings rather than fabricated analytics. Multi-column when space permits, stacked on compact screens; distinguish loading, confirmed absence of accessible resources and recoverable discovery failure. The workspace reference shows the entry experience.

### WORKSPACE-UI-0004 — Account

My account in the account menu opens Account as a dialog over the current page, at every size. It shows Signed in as the current account name and the Language setting (Follow sign-in provider, English, Tiếng Việt or 日本語; see [GENERAL-FR-0002](general.md#general-fr-0002--display-in-the-users-language)), the Time zone setting, and the Discussion order and Comment order settings (see [TICKET-FR-0012](tickets.md#ticket-fr-0012--order-discussions-and-comments)). A choice is saved and applied at once, so there is nothing to submit; when it cannot be saved, the dialog says so and keeps the previous choice. The page behind stays as it was, including text that is entered but not saved. On compact screens the navigation drawer closes when the dialog opens from its account menu. Closing the dialog gives focus back to where it was opened. Sign out stays in the account menu. Account has no page or address of its own. No profile/password editing implied. [Desktop](../design/screens/account/desktop-light.webp), [dark](../design/screens/account/desktop-dark.webp), [mobile](../design/screens/account/mobile-light.webp).

The Time zone setting shows the current time zone with its offset and the time it is there now. It opens a list of all supported time zones, each with its current offset, which loads again every time it opens. Searching by city, region, old or current name, or offset, with or without accents, finds entries without another request. Loading, a failed list with Try again, saving, saved and a failed change are distinct; saved appears only after the server confirms. See [GENERAL-FR-0004](general.md#general-fr-0004--show-times-in-the-accounts-time-zone).

### WORKSPACE-UI-0005 — Settings

Separate administration from everyday work. Each scope has its own settings page with only its destinations, named **System settings**, **Organization settings** or **Project settings**, with descriptive links. Project settings groups Ticket management (Ticket types and Ticket fields). System settings groups People & access (Access rules and ACL log) and System (Configuration, [Email](email.md#email-ui-0001--email-page) and Audit history). Organization settings groups Ticket management (Ticket types and Ticket fields) and Access in {Organization} ([AUTHORIZATION-UI-0006](access.md#authorization-ui-0006--access-of-an-organization)). Spacious responsive layout, neutral surfaces, loading and no available settings distinct. [Desktop](../design/screens/settings/desktop-light.webp), [mobile](../design/screens/settings/mobile-light.webp). Configuration also holds the [retention time of deleted comments](tickets.md#ticket-fr-0015--keep-deleted-comments-only-for-the-retention-time), shown only to users allowed to read it. Owning capability documents define permitted actions.

### WORKSPACE-UI-0006 — Content Card

Signed-in list, detail, form and settings pages place their title, description, actions, toolbar, body and pagination in one bordered, rounded primary card on a subtly tinted canvas, in both themes. The sidebar, top bar and breadcrumb stay outside the card. The card uses the available content width, its height follows its content in loading, empty, error and populated states, and it adds no nested cards, overflow or extra scrolling. Compact screens reduce outer margins and inner padding but keep the card boundary visible. Overview keeps its multiple cards; Home and Sign in are excluded. Behavior, labels and data do not change.

### WORKSPACE-UI-0007 — Warn before losing unsaved changes

When a user has entered or changed something that is not saved and is about to leave the page, ask before leaving. This covers following a link in the sidebar, the breadcrumb or the page, going back or forward in the browser, and signing out. The dialog says that the changes on this page are not saved and will be lost, and offers Keep editing and Discard changes. Keep editing, or dismissing the dialog, stays on the same page with every entered value. Discard changes continues to where the user was going. When the user closes or reloads the tab or opens another site, the browser asks with its own text. Browsers on iPhone and iPad cannot ask in these cases, so the changes are lost there without a warning. [Desktop](../design/screens/unsaved-changes/desktop-light.webp), [mobile](../design/screens/unsaved-changes/mobile-light.webp).

It applies to creating and editing Tickets, Ticket Types, Templates, Ticket Fields and People, to the Statement playground, to the [mail server](email.md#email-ui-0001--email-page), and to the **Set password** dialog ([USER-UI-0006](people.md#user-ui-0006--set-password)). Do not ask when nothing was entered, when every value is back to the saved one, after a successful save, when the user chooses the form's own Cancel, or when a link opens in a new tab. An expired session leads to sign-in without asking, because nothing can be saved any more.

### WORKSPACE-UI-0008 — Connecting to the workspace

While a signed-in page connects, blur the whole page behind a soft glow in the theme color and show one line in the middle of the window that says what is happening: Starting Taskmigo…. The line changes to Connecting workspace… only when that second step itself lasts longer than one second, so a quick connection shows a single line. A light sweep moves across the line. The page behind cannot be used until the connection is ready; the screen then fades out. To avoid a flicker, the screen stays for at least one second before it fades. A connection that takes longer adds no wait. With reduced motion, the line and the glow stand still.

If the connection fails, the line says Unable to connect to workspace, without the sweep, and offers Try again and Sign out. The screen covers both themes and all supported sizes. [Desktop](../design/screens/workspace-connecting/desktop-light.webp), [dark](../design/screens/workspace-connecting/desktop-dark.webp), [mobile](../design/screens/workspace-connecting/mobile-light.webp), [failure](../design/screens/workspace-failed/desktop-light.webp).

### WORKSPACE-UI-0009 — Time zone of the workspace

When the user never chose a time zone and the device uses a supported one other than UTC, workspace pages show one message above their content that blocks nothing: Your device uses Asia/Ho_Chi_Minh. Show times in this time zone? It offers Use Asia/Ho_Chi_Minh and Keep UTC. Either answer is saved as the user's time zone, so the message does not return on any device; choosing a time zone in Account ends it too. It names the place by its current name, also when the device reports an old one, and does not appear when the device reports a technical name. A failed save keeps the message with the reason.

The same place says that times are shown in UTC when the user's time zone cannot be read, with Try again, or when it is no longer supported.

### WORKSPACE-UI-0010 — Switch the Organization

The navigation names the current scope above the destinations and switches between scopes. The Projects that a User can open are listed below their Organization, and choosing one opens its Tickets. A User who can open a Project but not its Organization sees the name of that Organization and cannot open it. **Instance administration** stands above the Organizations, set apart from them, and is offered only to a User to whom UI Statements show a page of the Instance ([AUTHORIZATION-BR-0039](access.md#screen-visibility)). The switcher appears when there is another scope to choose: Instance administration, or an active Organization other than the selected one. Otherwise the navigation shows none; in an archived Organization, or one that the User cannot open, the switcher is the way back. Opening it places the focus in the search, lists the active Organizations that the User can open as an indented hierarchy with their names, marks the current scope and offers a search by name or key. Organizations with the same parent are ordered by name. An archived Organization appears only while it is selected or searched for, and is marked Archived. **Manage organizations** leads to the Organizations page of Instance administration and appears only when UI Statements show that page. On the compact rail the control shows only an icon with the name of the scope as its accessible name. The breadcrumb starts with the name of the current scope while there is another to choose.

Choosing an Organization opens its Tickets, and choosing Instance administration opens its first permitted page. The address says which scope a page belongs to: the address of a page of the Instance starts with `/instance`, that of a page of an Organization with `/org/` followed by the key of the Organization, also for the default one, and that of a page of a Project continues with `/project/` followed by the key of the Project. A copied link, a reload and the browser history therefore keep the scope. Overview belongs to no scope: it keeps the last scope of the tab, and the switcher shows it. Reloading it returns to the default Organization, or for a User who cannot open that one, to the first one that they can. The navigation shows the pages of the current scope that UI Statements show to the User ([AUTHORIZATION-BR-0039](access.md#screen-visibility)). Unsaved changes are protected as described in [WORKSPACE-UI-0007](#workspace-ui-0007--warn-before-losing-unsaved-changes). Data of the previous scope is never shown under the new one, not even while loading.

In an archived Organization or Project, the work pages say above their content that it is archived and read-only, and offer no action that creates or changes work. An address with an unknown Organization shows the same message as a page that the User may not see.

Open switcher: [Desktop](../design/screens/organization-switcher/desktop-light.webp), [mobile](../design/screens/organization-switcher/mobile-light.webp). Archived Organization: [Desktop](../design/screens/organization-archived/desktop-light.webp), [mobile](../design/screens/organization-archived/mobile-light.webp).

### WORKSPACE-UI-0012 — Shared Projects

The **Projects** page of an Organization lists every Project in which it takes part and says whether the Organization is its **Owner** or a **Contributor**. A shared Project also names its other Organizations, also those that the User cannot open. Open invitations for the Organization stand above the list, each with the Project, the offered role, the owners and **Accept** and **Decline**. A refused answer keeps the invitation with the reason; when the invitation is gone by then, the page still says that the answer was refused. An accepted or declined invitation is confirmed.

**Organizations** is an action of a Project. It lists the participating Organizations with their role and the open invitations, and offers what the actor may do: **Invite organization** with the exact key and the role, **Withdraw**, **Make contributor** and **Leave** for their own Organization, and **Remove** for a contributor. Leave and Remove ask for confirmation and say that members and their access in the Project stay, and that members stop representing the Organization. **Make contributor** asks for confirmation and says what the Organization can no longer do. An owner that may not leave is told that another owner is needed first. An invitation says whether the Organization was invited or takes part at once, and leaving is confirmed on the page. A contributor sees the Organizations and can only **Leave**.

A shared Project opens under each participating Organization, at `/org/` with the key of that Organization and `/project/` with the key of the Project. That address also works for a User with access in the Project who cannot open that Organization, so an address that somebody kept goes on working when others join. The switcher lists it once below each of them that the User can open. A User who can open none of them finds it once, below the name of one owner. At the address of an Organization that it is not listed below, the switcher marks one of these entries.

### WORKSPACE-UI-0011 — Organizations

Instance administration offers **Organizations** to Users to whom UI Statements show it ([AUTHORIZATION-BR-0039](access.md#screen-visibility)). The page lists every Organization as an indented hierarchy with name, key and status, ordered by name below the same parent, and distinguishes loading, failure with retry and populated states. **New organization** opens a dialog with name, key, parent and administrators. The creator is suggested as the administrator, except the System User, which cannot be one. The suggestion can be replaced by any other active people, but at least one is needed; the dialog says that only administrators have access from the start. In it, the key follows the name until the user edits it: without accents, in lowercase, with a hyphen for every other run of characters, and at most 100 characters. A name without any usable letter or digit leaves the key empty.

Each Organization has the actions Open tickets for Users who can open it, Rename, Move, View history and Archive or Restore. Move offers **No parent** and only the Organizations that can become its parent. The default Organization has no Archive. Archive asks for confirmation and says that the work becomes read-only. When an action is refused, the dialog stays open with the reason and the entered values. History shows newest first who changed what and when, and names a parent as it is called now. Compact screens keep the hierarchy readable without horizontal scrolling.

Page: [Desktop](../design/screens/organizations/desktop-light.webp), [mobile](../design/screens/organizations/mobile-light.webp). Create: [Desktop](../design/screens/organization-create/desktop-light.webp), [mobile](../design/screens/organization-create/mobile-light.webp). History: [Desktop](../design/screens/organization-history/desktop-light.webp), [mobile](../design/screens/organization-history/mobile-light.webp).

Use common color roles, typography, readable text/icons, visible focus and accessible progress/error/empty feedback. New actions require approved business behavior; evaluate both themes and five desktop/tablet/mobile sizes.

### WORKSPACE-UI-0013 — Organization directory

**Directory** in the navigation of an Organization opens its people and its Projects as two views of one page. A switch includes the Organizations below; it is off at first. Search, the choice of a source and, for people, of a kind of relationship narrow the view, and the number of results and the pages follow them. A person shows Direct or Indirect and each relationship with the Organization or Project that it comes from. A Project shows the Organizations through which it is listed, with their roles. Archived Organizations and Projects are marked. The page changes nothing. A change of the Organization in the switcher, of the signed-in User or of the hierarchy never leaves results of the previous one on screen. People: [desktop](../design/screens/organization-directory/desktop-light.webp), [mobile](../design/screens/organization-directory/mobile-light.webp). Projects: [desktop](../design/screens/organization-directory-projects/desktop-light.webp), [mobile](../design/screens/organization-directory-projects/mobile-light.webp).

## Acceptance Criteria

AUTHENTICATION-AC-0002, AUTHENTICATION-AC-0003, AUTHENTICATION-AC-0004, AUTHENTICATION-AC-0005, AUTHENTICATION-AC-0006, AUTHENTICATION-AC-0007, AUTHENTICATION-AC-0008: Verify valid/invalid sign-in, active-user checks, revoked/stale access, deletion races, permitted destinations, first installation with example enabled/disabled, stable identities, invalid references, atomic failure, managed ownership and repeat execution preserving edited data. Protocol and integration details belong to engineering.

### INSTALLATION-AC-0001 — Install without example Ticket

**Given** the first-install example option is disabled,

**When** the installation succeeds,

**Then** the declared shared Field and Ticket Type exist with their initial Template, but no example Ticket is created. Restart or upgrade does not backfill an example.

### AUTHENTICATION-AC-0009 — Replace a temporary password

**Given** a User whose password a System Operator set as temporary, **when** they sign in with it, **then** only the Change password form opens and no workspace, session or token is available. **When** they submit a mismatched confirmation, a weak password or the temporary password again, **then** the requirement stays. **When** they submit a valid new password, **then** they sign in with it and the temporary password no longer works. **Given** a System Operator sets another password meanwhile, **when** the earlier change is submitted, **then** it is refused. Opening the form without a proven temporary password leads to Sign in.

### AUTHENTICATION-AC-0001 — Revoke stale authentication

**Given** a User is signed in and subsequently becomes RETAINED or TOMBSTONE,

**When** the former User attempts a protected operation or renews an existing grant or session,

**Then** access is refused and no concurrent renewal restores usable authentication.

### INSTALLATION-AC-0002 — Repeat installation without restoring ordinary data

**Given** a successful initial installation and an example Ticket later edited or removed,

**When** installation or upgrade runs again,

**Then** managed identities remain stable and the example is neither duplicated nor restored.

### WORKSPACE-AC-0001 — Keep editing after a wrong click

**Given** a user is editing a Ticket and has changed its title without saving,

**When** the user follows a link to another page or goes back in the browser,

**Then** a dialog asks whether to leave without saving. Keep editing stays on the Ticket with the changed title; Discard changes opens the other page and the stored Ticket is unchanged.

### INSTALLATION-AC-0003 — Provision one default Organization

**Given** a fresh installation or a supported installed database that predates Organization provisioning,

**When** migration completes, including a repeated or concurrent attempt,

**Then** exactly one Organization with the deterministic default identity exists, no Project is created, existing work is preserved, and the default Organization is not duplicated.

### WORKSPACE-AC-0002 — Enforce Project parent and local identity

**Given** two Organizations and a Project stored under the first,

**When** a Project is stored under an unknown Organization or the same Project key is stored twice under one Organization,

**Then** each invalid row is rejected; the same Project key remains valid under the second Organization.

### WORKSPACE-AC-0003 — Keep permission within its explicit scope

**Given** a User has access to one Organization or Project but no grant in a parent, child or sibling scope,

**When** the User reads, changes, lists or searches resources in that other scope,

**Then** no resource, count or aggregate from the other scope is returned or changed. Organization administrator authority over Project lifecycle does not grant access to Project work.

### WORKSPACE-AC-0004 — Refuse an invalid or unavailable scope without fallback

**Given** an existing unscoped workspace flow or a scoped operation with a missing, unknown, unauthorized or parent-mismatched selection,

**When** the operation runs,

**Then** the existing flow uses the default Organization, while the invalid scoped operation is refused without falling back to the default Organization or another Project. Unknown and unauthorized scopes have the same user-facing outcome and reveal no scope data.

### WORKSPACE-AC-0005 — Provision and archive a Project with its approved defaults

**Given** an authorized Organization administrator creates a Project, then later archives and restores it,

**When** each lifecycle action succeeds,

**Then** the Project starts active with an explicit administrator grant for each named User and no copied Organization grants or resources. Archiving retains its identity and history, keeps authorized reads available, refuses resource, membership, access-rule and configuration changes, and restoration reopens the same Project.

### WORKSPACE-AC-0006 — Refuse a cycle and a sixth level

**Given** Organizations in a chain of five levels and a separate root with one child,

**When** a manager moves the first of the chain below one of its descendants, or moves the separate root below level four of the chain,

**Then** each move is refused and every Organization keeps its parent. Two moves made at the same time that together would form a cycle leave at most one of them in place.

### WORKSPACE-AC-0007 — Reorganize without losing work

**Given** an Organization with Tickets and two levels below it,

**When** a manager moves it under another root and later detaches it,

**Then** its identity, key, Tickets and everything below it are unchanged, and its history lists both moves with the previous and the new parent.

### WORKSPACE-AC-0008 — Keep an archived Organization readable

**Given** an Organization with Tickets, Types and an active child,

**When** a manager archives it,

**Then** this is refused until the child is archived or moved away. Once archived, authorized reads of its work succeed, every change to it or its work is refused without a partial result, and restoring makes the same work editable again.

### WORKSPACE-AC-0009 — Isolate work between Organizations

**Given** a parent, its child and an unrelated root, each with a Field and a Type under the same keys and with Tickets,

**When** a User lists, searches, counts, reads, changes or discusses work in one of them, also with the identity of a Ticket, Type, Template or Field of another,

**Then** only resources of the selected Organization are returned or changed, and the foreign identity gives the same result as an unknown one.

### WORKSPACE-AC-0010 — Own one Project together

**Given** two Organizations under unrelated roots and a Project of the first with Tickets, **when** the first invites the second as owner and a manager of the second accepts, **then** both list one and the same Project with the same identity, Tickets and history, and nothing is copied.

### WORKSPACE-AC-0011 — Join only with consent

**Given** an invitation, **when** nobody of the invited Organization accepted it, **then** the Organization does not take part. **Given** the invited Organization already has a Project with that key, **when** its manager accepts, **then** the acceptance is refused and both Projects stay as they were.

### WORKSPACE-AC-0012 — Keep an owner

**Given** a Project with two owners, **when** each of them leaves at the same time, **then** one of them stays. **When** the only owner tries to leave or to become a contributor, **then** this is refused.

### WORKSPACE-AC-0013 — Gain no access by taking part

**Given** an Organization that accepts an invitation, **when** its members and administrators without a grant in the Project open, list, search or count its work, **then** nothing is returned. **When** an Organization leaves, **then** grants in the Project stay and the Project can no longer be opened under that Organization.

### WORKSPACE-AC-0014 — Show each person once with where they come from

**Given** Organization A with a child B and a grandchild C, a person with a membership of A and an engagement of C, and a member of a Project of B without any membership, **when** a User who may read all of them opens the directory of A, **then** without the Organizations below only the first person and the members of the Projects of A appear; with them, the first person appears once as Direct with both relationships, the second once as Indirect with the Project and B, and nobody gains a membership or access.

### WORKSPACE-AC-0015 — Show nothing of a source that refuses

**Given** Organizations A, B below A and C below B, and a User who may read the directory of A and the people and Projects of A and C but not of B, **when** they open the directory of A with the Organizations below, **then** results, numbers and pages hold only A and C, and B appears nowhere. **Given** a User who may list Projects of B but not view the members of its Project, **then** the Project is listed and its members are not.

### WORKSPACE-AC-0016 — Follow the hierarchy

**Given** a person who appears through B below A, **when** B moves under an unrelated root D, **then** the directory of A no longer shows them through B and the directory of D does, with the same records.

### WORKSPACE-AC-0017 — List a shared Project once

**Given** a Project that two Organizations below A take part in, **when** the directory of A includes them, **then** the Project is counted and listed once and names both with their roles.
