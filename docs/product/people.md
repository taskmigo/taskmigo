---
type: Product Specification
title: "People, groups and retention"
description: "User registration, groups, retention and identity privacy."
tags:
  - identity
  - people
  - retention
---

# People, groups and retention

## Overview

People represent workspace identities; Groups organize them in a hierarchy. Authorized managers register Users and Groups, assign access and manage retention. [Access](access.md) owns grant semantics; [Workspace](workspace.md) owns sign-in and installation behavior.

## Actors and Permissions

Authorized managers register Users and Groups, configure retention and manage access through Roles and Groups. Visibility and mutation restrictions follow [Access control](access.md). The protected System User is never deletable.

## Business Model

Users retain stable identity through their lifecycle. Groups can contain child Groups and contribute Roles. Direct assignments are distinct from inherited access.

### USER-BR-0006 — Keep membership, engagement and access apart

An Organization keeps two kinds of record about a person. A **membership** says that the person belongs to the Organization. An **engagement** says how the person works with it, and is one of **Employee**, which is internal, or **Contractor**, **Partner** or **Guest**, which are external. A person can have either record without the other, and any number of Organizations can hold records about the same person.

A Project keeps memberships only, apart from those of its Organization, and says with [representations](#user-br-0008--represent-participating-organizations) on whose behalf a member works there: neither membership is inferred from the other. Neither record gives a permission, and neither is inferred: not from the other one, not from the hierarchy of Organizations, not from access and not from a Project. Recording, changing or ending one changes no Group, Role or Statement of anybody.

### USER-BR-0007 — Date and preserve records

Every record has a start date and an optional end date, which is its last day and is never before the start date; both lie from 1900-01-01 through 9999-12-31. By the date in UTC it is **Upcoming** before its start date, **Current** from its start date through its end date, and **Ended** after that.

Two memberships of one person in one Organization or in one Project never share a day, and neither do two engagements of the same type. Engagements of different types may. Somebody who comes back gets a new record. A record that has started is never removed; an Upcoming one can be. A started record stays started: its start date can be corrected but never moved after today. An Ended record stays ended: its dates can be corrected, but its end date stays before today. A record entered by mistake that has started cannot be removed; end it on its start date. Deleting a User ([Deletion and privacy](#deletion-and-privacy)) ends their Current records on that day and removes their Upcoming ones in every Organization, also an archived one, together with the rest of their access. Ended records stay with the stable identity.

### USER-BR-0008 — Represent participating Organizations

A member of a Project explicitly represents none, one or several of the Organizations that [take part in the Project](workspace.md#workspace-br-0005--share-a-project-between-organizations), as owners or contributors. A **representation** says on whose behalf the person works in the Project. Nothing creates one by itself: not a membership or an engagement in an Organization, not access, and not the Organization in which the Project was created. It says nothing about employment or membership, and it gives no permission.

A representation belongs to one membership of the person in the Project and covers only days of that membership. It is dated and preserved as [USER-BR-0007](#user-br-0007--date-and-preserve-records) says for records. Two representations of one Organization by one person in one Project never share a day; representations of different Organizations may.

A representation follows what it depends on:

- When the days of a membership change, its representations are cut to the new days. A membership that is made longer lengthens none of them. An Upcoming one with no day left is removed. A change that would leave a started one without any day is refused. Removing an Upcoming membership removes its representations.
- When an Organization [stops taking part](workspace.md#workspace-fr-0007--invite-organizations-to-a-project-and-end-their-participation), its Current representations in the Project end that day and its Upcoming ones are removed. Ended ones stay. Until that day is over, a representation that ended this way still reads as Current. Taking part again restores none.
- Deleting a User treats representations like memberships ([USER-BR-0007](#user-br-0007--date-and-preserve-records)).

### USER-BR-0009 — Name the Organization that manages an account

An account can have at most one **managing Organization**, the Organization that is responsible for it. An account without one is **Instance-managed**, as every account is when it is created. The managing Organization is not a membership or an engagement, creates neither, and gives no permission to anybody; changing it changes no record, Group, Role, Statement, session or password, and never the User ID. A deleted account keeps it while it is retained, and loses it when it becomes a TOMBSTONE.

## Lifecycle

**USER-BR-0001, USER-BR-0002:** User states are ACTIVE, SUSPENDED, DISABLED, RETAINED and TOMBSTONE. Identity remains stable; record first retention and tombstone dates only when applicable. Only ACTIVE Users authenticate.

### Deletion and privacy

**USER-BR-0003:** A User cannot delete the account they are signed in with. This applies to every route to deletion, not only the screen.

**USER-BR-0004:** A User cannot change the profile or access of the account they are signed in with. This applies to every route to updating, not only the screen.

### Global membership

**USER-BR-0005:** Every User, including installed and privileged Users, is a member of the installed Global Group and has the Basic User Role through it. Nobody, on any route, can take a User out of Global: a change of Groups that leaves it out is refused and changes nothing. Membership is added to what is selected and is never duplicated. Retention and tombstone are the exception: they revoke all memberships as USER-RETENTION-FR-0002 and USER-RETENTION-FR-0010 say. Audit records the Groups a User actually joined. The Basic User that comes from Global is the baseline of every User, so it needs no delegation from whoever registers one (AUTHORIZATION-BR-0036). Basic User lets a User list Groups and see Global there; on its own it shows no other Group and does not open a Group's page. A matching Deny still wins, as for any Statement.

**USER-RETENTION-FR-0002, USER-RETENTION-FR-0003, USER-RETENTION-FR-0004, USER-RETENTION-FR-0005, USER-RETENTION-FR-0006, USER-RETENTION-FR-0007, USER-RETENTION-BR-0001, USER-RETENTION-BR-0002, USER-RETENTION-BR-0003, USER-RETENTION-BR-0004, USER-RETENTION-BR-0005, USER-RETENTION-BR-0006, USER-RETENTION-BR-0007:** The protected System User cannot be deleted regardless of permission. Ordinary deletion, access revocation and required audit succeed or fail together. Zero-day retention immediately produces TOMBSTONE, without synthetic RETAINED state or retention date. Positive duration sets RETAINED, records initial retention time, revokes existing direct grants, memberships and sessions, and retains identifying profile data during retention. RETAINED and TOMBSTONE are not editable; repeated deletion of a retained User fails.

**USER-RETENTION-FR-0010, USER-RETENTION-BR-0009, USER-RETENTION-BR-0010, USER-RETENTION-BR-0011, USER-RETENTION-BR-0012:** At expiration, terminal TOMBSTONE erases username, names, emails, credentials and [account settings](general.md) and removes remaining access, while retaining stable identity and lifecycle dates and preserving Ticket/Audit relationships. Scrub identifying historical values under [Audit](audit.md). Revoked access cannot be recreated by stale or concurrent sign-in/session changes, and erased settings cannot be restored by a late change (USER-RETENTION-FR-0010, USER-RETENTION-BR-0009, USER-RETENTION-BR-0010, USER-RETENTION-BR-0011, USER-RETENTION-BR-0012).

**USER-RETENTION-FR-0008, USER-RETENTION-FR-0009:** Evaluate eligibility on the hourly processing cycle using current effective retention. A retained User is eligible when elapsed time since first retention is at least the effective duration; changing the setting never resets the original retention date. A failed cleanup cannot commit partial tombstone or prevent independent eligible Users from being processed. Concurrent cleanup cannot repeat conflicting changes.

## Business Rules

### Configuration and visibility

**USER-RETENTION-FR-0011, USER-RETENTION-FR-0012, USER-RETENTION-FR-0013, USER-RETENTION-FR-0001, USER-RETENTION-BR-0008:** Default retention is 30 days. Authorized managers change it to a whole nonnegative number of 24-hour days; equivalent one-day duration is accepted; fractional, sub-day or negative input fails. Omitted changes leave previous setting unchanged; unknown or invalid settings do not save. Use the effective setting at the next expiry cycle. Exclude TOMBSTONE from ordinary lists and lookups. RETAINED visibility depends on permission, not a blanket operator exemption. The installed Administrator rule excludes the protected System User from People, while System Operator may see it; [search](search.md) applies to authorized totals/results.

## Functional Requirements

### USER-FR-0004 — Register a User

**Actor:** An authorized manager.

**Preconditions:** A nonblank username, first and last name; valid emails if supplied; existing referenced Roles and Groups.

**Business rules (USER-FR-0004, USER-FR-0005, USER-FR-0006, USER-FR-0001, USER-FR-0002):** Reject the reserved username system. Trim names and username, normalize email addresses by trimming and lowercasing, remove duplicates and derive display name from the profile names. Validate all initial associations; failure leaves no User, partial assignment or successful creation audit. Registration does not provide sign-in credentials. Every registered User also joins the Global Group, whether or not it was selected, and inherits the Basic User Role through it (USER-BR-0005). Omitted Role and Group selections are otherwise empty. When the Global Group is not installed, registration is refused.

**Expected outcome:** One ACTIVE User with stable identity and the requested valid initial assignments.

### USER-FR-0008 — Update a User

**Actor:** An authorized manager.

**Preconditions:** The User is visible to the manager, is not RETAINED or TOMBSTONE and is not the protected System User; the first and last name are nonblank; supplied emails are valid; referenced Roles and Groups exist.

**Business rules (USER-FR-0008):** The username is the User's identity and does not change. Names and emails are normalized as at registration and the display name is derived again. A supplied Role or Group list replaces the User's direct assignments; omitted parts stay as they are. The profile, Role and Group changes and their audit succeed or fail together, and any invalid reference, duplicate email or retained target leaves the User unchanged. A User cannot change the account they are signed in with, on any route.

**Expected outcome:** The User holds exactly the requested profile and direct assignments, and one audit entry records what changed. A request that changes nothing records nothing.

### USER-FR-0009 — Set a person's password

**Actor:** A System Operator.

**Preconditions:** The actor has the System Operator Role, directly or through a Group or a Role. The target is another ACTIVE human User. The signed-in User, the protected System User and inactive Users cannot be targeted. Nobody else may set another User's password, whatever Allows they have: an installed Deny covers every other User ([installed access defaults](access.md#installed-access-defaults)). A System Operator still needs the Request and Object Allows, and any Deny applies. When the password is stored, the actor's Role and account are checked again: the change is refused if the Role was taken away meanwhile, or if the actor's account can no longer sign in (deleted, suspended, disabled, password replaced or required to change). No other Role hierarchy is imposed.

**Business rules (USER-FR-0009):** The System Operator enters only the new password and its confirmation, never the User's current password or their own. The new password follows the [shared policy](workspace.md#authentication-fr-0006--mandatory-password-change). A temporary password must be replaced before normal sign-in; a permanent password clears that requirement. Profile, Roles, Groups and state do not change. The password, the end of all previous interactive sessions and grants, and the audit entry succeed or fail together. Password values and hashes are never returned, audited, logged or available to rules.

**Expected outcome:** Only the new password works, and history records that the password changed, never its value.

### USER-FR-0014 — Set the managing Organization of an account

**Actor:** A manager of the Instance who may set it. The installed Administrator and System Operator may; no access given in an Organization or a Project does.

**Preconditions:** The target is another human User that is neither RETAINED nor TOMBSTONE, is not the protected System User and has no Instance access beyond that of the [Global Group](#global-membership): no Role or Group of the Instance that gives more than Basic User. The new Organization, if any, exists and is not archived.

**Business rules (USER-FR-0014):** The manager sets a managing Organization, changes it directly to another, also away from an archived one, or returns the account to Instance management. Neither Organization accepts the change, and it takes effect with the next request. The change names the managing Organization that the manager read; when it is no longer the stored one, the change is refused and nothing changes. Choosing the stored Organization again changes and records nothing. Every refusal of the target also applies to a direct request and while other changes run at the same time. Access given later does not clear the relationship. Each change and its audit succeed or fail together; the audit belongs to the person and records the old and new Organization.

### USER-FR-0010 — Record memberships and engagements

**Actor:** A manager authorized in the Organization, or for the memberships of a Project, in the Project.

**Preconditions:** The person is an ACTIVE User other than the protected System User; any other identity reads as a User that does not exist. The Organization and the Project are active.

**Business rules (USER-FR-0010):** The manager adds a record with its start date and optionally its end date, later changes those dates, and removes a record that has not started. Ending a record means giving it an end date. The type of an engagement never changes. A change that would break [USER-BR-0007](#user-br-0007--date-and-preserve-records) is refused and nothing changes, also when two managers act at once. A change of a record that somebody else changed since it was read is refused. Permission to change memberships and permission to change engagements are separate from each other, from permission to view them and from permission to manage People or access. A manager may record their own membership and engagements, because these give no permission. Each added, changed or removed record and its audit succeed or fail together; the audit belongs to the person and names the Organization or Project. Deleting a person audits each record it ends or removes. An archived Organization or Project shows its records and refuses every change.

### USER-FR-0011 — List the people of an Organization

A manager authorized to view the people of an Organization lists every ACTIVE User who has a membership or an engagement there, of any date, or who has Groups or Roles there, and every account that the Organization [manages](#user-br-0009--name-the-organization-that-manages-an-account), also one without any record or access there, searches them by username and name, and opens one of them with every membership and engagement, newest start first. A managed account also shows its username, name, email addresses and status; a SUSPENDED or DISABLED one is listed with that status, and a RETAINED or TOMBSTONE one is not listed. Its records cannot be changed while it is not ACTIVE. Another Organization learns nothing about who manages an account. One permission covers reading both kinds of record. Somebody who has nothing there opens only for a manager who may add them: one who may list People or find them by username. To anybody else they read as unknown. Groups and Roles, and the people who have nothing but those, are shown only to a viewer who may also list access there ([AUTHORIZATION-FR-0018](access.md#authorization-fr-0018--manage-access-in-an-access-scope)). Records of another Organization are never shown or counted in this list; the [Organization directory](workspace.md#workspace-br-0006--read-across-the-hierarchy-without-joining-it) is a separate view that reads the Organizations below.

A manager authorized to view the members of a Project lists every ACTIVE User who has a membership there, of any date, searches them in the same way and opens one of them with the memberships of that Project only. Somebody without a membership there opens for a manager who may add them, as for an Organization; access alone does not list a person as a member. People who have nothing but a record or access in a Project are not among the people of its Organization.

### USER-FR-0012 — Find a person by username

A manager who may not list People can still add someone to an Organization by entering their exact username; spaces around it are ignored and letter case matters. It finds one ACTIVE User whom the access rules let the manager see, also the manager themselves. An unknown, inactive, hidden or protected account gets one and the same answer. This permission is separate from listing People, and it lets its holder learn whether an exact username exists. It creates no account and sends nothing. The Organization Administrator has it, as part of every operation in their Organization. In the same way, a manager of a Project finds someone to add as its member, which the Project Administrator may do in their Project, and an Organization administrator finds someone to name as an administrator of a new Project.

### USER-FR-0013 — Record representations

**Actor:** A manager authorized in the Project to change representations. This permission is separate from changing memberships. Who may view the members of the Project sees their representations.

**Preconditions:** As in [USER-FR-0010](#user-fr-0010--record-memberships-and-engagements), and the Project accepts changes.

**Business rules (USER-FR-0013):** The manager adds a representation with an Organization that takes part in the Project and is not archived, a start date and optionally an end date. All of its days lie within one membership of the person ([USER-BR-0008](#user-br-0008--represent-participating-organizations)); they may lie before the Organization began to take part. A refusal does not tell whether an Organization that takes no part exists. The manager later changes the dates and removes a representation that has not started. The Organization of a representation never changes, and new dates stay within the membership that it belongs to. A change that adds a day needs the Organization to take part and not to be archived; a change that only takes days away does not. A change that breaks a rule is refused and nothing changes, also when two managers act at once, and also when the Organization leaves at the same moment. A change of a representation that somebody else changed since it was read is refused. Each added, changed or removed representation and its audit succeed or fail together, also when a change of a membership, of participation or a deletion causes it; the audit belongs to the person and names the Project and the Organization.

Whoever may view the members of a Project sees the names and keys of the Organizations that take part in it or are named in a representation, also of those that they cannot open.

### GROUP-FR-0002 — Create and list Groups

- **GROUP-FR-0002, GROUP-FR-0001, GROUP-BR-0001:** An authorized manager creates a Group with stable identity, unique nonblank code, nonblank display name, optional description and optional child Groups and Roles. Parent-to-child relationships are directed and acyclic. Unknown references, duplicate code or invalid hierarchy prevent creation and partial assignments. Authorized lists expose the hierarchy.

### GROUP-FR-0003 — View, change and delete a Group

An authorized manager views one Group with its child Groups and Roles, changes its display name, description, child Groups and Roles, and deletes it.

**Business rules (GROUP-FR-0003):** The code is the Group's identity and does not change. A supplied child Group or Role list replaces the direct assignments; omitted parts stay as they are, and an empty description clears it. All changes and their audit succeed or fail together; an unknown reference or a cycle leaves the Group unchanged. Deleting a Group removes its memberships, assignments and place in the hierarchy at once and cannot be undone. Its members, child Groups and Roles stay; members lose the access they only had through it. A Group that Taskmigo installs, such as Global, can be viewed and assigned but not changed or deleted, on any route. A Group that the manager may not see reads the same as one that does not exist.

### USER-UI-0001 — People

The Users page of Instance administration displays display name, username and state in a paginated list of 20 entries with the displayed range and total beside Previous/Next below the list. Filter, Sort and Columns start at the left above the list. Use aligned desktop columns, compact stacked rows, readable state labels and clear loading/empty/error/denied states with retry.

Authorized managers add a person from **Add user** on the Users page: first name, last name and username are required, one email is optional, and Groups and Roles are chosen explicitly from searchable pickers whose selection survives searching and paging. Global is shown as assigned with a note that everyone belongs to it; it cannot be removed or unchecked. The form states that registration creates no sign-in credentials. Server validation is authoritative: a failure keeps everything entered and shows the reason, and success returns to the list.

Rows have checkboxes and a select-page checkbox. Retained People cannot be selected. The signed-in person is never listed, so the account in use cannot be chosen for deletion. Selection covers the visible page and clears when the page changes. See USER-UI-0002 for where the selection count, **Clear** and **Delete** appear. Confirmation lists the names and states that access is lost immediately, that there is no restore and that identifying data is erased after the retention period. Deletion is not atomic: each failure is reported by name while the rest continue, and failed people stay selected.

Filter, sort and columns follow the Tickets list. Filter is **Basic** (first name, last name and username contain; status equals; **Managed by** is one Organization; all combined) or **Expression**, and only the applied mode filters. Sort accepts several fields in priority order; the default is identity order, and display name and email are not sortable. Columns always show Name and optionally Username, Email, Status and Retained at, defaulting to Name, Username and Status, remembered per viewer. Retained at is in the [time zone of the account](general.md#general-fr-0004--show-times-in-the-accounts-time-zone) with its offset. A search the server rejects leaves the applied search unchanged, and an empty result offers Clear filters. Users have no direct Statement management; access comes from Roles and Groups.

### USER-UI-0002 — Stable delete selection

Selecting People never moves the table. **Delete**, the only delete action of the list, sits immediately left of **Add user** in the page actions on desktop and mobile, with the same size whether or not anything is selected: disabled when nothing is selected, destructive when a selection exists. The selection count sits at the bottom-left of the table footer with **Clear** beside it once something is selected, and pagination stays at the bottom-right; the footer reserves its height so selection changes move neither the table nor the pagination. Confirmation, pending state, partial outcomes and retry of failed people are unchanged.

### USER-UI-0003 — People details

Selecting a person's name in Instance administration > Users opens that person's page at a stable, bookmarkable address; the row checkbox stays independent and never navigates. The page shows a breadcrumb **Instance administration / Users / {display name}**, a header with the display name, username and a readable status, and an **Edit** action (absent for retained people). Below it sit a read-only **Profile** (first and last name, display name, username, email addresses, and, for retained people, the retention time in the [time zone of the account](general.md#general-fr-0004--show-times-in-the-accounts-time-zone)) and an **Access** section.

Access lists the person's Groups and Roles in one list that can be searched and narrowed to Groups or Roles, so a long list stays usable. The list has two parts: what is **assigned** to the person directly, and what is only **inherited** through Group or Role hierarchy or through a Group's Roles. A switch shows or hides the inherited part, and each inherited entry names the Group or Role it comes from, or the first of them with a count when several lead to it, so a deep hierarchy never nests. Only labels are shown, never codes. Missing values read as empty rather than invented. Global is assigned to every active person and says that everyone belongs to it; Basic User is inherited through it ([USER-BR-0005](#global-membership)). There is no restore action on this page; see [USER-UI-0007](#user-ui-0007--delete-from-a-details-page) for **Delete**. See [USER-UI-0006](#user-ui-0006--set-password) for **Set password**.

A person the viewer may not see, an unknown or deleted person, and a viewer without permission all get the same non-disclosing unavailable or denied state, with no identity attributes. Loading, error with retry, and narrow layouts are covered, and the page is operable by keyboard.

### USER-UI-0004 — Effective Statements

Only a viewer holding the System Operator Role sees **Effective Statements** on a person's page; for anyone else, including an Administrator, the section is absent and the server returns no Statement data. It lists the person's current effective Statements (direct, Role, child Role and Group grants) in one flat table, each Statement once; there are no group headings. Each row shows only the Statement code and description; effect, condition, target and where a grant came from are never shown. The list is a set of grant candidates, not a promise that a request would be allowed. Loading, empty, error and denied states are shown, and the list is read again from the server rather than reused between people or after access changes.

### USER-UI-0005 — Edit person

**Edit** on a person's page opens that person's edit page, which shows a breadcrumb **Instance administration / Users / {person} / Edit person**. The header shows the person and, at its top right and in the same place as on other screens, **Cancel** and **Save changes**. **Profile** edits first name, last name and email addresses; the username is shown but not editable. **Access** is the same searchable list as on the details page, now with **Add groups** and **Add roles** and a remove control on every assigned entry except Global, which carries the same note as when adding a person.

Removing an assignment keeps the entry in place, struck through in red, with **Undo**, so the person sees what will be unassigned before saving. An inherited entry is struck through only when every assignment leading to it is removed; while any other source remains it stays as it is. The page shows no running summary of changes.

**Save changes** opens a confirmation that lists every change: each changed profile value from old to new, the Groups and Roles removed and added, and the inherited entries that will be lost. **Keep editing** returns to the form with nothing saved; **Confirm and save** saves, and then the page returns to the person's details in view mode with the new values. With nothing changed, **Save changes** simply returns to the details. A rejected save (for example a duplicate email, or a person who is no longer editable) keeps the form and the entered values and says why. Retained people and the signed-in person's own account cannot be edited. Loading, error with retry, unavailable and narrow layouts are covered, and the page is operable by keyboard.

### USER-UI-0006 — Set password

**Set password** on a person's page appears only when the viewer may set that person's password. Its dialog names the person and has masked fields for the new password and its confirmation, a **Temporary password** checkbox that is checked initially, and a warning that existing sessions will be revoked. A failure keeps the dialog open, says what to correct and clears the passwords; success closes it and shows a confirmation without the password. Leaving the page while the dialog holds an entry asks first, as in [WORKSPACE-UI-0007](workspace.md#workspace-ui-0007--warn-before-losing-unsaved-changes); closing the dialog itself does not.

### GROUP-UI-0001 — Groups

Global groups in Instance administration, and Groups in an Organization, list names, codes and descriptions with the same pagination, list feedback and responsive behavior as [People](#user-ui-0001--people). The list does not expand nested children and has no filter, sort or column choice. An installed Group is marked **Built-in** and cannot be selected.

Selection, **Delete** and **Add group** behave as in [USER-UI-0002](#user-ui-0002--stable-delete-selection). Confirmation lists the names and says that people stay but lose the Roles they only have through these Groups, and that it cannot be undone. Deletion is not atomic: each failure is reported by name while the rest continue, and failed Groups stay selected.

### GROUP-UI-0002 — Group details, creation and editing

Selecting a Group's name opens its page at a stable, bookmarkable address with the breadcrumb **{scope} / {Global groups or Groups} / {display name}**. The page, **Edit** and **Add group** follow the People pages ([USER-UI-0003](#user-ui-0003--people-details), [USER-UI-0005](#user-ui-0005--edit-person)): a header with the display name and code, **Details** (name, code and description) and an **Access** list with the child Groups and Roles, assigned ones first and then inherited ones with their source.

**Add group** requires a name and a code; the description, child Groups and Roles are optional. When editing, the code is shown but not editable. A Group that would contain itself cannot be chosen as a child. **Save changes** opens the same confirmation as for a person, then returns to the details. A failure keeps everything entered and shows the reason. An installed Group shows **Built-in**, explains that it cannot be changed, and has no **Edit**. A Group that the viewer may not see and an unknown one get the same unavailable state.

### USER-UI-0007 — Delete from a details page

The page of a person, a Group or a Role offers **Delete** beside **Edit** to a manager who may delete it, so they need not return to the list. It is not offered for a retained person, the signed-in User, a **Built-in** Group or Role, or a Group or Role of an archived Organization. A deletion that the [access rules](access.md) or an invariant refuses, such as that of the protected System User, reports the reason like any other failed deletion. **Delete** asks with the same confirmation as the list of that kind ([USER-UI-0001](#user-ui-0001--people), [GROUP-UI-0001](#group-ui-0001--groups), [AUTHORIZATION-UI-0002](access.md#authorization-ui-0002--roles)), naming only the item of the page, and the deletion rules are those of the list. A successful deletion is reported, and closing the report opens the list of that kind, in the same Organization where the page belonged to one. A failed deletion reports the reason and leaves the manager on the page, where it can be tried again.

### USER-UI-0008 — People of an Organization

The **People** entry of an Organization lists its people ([USER-FR-0011](#user-fr-0011--list-the-people-of-an-organization)) with their name and username, **Membership** (**Member** when one is Current, otherwise **Upcoming** when one is, otherwise **Former member** when one has Ended, otherwise none), **Engagement** (the types that are Current), and their Groups and Roles for a viewer who may list access. A managed account also shows its email addresses and, unless it is ACTIVE, its status; one without a current membership or engagement is labelled **Managed account**, and its page shows the same. It is searchable and paginated like [People](#user-ui-0001--people), with stacked rows on compact screens.

**Add person** picks an active person from the list of People. A manager who may not list People gets a field for the exact username instead ([USER-FR-0012](#user-fr-0012--find-a-person-by-username)). Either way the person's page opens.

The person's page shows a **Membership** card and an **Engagements** card to somebody who may view the people, and the **Access** list of [AUTHORIZATION-UI-0006](access.md#authorization-ui-0006--access-of-an-organization) to somebody who may view it. Each action appears only to somebody who may use it. A card lists the records with their type, dates and state. A manager adds a record, changes its dates, ends it and removes an Upcoming one, each in a dialog that keeps the entered values and says why when it is refused. Ending the membership of somebody who has Groups or Roles there says that they keep that access until it is removed. In an archived Organization nothing can be changed.

The **Members** entry of a Project lists its members with their membership and the Organizations that they represent today, and works as the People entry does: **Add person** and the person's page with a **Membership** card and a **Representation** card. In an archived Project nothing can be changed.

### USER-UI-0010 — Managed by

The page of a person in Instance administration shows **Managed by** with the managing Organization, marked when it is archived, or **Instance administration**. A viewer who may set it gets **Change** there, absent on their own page and for retained people. Its dialog offers **Instance administration** and the Organizations that are not archived, states what the change does and does not affect, and asks for confirmation before saving. A value that somebody else changed meanwhile is explained, the dialog shows the new value and nothing is saved; any other refusal keeps the choice and says why. The Users list filters by **Managed by**.

### USER-UI-0009 — Representation of a member

The **Representation** card of a member's page lists the person's representations in the Project with Organization, dates and state, the newest start first; without one it says that the person takes part independently. A manager who may change representations adds one, changes its dates, ends it and removes an Upcoming one, each in a dialog that keeps the entered values and says why when it is refused. **Add representation** offers the Organizations that take part in the Project and are not archived. It suggests today as the start date, or the first day of the newest membership when no membership covers today, and the last day of that membership as the end date. Somebody without a membership is told to add one first. A member who represents nobody today has an empty **Represents** column. The dialogs of a membership say when the new days end, shorten or remove a representation in it, and do not save days that would leave a started one without any. The confirmation that removes a membership says that its representations are removed too, and the confirmations that end the participation of an Organization say that its members stop representing it ([WORKSPACE-UI-0012](workspace.md#workspace-ui-0012--shared-projects)).

### USER-RETENTION-UI-0001 — Configuration

Settings presents application configuration including effective retention. Existing view is read-only: a User retention card shows the effective day duration (for example P30D). An authorized retention-edit screen is pending design in [#450](https://github.com/taskmigo/taskmigo/issues/450); it is not a current workspace action. No separate canonical screenshot exists for these routes.

Use [shared visual rules](../../DESIGN.md) and [workspace navigation](workspace.md).

## Acceptance Criteria

USER-AC-0002, USER-AC-0003, USER-AC-0004, USER-AC-0005, USER-AC-0006, USER-AC-0007: Verify normalization, reserved identity, atomic associations, hierarchy, immediate versus retained deletion, immutable retained state, expired/unexpired cleanup, concurrent operations, anonymized history, revoked access, authorized visibility and default/changed/invalid retention. Invalid associations and unauthorized deletion leave no partial records or disclosures.

### USER-RETENTION-AC-0001 — Delete with zero retention

**Given** an eligible User and a zero-day retention setting,

**When** an authorized manager deletes the User,

**Then** the User immediately becomes TOMBSTONE, loses access and identifying information, and retains stable historical identity without an intermediate retention timestamp.

### USER-AC-0013 — Keep every User in Global

**Given** a manager and the installed Global Group, **when** they register a User without selecting it, **then** the User belongs to Global once, has Basic User through it and the registration history lists it. **When** any route asks to take a User out of Global, also for a System Operator, **then** it is refused and nothing changes.

### USER-AC-0001 — Reject invalid initial assignments

**Given** an authorized manager supplies valid User details but an unknown Role or Group,

**When** registration is submitted,

**Then** no User or partial initial assignments are created and no successful creation audit is recorded.

### USER-RETENTION-AC-0002 — Expire retention without resetting its start

**Given** a User was retained with a positive duration and the effective duration is shortened,

**When** the next cleanup evaluates that User at or after the new expiration threshold,

**Then** the User becomes TOMBSTONE once, identifying information is erased and stable historical identity remains.

### USER-AC-0014 — A contractor without membership

**Given** a person with nothing in an Organization, **when** a manager records a Contractor engagement, **then** the person is listed with that engagement and no membership, and can still not open anything that was refused before.

### USER-AC-0015 — Keep Organizations apart

**Given** a person who is a member of two root Organizations, **when** a manager of one ends that membership, **then** the other one stays Current. A manager of only one Organization sees, counts and changes nothing of the other one.

### USER-AC-0016 — Refuse overlapping records

**Given** a person with a Current membership, **when** another membership that shares a day with it is added, also by two requests at once, **then** at most one record exists for those days. The same holds for two engagements of one type, while another type is accepted.

### USER-AC-0017 — End and return

**Given** a member who has a Role in the Organization, **when** a manager ends the membership, **then** the record stays in the history as Ended from the next day, the Role stays, and the person's page says so. **When** they return, **then** a new record is added and the old one is unchanged.

### USER-AC-0018 — Add a person by username

**Given** a manager who may not list People, **when** they enter the exact username of an ACTIVE person, **then** that person's page opens. Unknown, inactive and protected accounts get the same answer and nothing is stored.

### USER-AC-0019 — Delete a person with records

**Given** a person with a Current and an Upcoming membership, **when** they are deleted, **then** the Current one ends that day, the Upcoming one is gone, and the history of their Ended records stays.

### USER-AC-0020 — Represent without belonging

**Given** a contractor engaged by Organization A without a membership there, and a Project in which A and B take part, **when** a manager adds them as a member who represents A and B, **then** both representations are Current, the person has no membership in A or B, and they can still not open anything that was refused before. **Given** an employee of A who is a member of the Project, **when** a manager records that they represent B only, **then** nothing says that they represent A.

### USER-AC-0021 — End a representation with its membership

**Given** a member who represents an Organization, **when** a manager ends the membership, **then** the representation ends on the same day and both stay in the history.

### USER-AC-0022 — End a representation with the participation

**Given** members who represent a contributing Organization now or later, **when** the Organization stops taking part, **then** the Current representations end that day, the Upcoming ones are removed, the memberships and access stay, and the Organization is offered no more for a representation.

### USER-AC-0023 — Move a managed account

**Given** a person managed by Organization A without a record or access there, **when** an authorized Instance manager changes the managing Organization to B, **then** A no longer lists the person and B does with the next request, and the User ID, records, access, sessions and password are unchanged. **Given** a manager who has access in Organizations only, **when** they request the change, **then** it is refused.

### USER-AC-0008 — Open details from the list

**Given** a viewer who may see a person, **when** they select the person's name, **then** the details page opens at that person's address with the People breadcrumb, while toggling the row checkbox never navigates.

### USER-AC-0009 — Effective Statements are System Operator only

**Given** a System Operator, **when** they open a person's page, **then** the effective Statements appear in one flat table, each once, with only code and description. **Given** an Administrator or anyone else, **when** they open the page or request the data directly, **then** the section is absent and no Statement data is returned.

### USER-AC-0010 — Assigned and inherited access stay apart

**Given** a person assigned a Group that has child Groups and a Role that has child Roles, and whose Group holds its own Role, **when** a viewer opens the page, **then** Groups and Roles each list only the directly assigned entries first, the child Groups, child Roles and the Group's Role appear only as inherited entries, and every inherited entry names the Group or Role it comes from.

### USER-AC-0011 — Save a person's changes

**Given** a person assigned Engineering, Product team and Developer, **when** a manager removes Product team and Developer, adds Customer support and changes the last name, **then** Save changes lists exactly those changes and the inherited entries that would be lost, and after **Confirm and save** the details page shows the new last name with only the remaining and added assignments. **Given** the same edit with an email already used by another person, **when** it is confirmed, **then** nothing changes and the form stays open with the entered values. **Given** a retained person or the signed-in account, **when** an update is requested by any route, **then** it is refused and nothing changes.

### USER-AC-0012 — Set another person's password

**Given** a System Operator and another ACTIVE person, **when** the System Operator sets a valid new password, **then** the person's old password, sessions and grants stop working and the new password signs in, after a mandatory change if it was temporary. **Given** an actor without the System Operator Role, even one with an Allow for it, an invalid new password, a denied or ineligible target, or a failed audit, **when** the change is requested by any route, **then** the person's credentials stay as they were. No response, history entry or log contains a password.

### GROUP-AC-0001 — Save a Group's changes

**Given** a Group with one child Group and one Role, **when** a manager changes its name and replaces both, **then** the details show exactly the new values under the same code, and one audit event records what changed. **Given** the same edit with a child that already contains this Group, **when** it is saved, **then** nothing changes and the form keeps the entered values.

### GROUP-AC-0002 — Delete a Group

**Given** a Group with a member, a child Group and a Role, **when** a manager deletes it, **then** the Group is gone and the member no longer has that Role through it, while the member, child Group and Role still exist. **Given** an installed Group, **when** a change or deletion is requested by any route, **then** it is refused and nothing changes.
