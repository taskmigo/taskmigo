# Finding resources

Requirements: [search.md](../../docs/product/search.md). Cases for Ticket Fields are in [tickets.md](tickets.md).

## Filter

- [x] AND, OR and match-all behave as Boolean logic, and no filter means everything permitted. (QUERY-FR-0001; unit; high)
  - `FilterByCompilerTest.shouldCompileCompoundFilterWhenScalarFieldsAreCombined`
  - `FilterByCompilerTest.shouldReturnAlwaysTrueWhenFilterByIsAbsent`
- [x] Bad syntax, unknown fields and wrong types are errors, not empty or full results. (QUERY-AC-0001; integration; high)
  - `FilterByApiIntegrationTest.shouldReturnBadRequestWhenFilterByIsMalformed`
  - `FilterByCompilerTest.shouldRejectUnregisteredPathWhenFilterByReferencesPersistenceData`
- [x] A filter cannot read the signed-in User or the request. (QUERY-FR-0001; integration; high)
  - `FilterByApiIntegrationTest.shouldReturnBadRequestWhenFilterByReferencesPrincipal`
- [x] Percent, underscore and backslash in a contains filter are ordinary characters. (QUERY-FR-0001; unit; medium)
  - `JpaQueryExpressionBinderTest.shouldEscapeLiteralLikeMetacharactersWhenBuildingContainsPattern`
- [x] Quotes and backslashes that a user types into a basic filter stay text. (QUERY-FR-0001; unit; high)
  - `identity.test.ts › basic filters become one escaped AND expression and sorts keep priority`
- [ ] Contains finds accented, Japanese and emoji text exactly as entered. (GENERAL-FR-0001; integration; medium)

## Sort

- [x] Several sorts apply in their order, and a duplicate or unknown field is refused. (QUERY-SORT-FR-0001; unit; medium)
  - `ListQueryMultiSortContractTest.shouldCompileMultipleSortFieldsWhenRequestContainsRepeatedSortByValues`
  - `ListQueryOptionsCompilerTest.shouldRejectSortingWhenFieldIsDuplicated`
- [x] Missing values come last in both directions. (QUERY-AC-0002; integration; high)
  - `TicketQueryPersistenceIntegrationTest.shouldSortTypedValuesWithMissingLastWithoutImplicitTieBreaker`
- [ ] Rows with equal sort values appear exactly once when all pages are read. (QUERY-SORT-FR-0001; integration; high)

## Pages

- [x] Items and totals describe only permitted matches. (QUERY-PAGINATION-AC-0001; integration; high)
  - `AuthorizationApiIntegrationTest.shouldFilterObjectsBeforePaginationWhenObjectDenyRestrictsVisibility`
- [x] Page 0, a negative page and a size outside 1 to 100 are refused. (QUERY-PAGINATION-BR-0001; e2e; medium)
  - `query-boundaries.spec.ts › rejects invalid page numbers and sizes without returning a collection`
- [ ] A page after the last one is empty with the right totals, on every list. (QUERY-PAGINATION-BR-0001; integration; medium)

## Expression editor

- [x] Suggestions offer only permitted fields and fitting operators, without asking the server. (QUERY-FR-0001; unit; medium)
  - `complete-expression.test.ts › matches the backend completion fixtures for field names, operators and replacement ranges`
- [x] A late suggestion or a revoked permission does not change the draft. (QUERY-FR-0001; component; medium)
  - `code-editor.browser.test.tsx › discards late completion results after the draft changes`
  - `code-editor.browser.test.tsx › rejects a visible completion when its authorization is revoked before selection`
- [ ] Two fast changes of a draft end with the later text and its own validation. (QUERY-FR-0001; feature; medium)
- [ ] When validation is unavailable, the editor says so, keeps Apply disabled and offers a retry. (QUERY-FR-0001; feature; medium)
