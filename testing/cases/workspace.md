# Workspace, authentication and installation

Requirements: [workspace.md](../../docs/product/workspace.md).

## Sign in

- [x] TKT-505: Valid credentials sign in and lead to the page that was asked for.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] TKT-506: A failed sign-in says nothing about the account and can be repeated.\
      `@AUTHENTICATION-UI-0001` `@e2e` `@high`
- [x] TKT-507: Retained and erased Users cannot sign in.\
      `@AUTHENTICATION-AC-0001` `@integration` `@high`
- [x] TKT-508: A return address on another site is ignored.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [x] TKT-509: Without a session, no workspace HTML is sent, also without JavaScript.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] TKT-812: An expired or revoked login gets a redirect to sign-in and no workspace HTML.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [ ] TKT-510: A new installation's admin account cannot sign in until a manager sets its password.\
      `@AUTHENTICATION-FR-0001` `@integration` `@medium`

## Stay signed in

- [x] TKT-511: [#594] Many requests at the moment of renewal cause one renewal, on any server.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] TKT-512: [#563] A login that can no longer be renewed answers 401, also when the error comes from another module copy.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [x] TKT-513: A provider or Redis that is away for a short time does not end the login.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] TKT-514: A restart or a lost server fails no request and signs nobody out.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [ ] TKT-515: A session without activity ends after 30 minutes, and activity extends it.\
      `@AUTHENTICATION-FR-0003` `@integration` `@high`
- [ ] TKT-516: An open page that nobody uses leads to sign-in once the login has ended, and back to the same page.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@medium`

## Sign out and revoke

- [x] TKT-517: Sign-out in one tab ends the login in every tab.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] TKT-811: Sign-out while the login is being renewed is final: the late answer does not bring the login back.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`
- [x] TKT-518: Deleting a User ends their sessions on every server.\
      `@AUTHENTICATION-AC-0001` `@integration` `@high`
- [x] TKT-519: A request from another site cannot change anything.\
      `@AUTHENTICATION-FR-0001` `@e2e` `@high`
- [x] TKT-520: The next User of the browser sees none of the earlier User's data.\
      `@AUTHENTICATION-FR-0001` `@unit` `@high`

## Change a temporary password

- [x] TKT-521: The form opens only after the temporary password, and a later reset by a manager ends it.\
      `@AUTHENTICATION-AC-0009` `@integration` `@high`
- [x] TKT-522: A short, blank or oversized password is refused.\
      `@AUTHENTICATION-FR-0006` `@unit` `@medium`
- [x] TKT-523: The browser asks before an entered new password is lost.\
      `@AUTHENTICATION-UI-0002` `@browser` `@low`
- [ ] TKT-524: A refused change clears the fields and names no cause that reveals the account.\
      `@AUTHENTICATION-UI-0002` `@browser` `@medium`
- [x] TKT-525: A mismatch keeps the requirement.\
      `@AUTHENTICATION-AC-0009` `@e2e` `@high`

## Installation

- [x] TKT-526: The first installation creates one example Ticket, also when two run at once.\
      `@INSTALLATION-FR-0001` `@integration` `@high`
- [x] TKT-527: Without the example, Field and Type exist and no Ticket is added later.\
      `@INSTALLATION-AC-0001` `@integration` `@medium`
- [x] TKT-528: Running again restores managed data and leaves the rest.\
      `@INSTALLATION-AC-0002` `@integration` `@high`
- [x] TKT-529: A failed installation or upgrade leaves nothing behind.\
      `@INSTALLATION-FR-0001` `@integration` `@high`
- [x] TKT-530: An older version refuses to run on newer data.\
      `@INSTALLATION-FR-0001` `@integration` `@high`
- [x] TKT-531: A fresh or supported existing installation has one deterministic default Organization and no Project, and repeat or concurrent migration does not duplicate it or change existing work.\
      `@INSTALLATION-FR-0007` `@INSTALLATION-AC-0003` `@integration` `@high`
- [x] TKT-801: After a new installation the default Organization has the managed Role Organization Administrator, and only the admin account has it, also after two more migrations at once.\
      `@INSTALLATION-FR-0007` `@AUTHORIZATION-AC-0024` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] TKT-802: When a manager added a Role to the default Organization and removed the grant of the admin account, another migration leaves both as they are.\
      `@AUTHORIZATION-AC-0024` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [ ] TKT-824: Every installed User belongs to Global, also one whose declaration does not name it, and a repeated migration keeps the membership and records no change.\
      `@INSTALLATION-AC-0002` `@integration` `@high`

