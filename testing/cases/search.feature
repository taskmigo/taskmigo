Feature: Finding resources
  Requirements: docs/product/search.md. Cases for Ticket Fields are in ticket-fields.feature.

  Rule: Filter

    @feature/search @QUERY-FR-0001 @unit @high @automated
    Scenario: SEARCH-TC-0001: AND, OR and match-all behave as Boolean logic, and no filter means everything permitted.

    @feature/search @QUERY-AC-0001 @integration @high @automated
    Scenario: SEARCH-TC-0002: Bad syntax in a filter is an error, not an empty or full result.

    @feature/search @QUERY-AC-0001 @unit @high @automated
    Scenario: SEARCH-TC-0017: An unknown field in a filter is an error, not an empty or full result.

    @feature/search @QUERY-AC-0001 @unit @high
    Scenario: SEARCH-TC-0018: A value of the wrong type in a filter is an error, not an empty or full result.

    @feature/search @QUERY-FR-0001 @integration @high @automated
    Scenario: SEARCH-TC-0003: A filter cannot read the signed-in User or the request.

    @feature/search @QUERY-FR-0001 @unit @medium @automated
    Scenario: SEARCH-TC-0004: Percent, underscore and backslash in a contains filter are ordinary characters.

    @feature/search @QUERY-FR-0001 @unit @high @automated
    Scenario: SEARCH-TC-0005: Quotes and backslashes that a user types into a basic filter stay text.

    @feature/search @feature/general @GENERAL-FR-0001 @integration @medium
    Scenario: SEARCH-TC-0006: Contains finds accented, Japanese and emoji text exactly as entered.

    @feature/search @QUERY-FR-0001 @browser:touch @medium @automated
    Scenario: SEARCH-TC-0024: On a phone held sideways, the filter of a list stays inside the window, every field and Apply can be scrolled to and tapped, and the Filter button then shows how many filters are applied.

  Rule: Sort

    @feature/search @QUERY-SORT-FR-0001 @unit @medium @automated
    Scenario: SEARCH-TC-0007: Several sorts apply in their order, and a duplicate or unknown field is refused.

    @feature/search @QUERY-AC-0002 @integration @high @automated
    Scenario: SEARCH-TC-0008: Missing values come last in both directions.

    @feature/search @QUERY-SORT-FR-0001 @integration @high
    Scenario: SEARCH-TC-0009: Rows with equal sort values appear exactly once when all pages are read.

    @feature/search @QUERY-SORT-FR-0001 @browser:touch @medium @automated
    Scenario: SEARCH-TC-0025: With touch, sort rules are added, reversed, moved and removed by tapping alone, and the list is requested in exactly the shown order.

  Rule: Pages

    @feature/search @QUERY-PAGINATION-AC-0001 @integration @high @automated
    Scenario: SEARCH-TC-0010: Items and totals describe only permitted matches.

    @feature/search @QUERY-PAGINATION-BR-0001 @integration @medium @automated
    Scenario: SEARCH-TC-0011: Page 0, a negative page and a size outside 1 to 100 are refused.

    @feature/search @QUERY-PAGINATION-BR-0001 @integration @medium
    Scenario: SEARCH-TC-0012: A page after the last one is empty with the right totals, on every list.

    @feature/search @QUERY-PAGINATION-BR-0001 @integration @medium @automated
    Scenario: SEARCH-TC-0019: [#752] A very large page number is never answered as a server error, on any paginated list.

    @feature/search @QUERY-PAGINATION-BR-0001 @integration @medium @automated
    Scenario: SEARCH-TC-0020: [#752] A page number that is text or too large to be read is refused, not answered as a server error, on any paginated list.

    @feature/search @QUERY-PAGINATION-BR-0001 @integration @medium @automated
    Scenario: SEARCH-TC-0021: [#752] Page 21474837 is answered and page 21474838 is refused as a validation error, at the default and the largest page size.

  Rule: Expression editor

    @feature/search @QUERY-FR-0001 @unit @medium @automated
    Scenario: SEARCH-TC-0013: Suggestions offer only permitted fields and fitting operators, without asking the server.

    @feature/search @QUERY-FR-0001 @browser:fine @medium @automated
    Scenario: SEARCH-TC-0014: A late suggestion or a revoked permission does not change the draft.

    @feature/search @QUERY-FR-0001 @browser:fine @medium
    Scenario: SEARCH-TC-0015: Two fast changes of a draft end with the later text and its own validation.

    @feature/search @QUERY-FR-0001 @browser:fine @medium
    Scenario: SEARCH-TC-0016: When validation is unavailable, the editor says so, keeps Apply disabled and offers a retry.

    @feature/search @QUERY-FR-0001 @browser:touch @medium @automated
    Scenario: SEARCH-TC-0022: With touch, tapping a marked error in an expression shows its explanation, and tapping elsewhere closes it.

    @feature/search @QUERY-FR-0001 @browser:touch @medium @automated
    Scenario: SEARCH-TC-0023: With touch, each suggestion of the expression editor is at least 44 pixels high, and tapping one inserts exactly that suggestion at the cursor.
