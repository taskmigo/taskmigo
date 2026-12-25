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
- [x] Home and Account look as approved. (WORKSPACE-UI-0001, WORKSPACE-UI-0004; visual; low)
  - `screens.spec.ts › Home`
  - `screens.spec.ts › Account`
- [x] Pages sit in one Content Card. (WORKSPACE-UI-0006; unit; low)
  - `content-card.test.tsx › renders its children on a bordered surface and accepts extra classes`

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
