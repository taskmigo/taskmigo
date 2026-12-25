# People, groups and retention

Requirements: [people.md](../../docs/product/people.md).

## Register a User

- [x] Names are trimmed, emails lowercased and deduplicated, and the display name derived. (USER-FR-0004; integration; medium)
  - `UserApiIntegrationTest.shouldNormalizeUserProfileWhenCreatingThroughApi`
- [x] The reserved username is refused. (USER-FR-0004; integration; medium)
  - `UserApiIntegrationTest.shouldRejectReservedSystemUsernameWhenCreatingThroughApi`
- [x] An unknown Role or Group creates no User. (USER-AC-0001; integration; high)
  - `UserApiIntegrationTest.shouldRollBackUserCreationWhenAssignmentsAreUnknown`
- [ ] Two registrations of one username or email at once create one User, and the other conflicts. (USER-FR-0004; integration; medium)
- [x] A username that exists keeps everything entered. (USER-UI-0001; e2e; medium)
  - `people-create.spec.ts › registers a person and rejects a duplicate username while keeping the entered data`
- [ ] The form keeps its Groups and Roles when saving fails. (USER-UI-0001; feature; medium)
- [x] A form that is submitted again while it is saving sends once. (USER-UI-0001, GROUP-UI-0002; feature; medium)
  - `form.browser.test.tsx › a second submission is ignored until the first one has settled`
- [x] After a person is added, another click before the list opens sends nothing. (USER-UI-0001; feature; low)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`
- [x] Groups and Roles cannot be changed on the screen while a new person is sent, so that it never shows other access than the person gets. (USER-UI-0001; feature; medium)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`

## Update a User

- [x] Profile, Roles and Groups change together. (USER-AC-0011; integration; high)
  - `UserApiIntegrationTest.shouldUpdateProfileAndAssignmentsTogether`
- [x] An email of another User changes nothing. (USER-AC-0011; integration; high)
  - `UserApiIntegrationTest.shouldRollBackUpdateWhenEmailBelongsToAnotherUser`
- [x] A retained or unknown User cannot be changed. (USER-FR-0008; integration; high)
  - `UserApiIntegrationTest.shouldReturnNotFoundWhenUpdatingRetainedOrUnknownUser`
- [ ] Nobody can change their own profile or access, or delete themselves, by a direct request. (USER-BR-0003, USER-BR-0004; integration; high)
- [x] Saving without a change records nothing. (USER-FR-0008; unit; low)
  - `UserUpdateApplicationServiceTest.shouldRecordNothingWhenNothingChanges`
- [ ] The confirmation lists each changed value, assignment and lost inherited entry. (USER-UI-0005; feature; high)
- [ ] A refused save keeps every entered value and says why. (USER-AC-0011; feature; high)
- [x] With nothing changed, or every change undone, Save changes returns to the details without a question. (USER-UI-0005; feature; low)
  - `edit-person.browser.test.tsx › saving after every change was undone returns to the details without a question`
- [x] After a person, Group or Role is saved, another click on Save changes before the details open does nothing. (USER-UI-0005, GROUP-UI-0002; feature; low)
  - `leave-while-saving.browser.test.tsx › keeps the confirmation until the answer is there`
- [x] After saving, the details show the new values. (USER-UI-0005; e2e; medium)
  - `people-edit.spec.ts › confirms the changes, saves them and returns to the details page`

## Password

- [x] A temporary password opens only the change form. (USER-FR-0009; integration; high)
  - `ManagedPasswordIntegrationTest.shouldRequireChangeWhenPasswordIsTemporary`
- [x] Setting a password ends earlier sessions and grants. (USER-AC-0012; integration; high)
  - `ManagedPasswordIntegrationTest.shouldEndEarlierAccessWhenPermanentPasswordIsSet`
- [x] A refused change keeps the credential, for a weak password and for oneself. (USER-AC-0012; integration; high)
  - `ManagedPasswordIntegrationTest.shouldKeepCredentialWhenRequestIsRefused`
- [x] No audit entry or log holds a password. (USER-AC-0012; integration; high)
  - `ManagedPasswordIntegrationTest.shouldMaskPasswordsWhenChangeIsRecorded`
- [x] The dialog explains a failure, stays open and clears the passwords. (USER-UI-0006; feature; medium)
  - `set-person-password.browser.test.tsx › a refused change keeps the dialog open and clears the passwords`
