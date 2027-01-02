Feature: Test email
  Requirements: docs/product/email.md.

  Rule: Message

    @feature/email @EMAIL-FR-0003 @EMAIL-FR-0005 @integration @high
    Scenario Outline: EMAIL-TEST-TC-0001: A test email arrives over <transport> in <language> with the saved sender and reply-to.
      Given a mail server saved with <transport>, a user name, a password, a sender and a reply-to
      And a System Operator whose language is <language>
      When they send a test email to an address
      Then exactly one message arrives, at that address only
      And its subject and its text, with the time of the request in UTC, are the test template in <language>
      And it names no person, no Organization and holds no link

      Examples:
        | transport | language   |
        | STARTTLS  | English    |
        | STARTTLS  | Vietnamese |
        | TLS       | Japanese   |

    @feature/email @feature/general @EMAIL-FR-0003 @GENERAL-FR-0002 @integration @medium
    Scenario: EMAIL-TEST-TC-0002: A test keeps the language that applied when it was requested, also when the System Operator changes their language before it is sent, and is English when none is known.

    @feature/email @EMAIL-FR-0001 @GENERAL-FR-0001 @integration @medium
    Scenario: EMAIL-TEST-TC-0003: A Vietnamese, Japanese or emoji sender name of 100 characters arrives exactly as it was saved.

  Rule: Request

    @feature/email @EMAIL-FR-0003 @integration @high
    Scenario Outline: EMAIL-TEST-TC-0004: A test to <address> is refused and requests nothing.
      Given a saved mail server and a last test that is Sent
      When a System Operator sends a test to <address> by a direct request
      Then the request is refused and says that the address is not usable
      And the last test stays as it was and no message is sent

      Examples:
        | address                                            |
        | an empty address                                   |
        | an address of 255 characters                       |
        | two addresses separated by a comma                 |
        | an address with a display name                     |
        | an address followed by a line break and a Bcc line |
        | an address with Vietnamese letters before the @    |

    @feature/email @EMAIL-FR-0003 @integration @medium
    Scenario: EMAIL-TEST-TC-0005: A test to an address of 254 characters and one to an address with a Japanese domain are accepted, and the server receives the domain in its ASCII form.

    @feature/email @EMAIL-FR-0003 @integration @high
    Scenario Outline: EMAIL-TEST-TC-0006: A test is refused while <state>, creates nothing and does not count towards the limit.
      Given a System Operator who has sent 4 tests in the last 10 minutes
      When they send a test while <state>
      Then it is refused with that reason and the last test stays as it was
      And their next test after that is solved is accepted

      Examples:
        | state                                          |
        | RabbitMQ is not set                            |
        | no mail server is saved                        |
        | the key of the saved password is missing       |
        | the mail server changed since the page read it |
        | the previous test is being sent                |

    @feature/email @EMAIL-FR-0003 @integration @medium
    Scenario: EMAIL-TEST-TC-0007: The sixth test of a System Operator within 10 minutes is refused, also when several are sent at once and when earlier ones were cancelled, while another System Operator can still send one.

    @feature/email @EMAIL-FR-0003 @integration @medium
    Scenario: EMAIL-TEST-TC-0008: Once 10 minutes have passed since the first of five tests, one more is accepted.

  Rule: Last test

    @feature/email @EMAIL-FR-0004 @integration @high
    Scenario Outline: EMAIL-TEST-TC-0009: After <action>, a test that was <state> is Cancelled and its message is never sent.
      Given a test that is <state>
      When a System Operator completes <action>
      Then the earlier test is Cancelled because <reason>
      And its message is not sent when its turn comes

      Examples:
        | action                   | state    | reason                      |
        | a new test               | Queued   | a newer test replaced it    |
        | a new test               | Retrying | a newer test replaced it    |
        | saving the mail server   | Queued   | the mail server was changed |
        | saving the mail server   | Retrying | the mail server was changed |
        | removing the mail server | Queued   | the mail server was changed |
        | removing the mail server | Retrying | the mail server was changed |

    @feature/email @EMAIL-FR-0004 @integration @high
    Scenario: EMAIL-TEST-TC-0010: Another System Operator's new test or save cancels a waiting test in the same way.

    @feature/email @EMAIL-FR-0004 @integration @high
    Scenario: EMAIL-TEST-TC-0011: A test that is being sent while the mail server is changed or removed finishes with its real result and is marked as belonging to the earlier mail server.

    @feature/email @EMAIL-FR-0004 @integration @high
    Scenario: EMAIL-TEST-TC-0012: When two System Operators send a test at the same moment, also the very first of an installation, both are answered, one test is the last one and the other is Cancelled or refused, and no error or stuck test remains.

    @feature/email @EMAIL-FR-0004 @integration @high
    Scenario: EMAIL-TEST-TC-0013: When a test is cancelled at the moment its sending starts, it is either Cancelled and no message is sent, or it is sent and keeps its real result.

    @feature/email @EMAIL-FR-0004 @integration @medium
    Scenario: EMAIL-TEST-TC-0014: A late result of an earlier test does not change what the page shows for the newer one.

    @feature/email @feature/access @EMAIL-BR-0001 @EMAIL-FR-0003 @integration @high
    Scenario Outline: EMAIL-TEST-TC-0015: A waiting test is Cancelled instead of sent when its requester <change>.
      Given a System Operator who requested a test that is <state>
      When the requester <change> and the test becomes due
      Then the test is Cancelled because the requester may no longer send it
      And no message is sent

      Examples:
        | change                                 | state    |
        | is suspended                           | Queued   |
        | is deleted but still retained          | Queued   |
        | loses the System Operator Role         | Retrying |
        | gets a Deny that covers sending a test | Retrying |
