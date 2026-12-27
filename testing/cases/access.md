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
- [x] An Administrator still gives the Administrator Role, directly and through a Group or Role that brings it. (AUTHORIZATION-FR-0017; integration; high)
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

## Giving no more access than delegated

- [x] An Administrator cannot give access to the ACL log, the playground, the effective Statements of a User or the comment retention, a Statement that applies outside the Instance, or a Delegation Allow of their own making. Each is refused on every way: creating a Statement, and giving it by Statement, Role, child Role, Group or child Group to a new or existing person, Group or Role. Nothing is stored. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0036; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseEveryWayWhenAccessIsKept`
- [x] An Administrator cannot give a person more of a kept operation than they have: a permission to change the comment retention to one who may only read it, or an Allow without a condition to one whose Allow has a condition. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0038; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenKeptAccessGrows`
- [ ] An Administrator cannot give a Group or a Role more of a kept operation than it has. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0038; integration; medium)
- [ ] A manager who may use the playground but has no Delegation Allow is refused creating a Statement from a draft, with and without Roles. (AUTHORIZATION-BR-0036, AUTHORIZATION-FR-0011; integration; medium)
- [x] An Administrator cannot remove a Deny that keeps somebody from such access, while the Allow stays: by deleting the Statement, taking it from a Role, taking away the Role, child Role, Group or child Group that brings it, or deleting that Role or Group. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0037; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenRemovedDenyKeptAccessAway`
- [ ] An Administrator cannot take away a Deny on the ACL log together with an Allow for only some of the operations that the Deny refuses, also when they added that Allow themselves before. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0037; integration; high)
- [x] An Administrator cannot take a Deny of the Instance that applies in every Organization from a person who has an Allow there. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0037, AUTHORIZATION-BR-0033; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenRemovedDenyCountsElsewhere`
- [x] A Statement for all methods, or for a pattern of addresses that includes the ACL log, counts as access to the ACL log. (AUTHORIZATION-BR-0038; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseEveryWayWhenAccessIsKept`
  - `StatementTargetPathsTest.shouldCompareWithRouteWhenPathHasVariables`
- [x] A Deny keeps an operation away from a broad Allow only when it covers every method and its condition is always true. (AUTHORIZATION-BR-0037, AUTHORIZATION-BR-0038; unit; high)
  - `AccessChangeTest.shouldGiveCallWhenDenyIsUncertain`
- [x] An Organization Administrator is refused giving a broad Allow with a Deny for the ACL log and the playground whose condition is not always true, or which covers only some of the addresses or methods. With a Deny that is certain for all of them, the change is saved. (AUTHORIZATION-BR-0037, AUTHORIZATION-BR-0038; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenDenyDoesNotCoverKeptAccess`
- [x] An Administrator cannot open the ACL log for somebody by giving, taking away or deleting the Role that a condition of their Allow or Deny names, directly or through a Group. A Role that no condition names can be given. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0037; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenRoleSwitchesKeptAccess`
  - `AccessChangeTest.shouldGiveWhenHoldersMayHaveSwitchedCondition`
- [x] The same holds when the condition writes the code of the Role with an escape such as \u002d, or compares the whole list of Roles. (AUTHORIZATION-BR-0037; unit; medium)
  - `AccessChangeTest.shouldGiveWhenRoleSwitchesCondition`
- [ ] An Administrator cannot open the ACL log for somebody whose condition names a Role or Group by its identity, by giving that Role or Group a Role or taking one from it, also when nobody has it. (AUTHORIZATION-AC-0023, AUTHORIZATION-BR-0037; integration; medium)
- [x] A manager without a Delegation Allow takes away or deletes a Role whose code is only a part of a name in a condition, such as operator in system-operator. (AUTHORIZATION-BR-0037; integration; medium)
  - `AccessDelegationIntegrationTest.shouldAcceptWhenRoleCodeIsPartOfAnotherName`
- [x] A manager whose Role allows changing People, Groups, Roles and Statements but has no Delegation Allow is refused every way of giving access, and with a Delegation Allow the same changes are saved. (AUTHORIZATION-BR-0036, AUTHORIZATION-AC-0023; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseOnlyGivingWhenManagerHasNoDelegation`
- [x] The same manager without a Delegation Allow still changes names, saves the same lists again, takes Allows away, and creates a Group or Role without access. (AUTHORIZATION-BR-0037, AUTHORIZATION-AC-0023; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseOnlyGivingWhenManagerHasNoDelegation`
- [ ] A manager without a Delegation Allow still creates a person without access. (AUTHORIZATION-BR-0037; integration; medium)
- [ ] Taking away a Role that brings both an Allow and the Deny for it needs no delegation when no other Allow for it remains. (AUTHORIZATION-BR-0037; integration; medium)
- [x] A Role that already gives more than an Administrator may give can still be renamed by them and receive an ordinary Statement. (AUTHORIZATION-BR-0037; integration; medium)
  - `AccessDelegationIntegrationTest.shouldAcceptWhenKeptAccessWasThereBefore`
- [x] A Delegation Allow alone changes nothing: without the Request Allow, or without the Object Allow for the changed Role, the change is refused. (AUTHORIZATION-BR-0036; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenOnlyDelegationAllows`
- [x] A matching Delegation Deny refuses a change, also of a System Operator. (AUTHORIZATION-BR-0036; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseOperatorWhenDelegationDenyMatches`
- [x] A manager gives on a Delegation Allow that they have together with the Delegation Denies that limit them, and is refused when one of these Denies is left out or removed. (AUTHORIZATION-BR-0038; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseWhenLimitOfDelegationIsLeftOut`
- [x] A Delegation condition decides by each fact it can use: codes of the Roles given, codes of the Statements given, a Statement that applies elsewhere, more delegation than the User has, and access to a named operation. (AUTHORIZATION-BR-0038; unit; medium)
  - `HeldDelegationTest.shouldDecideByFactWhenConditionReadsChange`
  - `AccessChangeTest.shouldReachOtherScopesWhenStatementCountsElsewhere`
  - `AccessChangeTest.shouldExpandDelegationWhenLimitIsLeftOut`
- [x] A Delegation condition that fails, gives something other than Yes or No, or needs Roles that cannot be read refuses the change, in an Allow and in a Deny. (AUTHORIZATION-BR-0038; unit; high)
  - `HeldDelegationTest.shouldRefuseWhenConditionFails`
- [x] A Statement of Delegation scope with a condition that cannot be evaluated is refused at creation with the reason. (AUTHORIZATION-BR-0030, AUTHORIZATION-BR-0038; integration; medium)
  - `AccessDelegationIntegrationTest.shouldRefuseStatementWhenDelegationConditionIsInvalid`
- [ ] A manager who lost their Delegation Allow cannot give access with the sign-in they still have. (AUTHORIZATION-BR-0036, AUTHORIZATION-BR-0014; integration; high)
- [x] An administrator who gives a Role while its access changes waits for that change and is judged by its result. The same holds for its child Role and for a Group. (AUTHORIZATION-BR-0037; integration; high)
  - `AccessDelegationIntegrationTest.shouldWaitWhenAccessRulesChangeAtTheSameTime`
- [ ] Every other change of access rules waits for one that is running in the same access scope: a Statement given to or taken from a Role, a changed Role or Group, a deletion, and a new or changed person. (AUTHORIZATION-BR-0037; integration; high)
- [x] A change that Delegation refuses is in the ACL log as refused, never as allowed, and has no audit event. (AUTHORIZATION-FR-0012, AUTHORIZATION-BR-0036; integration; medium)
  - `AccessScopeAclLogIntegrationTest.shouldExplainDelegationWhenRequestGivesAccess`

## Access scopes

- [x] A Role of an Organization gives its access there, and nothing in the Instance, in another Organization or in a Project of that Organization, also when a Role with the same code exists there. (AUTHORIZATION-AC-0020, AUTHORIZATION-BR-0033; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldGiveAccessOnlyThereWhenRoleBelongsToScope`
- [x] A Role of a Project gives nothing in its Organization or in another Project of it. (AUTHORIZATION-BR-0033; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldGiveAccessOnlyThereWhenRoleBelongsToScope`
- [x] An Administrator of the Instance without a grant in an Organization can neither read nor change its access rules, and an Organization Administrator none of a Project of the Organization. (AUTHORIZATION-BR-0033, AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenAdministratorActsElsewhere`
- [x] Two Statements with the same code but another decision in two access scopes each decide by their own content, also right after the other was used and after one was deleted. (AUTHORIZATION-BR-0031; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldDecideByOwnConditionWhenCodesAreEqual`
- [x] The code of a Group, Role or Statement can be used once in each access scope. A second one in the same access scope is refused, for a Role and a Statement also when two requests use it at once. (AUTHORIZATION-BR-0031; integration; medium)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseCodeWhenScopeUsesItAlready`
  - `StatementUniqueConstraintIntegrationTest.shouldTranslateConflictWhenConcurrentStatementsUseSameCode`
- [x] Nothing of another access scope can be given: a Statement or child Role to a Role, a Role or child Group to a Group, a Role or Group to a person. Between the Instance and an Organization in both directions, between two Organizations, and between an Organization and its Project, it is refused like an unknown one, and nothing changes. (AUTHORIZATION-AC-0020, AUTHORIZATION-BR-0031; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenRelationCrossesScopes`
- [x] Reading, changing or deleting a Group, Role or Statement of another access scope by its identity answers as if it did not exist and changes nothing, also for somebody who may manage both access scopes. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldReturnNotFoundWhenIdentityBelongsToAnotherScope`
- [x] The list of Roles, with its filter and total, contains only what the selected access scope owns, in the Instance as well. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldListOnlyOwnThingsWhenScopeIsSelected`
- [ ] The lists of Groups and Statements, with their filters and totals, contain only what the selected access scope owns, in the Instance as well. (AUTHORIZATION-FR-0018; integration; high)
- [x] Replacing the Roles of a person in one Organization leaves their profile and their grants in the Instance and in every other access scope, and a change of the person in the Instance leaves those of the Organizations. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldKeepOtherGrantsWhenGrantsOfOneScopeAreReplaced`
- [ ] The Groups of a person in an Organization or a Project are kept, replaced and ended like their Roles there. (AUTHORIZATION-FR-0018; integration; high)
- [x] An Organization Administrator and a System Operator cannot change their own Roles in an Organization. (AUTHORIZATION-FR-0018, USER-BR-0004; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenPersonMayNotReceiveGrants`
- [x] A manager with a Role that people made, which allows changing grants and has no Deny for their own, cannot change their own Roles and Groups in an Organization or a Project either. (AUTHORIZATION-FR-0018, USER-BR-0004; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseOwnGrantsWhenRoleHasNoDeny`
- [x] Giving a Role in an Organization to a suspended or disabled person or to the System User is refused as for a person that does not exist, also for a System Operator. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenPersonMayNotReceiveGrants`
- [ ] Reading the grants of a suspended or disabled person or of the System User in an Organization or a Project answers as for a person that does not exist. (AUTHORIZATION-FR-0018; integration; medium)
- [x] A deleted person receives no grant in an Organization. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenPersonMayNotReceiveGrants`
- [ ] A person who is deleted at the moment they receive a grant in an Organization or a Project has none afterwards. (AUTHORIZATION-FR-0018; integration; high)
- [x] Deleting a person ends the Roles that they have in an Organization. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenPersonMayNotReceiveGrants`
- [x] In an Organization, an unknown reference, a cycle, a taken code and an invalid condition are refused as in the Instance, and nothing is stored. (AUTHORIZATION-FR-0018; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseInvalidChangeWhenScopeIsSelected`
  - `AccessScopeIsolationIntegrationTest.shouldRefuseCodeWhenScopeUsesItAlready`
- [x] Nobody changes or deletes the managed Role of an Organization or a Project or its Statements, also not its administrator or a System Operator. (AUTHORIZATION-FR-0018, AUTHORIZATION-FR-0016; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenManagedRoleIsChanged`
- [x] The audit event of a change in an Organization or a Project names that access scope. (AUTHORIZATION-FR-0018; integration; medium)
  - `AccessScopeIsolationIntegrationTest.shouldNameScopeInAuditWhenChangeHappensThere`
- [ ] A failed audit undoes a change of the grants of a person in an Organization or a Project. (AUTHORIZATION-FR-0018; integration; medium)

## Selecting an access scope

- [x] An unknown Organization, a Project of another Organization, a Project without its Organization, a malformed identity and an Organization without access for the person get the same status, code and text, for reads and changes. Nothing changes, and nothing of the Instance is in the answer. (AUTHORIZATION-AC-0021, AUTHORIZATION-BR-0034; integration; high)
  - `AccessScopeSelectionIntegrationTest.shouldGiveOneAnswerWhenSelectionIsRefused`
- [x] A System Operator gets that refusal too for an access scope that does not exist or does not match. (AUTHORIZATION-BR-0034; integration; high)
  - `AccessScopeSelectionIntegrationTest.shouldRefuseWhenOperatorSelectsWhatDoesNotExist`
- [x] A selection that is empty, given twice or contradicts itself is refused and never read as the Instance. (AUTHORIZATION-BR-0034; integration; high)
  - `AccessScopeSelectionIntegrationTest.shouldRefuseWhenOperatorSelectsWhatDoesNotExist`
  - `AccessScopeSelectionIntegrationTest.shouldGiveOneAnswerWhenSelectionIsRefused`
- [x] Every operation that supports no selection refuses a request with one, such as a change of a person or of a Ticket, also for a System Operator, and does not answer from the Instance. (AUTHORIZATION-BR-0034; integration; high)
  - `AccessScopeSelectionIntegrationTest.shouldRefuseSelectionWhenOperationSupportsNone`
- [x] The access rules and grants of an archived Project can be read, and every change is refused, also for its administrator and a System Operator. After it is restored, they can be changed again. (AUTHORIZATION-BR-0034; integration; medium)
  - `AccessScopeSelectionIntegrationTest.shouldRefuseChangesWhenProjectIsArchived`

## Deciding in an access scope

- [x] A Statement of the Instance counts exactly where it says: the Instance, one named Organization, one named Project, every Organization, every Project, or everywhere. Each is tried in the Instance, the named and another Organization, and a Project of each, as Allow and as Deny, and in Request and Object scope. (AUTHORIZATION-BR-0032, AUTHORIZATION-BR-0033; integration; high)
  - `StatementApplicabilityIntegrationTest.shouldCountStatementOnlyWhereItApplies`
- [ ] A Delegation Statement of the Instance counts exactly where it says, as Allow and as Deny. (AUTHORIZATION-BR-0032, AUTHORIZATION-BR-0036; integration; medium)
- [x] A Statement created without a choice counts only in the access scope that owns it. (AUTHORIZATION-FR-0020, AUTHORIZATION-BR-0032; integration; high)
  - `StatementApplicabilityIntegrationTest.shouldReadBackChoiceWhenStatementIsCreated`
  - `AccessScopeIsolationIntegrationTest.shouldGiveAccessOnlyThereWhenRoleBelongsToScope`
- [x] A Statement that applies to every Organization gives nothing to a person who does not have it. (AUTHORIZATION-BR-0032; integration; high)
  - `StatementApplicabilityIntegrationTest.shouldCountStatementOnlyWhereItApplies`
- [x] In an Organization, a Deny of the Instance that applies there wins over an Allow of the Organization, and a Deny of the Organization over an Allow of the Instance, also for a System Operator. (AUTHORIZATION-AC-0022, AUTHORIZATION-BR-0033; integration; high)
  - `StatementApplicabilityIntegrationTest.shouldRefuseWhenDenyOfOtherOwnerApplies`
- [x] A System Operator without a grant in an Organization or a Project manages its Groups, Roles, Statements and grants, and loses this at once with the Role. (AUTHORIZATION-AC-0022; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldRefuseWhenAdministratorActsElsewhere`
  - `AccessScopeIsolationIntegrationTest.shouldRefuseEverywhereWhenOperatorLosesRole`
  - `AccessDelegationIntegrationTest.shouldRefuseWhenOnlyDelegationAllows`
- [x] A Role with the code system-operator or administrator in an Organization gives no access that the Role of the Instance gives. (AUTHORIZATION-AC-0022; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldGiveNothingWhenRoleOnlySharesInstalledCode`
- [x] A condition that asks for the Roles of a person sees only those of the access scope that owns the Statement: a Statement of the Instance that applies in an Organization sees no Role of the Organization, and the other way round, also with the same code. (AUTHORIZATION-BR-0035; integration; high)
  - `StatementApplicabilityIntegrationTest.shouldSeeRolesOfOwnerWhenConditionAsksForRoles`
- [ ] A Role that an Object Deny of an Organization hides is missing from the items and the total there, and Roles of the Instance stay visible. (AUTHORIZATION-BR-0033, AUTHORIZATION-AC-0002; integration; high)
- [ ] Signed in as Organization Administrator or Project Administrator, every operation in the own access scope answers as the installed rules say. (AUTHORIZATION-FR-0018, AUTHORIZATION-FR-0019; integration; high)
- [x] An Organization Administrator gives ordinary access in the Organization, and is refused a Delegation Allow of their own making and leaving out a Deny that limits them. (AUTHORIZATION-BR-0036, AUTHORIZATION-BR-0038; integration; high)
  - `AccessDelegationIntegrationTest.shouldRefuseEveryWayWhenAccessIsKept`
  - `AccessDelegationIntegrationTest.shouldRefuseWhenLimitOfDelegationIsLeftOut`
- [x] The ACL log entry of a request in an Organization keeps the Statements of the Instance and of the Organization that decided, also when they have the same code. (AUTHORIZATION-FR-0012; integration; medium)
  - `AccessScopeAclLogIntegrationTest.shouldKeepBothStatementsWhenCodesAreEqual`

## Setting up an access scope

- [x] A setup that names nobody, or somebody who is not ACTIVE, stores no access scope, Role, Statement or grant. (AUTHORIZATION-FR-0019; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldStoreNothingWhenSetupNamesNoAdministrator`
- [ ] An Organization or a Project whose setup fails at any step does not exist afterwards, and no Role, Statement or grant of it does. (AUTHORIZATION-FR-0019; integration; high)
- [x] Only the named people receive the administrator Role. An administrator of the Organization of a new Project, a member and a System Operator who are not named receive no grant. (AUTHORIZATION-FR-0019; integration; high)
  - `AccessScopeIsolationIntegrationTest.shouldGiveRoleOnlyToNamedPeopleWhenScopeIsSetUp`
- [x] Setting up again restores the managed Role and its Statements, and changes no grant and nothing that managers made. (AUTHORIZATION-FR-0019; integration; high)
  - `MigrationIntegrationTest.shouldKeepManagerDecisionsWhenMigrationRunsAgain`
  - `AccessScopeIsolationIntegrationTest.shouldGiveRoleOnlyToNamedPeopleWhenScopeIsSetUp`

## Choosing where a Statement applies

- [x] Each choice is stored and read back as chosen. In an Organization or a Project every choice except its own access scope is refused, also for a System Operator, and nothing is stored. (AUTHORIZATION-FR-0020; integration; high)
  - `StatementApplicabilityIntegrationTest.shouldReadBackChoiceWhenStatementIsCreated`
  - `StatementApplicabilityIntegrationTest.shouldRefuseChoiceWhenItIsNotPossible`
- [ ] The choice made when a draft is stored from the playground is the one that is sent, for each choice offered, and it stays after a refused save. (AUTHORIZATION-FR-0020; feature; medium)
- [x] A Statement for an Organization that does not exist, or for a Project of another Organization, is refused and not stored. (AUTHORIZATION-FR-0020; integration; medium)
  - `StatementApplicabilityIntegrationTest.shouldRefuseChoiceWhenItIsNotPossible`
- [x] In the playground, a draft with a choice and an input that names an Organization or a Project get the decision that the real request receives there. (AUTHORIZATION-FR-0020, AUTHORIZATION-FR-0010; integration; medium)
  - `StatementApplicabilityIntegrationTest.shouldPredictDecisionWhenDraftAppliesElsewhere`
  - `StatementApplicabilityIntegrationTest.shouldReportProblemWhenInputSelectsWrongScope`
- [x] A draft of Delegation scope is refused by the playground with a reason, and nothing is stored. (AUTHORIZATION-FR-0020; integration; low)
  - `StatementApplicabilityIntegrationTest.shouldRefuseDraftWhenScopeIsDelegation`
- [ ] Storing a draft starts with This Instance, offers the four choices, sends the chosen one, and keeps the choice when it is refused. (AUTHORIZATION-UI-0003; feature; medium)
- [ ] Access rules shows in words where each rule applies, for every possible choice and in every interface language. (AUTHORIZATION-UI-0001; feature; medium)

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
- [x] When a request gives access, the page shows that decision as a third step, and no such step otherwise. (AUTHORIZATION-UI-0004; feature; medium)
  - `acl-log.browser.test.tsx › shows the decision about the access that a request gives as its own step`
  - `acl-log.browser.test.tsx › has no step for the access when the request gives none`
- [x] The page shows the two decisions apart, with the reason for each Statement that did not take part. (AUTHORIZATION-UI-0004; feature; medium)
  - `acl-log.browser.test.tsx › keeps the decision about the API call apart from the one about the object`
  - `acl-log.browser.test.tsx › separates the Statements that did not take part and says why`

## Request ID

- [x] Every answer carries an ID that the caller cannot choose. (AUTHORIZATION-FR-0013; integration; medium)
  - `AclLogIntegrationTest.shouldRecordMaskedInputWhenRequestIsRefused`
- [x] An error on the screen ends with its Request ID. (AUTHORIZATION-UI-0005; feature; medium)
  - `acl-log.browser.test.tsx › an error carries the Request ID that an administrator needs`
