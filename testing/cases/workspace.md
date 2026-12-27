# Workspace, authentication and installation

Requirements: [workspace.md](../../docs/product/workspace.md).

## Sign in

- [x] Valid credentials sign in and lead to the page that was asked for. (AUTHENTICATION-FR-0001; e2e; high)
  - `sign-in.spec.ts › sign-in preserves the requested ticket route and query`
- [x] A failed sign-in says nothing about the account and can be repeated. (AUTHENTICATION-UI-0001; e2e; high)
  - `sign-in.spec.ts › failed login preserves the OAuth request for a successful retry`
- [x] Retained and erased Users cannot sign in. (AUTHENTICATION-AC-0001; integration; high)
  - `InteractiveAuthenticationIntegrationTest.shouldDisableRetainedUserForInteractiveAuthentication`
- [x] A return address on another site is ignored. (AUTHENTICATION-FR-0001; unit; high)
  - `auth.test.ts › falls back for unsafe return target %s`
- [x] Without a usable session, no workspace HTML is sent, also without JavaScript. (AUTHENTICATION-FR-0001; e2e; high)
  - `sign-in.spec.ts › redirects before serving workspace HTML without JavaScript`
  - `proxy.test.ts › redirects %s credentials before rendering`
- [ ] A new installation's admin account cannot sign in until a manager sets its password. (AUTHENTICATION-FR-0001; integration; medium)

## Stay signed in

- [x] Many requests at the moment of renewal cause one renewal, on any server. (AUTHENTICATION-FR-0001; e2e; high)
  - `session-renewal.spec.ts › renews a login once however many requests arrive together on any pod`
  - `RefreshGrantConcurrencyIntegrationTest.shouldRotateOnceWhenTwoInstancesReceiveTheSameToken`
- [x] A login that can no longer be renewed answers 401, also when the error comes from another module copy. (AUTHENTICATION-FR-0001; unit; high)
  - `auth.test.ts › recognizes renewal errors created by another module copy`
- [x] A provider or Redis that is away for a short time does not end the login. (AUTHENTICATION-FR-0001; e2e; high)
  - `redis-outage.spec.ts › an outage is reported as temporary and ends by itself`
  - `redis-failover.spec.ts › losing the primary keeps the user signed in`
- [x] A restart or a lost server fails no request and signs nobody out. (AUTHENTICATION-FR-0001; e2e; high)
  - `pod-replacement.spec.ts › a rolling restart fails no request and keeps the user signed in`
- [ ] A session without activity ends after 30 minutes, and activity extends it. (AUTHENTICATION-FR-0003; integration; high)
- [ ] An open page that nobody uses leads to sign-in once the login has ended, and back to the same page. (AUTHENTICATION-FR-0001; e2e; medium)

## Sign out and revoke

- [x] Sign-out ends the login in every tab, and an old answer cannot bring it back. (AUTHENTICATION-FR-0001; e2e; high)
  - `session.spec.ts › signing out in one tab prevents protected registry requests in another tab`
  - `auth.test.ts › sign-out during a renewal is final`
- [x] Deleting a User ends their sessions on every server. (AUTHENTICATION-AC-0001; integration; high)
  - `HttpSessionRevocationIntegrationTest.shouldRevokeSessionAcrossInstancesWhenOtherInstanceDeletesUser`
- [x] A request from another site cannot change anything. (AUTHENTICATION-FR-0001; e2e; high)
  - `browser-api.spec.ts › rejects cross-origin mutations with the authenticated browser cookie jar`
- [x] The next User of the browser sees none of the earlier User's data. (AUTHENTICATION-FR-0001; unit; high)
  - `query-client.test.ts › clears all cached queries at sign-out`

## Change a temporary password

- [x] The form opens only after the temporary password, and a later reset by a manager ends it. (AUTHENTICATION-AC-0009; integration; high)
  - `ManagedPasswordIntegrationTest.shouldRefuseChangeWhenTemporaryPasswordIsNotProven`
  - `DefaultUserCredentialServiceTest.shouldRejectStaleTemporaryCredential`
