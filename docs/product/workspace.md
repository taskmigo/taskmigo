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

One Taskmigo Instance is one application deployment, not a tenant. An Organization is the top-level business owner. A Project belongs to exactly one Organization. Organization and Project keys are stable machine identities of one to 100 lowercase ASCII letters or digits separated by single hyphens; input is trimmed and lowercased before validation. Organization keys are unique in the Instance. Project keys are unique within one Organization and may be reused in another Organization. Names are display values and may be changed independently of keys. V1 has no nested Organizations.

### WORKSPACE-BR-0002 — Keep Organization and Project permissions separate

An Organization and each Project independently own their work, membership assignments, access rules, roles, configuration and applicable domain resources. User accounts, credentials, sessions and system-wide settings belong to the Taskmigo Instance. Sharing a User identity or the deployment does not share permissions. Membership or administration in one scope grants no access to its parent, child or sibling scopes unless the User receives a separate explicit grant there.

[Access control](access.md#access-scopes) defines how access rules of the Instance and of a scope work together.

An authorized Organization administrator may create and archive or restore Projects and provision their initial Project administrators. That authority does not grant access to Project work. A Project administrator acts only within that Project. The creator of a Project receives a Project administrator grant when they are named as one of its first administrators and may be; no Organization membership, other Project grant, resource or setting is copied into the new Project. Any capability-specific Project defaults are provisioned inside that Project.

## Functional Requirements

### WORKSPACE-FR-0001 — Select and validate a work scope

After sign-in, a User selects an accessible Organization and, when needed, one of its Projects in the workspace. Sign-in remains instance-wide and does not select an Organization. Existing unscoped workspace flows continue to operate in the deterministic default Organization. A scoped link or operation names its Organization and optional Project explicitly, and navigation keeps that selection. A selected scope never grants permission by itself. Before each operation, the system checks that the Organization and Project exist, that the Project belongs to that Organization, and that the User currently has permission in the exact selected scope. Revoked permission stops later reads and changes, including from an already open page. Missing required scope, unknown scope, mismatched parent and denied access are refused; none falls back to the default Organization or another Project, and the user-facing result does not reveal whether an inaccessible scope exists.

### WORKSPACE-FR-0002 — Provision and archive Projects

Every new Project starts active with an explicit administrator grant for at least one named User, who may be its creator. Nobody receives an automatic membership or grant, and Organization resources, roles, access rules and settings are not copied into it. Authorized Organization administrators can create a Project, provision its initial Project administrators, and archive or restore it. An archived Project retains its identity, resources, membership, access rules and history. Users who still have read permission can read archived data; resource, membership, access-rule and configuration changes are refused while the Project is archived. Project administration lists show its archived state to authorized Organization administrators. V1 does not delete Projects or transfer resources between scopes.

### INSTALLATION-FR-0007 — Provision the default Organization

Every successful first installation provisions exactly one Organization with stable identity and no required Project, with its [managed administrator Role and the admin account as its administrator](access.md#authorization-fr-0019--set-up-an-access-scope). A supported existing installation gains that same default Organization through a versioned data upgrade. Repeated or concurrent migration does not create duplicates or change existing business data. Before the first public release, databases with an earlier pre-release V1 checksum follow the repository's reset path; the product does not promise automatic upgrades from arbitrary development schemas.

### AUTHENTICATION-FR-0001 — Authenticate and maintain access

**AUTHENTICATION-FR-0001, AUTHENTICATION-FR-0002, AUTHENTICATION-FR-0003, AUTHENTICATION-FR-0004, AUTHENTICATION-FR-0005, AUTHENTICATION-BR-0001, AUTHENTICATION-BR-0002, AUTHENTICATION-BR-0003, AUTHENTICATION-BR-0004, AUTHENTICATION-BR-0005, AUTHENTICATION-BR-0006:** Only ACTIVE Users with valid credentials sign in; ACTIVE alone does not imply a usable password. The protected System User receives its initial credential during installation; the declared admin account has no initial password. Do not advertise admin as immediately able to sign in by default. An authorized manager gives newly registered Users and the declared admin account their first password ([USER-FR-0009](people.md#user-fr-0009--set-a-persons-password)); other onboarding remains tracked in [#454](https://github.com/taskmigo/taskmigo/issues/454). Protected actions require valid identity and [access permission](access.md). Missing/invalid authentication requires authentication; authenticated but unauthorized actions are denied. Retention/deletion invalidates usable sign-in state; concurrent or stale credentials cannot restore access. Service identities cannot bypass the linked active-user and permission rules. Do not disclose secrets. The interactive sign-in session has a default inactivity limit of 30 minutes (AUTHENTICATION-FR-0003); this is not a universal expiry duration for every browser or service credential. Session continuity never replaces current User eligibility or authorization. No organization/realm selection, social login, SAML, MFA enrollment or integration self-registration is promised.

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

An administrator-set temporary password cannot establish normal workspace access. A valid temporary credential redirects sign-in to a dedicated password change form, which asks only for a different new password and its confirmation. The form opens only after the temporary password was accepted at sign-in and stops working when a manager sets another password. A successful change clears the requirement and requires fresh sign-in. Invalid input, cancellation and concurrent resets never clear or bypass the requirement. The shared policy requires at least 15 Unicode code points and at most 72 UTF-8 bytes with the current encoder. Previous interactive sessions and grants cannot be restored by stale credentials; unrelated service identities remain governed by their own linked-user eligibility and ACL. See [People](people.md).

## User Experience

### WORKSPACE-UI-0001 — Home

Present Taskmigo brand, Work, made clear. and clear Sign in action. Neutral space and indigo primary emphasis; wide layout gives message and brand visual room, compact prioritizes text and action. [Desktop](../design/screens/home/desktop-light.webp), [mobile](../design/screens/home/mobile-light.webp).

### AUTHENTICATION-UI-0001 — Sign in

Focused form, shown in the language the sign-in provider or browser prefers, with labeled username/password, primary Sign in, visible focus and safe error feedback. Wide screens pair form and brand/vision panel; compact hides secondary panel. Respect both themes and touch usability. No unsupported social sign-in/registration. [Desktop](../design/screens/login/desktop-light.webp), [dark](../design/screens/login/desktop-dark.webp), [mobile](../design/screens/login/mobile-light.webp).

### AUTHENTICATION-UI-0002 — Change password

A person who signs in with a temporary password sees **Change password** in the style of Sign in: new password with its requirements, confirmation, **Change password** and **Return to sign in**. A failure names no cause that reveals account data and clears the fields. While a field holds an entry, the browser asks with its own text before the page is closed, reloaded or left with Back; **Change password** and **Return to sign in** leave without asking. Success returns to Sign in with a confirmation.

### WORKSPACE-UI-0002 — Workspace shell

Overview is the signed-in entry; show permitted Tickets, Team (People and Groups) and Settings. Current destination has readable accent treatment. Desktop uses persistent collapsible sidebar and top bar; tablet compact rail; mobile navigation drawer. Content uses the full available width. Account menu offers account access, System/Light/Dark appearance, Theme color (Indigo or Blue) and Sign out. Theme color belongs to the account ([GENERAL-FR-0003](general.md#general-fr-0003--keep-display-preferences-on-the-account)). The desktop sidebar is 256 pixels wide. Sign out ends the user's current signed-in access. Show confirmed readable destinations only; denied or failed discovery must never grant access. The current navigation conflates failed discovery with unavailable destinations; recovery is tracked in [#457](https://github.com/taskmigo/taskmigo/issues/457). [Desktop](../design/screens/workspace/desktop-light.webp), [mobile](../design/screens/workspace/mobile-light.webp).

### WORKSPACE-UI-0003 — Overview

Show relevant destinations for Tickets, Team and Settings rather than fabricated analytics. Multi-column when space permits, stacked on compact screens; distinguish loading, confirmed absence of accessible resources and recoverable discovery failure. The workspace reference shows the entry experience.

### WORKSPACE-UI-0004 — Account

My account in the account menu opens Account as a dialog over the current page, at every size. It shows Signed in as the current account name and the Language setting (Follow sign-in provider, English, Tiếng Việt or 日本語; see [GENERAL-FR-0002](general.md#general-fr-0002--display-in-the-users-language)), the Time zone setting, and the Discussion order and Comment order settings (see [TICKET-FR-0012](tickets.md#ticket-fr-0012--order-discussions-and-comments)). A choice is saved and applied at once, so there is nothing to submit; when it cannot be saved, the dialog says so and keeps the previous choice. The page behind stays as it was, including text that is entered but not saved. On compact screens the navigation drawer closes when the dialog opens from its account menu. Closing the dialog gives focus back to where it was opened. Sign out stays in the account menu. Account has no page or address of its own. No profile/password editing implied. [Desktop](../design/screens/account/desktop-light.webp), [dark](../design/screens/account/desktop-dark.webp), [mobile](../design/screens/account/mobile-light.webp).

The Time zone setting shows the current time zone with its offset and the time it is there now. It opens a list of all supported time zones, each with its current offset, which loads again every time it opens. Searching by city, region, old or current name, or offset, with or without accents, finds entries without another request. Loading, a failed list with Try again, saving, saved and a failed change are distinct; saved appears only after the server confirms. See [GENERAL-FR-0004](general.md#general-fr-0004--show-times-in-the-accounts-time-zone).

### WORKSPACE-UI-0005 — Settings

Separate administration from everyday work. Group permitted destinations under Ticket management (Ticket types and Ticket fields), People & access (Roles and Access rules), and System (Configuration and Audit history), with descriptive links. Spacious responsive layout, neutral surfaces, loading and no available settings distinct. [Desktop](../design/screens/settings/desktop-light.webp), [mobile](../design/screens/settings/mobile-light.webp). Configuration also holds the [retention time of deleted comments](tickets.md#ticket-fr-0015--keep-deleted-comments-only-for-the-retention-time), shown only to users allowed to read it. Owning capability documents define permitted actions.

### WORKSPACE-UI-0006 — Content Card

Signed-in list, detail, form and settings pages place their title, description, actions, toolbar, body and pagination in one bordered, rounded primary card on a subtly tinted canvas, in both themes. The sidebar, top bar and breadcrumb stay outside the card. The card uses the available content width, its height follows its content in loading, empty, error and populated states, and it adds no nested cards, overflow or extra scrolling. Compact screens reduce outer margins and inner padding but keep the card boundary visible. Overview keeps its multiple cards; Home and Sign in are excluded. Behavior, labels and data do not change.

### WORKSPACE-UI-0007 — Warn before losing unsaved changes

When a user has entered or changed something that is not saved and is about to leave the page, ask before leaving. This covers following a link in the sidebar, the breadcrumb or the page, going back or forward in the browser, and signing out. The dialog says that the changes on this page are not saved and will be lost, and offers Keep editing and Discard changes. Keep editing, or dismissing the dialog, stays on the same page with every entered value. Discard changes continues to where the user was going. When the user closes or reloads the tab or opens another site, the browser asks with its own text. Browsers on iPhone and iPad cannot ask in these cases, so the changes are lost there without a warning. [Desktop](../design/screens/unsaved-changes/desktop-light.webp), [mobile](../design/screens/unsaved-changes/mobile-light.webp).

It applies to creating and editing Tickets, Ticket Types, Templates, Ticket Fields and People, to the Statement playground, and to the **Set password** dialog ([USER-UI-0006](people.md#user-ui-0006--set-password)). Do not ask when nothing was entered, when every value is back to the saved one, after a successful save, when the user chooses the form's own Cancel, or when a link opens in a new tab. An expired session leads to sign-in without asking, because nothing can be saved any more.

### WORKSPACE-UI-0008 — Connecting to the workspace

While a signed-in page connects, blur the whole page behind a soft glow in the theme color and show one line in the middle of the window that says what is happening: Starting Taskmigo…. The line changes to Connecting workspace… only when that second step itself lasts longer than one second, so a quick connection shows a single line. A light sweep moves across the line. The page behind cannot be used until the connection is ready; the screen then fades out. To avoid a flicker, the screen stays for at least one second before it fades. A connection that takes longer adds no wait. With reduced motion, the line and the glow stand still.

If the connection fails, the line says Unable to connect to workspace, without the sweep, and offers Try again and Sign out. The screen covers both themes and all supported sizes. [Desktop](../design/screens/workspace-connecting/desktop-light.webp), [dark](../design/screens/workspace-connecting/desktop-dark.webp), [mobile](../design/screens/workspace-connecting/mobile-light.webp), [failure](../design/screens/workspace-failed/desktop-light.webp).

### WORKSPACE-UI-0009 — Time zone of the workspace

When the user never chose a time zone and the device uses a supported one other than UTC, workspace pages show one message above their content that blocks nothing: Your device uses Asia/Ho_Chi_Minh. Show times in this time zone? It offers Use Asia/Ho_Chi_Minh and Keep UTC. Either answer is saved as the user's time zone, so the message does not return on any device; choosing a time zone in Account ends it too. It names the place by its current name, also when the device reports an old one, and does not appear when the device reports a technical name. A failed save keeps the message with the reason.

The same place says that times are shown in UTC when the user's time zone cannot be read, with Try again, or when it is no longer supported.

Use common color roles, typography, readable text/icons, visible focus and accessible progress/error/empty feedback. New actions require approved business behavior; evaluate both themes and five desktop/tablet/mobile sizes.

## Acceptance Criteria

AUTHENTICATION-AC-0002, AUTHENTICATION-AC-0003, AUTHENTICATION-AC-0004, AUTHENTICATION-AC-0005, AUTHENTICATION-AC-0006, AUTHENTICATION-AC-0007, AUTHENTICATION-AC-0008: Verify valid/invalid sign-in, active-user checks, revoked/stale access, deletion races, permitted destinations, first installation with example enabled/disabled, stable identities, invalid references, atomic failure, managed ownership and repeat execution preserving edited data. Protocol and integration details belong to engineering.

### INSTALLATION-AC-0001 — Install without example Ticket

**Given** the first-install example option is disabled,

**When** the installation succeeds,

**Then** the declared shared Field and Ticket Type exist with their initial Template, but no example Ticket is created. Restart or upgrade does not backfill an example.

### AUTHENTICATION-AC-0009 — Replace a temporary password

**Given** a User whose manager set a temporary password, **when** they sign in with it, **then** only the Change password form opens and no workspace, session or token is available. **When** they submit a mismatched confirmation, a weak password or the temporary password again, **then** the requirement stays. **When** they submit a valid new password, **then** they sign in with it and the temporary password no longer works. **Given** the manager sets another password meanwhile, **when** the earlier change is submitted, **then** it is refused. Opening the form without a proven temporary password leads to Sign in.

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
