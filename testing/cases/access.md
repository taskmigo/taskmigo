# Access control

Requirements: [access.md](../../docs/product/access.md).

## Decision for one request

- [x] Without any matching Statement the request is denied. (AUTHORIZATION-BR-0014; unit; high)
  - `RequestAuthorizationDeciderTest.shouldDenyWhenNoRequestRuleMatches`
- [x] A matching Deny wins over a matching Allow. (AUTHORIZATION-AC-0001; integration; high)
  - `AuthorizationApiIntegrationTest.shouldDenyRequestWhenMatchingDenyOverridesExistingAllow`
  - `RequestAuthorizationDeciderTest.shouldDenyWhenRequestDenyRuleMatchesAlongsideAllow`
- [x] A Deny whose condition is false leaves the Allow in force. (AUTHORIZATION-BR-0014; integration; medium)
  - `AuthorizationApiIntegrationTest.shouldAllowRequestWhenDenyPolicyDoesNotMatch`
- [x] A condition that fails or gives something other than Yes or No denies the request. (AUTHORIZATION-AC-0003; unit; high)
  - `RequestAuthorizationServiceTest.shouldDenyRequestWhenPolicyEvaluationFails`
  - `RequestAuthorizationResultTypeTest.shouldDenyRequestWhenPolicyResultIsNotBoolean`
- [x] A stored Statement that became invalid grants nothing, and the log names it. (AUTHORIZATION-BR-0030; unit; high)
  - `RequestAuthorizationServiceTest.shouldLogStatementCodeWhenStoredStatementCannotBeEvaluated`
- [x] A target matches the whole path without its query, and the exact method or every method. (AUTHORIZATION-BR-0012; unit; high)
  - `StatementExecutionArtifactTest.shouldMatchCompletePathWhenQueryStringIsPresent`
  - `StatementExecutionArtifactTest.shouldMatchEveryMethodWhenTargetMethodIsWildcard`
- [x] A request uses the Statements that are in force when it arrives, not those of an earlier request. (AUTHORIZATION-BR-0014; unit; high)
  - `RequestAuthorizationServiceTest.shouldResolveEffectiveStatementsForEveryAuthorizationOperation`

## Decision for a resource

- [x] A resource without a matching Object Allow is not visible. (AUTHORIZATION-BR-0004; unit; high)
  - `ObjectAuthorizationServiceTest.shouldDefaultDenyWithoutMatchingObjectStatement`
  - `ObjectAuthorizationPredicateComposerTest.shouldDenyWhenNoObjectAuthorizationRuleExists`
- [x] A resource hidden by an Object Deny is missing from the items and the total. (AUTHORIZATION-AC-0002; integration; high)
  - `AuthorizationApiIntegrationTest.shouldFilterObjectsBeforePaginationWhenObjectDenyRestrictsVisibility`
- [x] A condition on an unknown attribute fails closed. (AUTHORIZATION-BR-0004; unit; high)
  - `ObjectAuthorizationServiceTest.shouldRejectUnknownObjectPath`
  - `ObjectAuthorizationRuntimeContextTest.shouldFailClosedWhenRuntimeContextHidesField`
- [x] The client cannot supply or change its own authorization data. (AUTHORIZATION-BR-0004; unit; high)
  - `ObjectAuthorizationResolverTest.shouldIgnoreClientAuthorizationWhenResolvingCurrentHandlerPredicate`
- [x] A condition can read only the inputs that its scope allows. (AUTHORIZATION-BR-0009; unit; high)
  - `AuthorizationCompilationProfileTest.shouldLimitRequestAuthorizationToApprovedExpressionOperators`
  - `AuthorizationCompilationProfileTest.shouldLimitObjectAuthorizationToApprovedExpressionOperators`
- [x] A filter with OR cannot reach records that access rules hide. (AUTHORIZATION-BR-0004; unit; high)
  - `JpaQuerySpecificationsTest.shouldKeepAuthorizationOutsideClientOrWhenComposing`
- [ ] Every operator on every attribute type that a new Statement may use also runs in the database. (AUTHORIZATION-BR-0030; integration; high)

## Installed Roles

