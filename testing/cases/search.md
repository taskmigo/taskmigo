# Finding resources

Requirements: [search.md](../../docs/product/search.md). Cases for Ticket Fields are in [tickets.md](tickets.md).

## Filter

- [x] SEARCH-TC-0001: AND, OR and match-all behave as Boolean logic, and no filter means everything permitted.\
      `@QUERY-FR-0001` `@unit` `@high`
- [x] SEARCH-TC-0002: Bad syntax in a filter is an error, not an empty or full result.\
      `@QUERY-AC-0001` `@integration` `@high`
- [x] SEARCH-TC-0017: An unknown field in a filter is an error, not an empty or full result.\
      `@QUERY-AC-0001` `@unit` `@high`
- [ ] SEARCH-TC-0018: A value of the wrong type in a filter is an error, not an empty or full result.\
      `@QUERY-AC-0001` `@unit` `@high`
- [x] SEARCH-TC-0003: A filter cannot read the signed-in User or the request.\
      `@QUERY-FR-0001` `@integration` `@high`
- [x] SEARCH-TC-0004: Percent, underscore and backslash in a contains filter are ordinary characters.\
      `@QUERY-FR-0001` `@unit` `@medium`
- [x] SEARCH-TC-0005: Quotes and backslashes that a user types into a basic filter stay text.\
      `@QUERY-FR-0001` `@unit` `@high`
- [ ] SEARCH-TC-0006: Contains finds accented, Japanese and emoji text exactly as entered.\
      `@GENERAL-FR-0001` `@integration` `@medium`

## Sort

- [x] SEARCH-TC-0007: Several sorts apply in their order, and a duplicate or unknown field is refused.\
      `@QUERY-SORT-FR-0001` `@unit` `@medium`
- [x] SEARCH-TC-0008: Missing values come last in both directions.\
      `@QUERY-AC-0002` `@integration` `@high`
- [ ] SEARCH-TC-0009: Rows with equal sort values appear exactly once when all pages are read.\
      `@QUERY-SORT-FR-0001` `@integration` `@high`

## Pages

- [x] SEARCH-TC-0010: Items and totals describe only permitted matches.\
      `@QUERY-PAGINATION-AC-0001` `@integration` `@high`
- [x] SEARCH-TC-0011: Page 0, a negative page and a size outside 1 to 100 are refused.\
      `@QUERY-PAGINATION-BR-0001` `@integration` `@medium`
- [ ] SEARCH-TC-0012: A page after the last one is empty with the right totals, on every list.\
      `@QUERY-PAGINATION-BR-0001` `@integration` `@medium`
- [ ] SEARCH-TC-0019: [#752] A very large page number is never answered as a server error, on any paginated list.\
      `@QUERY-PAGINATION-BR-0001` `@integration` `@medium`
- [ ] SEARCH-TC-0020: [#752] A page number that is text or too large to be read is refused, not answered as a server error, on any paginated list.\
      `@QUERY-PAGINATION-BR-0001` `@integration` `@medium`
- [ ] SEARCH-TC-0021: [#752] Page 21474837 is answered and page 21474838 is refused as a validation error, at the default and the largest page size.\
      `@QUERY-PAGINATION-BR-0001` `@integration` `@medium`

## Expression editor

- [x] SEARCH-TC-0013: Suggestions offer only permitted fields and fitting operators, without asking the server.\
      `@QUERY-FR-0001` `@unit` `@medium`
- [x] SEARCH-TC-0014: A late suggestion or a revoked permission does not change the draft.\
      `@QUERY-FR-0001` `@browser` `@medium`
- [ ] SEARCH-TC-0015: Two fast changes of a draft end with the later text and its own validation.\
      `@QUERY-FR-0001` `@browser` `@medium`
- [ ] SEARCH-TC-0016: When validation is unavailable, the editor says so, keeps Apply disabled and offers a retry.\
      `@QUERY-FR-0001` `@browser` `@medium`