## Organization and Project

- [x] TKT-532: Organization and Project keys have one canonical lowercase form.\
      `@WORKSPACE-BR-0001` `@unit` `@medium`
- [x] TKT-533: Organization and Project keys accept only 1 to 100 ASCII letters or digits separated by single hyphens.\
      `@WORKSPACE-BR-0001` `@unit` `@medium`
- [x] TKT-534: Organization keys are unique in the Instance; a Project requires an existing parent and its key is unique only within that Organization.\
      `@WORKSPACE-BR-0001` `@WORKSPACE-AC-0002` `@integration` `@high`
- [x] TKT-535: Archiving and restoring a Project preserve its identity and creation time while changing its active state.\
      `@WORKSPACE-FR-0002` `@unit` `@medium`
- [ ] TKT-536: Organization work remains available when it has no Projects.\
      `@INSTALLATION-FR-0007` `@integration` `@high`
- [ ] TKT-537: A user authorized to manage Projects can create more than one Project within an Organization.\
      `@WORKSPACE-FR-0002` `@integration` `@high`
- [ ] TKT-538: Each Project has separate Tickets, memberships, ACLs and configuration from its Organization and sibling Projects.\
      `@WORKSPACE-BR-0002` `@integration` `@high`
- [ ] TKT-539: Access to an Organization or Project does not grant access to its parent, child or sibling scopes.\
      `@WORKSPACE-BR-0002` `@WORKSPACE-AC-0003` `@integration` `@high`
- [ ] TKT-540: A user cannot read or change another scope's resources by ID or API, or infer them from lists, searches or totals.\
      `@WORKSPACE-AC-0003` `@integration` `@high`
- [ ] TKT-541: An unauthorized cross-scope resource association is refused and leaves both scopes unchanged.\
      `@WORKSPACE-BR-0002` `@integration` `@high`
- [ ] TKT-542: A missing, unknown, unauthorized or parent-mismatched scope never falls back to the default Organization or a sibling scope.\
      `@WORKSPACE-FR-0001` `@WORKSPACE-AC-0004` `@integration` `@high`
- [ ] TKT-543: Revoking access to a selected scope stops later reads and changes from an already open page.\
      `@WORKSPACE-FR-0001` `@integration` `@high`
- [ ] TKT-803: A new Project starts active, gives Project-administrator access to the people named as its first administrators and not to an unnamed creator, and receives no other automatic memberships, grants or Organization resources.\
      `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0005` `@integration` `@high`
- [ ] TKT-545: An Organization administrator can create, archive, restore and provision initial Project administrators, but that authority alone does not grant access to Project work.\
      `@WORKSPACE-BR-0002` `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0003` `@integration` `@high`
- [ ] TKT-546: An existing unscoped workspace operation continues to use the default Organization.\
      `@WORKSPACE-FR-0001` `@WORKSPACE-AC-0004` `@browser` `@high`
- [ ] TKT-547: A direct link or in-workspace navigation stays in the selected Organization or Project and does not show data from another or previously selected scope.\
      `@WORKSPACE-FR-0001` `@browser` `@high`
- [ ] TKT-548: Authorized Organization administrators see an archived Project's state; Users with read permission can read its retained resources and history, while mutations are refused.\
      `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0005` `@integration` `@high`
- [ ] TKT-549: An Organization administrator can restore an archived Project, after which its retained resources, access and history remain available.\
      `@WORKSPACE-FR-0002` `@WORKSPACE-AC-0005` `@integration` `@high`

## Shell and navigation

- [x] TKT-550: Overview, Settings, navigation and account menu look as approved.\
      `@WORKSPACE-UI-0002` `@WORKSPACE-UI-0003` `@WORKSPACE-UI-0005` `@visual` `@medium`