- [x] Installing grants the installed Statements to System Operator and Administrator. (AUTHORIZATION-FR-0009; integration; medium)
  - `MigrationIntegrationTest.shouldAssignBuiltInStatementsWhenMigrationRuns`
  - `MigrationIntegrationTest.shouldProvisionTicketUpdateAccess`
- [ ] After installation the System User holds only System Operator, admin holds only Administrator, and both belong to Global. (AUTHORIZATION-FR-0009; integration; high)
- [ ] Installing again sets a changed installed Role and the Global Group back to their definition. (AUTHORIZATION-FR-0009; integration; medium)
- [x] Signed in as Administrator, every operation succeeds except Effective Statements, the playground, the ACL log and the history of a Ticket that somebody else created. (AUTHORIZATION-FR-0009, AUTHORIZATION-FR-0010, AUTHORIZATION-FR-0015, AUDIT-FR-0012, USER-AC-0009; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldAnswerAsInstalledRulesSayWhenPersonCallsOperation`
  - `InstalledRoleAccessIntegrationTest.shouldChangeNothingWhenRequestIsRefused`
  - `InstalledRoleAccessIntegrationTest.shouldNameEveryOperationWhenApiServesIt`
  - `InstalledRoleAccessIntegrationTest.shouldHideHistoryWhenReaderDidNotCreateTicket`
- [x] Signed in as Basic User or without any Role, every operation is refused and changes nothing, except one's own settings and, for Basic User, asking for a Ticket's history. (AUTHORIZATION-FR-0009, AUTHORIZATION-BR-0014, GENERAL-FR-0003, GENERAL-FR-0004, TICKET-FR-0010; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldAnswerAsInstalledRulesSayWhenPersonCallsOperation`
  - `InstalledRoleAccessIntegrationTest.shouldChangeNothingWhenRequestIsRefused`
  - `InstalledRoleAccessIntegrationTest.shouldHideHistoryWhenReaderDidNotCreateTicket`
- [x] Signed in as System Operator, every operation succeeds, also Effective Statements, the playground and the ACL log. (AUTHORIZATION-FR-0009, AUTHORIZATION-FR-0010, AUTHORIZATION-FR-0015, USER-AC-0009; integration; medium)
  - `InstalledRoleAccessIntegrationTest.shouldAnswerAsInstalledRulesSayWhenPersonCallsOperation`
  - `InstalledRoleAccessIntegrationTest.shouldHideHistoryWhenReaderDidNotCreateTicket`
  - `InstalledRoleAccessIntegrationTest.shouldListRecordedDecisionWhenSystemOperatorOpensAclLog`
- [x] Administrator and System Operator find the stored Groups, Roles, Statements and Tickets in their lists and totals. (AUTHORIZATION-FR-0009, AUTHORIZATION-BR-0004; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldListStoredRecordsWhenManagerOpensList`
- [x] An Administrator never finds the System User in People, by list, filter, address or total. (AUTHORIZATION-BR-0004; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldHideSystemUserWhenAdministratorLooksForPeople`
- [x] The signed-in person is missing from the People list and its total, and a System Operator finds the System User there. (AUTHORIZATION-BR-0004; integration; medium)
  - `InstalledRoleAccessIntegrationTest.shouldShowSystemUserWhenSystemOperatorLooksForPeople`
  - `InstalledRoleAccessIntegrationTest.shouldHideSystemUserWhenAdministratorLooksForPeople`
- [x] Neither Administrator nor System Operator can change, delete or give a password to the System User or a retained person. (AUTHORIZATION-BR-0004, USER-RETENTION-FR-0002, USER-FR-0008, USER-FR-0009; integration; high)
  - `InstalledRoleAccessIntegrationTest.shouldKeepProtectedAccountsWhenManagerTargetsThem`
- [x] Administrator carries the Deny for the playground and the ACL log. (AUTHORIZATION-FR-0010, AUTHORIZATION-FR-0015; integration; high)
  - `MigrationIntegrationTest.shouldDenyRevealingToolsToAdministratorWhenMigrationRuns`

## Statements

- [x] Creating stores the Statement, and the list shows it. (AUTHORIZATION-FR-0009; integration; medium)
  - `StatementApiIntegrationTest.shouldCreateAndListStatementWhenRequestIsValid`
- [x] A Statement that cannot be evaluated is refused with the reason, and nothing is stored. (AUTHORIZATION-AC-0012; integration; high)
  - `StatementApiIntegrationTest.shouldRejectStatementWhenAuthorizationCannotEvaluateIt`
  - `RuntimeStatementPolicyValidatorTest.shouldRejectStatementWhenAuthorizationCannotEvaluateIt`
- [x] A code that exists is refused, also when two requests use it at once. (AUTHORIZATION-FR-0009; integration; medium)
  - `StatementApiIntegrationTest.shouldReturnBadRequestWhenStatementCodeAlreadyExists`
  - `StatementUniqueConstraintIntegrationTest.shouldTranslateConflictWhenConcurrentStatementsUseSameCode`
- [x] Deleting removes the Statement and its assignments, not the Roles. (AUTHORIZATION-FR-0009; integration; high)
  - `StatementApiIntegrationTest.shouldDeleteStatementAndAssignmentsWhenStatementExists`
- [x] A target that would take the matcher too long is refused. (AUTHORIZATION-BR-0012; unit; high)
  - `StatementTargetPathMatcherTest.shouldRejectKnownCompileTimeHazardBeforeRegexEngineRuns`
- [ ] The Access rules list shows its rules, and tells loading, empty, denied and failed apart. (AUTHORIZATION-UI-0001; feature; low)

## Roles

- [x] Creating accepts child Roles and Statements, and refuses a code that exists. (AUTHORIZATION-FR-0009; integration; medium)
  - `RoleApiIntegrationTest.shouldCreateRoleWithUniqueChildRolesWhenChildRolesAreProvided`
  - `RoleApiIntegrationTest.shouldCreateRoleWithStatementsWhenStatementsExist`
  - `RoleApiIntegrationTest.shouldReturnConflictWhenRoleCodeAlreadyExists`
- [x] An unknown child Role or Statement changes nothing. (AUTHORIZATION-FR-0009; integration; high)
  - `RoleApiIntegrationTest.shouldRollBackRoleCreationWhenChildRoleIsUnknown`
  - `RoleApiIntegrationTest.shouldPreserveRoleStatementsWhenStatementIsUnknown`
- [x] Saving replaces the profile and assignments, and a cycle changes nothing. (AUTHORIZATION-AC-0017; integration; high)
  - `RoleApiIntegrationTest.shouldReplaceProfileAndLinksWhenRoleIsUpdated`
  - `RoleApiIntegrationTest.shouldRollBackUpdateWhenHierarchyWouldContainCycle`
- [ ] Two edits that are each valid but form a cycle together leave no cycle. (AUTHORIZATION-FR-0016; integration; medium)
- [x] A change is audited once, and a save without a change is not. (AUTHORIZATION-FR-0016; unit; medium)
  - `RoleManagementApplicationServiceTest.shouldWriteEveryPartWhenAllChange`
  - `RoleManagementApplicationServiceTest.shouldRecordNothingWhenNothingChanges`
- [x] Deleting removes only the Role and its links, and an installed Role is refused. (AUTHORIZATION-AC-0018; integration; high)
  - `RoleApiIntegrationTest.shouldRemoveOnlyRoleAndLinksWhenRoleIsDeleted`
  - `RoleApiIntegrationTest.shouldReturnConflictWhenInstalledRoleIsChangedOrDeleted`
- [x] A Role gives the access of all its descendants once, also with shared paths. (AUTHORIZATION-BR-0023; integration; high)
  - `RoleHierarchyIntegrationTest.shouldResolveTransitiveDescendantsWhenUniqueRoleEdgesArePersisted`
  - `RoleHierarchyTest.shouldResolveTransitiveDescendantsOnceWhenHierarchyHasSharedPaths`
- [x] The details show Statements with their effect, and an installed Role has no edit action. (AUTHORIZATION-UI-0002; feature; medium)
  - `access-resource.browser.test.tsx › a Role shows its Statements with their effect, and an installed one cannot be edited`

## Statement playground

- [x] The tested decision equals the decision of the real request once the draft is stored. (AUTHORIZATION-AC-0013; integration; high)
  - `StatementPlaygroundApiIntegrationTest.shouldPredictLiveDecisionWhenDraftIsStored`
- [x] The result names the deciding Statements and where each one comes from. (AUTHORIZATION-FR-0010; integration; medium)
  - `StatementPlaygroundApiIntegrationTest.shouldReportDecidingStatementsAndSourcesWhenAccessIsInherited`
- [x] A made-up User is decided like a stored User with the same Roles and Groups. (AUTHORIZATION-FR-0010; integration; medium)
  - `StatementPlaygroundApiIntegrationTest.shouldDecideLikeStoredUserWhenUserIsMadeUp`
- [x] A wrong input is reported on that input, and the others still run. (AUTHORIZATION-FR-0010; integration; medium)
  - `StatementPlaygroundApiIntegrationTest.shouldExplainProblemWhenInputCannotBeDecided`
- [x] Creating from a draft adds to the Roles, and an unknown Role stores nothing. (AUTHORIZATION-FR-0011, AUTHORIZATION-AC-0014; integration; high)
  - `StatementPlaygroundApiIntegrationTest.shouldAddStatementToRolesWhenCreatedFromPlayground`
- [x] A code that is taken keeps the entries, and the next attempt creates the Statement. (AUTHORIZATION-FR-0011; feature; medium)
  - `create-statement-dialog.browser.test.tsx › a taken code keeps the entries, the trimmed values are sent`
- [x] The page compares each result with its expected decision and marks results that are out of date. (AUTHORIZATION-UI-0003; feature; medium)
  - `statement-playground.browser.test.tsx › runs every input and compares each with its expected result`
  - `statement-playground.browser.test.tsx › marks a result as outdated once the draft changes`

## ACL log

- [x] A refused request has an entry with the deciding Deny and a masked input. (AUTHORIZATION-AC-0015; integration; high)
  - `AclLogIntegrationTest.shouldRecordMaskedInputWhenRequestIsRefused`
- [x] A hidden and a missing resource are recorded differently, although the answer is the same. (AUTHORIZATION-FR-0012; integration; medium)
  - `AclLogIntegrationTest.shouldTellObjectsApartWhenResponseDoesNot`
- [x] The entry keeps the values from before the change. (AUTHORIZATION-FR-0012; integration; medium)
  - `AclLogIntegrationTest.shouldKeepValuesFromBeforeWhenObjectIsChanged`
- [x] One entry that cannot be written does not lose the others. (AUTHORIZATION-FR-0012; unit; medium)
  - `AclLogQueueTest.shouldKeepOthersWhenOneEntryCannotBeWritten`
- [ ] A full queue neither fails nor delays the request. (AUTHORIZATION-FR-0012; unit; medium)
- [x] Entries are deleted after the retention period. (AUTHORIZATION-FR-0014; integration; medium)
  - `AclLogIntegrationTest.shouldForgetActorAndDeleteEntriesWhenAsked`
- [x] An erased User loses name and recorded values in the log. (AUTHORIZATION-FR-0014; integration; high)
  - `AclLogIntegrationTest.shouldForgetUserWhenUserIsDeletedForGood`
- [x] A Request ID leads to its entry with every source of the deciding Statement. (AUTHORIZATION-AC-0016; integration; medium)
  - `AclLogIntegrationTest.shouldExplainRefusalWhenOperatorReadsTheLog`
- [x] The list and the page of a request show the time in the account's time zone, with seconds and offset. (AUTHORIZATION-UI-0004, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the ACL log shows the second of each request, in rows, in cards and on its page`
- [x] On a narrow screen, the list of requests shows the same time. (AUTHORIZATION-UI-0004, GENERAL-FR-0004; feature; low)
  - `screens.browser.test.tsx › the ACL log shows the second of each request, in rows, in cards and on its page`
- [x] The page shows the two decisions apart, with the reason for each Statement that did not take part. (AUTHORIZATION-UI-0004; feature; medium)
  - `acl-log.browser.test.tsx › keeps the decision about the API call apart from the one about the object`
  - `acl-log.browser.test.tsx › separates the Statements that did not take part and says why`

## Request ID

- [x] Every answer carries an ID that the caller cannot choose. (AUTHORIZATION-FR-0013; integration; medium)
  - `AclLogIntegrationTest.shouldRecordMaskedInputWhenRequestIsRefused`
- [x] An error on the screen ends with its Request ID. (AUTHORIZATION-UI-0005; feature; medium)
  - `acl-log.browser.test.tsx › an error carries the Request ID that an administrator needs`