- [x] A short, blank or oversized password is refused. (AUTHENTICATION-FR-0006; unit; medium)
  - `PasswordPolicyTest.rejectsBlankShortAndOversizedPasswords`
- [x] The browser asks before an entered new password is lost. (AUTHENTICATION-UI-0002; feature; low)
  - `change-password.browser.test.tsx › the browser asks before an entered new password is lost`
- [ ] A refused change clears the fields and names no cause that reveals the account. (AUTHENTICATION-UI-0002; feature; medium)
- [x] A mismatch keeps the requirement. (AUTHENTICATION-AC-0009; e2e; high)
  - `managed-password.spec.ts › a temporary password must be replaced before the User can sign in`

## Installation

- [x] The first installation creates one example Ticket, also when two run at once. (INSTALLATION-FR-0001; integration; high)
  - `FirstTicketAtomicInstallationIntegrationTest.shouldInitializeExactlyOnceUnderConcurrency`
- [x] Without the example, Field and Type exist and no Ticket is added later. (INSTALLATION-AC-0001; integration; medium)
  - `FirstTicketDisabledIntegrationTest.shouldSkipFirstTicketWhenDisabled`
- [x] Running again restores managed data and leaves the rest. (INSTALLATION-AC-0002; integration; high)
  - `MigrationIntegrationTest.shouldPreserveStateWhenReconciliationRunsAgain`
  - `MigrationIntegrationTest.shouldInitializeFirstTicketOnce`
- [x] A failed installation or upgrade leaves nothing behind. (INSTALLATION-FR-0001; integration; high)
  - `FirstTicketAtomicInstallationIntegrationTest.shouldRollbackFailedSeed`
  - `FirstTicketAtomicInstallationIntegrationTest.shouldRollbackUpgradeWhenStepFails`
- [x] An older version refuses to run on newer data. (INSTALLATION-FR-0001; integration; high)
  - `FirstTicketAtomicInstallationIntegrationTest.shouldRejectDowngrade`

- [x] A fresh or supported existing installation has one deterministic default Organization and no Project, and repeat or concurrent migration does not duplicate it or change existing work. (INSTALLATION-FR-0007, INSTALLATION-AC-0003; integration; high)
  - `MigrationIntegrationTest.shouldInstallRequiredStateWhenMigrationRuns`
  - `FirstTicketAtomicInstallationIntegrationTest.shouldInitializeExactlyOnceUnderConcurrency`
  - `MigrationIntegrationTest.shouldUpgradeExistingInstallationWithDefaultOrganization`
- [x] After a new installation the default Organization has the managed Role Organization Administrator, and only the admin account has it, also after two more migrations at once. (INSTALLATION-FR-0007, AUTHORIZATION-AC-0024, AUTHORIZATION-FR-0019; integration; high)
  - `MigrationIntegrationTest.shouldGiveOrganizationAdministratorToAdminOnlyWhenInstalled`
- [x] When a manager added a Role to the default Organization and removed the grant of the admin account, another migration leaves both as they are. (AUTHORIZATION-AC-0024, AUTHORIZATION-FR-0019; integration; high)
  - `MigrationIntegrationTest.shouldKeepManagerDecisionsWhenMigrationRunsAgain`

## Organization and Project

- [x] Organization and Project keys have one canonical lowercase form. (WORKSPACE-BR-0001; unit; medium)
  - `OrganizationKeyTest.shouldNormalizeOrganizationKeyWhenInputHasWhitespaceAndUppercase`
  - `OrganizationKeyTest.shouldRejectOrganizationKeyWhenItHasRepeatedSeparators`
  - `ProjectKeyTest.shouldNormalizeProjectKeyWhenInputHasWhitespaceAndUppercase`
  - `ProjectKeyTest.shouldRejectProjectKeyWhenItHasRepeatedSeparators`
