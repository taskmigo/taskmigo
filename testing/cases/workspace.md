# Workspace, authentication and installation

Requirements: [workspace.md](../../docs/product/workspace.md).

## Sign in

- [x] WORKSPACE-TC-0001: Valid credentials sign in and lead to the page that was asked for.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0002: A failed sign-in says nothing about the account and can be repeated.\
      `@AUTHENTICATION-UI-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0003: Retained and erased Users cannot sign in.\
      `@AUTHENTICATION-AC-0001` `@integration` `@high`
- [x] WORKSPACE-TC-0004: A return address on another site is ignored.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [x] WORKSPACE-TC-0005: Without a session, no workspace HTML is sent, also without JavaScript.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0102: An expired or revoked login gets a redirect to sign-in and no workspace HTML.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [ ] WORKSPACE-TC-0006: A new installation's admin account cannot sign in until a manager sets its password.\
      `@AUTHENTICATION-FR-0001` `@integration` `@medium`

## Stay signed in

- [x] WORKSPACE-TC-0007: [#594] Many requests at the moment of renewal cause one renewal, on any server.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0008: [#563] A login that can no longer be renewed answers 401, also when the error comes from another module copy.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [x] WORKSPACE-TC-0009: A provider or Redis that is away for a short time does not end the login.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0010: A restart or a lost server fails no request and signs nobody out.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [ ] WORKSPACE-TC-0011: A session without activity ends after 30 minutes, and activity extends it.\
      `@AUTHENTICATION-FR-0003` `@integration` `@high`
- [ ] WORKSPACE-TC-0012: An open page that nobody uses leads to sign-in once the login has ended, and back to the same page.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@medium`

## Sign out and revoke

- [x] WORKSPACE-TC-0013: Sign-out in one tab ends the login in every tab.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0101: Sign-out while the login is being renewed is final: the late answer does not bring the login back.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [x] WORKSPACE-TC-0014: Deleting a User ends their sessions on every server.\
      `@AUTHENTICATION-AC-0001` `@integration` `@high`
- [x] WORKSPACE-TC-0015: A request from another site cannot change anything.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] WORKSPACE-TC-0016: The next User of the browser sees none of the earlier User's data.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`

## Change a temporary password

- [x] WORKSPACE-TC-0017: The form opens only after the temporary password, and a later reset by a manager ends it.\
      `@AUTHENTICATION-AC-0009` `@integration` `@high`
- [x] WORKSPACE-TC-0018: A short, blank or oversized password is refused.\
      `@AUTHENTICATION-FR-0006` `@unit` `@medium`
- [x] WORKSPACE-TC-0019: The browser asks before an entered new password is lost.\
      `@AUTHENTICATION-UI-0002` `@browser` `@low`
- [ ] WORKSPACE-TC-0020: A refused change clears the fields and names no cause that reveals the account.\
      `@AUTHENTICATION-UI-0002` `@browser` `@medium`
- [x] WORKSPACE-TC-0021: A mismatch keeps the requirement.\
      `@AUTHENTICATION-AC-0009` `@e2e` `@high`

## Installation

- [x] WORKSPACE-TC-0022: The first installation creates one example Ticket, also when two run at once.\
      `@INSTALLATION-FR-0001` `@integration` `@high`
- [x] WORKSPACE-TC-0023: Without the example, Field and Type exist and no Ticket is added later.\
      `@INSTALLATION-AC-0001` `@integration` `@medium`
- [x] WORKSPACE-TC-0024: Running again restores managed data and leaves the rest.\
      `@INSTALLATION-AC-0002` `@integration` `@high`
- [x] WORKSPACE-TC-0025: A failed installation or upgrade leaves nothing behind.\
      `@INSTALLATION-FR-0001` `@integration` `@high`
- [x] WORKSPACE-TC-0026: An older version refuses to run on newer data.\
      `@INSTALLATION-FR-0001` `@integration` `@high`
- [x] WORKSPACE-TC-0027: A fresh or supported existing installation has one deterministic default Organization and no Project, and repeat or concurrent migration does not duplicate it or change existing work.\
      `@INSTALLATION-FR-0007` `@INSTALLATION-AC-0003` `@integration` `@high`