- [x] TKT-551: A failed discovery says so and offers a retry.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-552: A User without a permission sees no link to that destination, and its address shows no data.\
      `@WORKSPACE-UI-0002` `@browser` `@high`
- [ ] TKT-553: Overview and Settings tell a User without any access apart from a failed discovery.\
      `@WORKSPACE-UI-0003` `@browser` `@medium`
- [x] TKT-554: My account opens over the page, on a phone in place of the drawer, and gives focus back when it closes.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [ ] TKT-555: Text that is entered but not saved is still there after Account was opened and closed.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] TKT-556: Searching the time zones by city, region, current or old name, or offset finds the place.\
      `@WORKSPACE-UI-0004` `@unit` `@medium`
- [x] TKT-557: A time zone chosen in Account applies to every time at once and says saved, and the list loads again at each opening but not for a search.\
      `@WORKSPACE-UI-0004` `@browser` `@high`
- [x] TKT-558: A list of time zones that cannot be loaded says so, offers a retry and leaves the time zone alone.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] TKT-559: A time zone that could not be saved is explained, and the earlier one stays.\
      `@WORKSPACE-UI-0004` `@GENERAL-AC-0008` `@browser` `@medium`
- [x] TKT-560: The time shown beside the time zone stays the current time while Account is open.\
      `@WORKSPACE-UI-0004` `@browser` `@low`
- [x] TKT-561: After a time zone was chosen with the keyboard, the focus is on the field again, also while it is saved.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] TKT-562: A long list is searched and chosen from with the keyboard, and leaving it or typing on the closed field changes nothing.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] TKT-563: What is typed on the closed field or right after opening a long list reaches the search, in every supported browser.\
      `@WORKSPACE-UI-0004` `@browser` `@low`
- [x] TKT-564: Enter chooses the first match of a long list, also when the search was typed before the search box or the options were ready.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [x] TKT-565: A long list opens at the current choice.\
      `@WORKSPACE-UI-0004` `@browser` `@low`
- [x] TKT-566: A city is found when its name is typed with spaces or hyphens, such as port au prince.\
      `@WORKSPACE-UI-0004` `@unit` `@low`
- [x] TKT-567: Home and Account look as approved.\
      `@WORKSPACE-UI-0001` `@WORKSPACE-UI-0004` `@visual` `@low`
- [x] TKT-568: Pages sit in one Content Card.\
      `@WORKSPACE-UI-0006` `@unit` `@low`

## Time zone suggestion

- [x] TKT-569: The device's time zone is offered under its current name, and either answer is saved and ends the question.\
      `@WORKSPACE-UI-0009` `@GENERAL-AC-0007` `@browser` `@medium`
- [x] TKT-570: Choosing UTC in Account also ends the question, and ends the warning about a time zone that is no longer supported.\
      `@WORKSPACE-UI-0009` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TKT-571: A device in UTC or with a technical name gets no question.\
      `@WORKSPACE-UI-0009` `@browser` `@low`
- [x] TKT-572: An answer that could not be saved keeps the question and says so.\
      `@WORKSPACE-UI-0009` `@browser` `@medium`
- [ ] TKT-573: The question shows above the content of workspace pages, looks as approved, and goes away once answered.\
      `@WORKSPACE-UI-0009` `@visual` `@medium`

## Unsaved changes

- [x] TKT-574: A link, Back, Forward and sign-out ask first, and Keep editing keeps every value.\
      `@WORKSPACE-AC-0001` `@browser` `@high`