- [x] Organization and Project keys accept only 1 to 100 ASCII letters or digits separated by single hyphens. (WORKSPACE-BR-0001; unit; medium)
  - `OrganizationKeyTest.shouldEnforceAsciiAndLengthBoundariesWhenKeyIsValidated`
  - `ProjectKeyTest.shouldEnforceAsciiAndLengthBoundariesWhenKeyIsValidated`
- [x] Organization keys are unique in the Instance; a Project requires an existing parent and its key is unique only within that Organization. (WORKSPACE-BR-0001, WORKSPACE-AC-0002; integration; high)
  - `OrganizationProjectPersistenceIntegrationTest.shouldEnforceProjectParentAndLocalIdentityWhenRowsAreStored`
- [x] Archiving and restoring a Project preserve its identity and creation time while changing its active state. (WORKSPACE-FR-0002; unit; medium)
  - `ProjectTest.shouldPreserveProjectIdentityWhenItIsArchived`
  - `ProjectTest.shouldRestoreProjectWhenItIsArchived`
- [ ] Organization work remains available when it has no Projects. (INSTALLATION-FR-0007; integration; high)
- [ ] A user authorized to manage Projects can create more than one Project within an Organization. (WORKSPACE-FR-0002; integration; high)
- [ ] Each Project has separate Tickets, memberships, ACLs and configuration from its Organization and sibling Projects. (WORKSPACE-BR-0002; integration; high)
- [ ] Access to an Organization or Project does not grant access to its parent, child or sibling scopes. (WORKSPACE-BR-0002, WORKSPACE-AC-0003; integration; high)
- [ ] A user cannot read or change another scope's resources by ID or API, or infer them from lists, searches or totals. (WORKSPACE-AC-0003; integration; high)
- [ ] An unauthorized cross-scope resource association is refused and leaves both scopes unchanged. (WORKSPACE-BR-0002; integration; high)
- [ ] A missing, unknown, unauthorized or parent-mismatched scope never falls back to the default Organization or a sibling scope. (WORKSPACE-FR-0001, WORKSPACE-AC-0004; integration; high)
- [ ] Revoking access to a selected scope stops later reads and changes from an already open page. (WORKSPACE-FR-0001; integration; high)
- [ ] A new Project starts active, gives Project-administrator access to the people named as its first administrators and not to an unnamed creator, and receives no other automatic memberships, grants or Organization resources. (WORKSPACE-FR-0002, WORKSPACE-AC-0005; integration; high)
- [ ] An Organization administrator can create, archive, restore and provision initial Project administrators, but that authority alone does not grant access to Project work. (WORKSPACE-BR-0002, WORKSPACE-FR-0002, WORKSPACE-AC-0003; integration; high)
- [ ] An existing unscoped workspace operation continues to use the default Organization. (WORKSPACE-FR-0001, WORKSPACE-AC-0004; feature; high)
- [ ] A direct link or in-workspace navigation stays in the selected Organization or Project and does not show data from another or previously selected scope. (WORKSPACE-FR-0001; feature; high)
- [ ] Authorized Organization administrators see an archived Project's state; Users with read permission can read its retained resources and history, while mutations are refused. (WORKSPACE-FR-0002, WORKSPACE-AC-0005; integration; high)
- [ ] An Organization administrator can restore an archived Project, after which its retained resources, access and history remain available. (WORKSPACE-FR-0002, WORKSPACE-AC-0005; integration; high)

## Shell and navigation

- [x] Overview, Settings, navigation and account menu look as approved. (WORKSPACE-UI-0002, WORKSPACE-UI-0003, WORKSPACE-UI-0005; visual; medium)
  - `screens.spec.ts › Workspace overview, settings, navigation and account menu`
- [x] A failed discovery says so and offers a retry. (WORKSPACE-UI-0002; feature; medium)
  - `workspace-shell.browser.test.tsx › retrying after an incomplete discovery asks again and clears the failure`
