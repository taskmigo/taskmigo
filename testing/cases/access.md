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
- [x] Every operation refuses an address that is written differently, such as with an encoded letter, another version or an identifier in capitals. (AUTHORIZATION-BR-0012, AUTHORIZATION-BR-0014; integration; high)
  - `ApiAddressIntegrationTest.shouldRefuseEveryOperationWhenAddressIsWrittenDifferently`
  - `ApiAddressIntegrationTest.shouldRefuseWhenAddressMustBeResolved`
  - `ApiAddressTest.shouldRefuseWhenAddressIsWrittenDifferently`
- [x] A denied change that is sent to such an address stores nothing. (AUTHORIZATION-BR-0014; integration; high)
  - `ApiAddressIntegrationTest.shouldCreateNothingWhenDeniedAddressIsEncoded`
- [x] The addresses that the product uses stay accepted, also with encoded text in the query. (AUTHORIZATION-BR-0012; integration; high)
  - `ApiAddressIntegrationTest.shouldAcceptEncodedQueryWhenPathIsPlain`
  - `ApiAddressTest.shouldAcceptWhenAddressIsPlain`
- [x] A request for headers only is allowed and denied like the request for the content. (AUTHORIZATION-BR-0012, AUTHORIZATION-BR-0014; integration; high)
  - `ApiAddressIntegrationTest.shouldDecideHeadLikeGetWhenStatementNamesGet`
  - `RequestAuthorizationManagerTest.shouldAuthorizeAsGetWhenRequestAsksForHeaders`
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
- [x] A Request condition can use only the approved operators. (AUTHORIZATION-BR-0009; unit; high)
  - `AuthorizationCompilationProfileTest.shouldLimitRequestAuthorizationToApprovedExpressionOperators`
- [x] A resource condition can use only the approved operators. (AUTHORIZATION-BR-0009; unit; high)
  - `AuthorizationCompilationProfileTest.shouldLimitObjectAuthorizationToApprovedExpressionOperators`
- [x] A resource condition that reads what the request sends or asks for Roles is refused when it is created. (AUTHORIZATION-BR-0009; unit; high)
  - `AuthorizationCompilationProfileTest.shouldRejectBodyAndRolesWhenConditionIsAboutAnObject`
- [x] A filter with OR cannot reach records that access rules hide. (AUTHORIZATION-BR-0004; unit; high)
  - `JpaQuerySpecificationsTest.shouldKeepAuthorizationOutsideClientOrWhenComposing`
- [ ] Every operator on every attribute type that a new Statement may use also runs in the database. (AUTHORIZATION-BR-0030; integration; high)

## Installed Roles

- [x] Installing grants the installed Statements to System Operator and Administrator. (AUTHORIZATION-FR-0009; integration; medium)
  - `MigrationIntegrationTest.shouldAssignBuiltInStatementsWhenMigrationRuns`
  - `MigrationIntegrationTest.shouldProvisionTicketUpdateAccess`
- [x] An upgrade still replaces the name and the Statements of an installed Role. (AUTHORIZATION-FR-0009; unit; high)
  - `RoleTest.shouldReconcileProfileAndStatementsWhenManagedStateChanges`
- [ ] Signed in as Administrator, every operation answers as the installed rules say. (AUTHORIZATION-FR-0009; integration; high)
- [ ] Signed in as Basic User, every operation is refused except the history of a Ticket they created. (AUTHORIZATION-FR-0009; integration; high)
- [ ] An Administrator never finds the System User in People, by list, filter, address or total. (AUTHORIZATION-BR-0004; integration; high)
- [x] Administrator carries the Deny for the playground and the ACL log. (AUTHORIZATION-FR-0010, AUTHORIZATION-FR-0015; integration; high)
  - `MigrationIntegrationTest.shouldDenyRevealingToolsToAdministratorWhenMigrationRuns`

## Giving the System Operator Role

