Feature: Ticket Type, Field and Template screens
  Requirements: docs/product/ticket-screens.md.

  Rule: Ticket Types

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0109: [#667] [#671] Both administration lists start from their defaults on every visit and log no error.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0110: Retiring asks first, and Cancel changes nothing.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0111: A wide-gamut color is kept until the manager chooses another.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0112: Creating needs a key and a name, a refusal keeps both, and the next attempt opens the new Type.

    @feature/ticket-types @feature/ticket-fields @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0113: A chosen Field that is not usable blocks creation.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0114: Saving sends only what changed, and Cancel then returns to the values saved last.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0115: Clicking Confirm retirement twice sends one change, and the page then shows the result of that change.

    @feature/ticket-types @TICKET-TYPE-AC-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0116: Leaving without saving asks first and keeps the stored appearance.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0117: After the icon is saved, the form still shows that icon.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0118: Reset appearance removes the previous save success message.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0172: After the color is saved, the form still shows that color.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0173: Choosing another color or icon removes the previous save success message.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0176: The badge previews show the chosen color and icon before they are saved.

    @feature/ticket-types @feature/tickets @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0177: After a retired Type is active again, the page no longer says that new Tickets cannot use it.

    @feature/ticket-types @TICKET-TYPE-AC-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0119: A refused change of name or appearance keeps the input and claims no success.

    @feature/ticket-types @TICKET-TYPE-AC-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0120: A refused retirement keeps Retired chosen, claims no success and asks again on the next attempt.

    @feature/ticket-types @TICKET-TYPE-AC-0002 @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0121: Without a network connection, creating or saving a Type says that it failed, keeps the input and lets the user cancel. Nothing is sent later.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0122: Switching between General and Templates keeps unsaved changes.

    @feature/ticket-types @TICKET-TYPE-AC-0005 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0123: After a rename, retirement or new color, the list and the Create ticket form show the new state.

    @feature/ticket-fields @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-ADMINISTRATION-TC-0001: On a wide screen, both administration lists show Key at first, and Reset brings it back.

    @feature/ticket-fields @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:touch @medium @automated
    Scenario: TICKET-ADMINISTRATION-TC-0002: On a compact screen, both administration lists leave out Key at first, Columns shows it, and Reset leaves it out again.

    @feature/ticket-fields @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-ADMINISTRATION-TC-0003: The columns that were chosen on a compact and on a wide screen are remembered separately for the next visit.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:touch @medium
    Scenario: TICKET-ADMINISTRATION-TC-0004: With touch, tapping a preset or dragging a finger over the color area chooses that color, and the page does not scroll while dragging.

  Rule: Fields and Templates

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @e2e @medium @automated
    Scenario: TICKET-SCREENS-TC-0124: Registering, relabeling and archiving work, and a taken key keeps the input.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0125: Creating needs a key, a label and a data type, and a refusal keeps them for the next attempt.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0126: A refused label keeps the input, and after a save Cancel returns to the label saved last.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0127: An empty English label cannot be saved.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0128: After a Field is created, another click before its page opens sends nothing.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0129: A stale draft is kept, reviewed against the new version and activated only after a confirmation.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @e2e @medium @automated
    Scenario: TICKET-SCREENS-TC-0130: An archived member blocks activation until it is removed.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0131: A version shows its times and date-time limits in the account's time zone, and a date limit stays.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0132: The list of versions shows the day of the account's time zone.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0133: The review before an activation shows date-time limits in the account's time zone, before and after.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0134: The comparison with a newer version stays readable while a date-time limit is typed.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @unit @medium @automated
    Scenario: TICKET-SCREENS-TC-0135: The review lists each changed language, rule and option.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0136: An activation whose answer is lost shows the version that is active now and does not activate twice.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0137: Archiving with unsaved labels archives only, and a second click sends nothing.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0002 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0138: In Translations, Cancel, Escape and Close drop only the edits of the panel, Done keeps them, and focus returns.

    @feature/ticket-fields @feature/ticket-types @TICKET-TYPE-UI-0001 @TICKET-FIELD-UI-0001 @browser:touch @medium
    Scenario Outline: TICKET-ADMINISTRATION-TC-0005: On a phone, the administration of Types and Fields does not scroll sideways.
      Given names, keys and option labels as long as they may be
      When a manager opens <screen> on a phone
      Then the page does not scroll sideways and every value can be read to its end
      And each action is at least 44 pixels high and wide

      Examples:
        | screen                               |
        | the list of Types                    |
        | the list of Fields                   |
        | General of a Type                    |
        | a Field                              |
        | a version of a Template              |
        | the editor of a new Template version |

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:touch @high @automated
    Scenario Outline: TICKET-ADMINISTRATION-TC-0006: On a compact screen, closing the sheet of a Field keeps its draft.
      Given a manager changed the label and the Required rule of a Field in its sheet
      When the manager closes the sheet by tapping <control>
      Then the list of Fields marks that Field as modified
      And the sheet shows the changed label and rule when the Field is tapped again

      Examples:
        | control           |
        | Done              |
        | Close             |
        | outside the sheet |

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:touch @high @automated
    Scenario: TICKET-ADMINISTRATION-TC-0007: On a phone, the review of a new version can be scrolled to its last change while its actions stay in the window, and leaving it without activating sends nothing and keeps the draft.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:touch @medium
    Scenario: TICKET-ADMINISTRATION-TC-0008: On a phone, the search and the actions of Add field stay in the window while many Fields scroll, and every Field that was tapped is added, also when a later search hides it.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:touch @low @automated
    Scenario: TICKET-ADMINISTRATION-TC-0009: On a compact screen, tapping a version in the history shows its details beneath the history.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0002 @browser:touch @high @automated
    Scenario: TICKET-ADMINISTRATION-TC-0010: On a phone, Translations opens the list of languages as its own step, and choosing a language or going back keeps every text that was entered.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0002 @browser:touch @medium @automated
    Scenario: TICKET-ADMINISTRATION-TC-0011: On a compact screen, closing Translations returns to the sheet of its Field, which is still open.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0002 @browser:fine @medium @automated
    Scenario: TICKET-ADMINISTRATION-TC-0012: Pressing outside Translations does not close it and keeps every text that was entered.

  Rule: Date and time limits in a Template

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0139: A manager enters the minimum and maximum of a date-time in the account's time zone, and the new version holds these moments, while a DATE limit stays the date that was entered.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-TYPE-UI-0001 @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0140: The first Template of a new Type takes its date-time limits the same way.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @TICKET-FIELD-BR-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0141: A new version keeps every date-time limit that was not touched exactly, also with seconds and fractions of a second.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0142: The editor and its review keep one time zone for every limit when the account's time zone changes.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0143: The comparison with a newer version keeps that time zone as well.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-TYPE-UI-0001 @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0144: A limit without a time, that does not exist or lacks its offset marks the Field and blocks the review, and is still there after another Field was opened.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0145: A limit of which only a part is typed, such as a date without its year, blocks the review after another Field was opened, and does not count as no limit.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0146: Such a limit also blocks the review when the sheet was closed with Escape.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0147: An unfinished limit says what is missing when its Field is opened again.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0148: When the time zone cannot be read, date-time limits are locked, and a version with other changes keeps them.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @TICKET-FIELD-BR-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0149: A minimum may equal the maximum but not be later, compared as moments, also inside a repeated hour.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @unit @medium @automated
    Scenario: TICKET-SCREENS-TC-0150: A date-time limit entered again as the same moment is no change, and its other offset is one.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0151: Clearing a date-time limit removes it from the new version, and a date without a time does not.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @visual @medium
    Scenario: TICKET-SCREENS-TC-0152: The editor with date-time limits looks as approved beside the list and in the sheet on a phone.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:touch @medium
    Scenario: TICKET-ADMINISTRATION-TC-0013: On a compact screen, an unfinished limit also blocks the review when the sheet of its Field was closed by tapping Done, Close or outside it.