- [ ] A User without a permission sees no link to that destination, and its address shows no data. (WORKSPACE-UI-0002; feature; high)
- [ ] Overview and Settings tell a User without any access apart from a failed discovery. (WORKSPACE-UI-0003; feature; medium)
- [x] My account opens over the page, on a phone in place of the drawer, and gives focus back when it closes. (WORKSPACE-UI-0004; feature; medium)
  - `workspace-shell.browser.test.tsx › My account opens over the page and gives focus back to the account menu`
  - `workspace-shell.browser.test.tsx › My account in the navigation drawer replaces the drawer`
- [ ] Text that is entered but not saved is still there after Account was opened and closed. (WORKSPACE-UI-0004; feature; medium)
- [x] Searching the time zones by city, region, current or old name, or offset finds the place. (WORKSPACE-UI-0004; unit; medium)
  - `time-zone-rules.test.ts › “%s” finds the right places`
- [x] A time zone chosen in Account applies to every time at once and says saved, and the list loads again at each opening but not for a search. (WORKSPACE-UI-0004; feature; high)
  - `time-zone.browser.test.tsx › an old name finds the current one, and choosing it applies to every time at once`
- [x] A list of time zones that cannot be loaded says so, offers a retry and leaves the time zone alone. (WORKSPACE-UI-0004; feature; medium)
  - `time-zone.browser.test.tsx › a list that cannot be loaded leaves the time zone alone and can be retried`
- [x] A time zone that could not be saved is explained, and the earlier one stays. (WORKSPACE-UI-0004, GENERAL-AC-0008; feature; medium)
  - `time-zone.browser.test.tsx › a failed change keeps the time zone and says so`
- [x] The time shown beside the time zone stays the current time while Account is open. (WORKSPACE-UI-0004; feature; low)
  - `time-zone.browser.test.tsx › the current time keeps up with the clock`
- [x] After a time zone was chosen with the keyboard, the focus is on the field again, also while it is saved. (WORKSPACE-UI-0004; feature; medium)
  - `time-zone.browser.test.tsx › a choice by keyboard keeps the focus on the field while it is saved`
- [x] A long list is searched and chosen from with the keyboard, and leaving it or typing on the closed field changes nothing. (WORKSPACE-UI-0004; component; medium)
  - `search-select.browser.test.tsx › the keyboard searches beyond the label and chooses one option`
  - `search-select.browser.test.tsx › leaving, or choosing the same option again, changes nothing`
  - `search-select.browser.test.tsx › typing on the closed field starts the search and chooses nothing by itself`
- [x] What is typed on the closed field or right after opening a long list reaches the search, in every supported browser. (WORKSPACE-UI-0004; component; low)
  - `search-select.browser.test.tsx › typing on the closed field starts the search and chooses nothing by itself`
- [x] Enter chooses the first match of a long list, also when the search was typed before the search box or the options were ready. (WORKSPACE-UI-0004; component; medium)
  - `search-select.browser.test.tsx › Enter after typing on the closed field chooses the first match`
  - `search-select.browser.test.tsx › Enter while the options load keeps the search, and works once they are there`
- [x] A long list opens at the current choice. (WORKSPACE-UI-0004; component; low)
  - `search-select.browser.test.tsx › a long list that loads late opens at the choice`
- [x] A city is found when its name is typed with spaces or hyphens, such as port au prince. (WORKSPACE-UI-0004; unit; low)
  - `time-zone-rules.test.ts › finds a name with a hyphen or an abbreviation, or an offset behind UTC`
- [x] Home and Account look as approved. (WORKSPACE-UI-0001, WORKSPACE-UI-0004; visual; low)
  - `screens.spec.ts › Home`
  - `screens.spec.ts › Account`
- [x] Pages sit in one Content Card. (WORKSPACE-UI-0006; unit; low)
  - `content-card.test.tsx › renders its children on a bordered surface and accepts extra classes`

## Time zone suggestion

- [x] The device's time zone is offered under its current name, and either answer is saved and ends the question. (WORKSPACE-UI-0009, GENERAL-AC-0007; feature; medium)
  - `time-zone.browser.test.tsx › %s saves the answer and ends the question`