- [x] An Administrator, and a manager with a custom Role in the Global Group, cannot give it to a person, Group or Role, new or existing, directly or through what brings it, and nothing is stored. (AUTHORIZATION-FR-0017, AUTHORIZATION-AC-0019; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldRefuseEveryRequestWhenManagerIsNoSystemOperator`
- [x] A System Operator gives it in all these ways, and the person who got it can give it on. (AUTHORIZATION-FR-0017, AUTHORIZATION-AC-0019; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldAcceptEveryRequestWhenManagerIsSystemOperator`
- [x] Whoever has it only through a Group, a child Group or a parent Role can give it. (AUTHORIZATION-FR-0017; integration; medium)
  - `SystemOperatorAssignmentIntegrationTest.shouldAcceptRequestWhenRoleOfManagerIsInherited`
- [x] A manager who lost it cannot give it with the sign-in they still have. (AUTHORIZATION-FR-0017; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldRefuseRequestWhenRoleOfManagerWasRemoved`
- [x] A person, Group or Role that has it directly keeps it when an Administrator changes something else. (AUTHORIZATION-FR-0017, AUTHORIZATION-AC-0019; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldKeepRoleWhenManagerChangesSomethingElse`
- [x] The same holds for one that has it only through a Group or another Role. (AUTHORIZATION-FR-0017; integration; medium)
  - `SystemOperatorAssignmentIntegrationTest.shouldKeepInheritedRoleWhenManagerChangesSomethingElse`
- [x] An Administrator can remove it, but not add it again. (AUTHORIZATION-FR-0017; integration; medium)
  - `SystemOperatorAssignmentIntegrationTest.shouldRefuseRoleWhenManagerRemovedItBefore`
- [x] An Administrator still gives every other Role. (AUTHORIZATION-FR-0017; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldAcceptRequestWhenAdministratorGivesAnotherRole`
- [x] A request whose lists are repeated, malformed or in another character set is refused, and nothing is stored. (AUTHORIZATION-FR-0017, AUTHORIZATION-BR-0009; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldRefuseRequestWhenBodyCannotBeRead`
- [x] A failed search for the Roles refuses the request. (AUTHORIZATION-BR-0009; unit; high)
  - `RequestConditionsTest.shouldRefuseRequestWhenConditionCannotBeAnswered`
- [x] After a rule has read the request, the operation still gets all of it, also when it is very large. (AUTHORIZATION-FR-0017; unit; high)
  - `RepeatableBodyRequestTest.shouldRepeatBodyWhenConditionHasReadIt`
  - `RepeatableBodyRequestTest.shouldFailForConditionWhenBodyIsTooLong`
- [x] A signed-in person without this access who sends thousands of made-up Groups is refused after a few queries. (AUTHORIZATION-FR-0017, AUTHORIZATION-BR-0009; integration; high)
  - `SystemOperatorAssignmentIntegrationTest.shouldRefuseWithFewQueriesWhenListOfGroupsIsLong`
- [x] A migration gives Basic User and Administrator the Denies of this rule. (AUTHORIZATION-FR-0017; integration; high)
  - `MigrationIntegrationTest.shouldInstallSystemOperatorRuleWhenMigrationRuns`
- [x] A refused save of a Group or Role says that it is not allowed and keeps what was entered. (AUTHORIZATION-FR-0017; feature; medium)
  - `access-resource.browser.test.tsx › a refused update keeps the form and says why`
- [x] A refused save of a person, and a refused creation of a person, Group or Role, does the same. (AUTHORIZATION-FR-0017; feature; medium)
  - `edit-person.browser.test.tsx › a change that is not allowed says so and keeps what was entered`
  - `create-person.browser.test.tsx › a person that may not be added keeps what was entered and says why`
  - `access-resource.browser.test.tsx › adding needs a name and a code, and a taken code keeps what was entered`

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
- [x] Nobody changes what an installed Role allows: replacing its Statements, adding one from a draft or deleting one that it has is refused, also when a custom Role shares it, and nothing changes. (AUTHORIZATION-AC-0018, AUTHORIZATION-FR-0009, AUTHORIZATION-FR-0011; integration; high)
  - `RoleApiIntegrationTest.shouldReturnConflictWhenPermissionsOfInstalledRoleAreChanged`
  - `DefaultRoleCommandServiceTest.shouldRejectStatementChangeWhenRoleIsInstalled`
  - `DefaultRoleAuthorizationServiceTest.shouldRejectDeletionWhenInstalledRoleHasStatement`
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
- [x] The tested decision about giving the System Operator Role equals that of the real request, also for a made-up User. (AUTHORIZATION-FR-0010; integration; medium)
  - `SystemOperatorAssignmentIntegrationTest.shouldPredictRefusalWhenPlaygroundHasBody`
- [x] An address that the server refuses is no operation in the playground either. (AUTHORIZATION-FR-0010; integration; low)
  - `ApiAddressIntegrationTest.shouldFindOperationOnlyWhenAddressIsAccepted`
- [x] Creating from a draft adds to the Roles, and an unknown Role stores nothing. (AUTHORIZATION-FR-0011, AUTHORIZATION-AC-0014; integration; high)
  - `StatementPlaygroundApiIntegrationTest.shouldAddStatementToRolesWhenCreatedFromPlayground`
- [x] A refused creation keeps the entries, names a built-in Role as the reason, and another attempt creates the Statement. (AUTHORIZATION-FR-0011; feature; medium)
  - `create-statement-dialog.browser.test.tsx › a refused built-in Role keeps the entries, the trimmed values are sent`
- [ ] A code that is taken, also by somebody at the same moment, is reported as a problem of the code and never of a Role. (AUTHORIZATION-FR-0011; feature; low)
- [x] The page compares each result with its expected decision and marks results that are out of date. (AUTHORIZATION-UI-0003; feature; medium)
  - `statement-playground.browser.test.tsx › runs every input and compares each with its expected result`
  - `statement-playground.browser.test.tsx › marks a result as outdated once the draft changes`
- [x] The dialog of a Statement shows the lists that the request sends. (AUTHORIZATION-UI-0003; unit; medium)
  - `condition-values.test.ts › reads the lists that the request sends`

## ACL log

- [x] A refused request has an entry with the deciding Deny and a masked input. (AUTHORIZATION-AC-0015; integration; high)
  - `AclLogIntegrationTest.shouldRecordMaskedInputWhenRequestIsRefused`
- [x] A hidden and a missing resource are recorded differently, although the answer is the same. (AUTHORIZATION-FR-0012; integration; medium)
  - `AclLogIntegrationTest.shouldTellObjectsApartWhenResponseDoesNot`
- [x] The entry keeps the values from before the change. (AUTHORIZATION-FR-0012; integration; medium)
  - `AclLogIntegrationTest.shouldKeepValuesFromBeforeWhenObjectIsChanged`
- [ ] A request for headers only has an entry like the request for the content. (AUTHORIZATION-FR-0012; integration; low)
- [x] One entry that cannot be written does not lose the others. (AUTHORIZATION-FR-0012; unit; medium)
  - `AclLogQueueTest.shouldKeepOthersWhenOneEntryCannotBeWritten`
- [x] What the request sent and the Roles that decided are kept as they were for the decision. (AUTHORIZATION-FR-0012; unit; medium)
  - `RequestConditionsTest.shouldKeepValuesWhenRequestHasEnded`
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
