Feature: Audit history
  Requirements: docs/product/audit.md.

  Rule: Record

    @feature/audit @feature/people @AUDIT-AC-0001 @integration @high @automated
    Scenario: AUDIT-TC-0001: A User change and its event succeed or fail together.

    @feature/audit @feature/tickets @AUDIT-FR-0011 @unit @high @automated
    Scenario: AUDIT-TC-0002: A Ticket change fails when its event cannot be recorded.

    @feature/audit @feature/tickets @AUDIT-FR-0011 @unit @high @automated
    Scenario: AUDIT-TC-0003: Creating and changing a Ticket each record one event with only the changed values.

    @feature/audit @AUDIT-FR-0004 @integration @medium @automated
    Scenario: AUDIT-TC-0004: A change without effect records nothing.

    @feature/audit @feature/people @AUDIT-FR-0004 @unit @medium @automated
    Scenario: AUDIT-TC-0005: A background job keeps the User who started the work as the actor.

    @feature/audit @feature/people @AUDIT-FR-0010 @integration @medium @automated
    Scenario: AUDIT-TC-0006: Creating, changing and deleting a Group records one event each.

    @feature/audit @feature/tickets @AUDIT-FR-0014 @unit @high @automated
    Scenario: AUDIT-TC-0007: Starting a discussion and commenting each record one event with the text.

    @feature/audit @feature/tickets @feature/people @AUDIT-FR-0014 @integration @high @automated
    Scenario: AUDIT-TC-0020: The event of a started discussion and of a comment names the User who wrote it.

    @feature/audit @feature/tickets @AUDIT-FR-0014 @integration @high
    Scenario: AUDIT-TC-0008: A discussion or comment is not stored when its event cannot be recorded.

    @feature/audit @feature/organizations @feature/people @AUDIT-FR-0015 @integration @high @automated
    Scenario: AUDIT-TC-0022: Creating an Organization records one Create event with key and name, and each rename, move, archive and restore one Update event with only the changed value before and after, by the User who did it.

    @feature/audit @feature/organizations @AUDIT-FR-0015 @integration @medium @automated
    Scenario: AUDIT-TC-0023: The Create event of an Organization below another one names that parent.

    @feature/audit @feature/organizations @AUDIT-FR-0015 @WORKSPACE-AC-0007 @integration @medium @automated
    Scenario: AUDIT-TC-0024: Moving an Organization with others below it records one event, for the moved one only.

    @feature/audit @feature/organizations @AUDIT-FR-0015 @WORKSPACE-FR-0003 @integration @medium @automated
    Scenario: AUDIT-TC-0025: A refused Organization change and one to the current name or parent record nothing.

    @feature/audit @feature/organizations @AUDIT-FR-0015 @WORKSPACE-FR-0003 @integration @medium @automated
    Scenario: AUDIT-TC-0026: The loser of two Organization changes at once records nothing.

    @feature/audit @feature/organizations @AUDIT-FR-0015 @AUDIT-AC-0001 @integration @high @automated
    Scenario: AUDIT-TC-0027: An Organization change is not stored when its event cannot be recorded.

  Rule: Privacy

    @feature/audit @AUDIT-FR-0004 @unit @high @automated
    Scenario: AUDIT-TC-0009: A sensitive change names the field and holds no value.

    @feature/audit @AUDIT-FR-0013 @unit @high @automated
    Scenario: AUDIT-TC-0010: Credentials and email addresses inside a text are masked.

    @feature/audit @feature/people @AUDIT-FR-0007 @AUDIT-AC-0002 @integration @high @automated
    Scenario: AUDIT-TC-0011: An erased User becomes Unknown user, and their old values are gone.

  Rule: Browse

    @feature/audit @feature/people @AUDIT-FR-0009 @integration @medium @automated
    Scenario: AUDIT-TC-0012: User history is newest first, with a fixed order for equal times.

    @feature/audit @AUDIT-FR-0009 @integration @medium @automated
    Scenario: AUDIT-TC-0013: A caller who is not signed in and an unsupported entity type are refused.

    @feature/audit @feature/people @AUDIT-AC-0003 @integration @high
    Scenario: AUDIT-TC-0014: A caller who may see only some Users gets no history and no totals at all.

    @feature/audit @feature/tickets @AUDIT-FR-0012 @integration @medium @automated
    Scenario: AUDIT-TC-0015: Ticket history lists before and after values, newest first.

    @feature/audit @feature/tickets @AUDIT-FR-0012 @integration @high
    Scenario: AUDIT-TC-0016: A Ticket's creator sees its history. An Administrator who did not create it gets the same answer as for an unknown Ticket.

    @feature/audit @feature/organizations @feature/people @AUDIT-FR-0015 @integration @high @automated
    Scenario: AUDIT-TC-0028: The history of an Organization lists only its own events in pages, newest first, and is refused without events or totals for a User who may not read it.

    @feature/audit @feature/organizations @AUDIT-FR-0015 @integration @low @automated
    Scenario: AUDIT-TC-0021: Events of an Organization with the same time keep one fixed order over all pages.

    @feature/audit @feature/tickets @AUDIT-FR-0012 @integration @medium @automated
    Scenario: AUDIT-TC-0017: An unknown Ticket's history reads as not found.

    @feature/audit @feature/people @feature/general @AUDIT-UI-0001 @GENERAL-FR-0004 @browser:fine @low @automated
    Scenario: AUDIT-TC-0018: The User history page shows each time in the account's time zone with its offset.

    @feature/audit @feature/people @AUDIT-UI-0001 @browser:fine @low
    Scenario: AUDIT-TC-0019: The User history page tells loading, empty, denied and failed apart.

    @feature/audit @feature/people @AUDIT-UI-0001 @browser:fine @medium @automated
    Scenario: AUDIT-TC-0029: The User history page shows 20 events and the total, and Next and Previous show exactly the events of that page.

    @feature/audit @feature/people @AUDIT-UI-0001 @browser:touch @medium
    Scenario: AUDIT-TC-0030: On a narrow screen, each event of the User history shows its time with offset, User and action together in one stacked row, without scrolling sideways.

    @feature/audit @feature/people @AUDIT-UI-0001 @browser:touch @medium
    Scenario: AUDIT-TC-0031: With touch, Previous and Next of the User history are targets of at least 44 x 44 pixels inside a window of 320 pixels, and tapping Next shows the next page.
