# Tickets and dynamic fields

Requirements: [tickets.md](../../docs/product/tickets.md).

## Fields

- [x] A key keeps its case, starts with a letter, and cannot be a reserved word. (TICKET-FIELD-FR-0004; unit; medium)
  - `ticket-field-management-model.test.ts › validates the case-sensitive key without normalization`
- [x] Registering, renaming and archiving keep identity, key and type. (TICKET-FIELD-FR-0005; e2e; high)
  - `registration.spec.ts › Registers a field and renames it without changing identity or type`
- [x] Two registrations of one key at once create one Field. (TICKET-FIELD-FR-0006; integration; high)
  - `TicketConcurrencyHistoryIntegrationTest.shouldRejectConcurrentDuplicateFieldRegistration`
  - `concurrent-registration.spec.ts › registers a duplicate key at most once when requests compete`
- [x] An archived Field cannot be archived again or enter a new Type. (TICKET-FIELD-AC-0001; integration; high)
  - `TicketApiIntegrationTest.shouldExposeFieldLifecycleAndErrorContract`
  - `TicketApiIntegrationTest.shouldRollbackTypeCreationWhenInitialFieldIsArchived`
- [ ] Archiving a Field while a Template that contains it is activated never leaves the archived Field in the new version. (TICKET-FIELD-FR-0006; integration; high)
- [x] A denied request changes no Field. (TICKET-FIELD-FR-0004; integration; high)
  - `TicketApiIntegrationTest.shouldPreserveTicketFieldsWhenManagementRequestsAreDenied`

## Labels and options

- [x] English is required, a blank translation is none, and an unsupported language is refused. (TICKET-FIELD-FR-0007; unit; medium)
  - `LocalizedLabelTest.shouldRequireEnglishAndDropBlankTranslations`
  - `LocalizedLabelTest.shouldRejectUnsupportedLanguageAndTooLongText`
- [x] Changing one language keeps the others. (TICKET-FIELD-FR-0007; integration; medium)
  - `TicketApiIntegrationTest.shouldPatchFieldLabelsByLanguage`
- [x] A published version keeps its labels when the registry changes. (TICKET-FIELD-AC-0002; unit; high)
  - `TicketTypeServiceTest.shouldIsolateTemplateLabelsFromRegistry`
- [x] A published option key stays reserved until the manager says that it is the same option. (TICKET-FIELD-AC-0003; unit; high)
  - `TicketTypeServiceTest.shouldReservePublishedOptionKeys`
- [x] Two versions that publish the same key at once do not both succeed. (TICKET-FIELD-FR-0008; integration; medium)
  - `TicketConcurrencyHistoryIntegrationTest.shouldSerializeConcurrentOptionPublication`

## Values

- [x] Length, number, date and date-time limits include both ends. (TICKET-FIELD-BR-0002; unit; high)
  - `EavValueValidatorTest.shouldValidateStringLengthConstraints`
  - `EavValueValidatorTest.shouldValidateNumberRangeUsingNumericSemantics`
  - `EavValueValidatorTest.shouldValidateDateAndDateTimeRanges`
- [x] An emoji counts as one character, on the server and in the form. (GENERAL-AC-0001; unit; high)
  - `EavValueValidatorTest.shouldCountUserPerceivedCharactersAgainstStringLengthLimits`
  - `ticket-form-values.test.ts › counts emoji as single characters against the maximum length`
- [x] Long, varied text is saved in full, with its history, and found by search. (TICKET-FR-0006; integration; high)
  - `TicketApiIntegrationTest.shouldKeepLongTextValues`
- [x] The largest value of every column fits into every index. (none; integration; high)
  - `MigrationIntegrationTest.shouldFitLargestValuesIntoEveryIndex`
- [x] Zero, No and empty text are values, and a missing value stays missing. (TICKET-AC-0003; unit; high)
  - `ticket-form-values.test.ts › preserves zero and false as typed creation values`
  - `EavValueValidatorTest.shouldTreatMissingOptionalValueAsAbsentAndRejectMissingRequiredValue`
- [x] Several options are stored once each, in the order of the version. (TICKET-FIELD-FR-0009; integration; medium)
  - `TicketApiIntegrationTest.shouldStoreMultipleEnumSelectionOverHttp`
- [x] A number entered in a Ticket or as a limit with more digits than the browser can hold is refused, and any other is saved unchanged. (TICKET-FIELD-BR-0002; unit; high)
  - `ticket-form-values.test.ts › refuses %s, which would be saved as another number`
  - `ticket-form-values.test.ts › saves %s unchanged`
  - `ticket-template-management-model.test.ts › refuses number bounds that would be saved as another number`
- [ ] A new Template version never rounds a longer number limit that was set through the API. (TICKET-FIELD-BR-0002; unit; high)
- [x] The Ticket form says why it refuses a long number and keeps the input. (TICKET-FIELD-BR-0002, TICKET-UI-0002; feature; medium)
  - `ticket-forms.browser.test.tsx › a number with too many digits is explained and kept, for a new Ticket and for an edit`
