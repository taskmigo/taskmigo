Feature: Email history and privacy
  Requirements: docs/product/email.md.

  Rule: Kept out of records

    @feature/email @EMAIL-BR-0006 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0001: After a sent, a refused and an interrupted email, no log, metric, trace, ACL log or broker message of Web or Worker holds the password, an email address, the content or the text that the mail server answered.

    @feature/email @EMAIL-BR-0006 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0002: A mail server that repeats the address, the user name or the password in its refusal does not bring them into a log, the audit history or the Email page.

    @feature/email @EMAIL-BR-0006 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0003: The prepared content of an email is stored nowhere, neither while it waits for a retry nor after it was sent.

  Rule: Audit

    @feature/email @feature/audit @AUDIT-FR-0016 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0004: An email that is retried once and then sent has one history with its request, each start and each result, with attempt number, state before and after and reason, by the requesting User and with the Worker as the one that carried it out.

    @feature/email @feature/audit @AUDIT-FR-0016 @integration @high
    Scenario Outline: EMAIL-PRIVACY-TC-0005: An email that ends <state> without being sent records that result with its reason once.
      Given a requested email
      When it ends <state>
      Then its history holds exactly one event for that result, with the state before and the reason

      Examples:
        | state                              |
        | Cancelled by a newer test          |
        | Cancelled when its turn came       |
        | Expired by the clean-up            |
        | Failed after a lost Worker message |
        | Unknown by the clean-up            |

    @feature/email @feature/audit @AUDIT-FR-0016 @AUDIT-FR-0013 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0006: Saving and removing a mail server each record one event by the System Operator with only the changed settings, the password as a sensitive change, and no email address, also when the user name is one.

    @feature/email @feature/audit @AUDIT-FR-0016 @integration @medium
    Scenario: EMAIL-PRIVACY-TC-0007: A refused save, removal or test records no change.

    @feature/email @feature/audit @AUDIT-FR-0016 @AUDIT-AC-0001 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0008: When the event cannot be recorded, the mail server is not changed, a test is not requested, and an attempt does not start.

    @feature/email @feature/audit @AUDIT-FR-0016 @AUDIT-FR-0010 @integration @medium
    Scenario: EMAIL-PRIVACY-TC-0009: With audit disabled, emails are sent as usual and nothing is recorded.

  Rule: Clean-up

    @feature/email @EMAIL-FR-0007 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0010: An email and its address are removed 90 days after it reached a final state and not before, and one that still waits is never removed.

    @feature/email @feature/audit @EMAIL-FR-0007 @AUDIT-FR-0016 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0011: After its clean-up the last test no longer shows, a new test can be sent, and the audit events of the removed email remain.

  Rule: Erased accounts

    @feature/email @feature/people @EMAIL-FR-0008 @USER-RETENTION-FR-0010 @integration @high
    Scenario Outline: EMAIL-PRIVACY-TC-0012: When a User who is the <part> of emails is erased, those that wait are Cancelled and never sent, and no email of theirs, waiting or finished, holds an address.
      Given a waiting and a finished email of which a User is the <part>
      When the account of that User is erased
      Then the waiting email is Cancelled because the account was erased, and nothing is sent for it
      And neither email holds an address

      Examples:
        | part      |
        | recipient |
        | requester |

    @feature/email @feature/people @EMAIL-FR-0008 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0013: Erasing the User who requested the last test clears it from the Email page, and erasing another User leaves it.

    @feature/email @feature/people @EMAIL-FR-0008 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0014: When an account is erased while an email of theirs is being sent, the late result is stored without bringing an address back.

    @feature/email @feature/people @EMAIL-FR-0008 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0015: An erasure at the same moment as a new test, a save or the start of an attempt completes, and leaves no address and no waiting email of that User.

    @feature/email @feature/people @EMAIL-FR-0008 @AUDIT-AC-0001 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0016: When the emails of an account cannot be erased, the erasure of the account fails as a whole and can be repeated.

    @feature/email @feature/audit @feature/people @AUDIT-FR-0016 @AUDIT-FR-0007 @integration @high
    Scenario: EMAIL-PRIVACY-TC-0017: After the requester is erased, earlier and later events of their emails name Unknown user.