- [x] Choosing UTC in Account also ends the question, and ends the warning about a time zone that is no longer supported. (WORKSPACE-UI-0009, GENERAL-FR-0004; feature; medium)
  - `time-zone.browser.test.tsx › UTC can be chosen while nothing is chosen, which ends the question`
  - `time-zone.browser.test.tsx › UTC can be chosen in place of a time zone that is no longer supported`
- [x] A device in UTC or with a technical name gets no question. (WORKSPACE-UI-0009; feature; low)
  - `time-zone.browser.test.tsx › a device in %s gets no question`
- [x] An answer that could not be saved keeps the question and says so. (WORKSPACE-UI-0009; feature; medium)
  - `time-zone.browser.test.tsx › a failed save keeps the question and says so`
- [ ] The question shows above the content of workspace pages, looks as approved, and goes away once answered. (WORKSPACE-UI-0009; visual; medium)

## Unsaved changes

- [x] A link, Back, Forward and sign-out ask first, and Keep editing keeps every value. (WORKSPACE-AC-0001; feature; high)
  - `unsaved-changes.browser.test.tsx › keeps the edits or follows the link, as the user decides`
  - `unsaved-changes.browser.test.tsx › keeps the connection until the user agrees to sign out`
- [x] Pressing Back several times quickly keeps address and page together. (WORKSPACE-UI-0007; feature; high)
  - `unsaved-changes.browser.test.tsx › stays on the edited page when the user quickly presses`
- [x] Creating and editing a Ticket ask only while a value differs. (WORKSPACE-UI-0007; feature; high)
  - `ticket-editor.browser.test.tsx › a Ticket edit is unsaved while a value differs from the stored one, valid or not`
  - `ticket-editor.browser.test.tsx › a new Ticket is unsaved once something is entered`
- [x] The Set password dialog asks before its entry is lost. (WORKSPACE-UI-0007; feature; medium)
  - `unsaved-password.browser.test.tsx › leaving the page asks first and keeps the password dialog with its entry`
- [x] Creating and editing a Type or a Field ask only while something is not saved, and not after a save. (WORKSPACE-UI-0007; feature; high)
  - `administration-forms.browser.test.tsx › a refusal keeps the entries, and the next attempt opens the new Type`
  - `administration-forms.browser.test.tsx › saves only what changed and compares later edits with the saved values`
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
  - `administration-forms.browser.test.tsx › a Field needs a key, a label and a data type, and a refusal keeps them`
  - `administration-forms.browser.test.tsx › renaming sends the changed label and starts again from the saved one`
- [x] Leaving while a new person, Group, Ticket Field or Ticket is sent does not pull the user back or drop what they enter on the next page. (WORKSPACE-UI-0007; feature; high)
  - `leave-while-saving.browser.test.tsx › does not disturb the page the user left for`
- [ ] The forms for people and Templates and the playground ask before their entries are lost, and not after a save. (WORKSPACE-UI-0007; feature; high)

## Connecting

- [x] The page is covered until it is ready, and a failure offers a retry and sign-out. (WORKSPACE-UI-0008; feature; high)
  - `connection-screen.browser.test.tsx › names a slow second stage and reveals the page when it is ready`
  - `connection-screen.browser.test.tsx › a failed connection offers a retry and sign-out`
- [x] A Worker that dies reports it and can be replaced. (WORKSPACE-UI-0008; feature; high)
  - `connection.browser.test.tsx › worker failure closes pending requests and reports termination`
  - `connection.browser.test.tsx › a document Worker failure permits a later connection to create a replacement`

## Appearance