- [x] The Template editor says that a number limit has too many digits. (TICKET-FIELD-BR-0002, TICKET-FIELD-UI-0001; feature; medium)
  - `template-field-rules.browser.test.tsx › a limit with too many digits is explained until it is shortened`
- [ ] A refused Ticket value is explained in the interface language. (GENERAL-FR-0002, TICKET-UI-0002; feature; medium)

## Types

- [x] Creating stores the Type and its Template together or not at all. (TICKET-TYPE-FR-0003; integration; high)
  - `TicketApiIntegrationTest.shouldCreateTypeAndDiscoverTemplateInOneRequest`
  - `TicketApiIntegrationTest.shouldRollbackTypeCreationWhenInitialFieldIsUnknown`
- [x] A key that exists or a blank name is refused, also for two requests at once. (TICKET-TYPE-AC-0003; integration; medium)
  - `TicketApiIntegrationTest.shouldRejectCreationWhenTicketTypeKeyAlreadyExists`
  - `TicketApiIntegrationTest.shouldRejectTypeCreationWhenNameIsBlank`
  - `TicketConcurrencyHistoryIntegrationTest.shouldRejectConcurrentDuplicateTypeCreation`
- [x] Rename, retire and reactivate keep key, Template and Tickets. (TICKET-TYPE-AC-0002; e2e; high)
  - `lifecycle.spec.ts › manages a Ticket Type lifecycle and preserves existing Tickets`
- [x] A retired Type accepts no new Ticket. (TICKET-TYPE-FR-0003; integration; high)
  - `TicketApiIntegrationTest.shouldReturnConflictWhenCreatingTicketForRetiredType`
- [x] A color or icon change keeps the rest, and an invalid color changes nothing. (TICKET-TYPE-FR-0005; integration; medium)
  - `TicketApiIntegrationTest.shouldPersistAppearanceWhenTypeIsCreatedAndUpdated`
  - `TicketTypeServiceTest.shouldPreserveAppearanceWhenMetadataAndTemplateChange`
- [x] A denied request changes no Type. (TICKET-TYPE-AC-0005; integration; high)
  - `TicketApiIntegrationTest.shouldPreserveTicketTypesWhenManagementRequestsAreDenied`

## Templates

- [x] A new version leaves the old one and its Tickets as they were. (TICKET-TEMPLATE-AC-0001; e2e; high)
  - `historical-template.spec.ts › preserves historical values and constraints after Field archive and Template replacement`
  - `TicketConcurrencyHistoryIntegrationTest.shouldPreserveHistoricalCorpusAcrossSchemaEvolution`
- [x] Of two activations from the same version one succeeds. (TICKET-TEMPLATE-AC-0002; integration; high)
  - `TicketConcurrencyHistoryIntegrationTest.shouldSerializeConcurrentActivation`
  - `concurrent-activation.spec.ts › allows only one activation from the same starting Template`
- [x] Invalid membership or rules leave every version unchanged. (TICKET-TEMPLATE-FR-0004; integration; high)
  - `TicketConcurrencyHistoryIntegrationTest.shouldRollbackInvalidInitialSchema`
- [x] A denied activation changes no version. (TICKET-TEMPLATE-FR-0004; integration; high)
  - `TicketApiIntegrationTest.shouldPreserveTemplateHistoryWhenActivationIsDenied`

## Tickets

- [x] Creating records creator and Template version. (TICKET-FR-0004; integration; high)
  - `TicketApiIntegrationTest.shouldCreateTicketThroughHttpApi`
  - `TicketServiceTest.shouldCreateTicketPinnedToCurrentTemplate`
- [x] Creating against a version that is no longer current creates nothing. (TICKET-AC-0002; integration; high)
  - `TicketConcurrencyHistoryIntegrationTest.shouldRejectStaleTicketCreation`
  - `TicketConcurrencyHistoryIntegrationTest.shouldSerializeCreationAgainstActivation`
- [x] An edit changes only what was sent, and clearing removes an optional value. (TICKET-FR-0006; integration; high)
  - `TicketApiIntegrationTest.shouldRemoveOptionalCustomValueThroughHttpPatch`
  - `EavInstanceServiceTest.shouldApplyPatchSemantics`
- [x] An older Ticket is edited by the rules of its own version. (TICKET-AC-0005; unit; high)
  - `TicketServiceTest.shouldUpdateAgainstPinnedHistoricalTemplate`
- [x] Saving equal values keeps the update time. (TICKET-AC-0007; integration; medium)
  - `TicketConcurrencyHistoryIntegrationTest.shouldNotWriteEquivalentPatch`
