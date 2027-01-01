Feature: Email server settings
  Requirements: docs/product/email.md.

  Rule: Save and remove

    @feature/email @EMAIL-FR-0001 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0001: A saved mail server is used by the next email without a restart, also after it was changed again.

    @feature/email @EMAIL-FR-0001 @integration @medium
    Scenario Outline: EMAIL-SETTINGS-TC-0002: A mail server with an unusable value is refused and the saved one stays as it was.
      Given a saved mail server
      When a System Operator saves it with <value> as the <setting>
      Then the save is refused and names the <setting>
      And the saved mail server and its version are unchanged

      Examples:
        | setting        | value                            |
        | host           | nothing                          |
        | host           | a name of 254 characters         |
        | port           | nothing                          |
        | port           | 0                                |
        | port           | 65536                            |
        | transport      | unencrypted                      |
        | sender name    | only spaces                      |
        | sender name    | 101 characters                   |
        | sender name    | a text with a line break         |
        | sender address | nothing                          |
        | sender address | two addresses                    |
        | sender address | an address with a line break     |
        | reply-to       | a text that is no email address  |
        | reply-to       | an address with a line break     |
        | user name      | 256 characters with a password   |
        | password       | 1025 characters with a user name |

    @feature/email @EMAIL-FR-0001 @integration @medium
    Scenario: EMAIL-SETTINGS-TC-0003: The longest allowed host, sender name, user name and password, the ports 1 and 65535, and an IP address as host are saved and read back unchanged, apart from the password.

    @feature/email @EMAIL-FR-0001 @integration @medium
    Scenario: EMAIL-SETTINGS-TC-0004: A user name without a password and a password without a user name are refused, and a mail server with neither is saved.

    @feature/email @EMAIL-FR-0001 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0005: Of two System Operators who save the version they both read, also at the same moment, only the first succeeds, and the other one's values are not stored in part.

    @feature/email @EMAIL-FR-0002 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0006: A mail server is removed only with the version that was read, and after removing and saving a new one, a page that still holds the old version can neither save, remove nor test.

    @feature/email @EMAIL-FR-0002 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0007: Turning authentication off removes the stored user name and password together, and the next email is sent without signing in to the server.

    @feature/email @EMAIL-FR-0009 @integration @medium
    Scenario: EMAIL-SETTINGS-TC-0008: Without an active key, saving a password is refused and changes nothing, while saving without authentication and removing still work.

    @feature/email @EMAIL-FR-0009 @integration @medium
    Scenario: EMAIL-SETTINGS-TC-0009: Without RabbitMQ settings a mail server can still be saved and removed.

  Rule: Password

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0010: No answer about the mail server holds its password, also right after saving it and when a save with it is refused, and only says whether one is set.

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario Outline: EMAIL-SETTINGS-TC-0011: Changing the <setting> without entering the password again is refused, so the stored password never goes to another destination.
      Given a saved mail server with a user name and a password
      When a System Operator changes only the <setting> by a direct request without a password
      Then the save is refused and says that the password is required
      And the next email still uses the earlier settings

      Examples:
        | setting   |
        | host      |
        | port      |
        | user name |
        | transport |

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0012: Changing only the sender or the reply-to keeps the stored password, and the next email still signs in with it.

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0013: The database holds the password only encrypted, and saving the same password twice stores two different values.

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario Outline: EMAIL-SETTINGS-TC-0014: A stored password that was put beside another <setting> directly in the database is not sent to any server.
      Given a saved mail server with a user name and a password
      When the <setting> is replaced in the database without the application
      And an email becomes due
      Then no server receives the password
      And the email ends Failed with the reason that the password cannot be read

      Examples:
        | setting   |
        | host      |
        | port      |
        | user name |

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0015: A password that was encrypted with a key that is now a previous one still sends, and one saved afterwards uses the active key.

    @feature/email @EMAIL-BR-0005 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0016: A password with spaces at its start and end reaches the server exactly as it was entered.

  Rule: Who may manage the mail server

    @feature/email @feature/access @EMAIL-BR-0001 @integration @high
    Scenario Outline: EMAIL-SETTINGS-TC-0017: By direct request, <person> can neither read, save, remove nor test the mail server, nor ask whether they may.
      Given a saved mail server and a last test
      When <person> sends each of these requests
      Then every one is refused without a setting, an address or a test state
      And the mail server and the last test stay as they were
      And no email is requested

      Examples:
        | person                                                                         |
        | a visitor who is not signed in                                                 |
        | an ordinary User                                                               |
        | an Administrator                                                               |
        | an Organization Administrator who names their Organization                     |
        | a User whose own Role allows every email operation in Request and Object scope |

    @feature/email @feature/access @EMAIL-BR-0001 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0018: A System Operator manages and tests the mail server whether they have the Role directly, through a Group or through a parent Role, and a Deny that covers one of these operations refuses that one.

    @feature/email @feature/access @EMAIL-BR-0001 @AUTHORIZATION-BR-0036 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0019: An Administrator cannot give anyone access to an email operation, by an exact target or by a wildcard that covers it, and nothing is stored.

    @feature/email @feature/access @EMAIL-BR-0001 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0020: A save or removal that waits while its System Operator is suspended or loses the Role is refused and changes nothing.

  Rule: Upgrade

    @feature/email @feature/installation @feature/access @EMAIL-BR-0001 @INSTALLATION-FR-0001 @integration @high
    Scenario: EMAIL-SETTINGS-TC-0021: After an upgrade from a version without email there is no mail server and no last test, only System Operators have access to email, and repeating the migration keeps a saved mail server.
