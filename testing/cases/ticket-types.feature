Feature: Ticket Types and Templates
  Requirements: docs/product/tickets.md.

  Rule: Types

    @feature/ticket-types @TICKET-TYPE-FR-0003 @integration @high @automated
    Scenario: TICKETS-TC-0023: Creating stores the Type and its Template together or not at all.

    @feature/ticket-types @TICKET-TYPE-AC-0003 @integration @medium @automated
    Scenario: TICKETS-TC-0024: A key that exists or a blank name is refused, also for two requests at once.

    @feature/ticket-types @feature/tickets @TICKET-TYPE-AC-0002 @e2e @high @automated
    Scenario: TICKETS-TC-0025: Rename, retire and reactivate keep key, Template and Tickets.

    @feature/ticket-types @feature/tickets @TICKET-TYPE-FR-0003 @integration @high @automated
    Scenario: TICKETS-TC-0026: A retired Type accepts no new Ticket.

    @feature/ticket-types @TICKET-TYPE-FR-0005 @integration @medium @automated
    Scenario: TICKETS-TC-0027: A color or icon change keeps the rest, and an invalid color changes nothing.

    @feature/ticket-types @TICKET-TYPE-AC-0005 @integration @high @automated
    Scenario: TICKETS-TC-0028: A denied request changes no Type.

  Rule: Templates

    @feature/ticket-types @feature/tickets @TICKET-TEMPLATE-AC-0001 @e2e @high @automated
    Scenario: TICKETS-TC-0029: A new version leaves the old one and its Tickets as they were.

    @feature/ticket-types @TICKET-TEMPLATE-AC-0002 @integration @high @automated
    Scenario: TICKETS-TC-0030: Of two activations from the same version one succeeds.

    @feature/ticket-types @feature/people @TICKET-TEMPLATE-FR-0004 @integration @high @automated
    Scenario: TICKETS-TC-0031: Invalid membership or rules leave every version unchanged.

    @feature/ticket-types @TICKET-TEMPLATE-FR-0004 @integration @high @automated
    Scenario: TICKETS-TC-0032: A denied activation changes no version.