- [x] An unknown Ticket reads as not found. (TICKET-FR-0006; integration; medium)
  - `TicketApiIntegrationTest.shouldReturnNotFoundForUnknownTicket`
- [ ] Two saves of one Ticket at the same moment give one success and one conflict, never an unexpected error. (TICKET-FR-0006; integration; high)
- [x] A Ticket hidden by an access rule reads like a missing one. (TICKET-FR-0006; integration; high)
  - `AclLogIntegrationTest.shouldTellObjectsApartWhenResponseDoesNot`
- [ ] A Ticket hidden by an access rule cannot be changed by its address. (TICKET-FR-0006; integration; high)

## Discussions

- [x] A comment moves its discussion to the top, counts, and changes neither the Ticket nor its history. (TICKET-AC-0008; integration; high)
  - `TicketDiscussionApiIntegrationTest.shouldListDiscussionsAndCommentsWhenPeopleDiscussTicket`
- [x] Comments sent at the same time are all kept, counted and ordered. (TICKET-FR-0009; integration; high)
  - `TicketDiscussionApiIntegrationTest.shouldCountEveryCommentWhenSentInParallel`
- [x] A comment never comes before the one it follows, also when server clocks differ. (TICKET-FR-0009; unit; medium)
  - `TicketDiscussionServiceTest.shouldKeepOrderWhenClockIsBehindLatestActivity`
- [x] Texts of exactly the longest length are accepted, and blank or longer ones store nothing. (TICKET-FR-0008, TICKET-FR-0009; unit; high)
  - `TicketDiscussionServiceTest.shouldAcceptTextsWhenLengthEqualsLimit`
  - `TicketDiscussionServiceTest.shouldRejectTextsWhenBlankOrTooLong`
- [ ] A text of only non-breaking spaces is refused by a direct request, as it is in the form. (TICKET-FR-0008, TICKET-FR-0009; unit; low)
- [ ] The longest Vietnamese, Japanese and emoji texts are stored, audited and read back unchanged. (TICKET-FR-0008, GENERAL-FR-0001; integration; high)
- [x] Whoever may not view a Ticket cannot list, read, start or comment, and learns nothing. (TICKET-AC-0009; integration; high)
  - `TicketDiscussionApiIntegrationTest.shouldHideDiscussionsWhenTicketIsNotReadable`
- [x] A discussion of another Ticket reads like an unknown one. (TICKET-FR-0010; integration; high)
  - `TicketDiscussionApiIntegrationTest.shouldReturnNotFoundWhenDiscussionDoesNotBelongToTicket`
- [x] Adding can be denied while reading stays allowed. (TICKET-FR-0010; integration; high)
  - `TicketDiscussionApiIntegrationTest.shouldKeepDiscussionsReadableWhenAddingIsDenied`
- [x] Commenting stays allowed when starting a discussion is denied. (TICKET-FR-0010; integration; medium)
  - `TicketDiscussionApiIntegrationTest.shouldAcceptCommentWhenStartingDiscussionIsDenied`
- [x] Discussing needs no permission to edit the Ticket. (TICKET-FR-0010; integration; medium)
  - `TicketDiscussionApiIntegrationTest.shouldAcceptDiscussionWhenEditingTicketIsDenied`
- [x] A discussion stays readable without a name after its author was erased. (TICKET-FR-0011; integration; high)
  - `TicketDiscussionApiIntegrationTest.shouldOmitAuthorNameWhenAccountWasErased`
- [ ] An author sent by the client is ignored. (TICKET-FR-0011; integration; high)

## Finding Tickets

- [x] One Field finds Tickets across Types and versions, also when it is archived. (TICKET-QUERY-AC-0002; integration; high)
  - `TicketQueryPersistenceIntegrationTest.shouldQueryAcrossTypesWhenFieldIdentityIsShared`
  - `TicketQueryFieldCatalogTest.shouldExposeArchivedFields`
- [x] A filter on an option finds Single and Multiple values by the exact key. (TICKET-QUERY-FR-0006, TICKET-QUERY-AC-0003; integration; medium)
  - `TicketQueryPersistenceIntegrationTest.shouldQueryMixedEnumSelectionModes`
- [x] Access, scope and filter apply before paging and totals. (TICKET-QUERY-AC-0001; integration; high)
  - `TicketQueryPersistenceIntegrationTest.shouldFilterAndAuthorizeBeforePagination`
- [x] A date can be compared with less and greater than. (TICKET-QUERY-FR-0002; integration; high)
  - `StatementPlaygroundApiIntegrationTest.shouldPredictLiveDecisionWhenDraftIsStored`
- [ ] Each of the seven Field types answers every operator and sort direction that the filter offers for it. (TICKET-QUERY-FR-0002; integration; high)
- [x] A page of twenty Tickets needs as many queries as a page of one. (none; integration; medium)
  - `TicketQueryPersistenceIntegrationTest.shouldListWithConstantNumberOfStatements`