- [x] TKT-575: [#663] Pressing Back several times quickly keeps address and page together.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [x] TKT-576: Creating and editing a Ticket ask only while a value differs.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [x] TKT-577: The Set password dialog asks before its entry is lost.\
      `@WORKSPACE-UI-0007` `@browser` `@medium`
- [x] TKT-578: Creating and editing a Type or a Field ask only while something is not saved, and not after a save.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [x] TKT-579: Leaving while a new person, Group, Ticket Field or Ticket is sent does not pull the user back or drop what they enter on the next page.\
      `@WORKSPACE-UI-0007` `@browser` `@high`
- [ ] TKT-580: The forms for people and Templates and the playground ask before their entries are lost, and not after a save.\
      `@WORKSPACE-UI-0007` `@browser` `@high`

## Connecting

- [x] TKT-581: The page is covered until it is ready, and a failure offers a retry and sign-out.\
      `@WORKSPACE-UI-0008` `@browser` `@high`
- [x] TKT-582: A Worker that dies reports it and can be replaced.\
      `@WORKSPACE-UI-0008` `@browser` `@high`

## Appearance

- [ ] TKT-583: [#637] On desktop and compact screens, either available appearance control changes Light to Dark and Dark to Light together across the workspace, including the Statement playground's table and editors, sidebar, content cards and open account popup, without flicker or inconsistent intermediate colors.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-584: Rapid repeated header toggles and direct account-menu choices, including switching from one control to the other before the preceding change finishes, follow the last choice in both the menu and the whole page.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-585: An appearance change does not discard a theme-color choice that is still being applied, and a theme-color update does not discard an appearance choice.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`
- [ ] TKT-586: The latest appearance remains selected and applies on the first visible page after reload or workspace re-entry; restoring it does not cause a flash or an unnecessary transition.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-587: System appearance follows the device's light or dark setting, including changes while the workspace is open, while explicit Light or Dark overrides it.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-588: With reduced motion, changing appearance through either control changes the visible interface immediately and coherently, and browsers without an appearance animation still switch coherently.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-589: Changing appearance repeatedly leaves unsaved playground editor contents, selection, and typed input intact.\
      `@WORKSPACE-UI-0002` `@WORKSPACE-UI-0007` `@browser` `@high`
- [ ] TKT-590: During appearance switching the page layout and focus remain stable apart from ordinary interaction with the chosen control, and menus and other controls keep responding.\
      `@WORKSPACE-UI-0002` `@browser` `@medium`
- [ ] TKT-591: Choosing the already-selected appearance leaves it unchanged without an unnecessary flash, animation, or disruption to the page.\
      `@WORKSPACE-UI-0002` `@browser` `@low`
- [ ] TKT-592: A click, key press or typed text during an appearance or theme color change, also while it is being prepared, takes effect once, on the control the user aimed at.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@e2e` `@medium`
- [ ] TKT-593: After an appearance or theme color change ends, is replaced by another one or cannot animate, hover effects, menus, loading indicators and other motion on the page work as before it, and nothing stays frozen or hidden.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`
- [ ] TKT-594: A change made just before leaving for another page or hiding the tab ends with the last choice everywhere, on a page that can be used.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@e2e` `@medium`
- [ ] TKT-595: On a verified 60 Hz display, the crossfade in both directions, with either appearance control, misses at most 1% of frames over all repeated runs, with 95% of frame intervals at most 18 ms and 99% at most 20 ms, on the Statement playground and on workspace pages full of long content.\
      `@WORKSPACE-UI-0002` `@e2e` `@low`
- [ ] TKT-596: On a verified 120 Hz display, the same crossfades miss at most 1% of frames, with 95% of frame intervals at most 9 ms and 99% at most 10 ms.\
      `@WORKSPACE-UI-0002` `@e2e` `@low`
- [ ] TKT-597: An appearance change, in either direction and with either control, never holds the page still for more than 50 ms, on the Statement playground and on workspace pages full of long content.\
      `@WORKSPACE-UI-0002` `@e2e` `@medium`
- [x] TKT-598: Midway through an appearance or theme color crossfade, every part of the page shows a color between its old and its new one, without a bright flash and without jumping to the new page at once.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`
- [x] TKT-599: While an appearance or theme color change fades, elements take their new colors at once, and their own color transitions work again afterwards.\
      `@WORKSPACE-UI-0002` `@GENERAL-FR-0003` `@browser` `@medium`

## Saved order of discussions and comments

- [ ] TKT-600: Account saves each order, which applies after a reload and on another device, and the next User of the browser gets their own.\
      `@none` `@e2e` `@medium`
- [ ] TKT-601: A saved order applies at once to an open page without a temporary order, and a failed save keeps the earlier one and says so.\
      `@WORKSPACE-UI-0004` `@browser` `@medium`
- [ ] TKT-602: A System Operator changes the comment retention in Settings, and it is still there after a restart.\
      `@none` `@e2e` `@medium`
