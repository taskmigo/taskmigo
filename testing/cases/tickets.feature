Feature: Tickets
  Requirements: docs/product/tickets.md.

  Rule: Tickets

    @feature/tickets @feature/ticket-types @TICKET-FR-0004 @unit @high @automated
    Scenario: TICKETS-TC-0033: Creating records creator and Template version.

    @feature/tickets @TICKET-AC-0002 @integration @high @automated
    Scenario: TICKETS-TC-0034: Creating against a version that is no longer current creates nothing.

    @feature/tickets @TICKET-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0035: An edit changes only what was sent, and clearing removes an optional value.

    @feature/tickets @TICKET-AC-0005 @unit @high @automated
    Scenario: TICKETS-TC-0036: An older Ticket is edited by the rules of its own version.

    @feature/tickets @TICKET-AC-0007 @integration @medium @automated
    Scenario: TICKETS-TC-0037: Saving equal values keeps the update time.

    @feature/tickets @TICKET-FR-0006 @integration @medium @automated
    Scenario: TICKETS-TC-0038: An unknown Ticket reads as not found.

    @feature/tickets @TICKET-FR-0006 @integration @high
    Scenario: TICKETS-TC-0039: Two saves of one Ticket at the same moment give one success and one conflict, never an unexpected error.

    @feature/tickets @TICKET-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0040: A Ticket hidden by an access rule reads like a missing one.

    @feature/tickets @TICKET-FR-0006 @integration @high
    Scenario: TICKETS-TC-0041: A Ticket hidden by an access rule cannot be changed by its address.

  Rule: Finding Tickets

    @feature/tickets @feature/search @feature/ticket-types @feature/ticket-fields @TICKET-QUERY-AC-0002 @integration @high @automated
    Scenario: TICKETS-TC-0055: One Field finds Tickets across Types and versions, also when it is archived.

    @feature/tickets @feature/search @TICKET-QUERY-FR-0006 @TICKET-QUERY-AC-0003 @integration @medium @automated
    Scenario: TICKETS-TC-0056: A filter on an option finds Single and Multiple values by the exact key.

    @feature/tickets @feature/search @TICKET-QUERY-AC-0001 @integration @high @automated
    Scenario: TICKETS-TC-0057: Access, scope and filter apply before paging and totals.

    @feature/tickets @feature/search @TICKET-QUERY-FR-0002 @integration @high @automated
    Scenario: TICKETS-TC-0058: [#634] A date can be compared with less and greater than.

    @feature/tickets @feature/search @feature/ticket-fields @TICKET-QUERY-FR-0002 @integration @high
    Scenario: TICKETS-TC-0059: Each of the seven Field types answers every operator and sort direction that the filter offers for it.

    @feature/tickets @feature/search @none @integration @medium @automated
    Scenario: TICKETS-TC-0060: A page of twenty Tickets needs as many queries as a page of one.