- [x] A mismatch and a weak password are explained, and nothing is sent. (USER-UI-0006; feature; medium)
  - `set-person-password.browser.test.tsx › a mismatch or a weak password is explained without sending anything`
- [x] After Cancel, the dialog opens again empty, with Temporary password checked. (USER-UI-0006; feature; medium)
  - `set-person-password.browser.test.tsx › after Cancel the dialog opens again as it was at first`
- [ ] After a success, the dialog opens again empty, with Temporary password checked. (USER-UI-0006; feature; medium)
- [x] After a refusal, the choice for Temporary password stays as the manager left it. (USER-UI-0006; feature; medium)
  - `set-person-password.browser.test.tsx › a refused change keeps the dialog open and clears the passwords`

## Delete and retain

- [x] A positive period keeps the profile and ends all access at once. (USER-RETENTION-FR-0002; integration; high)
  - `UserDeletionLifecycleIntegrationTest.shouldRetainUserAndRevokeAccessWhenRetentionIsNonZero`
- [x] A period of zero erases the User at once. (USER-RETENTION-AC-0001; integration; high)
  - `UserDeletionLifecycleIntegrationTest.shouldTombstoneSynchronouslyWhenRetentionIsZero`
- [x] A second deletion fails and does not restart the period. (USER-RETENTION-FR-0002; integration; high)
  - `UserApiIntegrationTest.shouldReturnNotFoundForRepeatedRetainedUserDeletionWithoutResettingRetainedAt`
- [x] The System User cannot be deleted. (USER-RETENTION-FR-0002; integration; high)
  - `UserApiIntegrationTest.shouldReturnNotFoundForSystemUserDeletionThroughPolicy`
- [x] If the audit fails, the User keeps profile and session. (USER-RETENTION-FR-0002; integration; high)
  - `HttpSessionRevocationIntegrationTest.shouldRestoreSessionStateWhenDeletionAuditFails`
- [x] A sign-in that races the deletion leaves no usable session. (USER-RETENTION-FR-0010; integration; high)
  - `HttpSessionRevocationIntegrationTest.shouldRejectStaleSessionWhenDeletionWinsUserLock`
  - `RefreshGrantConcurrencyIntegrationTest.shouldRejectRotationWhenUserIsDeletedDuringRefresh`
- [x] Only expired Users are erased, by the period in force now. (USER-RETENTION-AC-0002; integration; high)
  - `UserRetentionWorkerIntegrationTest.shouldTombstoneOnlyExpiredRetainedUsers`
  - `UserRetentionWorkerIntegrationTest.shouldUseCurrentRetentionWithoutChangingOriginalTimestamp`
- [x] Erasing a User also erases their account settings, and a late change does not bring them back. (USER-RETENTION-FR-0010; integration; high)
  - `UserRetentionWorkerIntegrationTest.shouldEraseSettingsWhenUserIsTombstoned`
  - `UserDeletionLifecycleIntegrationTest.shouldTombstoneSynchronouslyWhenRetentionIsZero`
- [x] A retained User is read-only, and an erased one keeps the date of its retention. (USER-BR-0001; unit; medium)
  - `UserTest.shouldMakeUserReadOnlyWhenRetained`
  - `UserTest.shouldPreserveRetentionTimestampWhenTombstoned`
- [x] Two workers erase a User once, and one failure does not stop the others. (USER-RETENTION-FR-0008; integration; high)
  - `UserRetentionWorkerIntegrationTest.shouldClaimExpiredUserOnceAcrossConcurrentWorkers`
  - `UserRetentionWorkerIntegrationTest.shouldContinueAndRetryWhenOneTombstoneFails`
- [ ] A Ticket and its history stay readable after their creator is erased. (USER-RETENTION-FR-0010; integration; medium)

## Retention setting

- [x] The default is 30 days, and an omitted value stays. (USER-RETENTION-FR-0011; integration; medium)
  - `ConfigurationApiIntegrationTest.shouldReturnDefaultRetentionWhenConfigurationRowIsMissing`
  - `ConfigurationApiIntegrationTest.shouldLeaveOmittedValuesUnchanged`
- [x] A negative, fractional or unknown setting is refused. (USER-RETENTION-BR-0008; integration; high)
  - `ConfigurationApiIntegrationTest.shouldRejectUnsupportedRetentionDurations`
  - `ConfigurationApiIntegrationTest.shouldRejectUnknownConfigurationProperties`
