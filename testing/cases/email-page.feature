Feature: Email page
  Requirements: docs/product/email.md.

  Rule: Open the page

    @feature/email @feature/access @EMAIL-UI-0001 @WORKSPACE-UI-0005 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0001: System settings offers Email only to a User to whom it is shown, and its address shows anyone else the message of a page that they may not see, without a setting.

    @feature/email @feature/access @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0002: A User who may only view sees the settings and the last test as text, without Save, Remove, Replace or Send test email.

    @feature/email @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0003: Loading, nothing set up and a failed reading look different, and a failed reading offers a retry and never an empty form that could be saved over the stored settings.

    @feature/email @EMAIL-UI-0001 @EMAIL-FR-0009 @browser:fine @medium
    Scenario Outline: EMAIL-PAGE-TC-0004: With <missing> missing in the deployment, the page names it and says what cannot be done.
      Given a System Operator on the Email page of a deployment without <missing>
      When the page has loaded
      Then it names <missing> and says that <effect>

      Examples:
        | missing                       | effect                                |
        | an active key                 | a password cannot be saved            |
        | RabbitMQ settings             | a test cannot be sent                 |
        | a public address              | only mail with links is not available |
        | the key of the saved password | the password has to be entered again  |

  Rule: Edit the settings

    @feature/email @EMAIL-UI-0001 @browser:fine @low
    Scenario: EMAIL-PAGE-TC-0005: With nothing saved, the form starts with STARTTLS and port 587.

    @feature/email @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0006: Changing the transport switches the port between 587 and 465, and leaves a port that the System Operator entered.

    @feature/email @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0007: A missing host, port, sender name or sender address and a user name without a password are each explained at their field, and nothing is sent.

    @feature/email @EMAIL-UI-0001 @EMAIL-BR-0005 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0008: A stored password shows only as Password set, and saving another change without using Replace, or with Replace left blank, does not ask the server to clear it.

    @feature/email @EMAIL-UI-0001 @EMAIL-BR-0005 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0009: Changing the host, port, user name or transport asks for the password again and says why, also when the transport changed the port, and changing everything back to the saved values no longer asks.

    @feature/email @EMAIL-UI-0001 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0010: After a save that is refused or gets no answer, the password is empty, every other value stays, and the page does not say that it was saved.

    @feature/email @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0011: A successful save is announced, leaves no unsaved change and no password in the form, and makes Send test email available.

    @feature/email @EMAIL-UI-0001 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0012: When somebody else saved first, a save and a test are refused with the reason, the entered values stay until the System Operator chooses to reload, and reloading shows the newer settings.

    @feature/email @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0036: When the newer settings cannot be loaded after Reload, the page says so and offers Reload again, and the entered values stay.

    @feature/email @EMAIL-UI-0001 @EMAIL-FR-0002 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0013: Removing the mail server asks first and says that waiting messages will fail, Cancel changes nothing, and confirming shows that email is not set up.

    @feature/email @EMAIL-UI-0001 @EMAIL-FR-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0014: Turning authentication off asks first and says that the user name and password are removed, and Cancel keeps both.

    @feature/email @feature/general @EMAIL-UI-0001 @WORKSPACE-UI-0007 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0015: Leaving with an unsaved setting or an entered password asks first and Keep editing keeps the values, while an edited test address alone never asks.

    @feature/email @feature/general @EMAIL-UI-0001 @GENERAL-FR-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0016: A Vietnamese or Japanese sender name typed with an input method is sent as typed, and confirming a composition with Enter does not submit the form.

    @feature/email @EMAIL-UI-0001 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0017: With the keyboard alone a System Operator edits, saves, tests and removes, and a closed confirmation gives focus back to where it was opened.

  Rule: Send a test

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario Outline: EMAIL-PAGE-TC-0018: Send test email is not available and says why while <state>.
      Given a System Operator on the Email page while <state>
      When they look at Send test email
      Then it cannot be used and the page says that <reason>

      Examples:
        | state                                    | reason                                 |
        | no mail server is saved                  | a mail server has to be saved first    |
        | a setting is changed but not saved       | the changes have to be saved first     |
        | the key of the saved password is missing | the password has to be entered again   |
        | RabbitMQ is not set                      | RabbitMQ has to be set                 |
        | the last test is being sent              | the test that is being sent has to end |

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0019: Pressing Send test email twice quickly requests one test, and a refused request, such as the sixth in 10 minutes, says why and keeps the entered address and the last result.

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0020: The test address starts with the first address of the System Operator in alphabetical order, is empty for one without an address, and a refresh of the test never replaces an edited one.

    @feature/email @EMAIL-UI-0002 @browser:fine @high
    Scenario Outline: EMAIL-PAGE-TC-0021: A last test that is <state> is shown with its meaning.
      Given a last test that is <state>
      When a System Operator opens the Email page
      Then the page says <meaning>

      Examples:
        | state     | meaning                                                                                     |
        | Queued    | that it is waiting                                                                          |
        | Sending   | that it is being sent                                                                       |
        | Retrying  | why the last attempt did not work and when the next one is                                  |
        | Sent      | that the server accepted it, to check the inbox, and that arrival is not guaranteed         |
        | Failed    | why, and what to check                                                                      |
        | Unknown   | that the server may or may not have accepted it, and to check the inbox before trying again |
        | Cancelled | why it was cancelled                                                                        |
        | Expired   | that it was not sent within 24 hours, and to check the Worker and RabbitMQ                  |

    @feature/email @EMAIL-UI-0002 @unit @high
    Scenario: EMAIL-PAGE-TC-0022: Every reason with which a test can be Retrying, Failed, Unknown or Cancelled has its own explanation in English, Vietnamese and Japanese, and no reason code is shown to the user.

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0023: A test that waits for 30 seconds, and a Retrying one whose next attempt time has passed, each hint that the Worker or RabbitMQ may be unavailable, and the hint goes away when the test moves on.

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0024: The test is read again every 2 seconds while Queued or Sending and every 30 seconds while Retrying, without a flash, and no more once it is final or the page is left.

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0025: When the state cannot be refreshed, the page says so and offers a retry, keeps the last known state and every unsaved setting, and does not show the test as failed.

    @feature/email @EMAIL-UI-0002 @browser:fine @high
    Scenario: EMAIL-PAGE-TC-0026: A late answer about the previous test never replaces the state of a newer one, and a test never goes back from a final state.

    @feature/email @EMAIL-UI-0002 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0027: A screen reader is told each change of the test state once, and nothing when a refresh brings no change.

    @feature/email @feature/general @EMAIL-UI-0002 @GENERAL-FR-0004 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0028: The time of the test and of its next attempt are in the time zone of the account with its offset.

    @feature/email @EMAIL-UI-0002 @EMAIL-FR-0004 @browser:fine @medium
    Scenario: EMAIL-PAGE-TC-0029: A test that was being sent when the settings changed says that it belongs to the earlier settings, also once it is Sent.

  Rule: Touch and narrow screens

    @feature/email @EMAIL-UI-0001 @WORKSPACE-UI-0005 @browser:touch @medium
    Scenario: EMAIL-PAGE-TC-0030: On a narrow screen, a tap on Email in System settings opens the page, which shows every setting, action and the last test without scrolling sideways, also with the longest host, sender address and sender name.

    @feature/email @EMAIL-UI-0001 @browser:touch @medium
    Scenario: EMAIL-PAGE-TC-0031: With touch, every field, the transport choice, Replace, Save, Remove and Send test email are targets of at least 44 pixels.

    @feature/email @EMAIL-UI-0001 @EMAIL-FR-0002 @browser:touch @medium
    Scenario: EMAIL-PAGE-TC-0032: On a narrow screen, the confirmation of Remove shows its whole warning and both choices, and a tap on Cancel closes it and removes nothing.

    @feature/email @EMAIL-UI-0002 @browser:touch @medium
    Scenario: EMAIL-PAGE-TC-0033: With touch, the reason why Send test email is not available is readable without hover, and after a test was requested its state can be read without scrolling sideways.

  Rule: Appearance

    @feature/email @EMAIL-UI-0001 @EMAIL-UI-0002 @visual @low
    Scenario: EMAIL-PAGE-TC-0034: The Email page with a saved mail server and a failed test matches its approved desktop and mobile references in the light and the dark theme.

  Rule: Journey

    @feature/email @EMAIL-UI-0001 @EMAIL-UI-0002 @EMAIL-FR-0001 @EMAIL-FR-0003 @e2e @high @automated
    Scenario: EMAIL-PAGE-TC-0035: A System Operator saves a mail server, sends a test, sees it become Sent without a reload, and the message is in the inbox of the address that they entered.
