Feature: Language, time zone and dates
  Requirements: docs/product/general.md.

  Rule: Language

    @feature/general @GENERAL-AC-0003 @browser:fine @high @automated
    Scenario: GENERAL-TC-0003: [#665] A chosen language stays, also after a second choice and with a slow first read.

    @feature/general @GENERAL-FR-0002 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0004: The language of the account applies on another device.

    @feature/general @GENERAL-FR-0002 @browser:fine @medium
    Scenario: GENERAL-TC-0005: When the account stored a language but the answer was lost, the interface shows the language of the account.

    @feature/general @GENERAL-AC-0002 @unit @medium @automated
    Scenario: GENERAL-TC-0006: Provider, then browser, then English decide when no language is chosen.

    @feature/general @GENERAL-FR-0002 @unit @medium @automated
    Scenario: GENERAL-TC-0007: Every language has every text with its placeholders.

    @feature/general @GENERAL-AC-0004 @browser:fine @medium
    Scenario: GENERAL-TC-0008: Titles, names and option values stay as entered in every interface language.

    @feature/general @GENERAL-AC-0003 @e2e @high
    Scenario: GENERAL-TC-0009: Through the real cookie and server, a chosen language is still there on the next page and after a reload.

    @feature/general @GENERAL-FR-0002 @visual @low
    Scenario: GENERAL-TC-0010: A long text in Vietnamese or Japanese does not break the layout of the main screens.

  Rule: Time zone

    @feature/general @GENERAL-FR-0004 @GENERAL-AC-0006 @browser:fine @high @automated
    Scenario: GENERAL-TC-0027: Each time shows in the time zone of the account with its offset, and a lone date is the local day, whatever the device says.

    @feature/general @GENERAL-FR-0004 @GENERAL-AC-0006 @unit @high @automated
    Scenario: GENERAL-TC-0028: The offset is the one of that moment, also at a daylight saving change and for offsets that are not whole hours.

    @feature/general @GENERAL-AC-0009 @unit @high @automated
    Scenario: GENERAL-TC-0029: The rules include the changes of 2026.

    @feature/general @GENERAL-FR-0004 @unit @medium @automated
    Scenario: GENERAL-TC-0030: UTC applies until a time zone is chosen.

    @feature/general @GENERAL-FR-0004 @GENERAL-AC-0008 @unit @medium @automated
    Scenario: GENERAL-TC-0031: Each place is offered once under its current name, and technical names are neither offered nor accepted.

    @feature/general @GENERAL-AC-0008 @unit @medium @automated
    Scenario: GENERAL-TC-0032: An old name is stored as the current one.

    @feature/general @feature/audit @GENERAL-FR-0004 @integration @high @automated
    Scenario: GENERAL-TC-0033: A chosen time zone is stored for that User alone, without a permission or an audit event.

    @feature/general @GENERAL-AC-0008 @integration @medium @automated
    Scenario: GENERAL-TC-0034: An unsupported name is refused as a bad request, not as a server error, and the time zone stays.

    @feature/general @GENERAL-FR-0004 @integration @medium @automated
    Scenario: GENERAL-TC-0035: Any signed-in User gets the list to choose from, and nobody else does.

    @feature/general @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0036: No time shows in another time zone while the one of the account loads.

    @feature/general @GENERAL-FR-0004 @WORKSPACE-UI-0009 @browser:fine @high @automated
    Scenario: GENERAL-TC-0037: When the time zone cannot be read, times show in UTC with a notice, a retry works, and nothing is saved.

    @feature/general @GENERAL-FR-0004 @unit @medium @automated
    Scenario: GENERAL-TC-0038: A stored time zone that is no longer supported stays stored, and times show in UTC.

    @feature/general @GENERAL-FR-0004 @WORKSPACE-UI-0009 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0039: The page says that the stored time zone is no longer supported.

    @feature/general @GENERAL-FR-0004 @unit @medium @automated
    Scenario: GENERAL-TC-0040: A stored time zone that was renamed later still applies and is reported under its current name.

    @feature/general @GENERAL-FR-0002 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0041: Changing the language and then the time zone keeps both on the page, however late the first answer comes.

    @feature/general @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0042: Of two quick choices of a time zone, the last one stays, however late the first answer comes.

    @feature/general @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0043: Choosing the earlier time zone again while another one is being saved brings the earlier one back.

    @feature/general @GENERAL-FR-0004 @WORKSPACE-UI-0004 @browser:fine @low
    Scenario: GENERAL-TC-0044: The earlier time zone can also be chosen again after Account was closed and opened while the other one is being saved.

    @feature/general @GENERAL-FR-0004 @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: GENERAL-TC-0045: When the account stored a time zone but the answer was lost, it shows as saved.

    @feature/general @GENERAL-FR-0004 @WORKSPACE-UI-0004 @browser:fine @medium
    Scenario: GENERAL-TC-0046: A time zone that is chosen without a connection is refused at once.

    @feature/general @GENERAL-FR-0002 @GENERAL-FR-0003 @GENERAL-FR-0004 @integration @medium @automated
    Scenario: GENERAL-TC-0047: A language, a color and a time zone that are saved at the same moment are all stored.

    @feature/general @GENERAL-FR-0004 @browser:fine @low @automated
    Scenario: GENERAL-TC-0048: In Vietnamese and Japanese, only the format of a time changes, not its day, hour or offset.

  Rule: Entering a date and time

    @feature/general @GENERAL-FR-0005 @unit @high @automated
    Scenario: GENERAL-TC-0049: A date and time that is entered becomes the moment that the time zone means on that date, in summer and winter, for offsets that are not whole hours, and when UTC is on another day.

    @feature/general @GENERAL-FR-0005 @GENERAL-AC-0010 @unit @high @automated
    Scenario: GENERAL-TC-0050: A time that a clock change skips does not exist, from its first to its last minute, and the minutes before and after it do, also when half an hour or a whole day is skipped.

    @feature/general @GENERAL-FR-0005 @GENERAL-AC-0011 @unit @high @automated
    Scenario: GENERAL-TC-0051: A time that a clock change repeats has two offsets, the earlier moment first, from its first to its last minute, and the minutes before and after it have one, also when half an hour or several hours are repeated.

    @feature/general @GENERAL-FR-0005 @unit @high @automated
    Scenario: GENERAL-TC-0052: In every offered time zone, a moment that is shown and entered again unchanged is the same moment, also in both halves of a repeated hour.

    @feature/general @feature/tickets @GENERAL-FR-0005 @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: GENERAL-TC-0053: A browser with other rules for the time zone, or none, sends the moment of the server's rules.

    @feature/general @GENERAL-FR-0005 @unit @low @automated
    Scenario: GENERAL-TC-0054: A date after 2100, and one from before standard time with seconds in its offset, is saved as the moment that is shown.

    @feature/general @feature/tickets @GENERAL-FR-0005 @GENERAL-AC-0011 @browser:touch @high @automated
    Scenario Outline: LOCALIZATION-TC-0001: On a narrow screen, a time that occurs twice is saved as the moment whose offset was tapped.
      Given a viewport 320 pixels wide and the time zone America/New_York
      And a date and time of 2026-11-01 01:30 is entered, with neither offset chosen
      When the User taps <offset>
      Then only <offset> is shown as chosen and the value is <moment>
      And both offsets have a target of at least 44 pixels height and can be read whole

      Examples:
        | offset    | moment               |
        | UTC-04:00 | 2026-11-01T05:30:00Z |
        | UTC-05:00 | 2026-11-01T06:30:00Z |