- [x] WORKSPACE-TC-0098: After a new installation the default Organization has the managed Role Organization Administrator, and only the admin account has it, also after two more migrations at once.\
      `@INSTALLATION-FR-0007` `@AUTHORIZATION-AC-0024` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] WORKSPACE-TC-0099: When a manager added a Role to the default Organization and removed the grant of the admin account, another migration leaves both as they are.\
      `@AUTHORIZATION-AC-0024` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [ ] WORKSPACE-TC-0103: Every installed User belongs to Global, also one whose declaration does not name it, and a repeated migration keeps the membership and records no change.\
      `@INSTALLATION-AC-0002` `@integration` `@high`

## Organization and Project

- [x] WORKSPACE-TC-0028: Organization and Project keys have one canonical lowercase form.\
      `@WORKSPACE-BR-0001` `@unit` `@medium`
- [x] WORKSPACE-TC-0029: Organization and Project keys accept only 1 to 100 ASCII letters or digits separated by single hyphens.\
      `@WORKSPACE-BR-0001` `@unit` `@medium`
- [x] WORKSPACE-TC-0030: Organization keys are unique in the Instance; a Project requires an existing parent and its key is unique only within that Organization.\
      `@WORKSPACE-BR-0001` `@WORKSPACE-AC-0002` `@integration` `@high`
- [x] WORKSPACE-TC-0031: Archiving and restoring a Project preserve its identity and creation time while changing its active state.\
      `@WORKSPACE-FR-0002` `@unit` `@medium`
- [ ] WORKSPACE-TC-0032: Organization work remains available when it has no Projects.\
      `@INSTALLATION-FR-0007` `@integration` `@high`
- [ ] WORKSPACE-TC-0033: A user authorized to manage Projects can create more than one Project within an Organization.\
      `@WORKSPACE-FR-0002` `@integration` `@high`
- [ ] WORKSPACE-TC-0034: Each Project has separate Tickets, memberships, ACLs and configuration from its Organization and sibling Projects.\
      `@WORKSPACE-BR-0002` `@integration` `@high`
- [ ] WORKSPACE-TC-0035: Access to an Organization or Project does not grant access to its parent, child or sibling scopes.\
      `@WORKSPACE-BR-0002` `@WORKSPACE-AC-0003` `@integration` `@high`
- [ ] WORKSPACE-TC-0036: A user cannot read or change another scope's resources by ID or API, or infer them from lists, searches or totals.\
      `@WORKSPACE-AC-0003` `@integration` `@high`
- [ ] WORKSPACE-TC-0037: An unauthorized cross-scope resource association is refused and leaves both scopes unchanged.\
      `@WORKSPACE-BR-0002` `@integration` `@high`
- [ ] WORKSPACE-TC-0038: A missing, unknown, unauthorized or parent-mismatched scope never falls back to the default Organization or a sibling scope.\
      `@WORKSPACE-FR-0001` `@WORKSPACE-AC-0004` `@integration` `@high`
- [ ] WORKSPACE-TC-0039: Revoking access to a selected scope stops later reads and changes from an already open page.\
      `@WORKSPACE-FR-0001` `@integration` `@high`
- [ ] WORKSPACE-TC-0100: A new Project starts active, gives Project-administrator access to the people named as its first administrators and not to an unnamed creator, and receives no other automatic memberships, grants or Organization resources.\
      `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0005` `@integration` `@high`
- [ ] WORKSPACE-TC-0040: An Organization administrator can create, archive, restore and provision initial Project administrators, but that authority alone does not grant access to Project work.\
      `@WORKSPACE-BR-0002` `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0003` `@integration` `@high`
- [ ] WORKSPACE-TC-0041: An existing unscoped workspace operation continues to use the default Organization.\
      `@WORKSPACE-FR-0001` `@WORKSPACE-AC-0004` `@browser` `@high`
- [ ] WORKSPACE-TC-0042: A direct link or in-workspace navigation stays in the selected Organization or Project and does not show data from another or previously selected scope.\
      `@WORKSPACE-FR-0001` `@browser` `@high`
- [ ] WORKSPACE-TC-0043: Authorized Organization administrators see an archived Project's state; Users with read permission can read its retained resources and history, while mutations are refused.\
      `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0005` `@integration` `@high`
- [ ] WORKSPACE-TC-0044: An Organization administrator can restore an archived Project, after which its retained resources, access and history remain available.\
      `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0005` `@integration` `@high`

## Shell and navigation

- [x] WORKSPACE-TC-0045: Overview, Settings, navigation and account menu look as approved.\
      `@WORKSPACE-UI-0002` `@WORKSPACE-UI-0003` `@WORKSPACE-UI-0005` `@visual` `@medium`