- [ ] The Configuration page shows the period in force, and offers a retry when loading fails. (USER-RETENTION-UI-0001; feature; low)

## Groups

- [x] Creating accepts children and Roles, and refuses a code that exists or an unknown link. (GROUP-FR-0002; integration; medium)
  - `GroupApiIntegrationTest.shouldCreateGroupWithUniqueRelationshipsWhenChildrenAndRolesAreProvided`
  - `GroupApiIntegrationTest.shouldReturnConflictWhenGroupCodeAlreadyExists`
  - `GroupApiIntegrationTest.shouldRollBackGroupCreationWhenRelationshipsAreUnknown`
- [x] Saving replaces the profile and links, and a cycle changes nothing. (GROUP-FR-0003, GROUP-AC-0001; integration; high)
  - `GroupApiIntegrationTest.shouldReplaceProfileAndLinksWhenGroupIsUpdated`
  - `GroupApiIntegrationTest.shouldRollBackUpdateWhenHierarchyWouldContainCycle`
- [ ] Two edits that are each valid but form a cycle together leave no cycle. (GROUP-BR-0001; integration; medium)
- [x] Deleting removes the Group, its links and the access its members had through it. An installed Group is refused. (GROUP-AC-0002; integration; high)
  - `GroupApiIntegrationTest.shouldRemoveOnlyGroupAndLinksWhenGroupIsDeleted`
  - `GroupApiIntegrationTest.shouldReturnConflictWhenInstalledGroupIsChangedOrDeleted`
- [x] Select all skips built-in Groups, and a failed deletion stays selected. (GROUP-UI-0001; feature; medium)
  - `access-resource.browser.test.tsx › select all leaves out what the product installed, and a failed deletion stays selected`
- [x] A refused save keeps the form, and a hidden Group reads the same as a missing one. (GROUP-UI-0002; feature; medium)
  - `access-resource.browser.test.tsx › a refused update keeps the form and says why`
  - `access-resource.browser.test.tsx › a Group that is missing or not allowed reads the same`
- [x] After a Group is added, another click before the list opens sends nothing. (GROUP-UI-0002; feature; medium)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`
- [x] The access of a new Group or Role cannot be changed while it is sent and before the list opens, and the list opens. (GROUP-UI-0002, AUTHORIZATION-UI-0002; feature; medium)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`

## People list

- [x] Filter, sorting and columns work, and columns are remembered. (USER-UI-0001; e2e; medium)
  - `people-list.spec.ts › filters, sorts and remembers columns for the viewer`
- [x] Retained people and the signed-in person cannot be selected. (USER-UI-0001; unit; high)
  - `people-selection.test.ts › retained Users and the signed-in User are skipped`
- [ ] When some deletions fail, each failure is named, and only those people stay selected. (USER-UI-0001; feature; high)
- [ ] Changing the page clears the selection, so nobody out of sight is deleted. (USER-UI-0001; feature; high)
- [ ] After the last people of the last page are deleted, the list offers a page that has people. (USER-UI-0001; feature; medium)
- [x] Selecting moves neither the table nor the pagination. (USER-UI-0002; visual; low)
  - `screens.spec.ts › People selection, sort, columns and expression filter`

## Person details

- [x] The retention time shows in the account's time zone with its offset, in the list and on the page. (USER-UI-0001, USER-UI-0003, GENERAL-FR-0004; feature; low)
  - `screens.browser.test.tsx › People shows when a person was retained, in the list and on their page`
- [x] The name opens the person, the checkbox does not, and an unknown person reads as unavailable. (USER-UI-0003, USER-AC-0008; e2e; medium)
  - `people-details.spec.ts › opens a person from the list name, keeps the checkbox independent and hides unknown people`
- [x] Assigned and inherited access are apart, and each inherited entry names every source. (USER-AC-0010; integration; medium)
  - `UserApiIntegrationTest.shouldReadUserDetailsWhenUserIsVisible`
  - `UserApiIntegrationTest.shouldListEverySourceOfInheritedGroup`
- [x] Effective Statements are listed once with code and description. (USER-UI-0004; integration; medium)
  - `UserApiIntegrationTest.shouldListEffectiveStatementsAsFlatList`
- [ ] An Administrator sees no Effective Statements section and gets no Statement data by a direct request. (USER-AC-0009; integration; high)
- [ ] After an edit, the same person opened again shows the new access, not the earlier one. (USER-UI-0004; feature; medium)