- [ ] On desktop and compact screens, either available appearance control changes Light to Dark and Dark to Light together across the workspace, including the Statement playground's table and editors, sidebar, content cards and open account popup, without flicker or inconsistent intermediate colors. (WORKSPACE-UI-0002; feature; medium)
- [ ] Rapid repeated header toggles and direct account-menu choices, including switching from one control to the other before the preceding change finishes, follow the last choice in both the menu and the whole page. (WORKSPACE-UI-0002; feature; medium)
- [ ] An appearance change does not discard a theme-color choice that is still being applied, and a theme-color update does not discard an appearance choice. (WORKSPACE-UI-0002, GENERAL-FR-0003; feature; medium)
- [ ] The latest appearance remains selected and applies on the first visible page after reload or workspace re-entry; restoring it does not cause a flash or an unnecessary transition. (WORKSPACE-UI-0002; feature; medium)
- [ ] System appearance follows the device's light or dark setting, including changes while the workspace is open, while explicit Light or Dark overrides it. (WORKSPACE-UI-0002; feature; medium)
- [ ] With reduced motion, changing appearance through either control changes the visible interface immediately and coherently, and browsers without an appearance animation still switch coherently. (WORKSPACE-UI-0002; feature; medium)
- [ ] Changing appearance repeatedly leaves unsaved playground editor contents, selection, and typed input intact. (WORKSPACE-UI-0002, WORKSPACE-UI-0007; feature; high)
- [ ] During appearance switching the page layout and focus remain stable apart from ordinary interaction with the chosen control, and menus and other controls keep responding. (WORKSPACE-UI-0002; feature; medium)
- [ ] Choosing the already-selected appearance leaves it unchanged without an unnecessary flash, animation, or disruption to the page. (WORKSPACE-UI-0002; feature; low)
- [ ] A click, key press or typed text during an appearance or theme color change, also while it is being prepared, takes effect once, on the control the user aimed at. (WORKSPACE-UI-0002, GENERAL-FR-0003; e2e; medium)
- [ ] After an appearance or theme color change ends, is replaced by another one or cannot animate, hover effects, menus, loading indicators and other motion on the page work as before it, and nothing stays frozen or hidden. (WORKSPACE-UI-0002, GENERAL-FR-0003; feature; medium)
- [ ] A change made just before leaving for another page or hiding the tab ends with the last choice everywhere, on a page that can be used. (WORKSPACE-UI-0002, GENERAL-FR-0003; e2e; medium)
- [ ] On a verified 60 Hz display, the crossfade in both directions, with either appearance control, misses at most 1% of frames over all repeated runs, with 95% of frame intervals at most 18 ms and 99% at most 20 ms, on the Statement playground and on workspace pages full of long content. (WORKSPACE-UI-0002; e2e; low)
- [ ] On a verified 120 Hz display, the same crossfades miss at most 1% of frames, with 95% of frame intervals at most 9 ms and 99% at most 10 ms. (WORKSPACE-UI-0002; e2e; low)
- [ ] An appearance change, in either direction and with either control, never holds the page still for more than 50 ms, on the Statement playground and on workspace pages full of long content. (WORKSPACE-UI-0002; e2e; medium)
- [x] Midway through an appearance or theme color crossfade, every part of the page shows a color between its old and its new one, without a bright flash and without jumping to the new page at once. (WORKSPACE-UI-0002, GENERAL-FR-0003; component; medium)
  - `theme.browser.test.tsx › halfway through a theme change the old picture is half faded over the whole new one`
  - `theme.browser.test.tsx › a theme change paints the colors of the browser's own cross-fade`
- [x] While an appearance or theme color change fades, elements take their new colors at once, and their own color transitions work again afterwards. (WORKSPACE-UI-0002, GENERAL-FR-0003; component; medium)
  - `theme.browser.test.tsx › elements change their colors at once while a theme change fades`

## Saved order of discussions and comments

- [ ] Account saves each order, which applies after a reload and on another device, and the next User of the browser gets their own. (none; e2e; medium)
- [ ] A saved order applies at once to an open page without a temporary order, and a failed save keeps the earlier one and says so. (WORKSPACE-UI-0004; feature; medium)
- [ ] A System Operator changes the comment retention in Settings, and it is still there after a restart. (none; e2e; medium)