- [x] WORKSPACE-TC-0046: A failed discovery says so and offers a retry.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0047: A User without a permission sees no link to that destination, and its address shows no data.\
      `@WORKSPACE-UI-0002` `@browser` `@high`
- [ ] WORKSPACE-TC-0048: Overview and Settings tell a User without any access apart from a failed discovery.\
      `@WORKSPACE-UI-0003` `@browser` `@medium`
- [x] WORKSPACE-TC-0049: My account opens over the page, on a phone in place of the drawer, and gives focus back when it closes.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [ ] WORKSPACE-TC-0050: Text that is entered but not saved is still there after Account was opened and closed.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] WORKSPACE-TC-0051: Searching the time zones by city, region, current or old name, or offset finds the place.\
      `@WORKSPACE-UI-0004` `@unit` `@medium`
- [x] WORKSPACE-TC-0052: A time zone chosen in Account applies to every time at once and says saved, and the list loads again at each opening but not for a search.\
      `@WORKSPACE-UI-0004` `@browser` `@high`
- [x] WORKSPACE-TC-0053: A list of time zones that cannot be loaded says so, offers a retry and leaves the time zone alone.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] WORKSPACE-TC-0054: A time zone that could not be saved is explained, and the earlier one stays.\
      `@WORKSPACE-UI-0004` `@GENERAL-AC-0008` `@browser` `@medium`
- [x] WORKSPACE-TC-0055: The time shown beside the time zone stays the current time while Account is open.\
      `@WORKSPACE-UI-0004` `@browser` `@low`
- [x] WORKSPACE-TC-0056: After a time zone was chosen with the keyboard, the focus is on the field again, also while it is saved.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] WORKSPACE-TC-0057: A long list is searched and chosen from with the keyboard, and leaving it or typing on the closed field changes nothing.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] WORKSPACE-TC-0058: What is typed on the closed field or right after opening a long list reaches the search, in every supported browser.\
      `@WORKSPACE-UI-0004` `@browser` `@low`
- [x] WORKSPACE-TC-0059: Enter chooses the first match of a long list, also when the search was typed before the search box or the options were ready.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] WORKSPACE-TC-0060: A long list opens at the current choice.\
      `@WORKSPACE-UI-0004` `@browser` `@low`
- [x] WORKSPACE-TC-0061: A city is found when its name is typed with spaces or hyphens, such as port au prince.\
      `@WORKSPACE-UI-0004` `@unit` `@low`
- [x] WORKSPACE-TC-0062: Home and Account look as approved.\
      `@WORKSPACE-UI-0001` `@WORKSPACE-UI-0004` `@visual` `@low`
- [x] WORKSPACE-TC-0063: Pages sit in one Content Card.\
      `@WORKSPACE-UI-0006` `@unit` `@low`

## Time zone suggestion

- [x] WORKSPACE-TC-0064: The device's time zone is offered under its current name, and either answer is saved and ends the question.\
      `@WORKSPACE-UI-0009` `@GENERAL-AC-0007` `@browser` `@medium`
- [x] WORKSPACE-TC-0065: Choosing UTC in Account also ends the question, and ends the warning about a time zone that is no longer supported.\
      `@WORKSPACE-UI-0009` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] WORKSPACE-TC-0066: A device in UTC or with a technical name gets no question.\
      `@WORKSPACE-UI-0009` `@browser` `@low`
- [x] WORKSPACE-TC-0067: An answer that could not be saved keeps the question and says so.\
      `@WORKSPACE-UI-0009` `@browser` `@medium`
- [ ] WORKSPACE-TC-0068: The question shows above the content of workspace pages, looks as approved, and goes away once answered.\
      `@WORKSPACE-UI-0009` `@visual` `@medium`

## Unsaved changes

- [x] WORKSPACE-TC-0069: A link, Back, Forward and sign-out ask first, and Keep editing keeps every value.\
      `@WORKSPACE-AC-0001` `@browser` `@high`
