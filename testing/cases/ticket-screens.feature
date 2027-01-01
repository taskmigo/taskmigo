Feature: Ticket list and detail
  Requirements: docs/product/ticket-screens.md.

  Rule: Ticket list

    @feature/tickets @TICKET-UI-0001 @visual @medium @automated
    Scenario: TICKET-SCREENS-TC-0001: The list tells populated, empty and failed apart, in both themes and on small screens.

    @feature/tickets @feature/search @TICKET-UI-0001 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0002: Basic and Expression do not mix, and Apply needs a valid expression.

    @feature/tickets @TICKET-UI-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0003: A search that the server refuses keeps the applied results and the draft.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0004: A late answer to an earlier filter does not replace the newer result.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0174: Clear filters also removes an applied expression, and the whole list returns.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0005: A later page that became empty offers Previous and First page, and keeps the filter.

    @feature/tickets @feature/ticket-types @TICKET-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0006: When Ticket Types cannot be loaded, the list says so and stays readable.

    @feature/tickets @feature/general @TICKET-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0007: Updated shows the day of the account's time zone.

    @feature/tickets @feature/general @TICKET-UI-0001 @GENERAL-FR-0004 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0008: On a compact screen, Updated shows the same day.

    @feature/tickets @TICKET-UI-0001 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0009: Column choices of one User do not appear for the next User of the same browser.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0178: Pointing at an invalid part of an expression shows what is wrong with it, and correcting the expression removes the message.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0179: Tapping an invalid part of an expression shows what is wrong with it.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:touch @high @automated
    Scenario: TICKET-SCREENS-TC-0180: With touch, tapping a suggestion puts it into the expression, and the editor keeps the focus so that typing goes on.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:touch @high @automated
    Scenario Outline: TICKET-SCREENS-TC-0181: On a phone held sideways, every control of a list popup can be reached.
      Given the Ticket list on a phone held sideways
      When a User opens <popup> with a tap and scrolls to its end
      Then the popup is completely inside the window
      And each of its controls, also the last one, can be scrolled completely into view and tapped

      Examples:
        | popup                     |
        | Filter in Basic mode      |
        | Filter in Expression mode |
        | Sort with three rules     |
        | Columns                   |

    @feature/tickets @TICKET-UI-0001 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0182: With touch, tapping outside an open Filter or Sort closes it, drops its draft and keeps the applied results.

    @feature/tickets @TICKET-UI-0001 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0183: On a compact screen, a row shows the title, Status, Type and Updated of a Ticket, and tapping the row opens that Ticket.

    @feature/tickets @TICKET-UI-0001 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0184: On a compact screen, hiding Status, Type or Updated in Columns removes it from the rows at once, the title stays, and Reset brings them back.

    @feature/tickets @TICKET-UI-0001 @browser:touch @medium
    Scenario: TICKET-SCREENS-TC-0185: On a phone, a long title without spaces can be read to its end in the Ticket list, and the page does not scroll sideways.

    @feature/tickets @TICKET-UI-0001 @browser:touch @medium
    Scenario: TICKET-SCREENS-TC-0186: On a phone, Filter, Sort, Columns, each row and the page controls of the Ticket list are at least 44 pixels high and wide.

  Rule: Ticket detail

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0025: The breadcrumb shows a skeleton, then the title.

    @feature/tickets @TICKET-UI-0003 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0175: While a title is being edited, the breadcrumb keeps the saved title.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0026: A failed read offers a retry.

    @feature/tickets @TICKET-UI-0003 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0027: Raw HTML, unsafe links and images do nothing by themselves.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0028: [#628] Task checkboxes have a name for screen readers.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0029: A code block colors the keywords of its language, also when they are in capitals such as SQL `SELECT`, in the oldest supported Firefox.

    @feature/tickets @TICKET-UI-0003 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0030: Keywords of other languages that ignore case, such as PHP, PowerShell and HTML, have the same colors in capitals and in small letters.

    @feature/tickets @feature/ticket-types @TICKET-TEMPLATE-AC-0003 @unit @high @automated
    Scenario: TICKET-SCREENS-TC-0031: An older Ticket shows its own fields, labels and values.

    @feature/tickets @feature/general @TICKET-UI-0003 @GENERAL-FR-0004 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0032: A date-time shows in the account's time zone with its offset, with seconds only when it has some, and a date never changes.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0196: On a wide screen, Properties stays in view while a long Description scrolls, and its last value can be reached when it is taller than the window.

    @feature/tickets @TICKET-UI-0003 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0197: On a compact screen, Properties comes before Description and scrolls away with the page, so that it never covers the Description.

    @feature/tickets @TICKET-UI-0003 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0198: On a phone, a wide table and a long line of code in a Description scroll inside themselves, long values wrap, and the page does not scroll sideways.
