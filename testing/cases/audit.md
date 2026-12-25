# Audit history

Requirements: [audit.md](../../docs/product/audit.md).

## Record

- [x] A User change and its event succeed or fail together. (AUDIT-AC-0001; integration; high)
  - `AuditTransactionIntegrationTest.shouldRollBackUserMutationWhenAuditPersistenceFails`
  - `AuditTransactionIntegrationTest.shouldRollbackRuntimeRegistrationWithoutActor`
- [x] A Ticket change fails when its event cannot be recorded. (AUDIT-FR-0011; unit; high)
  - `TicketServiceTest.shouldFailMutationWhenAuditRecordingFails`
- [x] Creating and changing a Ticket each record one event with only the changed values. (AUDIT-FR-0011; unit; high)
  - `TicketServiceTest.shouldAuditTicketCreationAndEffectiveUpdates`
- [x] A change without effect records nothing. (AUDIT-FR-0004; integration; medium)
  - `AuditTransactionIntegrationTest.shouldNotAppendAuditWhenUserMutationIsNoOp`
- [x] A background job keeps the User who started the work as the actor. (AUDIT-FR-0004; unit; medium)
  - `DefaultAuditRecorderTest.shouldRecordOriginalActorWhenWorkerExecutesJob`
- [x] Creating, changing and deleting a Group records one event each. (AUDIT-FR-0010; integration; medium)
  - `GroupApiIntegrationTest.shouldReplaceProfileAndLinksWhenGroupIsUpdated`
  - `GroupApiIntegrationTest.shouldRemoveOnlyGroupAndLinksWhenGroupIsDeleted`
- [x] Starting a discussion and commenting each record one event with the text and its author. (AUDIT-FR-0014; unit; high)
  - `TicketDiscussionServiceTest.shouldStartDiscussionWhenTicketIsVisible`
  - `TicketDiscussionServiceTest.shouldMoveLatestActivityWhenCommentIsAdded`
  - `TicketDiscussionApiIntegrationTest.shouldRecordActorWhenDiscussionAndCommentAreAdded`
- [ ] A discussion or comment is not stored when its event cannot be recorded. (AUDIT-FR-0014; integration; high)

## Privacy

- [x] A sensitive change names the field and holds no value. (AUDIT-FR-0004; unit; high)
  - `AuditChangeTest.shouldRejectValuesWhenChangeIsSensitive`
  - `AuditChangeTest.shouldOmitValuesWhenFieldNameIsSensitive`
- [x] Credentials and email addresses inside a text are masked. (AUDIT-FR-0013; unit; high)
  - `AuditChangeTest.shouldMaskCredentialsInsideValues`
- [x] An erased User becomes Unknown user, and their old values are gone. (AUDIT-FR-0007, AUDIT-AC-0002; integration; high)
  - `UserDeletionLifecycleIntegrationTest.shouldTombstoneSynchronouslyWhenRetentionIsZero`
  - `JpaAuditLogStoreTest.shouldScrubHistoricalUserPii`

## Browse

- [x] User history is newest first, with a fixed order for equal times. (AUDIT-FR-0009; integration; medium)
  - `AuditApiIntegrationTest.shouldReturnNewestUserAuditLogsWhenPageIsRequested`
- [x] A caller who is not signed in and an unsupported entity type are refused. (AUDIT-FR-0009; integration; medium)
  - `AuditApiIntegrationTest.shouldRejectAuditLogsWhenCallerIsUnauthenticated`
  - `AuditApiIntegrationTest.shouldReturnBadRequestWhenAuditEntityTypeIsUnsupported`
- [ ] A caller who may see only some Users gets no history and no totals at all. (AUDIT-AC-0003; integration; high)
- [x] Ticket history lists before and after values, newest first. (AUDIT-FR-0012; integration; medium)
  - `TicketApiIntegrationTest.shouldListTicketHistoryNewestFirst`
- [x] A Ticket's creator who may view the Ticket sees its history, also as Administrator. System Operator sees the history of every Ticket. (AUDIT-FR-0012; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldHideHistoryWhenReaderDidNotCreateTicket`
- [x] An Administrator or Basic User who did not create the Ticket gets the same answer as for an unknown Ticket, also with permission to read and edit it. (AUDIT-FR-0012; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldHideHistoryWhenReaderDidNotCreateTicket`
- [x] An unknown Ticket's history reads as not found. (AUDIT-FR-0012; integration; medium)
  - `TicketApiIntegrationTest.shouldReturnNotFoundForUnknownTicketHistory`
- [x] The User history page shows each time in the account's time zone with its offset. (AUDIT-UI-0001, GENERAL-FR-0004; feature; low)
  - `screens.browser.test.tsx › the User audit history shows when each change happened`
- [ ] The User history page tells loading, empty, denied and failed apart. (AUDIT-UI-0001; feature; low)