- [x] WORKSPACE-TC-0070: [#663] Pressing Back several times quickly keeps address and page together.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [x] WORKSPACE-TC-0071: Creating and editing a Ticket ask only while a value differs.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [x] WORKSPACE-TC-0072: The Set password dialog asks before its entry is lost.\
      `@WORKSPACE-UI-0007` `@browser` `@medium`
- [x] WORKSPACE-TC-0073: Creating and editing a Type or a Field ask only while something is not saved, and not after a save.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [x] WORKSPACE-TC-0074: Leaving while a new person, Group, Ticket Field or Ticket is sent does not pull the user back or drop what they enter on the next page.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [ ] WORKSPACE-TC-0075: The forms for people and Templates and the playground ask before their entries are lost, and not after a save.\
      `@WORKSPACE-UI-0007` `@browser` `@high`

## Connecting

- [x] WORKSPACE-TC-0076: The page is covered until it is ready, and a failure offers a retry and sign-out.\
      `@WORKSPACE-UI-0008` `@browser` `@high`
- [x] WORKSPACE-TC-0077: A Worker that dies reports it and can be replaced.\
      `@WORKSPACE-UI-0008` `@browser` `@high`

## Appearance

- [ ] WORKSPACE-TC-0078: [#637] On desktop and compact screens, either available appearance control changes Light to Dark and Dark to Light together across the workspace, including the Statement playground's table and editors, sidebar, content cards and open account popup, without flicker or inconsistent intermediate colors.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0079: Rapid repeated header toggles and direct account-menu choices, including switching from one control to the other before the preceding change finishes, follow the last choice in both the menu and the whole page.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0080: An appearance change does not discard a theme-color choice that is still being applied, and a theme-color update does not discard an appearance choice.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`
- [ ] WORKSPACE-TC-0081: The latest appearance remains selected and applies on the first visible page after reload or workspace re-entry; restoring it does not cause a flash or an unnecessary transition.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0082: System appearance follows the device's light or dark setting, including changes while the workspace is open, while explicit Light or Dark overrides it.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0083: With reduced motion, changing appearance through either control changes the visible interface immediately and coherently, and browsers without an appearance animation still switch coherently.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0084: Changing appearance repeatedly leaves unsaved playground editor contents, selection, and typed input intact.\
      `@WORKSPACE-UI-0002` `@WORKSPACE-UI-0007` `@browser` `@high`
- [ ] WORKSPACE-TC-0085: During appearance switching the page layout and focus remain stable apart from ordinary interaction with the chosen control, and menus and other controls keep responding.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] WORKSPACE-TC-0086: Choosing the already-selected appearance leaves it unchanged without an unnecessary flash, animation, or disruption to the page.\
      `@WORKSPACE-UI-0002` `@browser` `@low`
- [ ] WORKSPACE-TC-0087: A click, key press or typed text during an appearance or theme color change, also while it is being prepared, takes effect once, on the control the user aimed at.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@e2e` `@medium`
- [ ] WORKSPACE-TC-0088: After an appearance or theme color change ends, is replaced by another one or cannot animate, hover effects, menus, loading indicators and other motion on the page work as before it, and nothing stays frozen or hidden.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`
- [ ] WORKSPACE-TC-0089: A change made just before leaving for another page or hiding the tab ends with the last choice everywhere, on a page that can be used.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@e2e` `@medium`
- [ ] WORKSPACE-TC-0090: On a verified 60 Hz display, the crossfade in both directions, with either appearance control, misses at most 1% of frames over all repeated runs, with 95% of frame intervals at most 18 ms and 99% at most 20 ms, on the Statement playground and on workspace pages full of long content.\
      `@WORKSPACE-UI-0002` `@e2e` `@low`
- [ ] WORKSPACE-TC-0091: On a verified 120 Hz display, the same crossfades miss at most 1% of frames, with 95% of frame intervals at most 9 ms and 99% at most 10 ms.\
      `@WORKSPACE-UI-0002` `@e2e` `@low`
- [ ] WORKSPACE-TC-0092: An appearance change, in either direction and with either control, never holds the page still for more than 50 ms, on the Statement playground and on workspace pages full of long content.\
      `@WORKSPACE-UI-0002` `@e2e` `@medium`
- [x] WORKSPACE-TC-0093: Midway through an appearance or theme color crossfade, every part of the page shows a color between its old and its new one, without a bright flash and without jumping to the new page at once.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`
- [x] WORKSPACE-TC-0094: While an appearance or theme color change fades, elements take their new colors at once, and their own color transitions work again afterwards.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`

## Saved order of discussions and comments

- [ ] WORKSPACE-TC-0095: Account saves each order, which applies after a reload and on another device, and the next User of the browser gets their own.\
      `@none` `@e2e` `@medium`
- [ ] WORKSPACE-TC-0096: A saved order applies at once to an open page without a temporary order, and a failed save keeps the earlier one and says so.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [ ] WORKSPACE-TC-0097: A System Operator changes the comment retention in Settings, and it is still there after a restart.\
      `@none` `@e2e` `@medium`
