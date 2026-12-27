# Finding resources

Requirements: [search.md](../../docs/product/search.md). Cases for Ticket Fields are in [tickets.md](tickets.md).

## Filter

- [x] TKT-318: AND, OR and match-all behave as Boolean logic, and no filter means everything permitted.\
      `@QUERY-FR-0001` `@unit` `@high`
- [x] TKT-319: Bad syntax in a filter is an error, not an empty or full result.\
      `@QUERY-AC-0001` `@integration` `@high`
- [x] TKT-808: An unknown field in a filter is an error, not an empty or full result.\
      `@QUERY-AC-0001` `@unit` `@high`
- [ ] TKT-809: A value of the wrong type in a filter is an error, not an empty or full result.\
      `@QUERY-AC-0001` `@unit` `@high`
- [x] TKT-320: A filter cannot read the signed-in User or the request.\
      `@QUERY-FR-0001` `@integration` `@high`
- [x] TKT-321: Percent, underscore and backslash in a contains filter are ordinary characters.\
      `@QUERY-FR-0001` `@unit` `@medium`
- [x] TKT-322: Quotes and backslashes that a user types into a basic filter stay text.\
      `@QUERY-FR-0001` `@unit` `@high`
- [ ] TKT-323: Contains finds accented, Japanese and emoji text exactly as entered.\
      `@GENERAL-FR-0001` `@integration` `@medium`

## Sort

- [x] TKT-324: Several sorts apply in their order, and a duplicate or unknown field is refused.\
      `@QUERY-SORT-FR-0001` `@unit` `@medium`
- [x] TKT-325: Missing values come last in both directions.\
      `@QUERY-AC-0002` `@integration` `@high`
- [ ] TKT-326: Rows with equal sort values appear exactly once when all pages are read.\
      `@QUERY-SORT-FR-0001` `@integration` `@high`

## Pages

- [x] TKT-327: Items and totals describe only permitted matches.\
      `@QUERY-PAGINATION-AC-0001` `@integration` `@high`
- [x] TKT-328: Page 0, a negative page and a size outside 1 to 100 are refused.\
      `@QUERY-PAGINATION-BR-0001` `@e2e` `@medium`
- [ ] TKT-329: A page after the last one is empty with the right totals, on every list.\
      `@QUERY-PAGINATION-BR-0001` `@integration` `@medium`

## Expression editor

- [x] TKT-330: Suggestions offer only permitted fields and fitting operators, without asking the server.\
      `@QUERY-FR-0001` `@unit` `@medium`
- [x] TKT-331: A late suggestion or a revoked permission does not change the draft.\
      `@QUERY-FR-0001` `@component` `@medium`
- [ ] TKT-332: Two fast changes of a draft end with the later text and its own validation.\
      `@QUERY-FR-0001` `@feature` `@medium`
- [ ] TKT-333: When validation is unavailable, the editor says so, keeps Apply disabled and offers a retry.\
      `@QUERY-FR-0001` `@feature` `@medium`
