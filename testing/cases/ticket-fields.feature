Feature: Ticket Fields
  Requirements: docs/product/tickets.md.

  Rule: Fields

    @feature/ticket-fields @TICKET-FIELD-FR-0004 @unit @medium @automated
    Scenario Outline: TICKETS-TC-0001: A key preserves case and satisfies syntax and length constraints.
      When a Field key for "<scenario>" is validated
      Then the key is <result>
      Examples:
        | scenario                         | result   |
        | a single lowercase letter        | accepted |
        | a camelCase key                  | accepted |
        | uppercase start, underscore and digit | accepted |
        | 200 uppercase letters            | accepted |
        | empty input                      | rejected |
        | a leading underscore             | rejected |
        | a leading digit                  | rejected |
        | a hyphenated key                 | rejected |
        | a trailing space                 | rejected |
        | a non-ASCII letter               | rejected |
        | 201 uppercase letters            | rejected |

    @feature/ticket-fields @TICKET-FIELD-FR-0005 @e2e @high @automated
    Scenario: TICKETS-TC-0002: Registering, renaming and archiving keep identity, key and type.

    @feature/ticket-fields @TICKET-FIELD-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0003: Two registrations of one key at once create one Field.
      Given no Field exists with key "priority"
      When two authorized managers concurrently register Fields with that key
      Then exactly one registration succeeds
      And exactly one Field exists with key "priority"

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-AC-0001 @integration @high @automated
    Scenario: TICKETS-TC-0004: An archived Field cannot be archived again or enter a new Type.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-FR-0006 @integration @high
    Scenario: TICKETS-TC-0005: Archiving a Field while a Template that contains it is activated never leaves the archived Field in the new version.
      Given an active Field is included in a proposed Template version
      When a manager archives the Field while another manager activates the version
      Then no new Template version is committed with a Field archived before activation

    @feature/ticket-fields @TICKET-FIELD-FR-0004 @integration @high @automated
    Scenario: TICKETS-TC-0006: A denied request changes no Field.

  Rule: Labels and options

    @feature/ticket-fields @TICKET-FIELD-FR-0007 @unit @medium @automated
    Scenario: TICKETS-TC-0007: English is required, a blank translation is none, and an unsupported language is refused.

    @feature/ticket-fields @TICKET-FIELD-FR-0007 @integration @medium @automated
    Scenario: TICKETS-TC-0008: Changing one language keeps the others.

    @feature/ticket-fields @TICKET-FIELD-AC-0002 @unit @high @automated
    Scenario: TICKETS-TC-0009: A published version keeps its labels when the registry changes.

    @feature/ticket-fields @TICKET-FIELD-AC-0003 @unit @high @automated
    Scenario: TICKETS-TC-0010: A published option key stays reserved until the manager says that it is the same option.

    @feature/ticket-fields @TICKET-FIELD-FR-0008 @integration @medium @automated
    Scenario: TICKETS-TC-0011: Two versions that publish the same key at once do not both succeed.

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @high @automated
    Scenario Outline: TICKETS-TC-0104: Every way of writing a Field or option label stores and returns the normalized text.
      Given an authorized manager
      When they <write> with a label of separately typed accents and repeated spaces in English, Vietnamese and Japanese
      Then every response and later read shows the composed labels with single spaces

      Examples:
        | write                                                 |
        | register a Field                                      |
        | register an ENUM Field                                |
        | create a Type whose ENUM option has that label        |
        | change a Field label                                  |
        | replace a Field label in a new Template version       |

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @high @automated
    Scenario Outline: TICKETS-TC-0105: A label that shows nothing or holds a hidden character is refused in every language, and nothing changes.
      Given an authorized manager and a Field with labels in every language
      When they <write> and one text is <label>
      Then the request is refused as invalid input
      And no Field, option, Template version or label changes

      Examples:
        | write                                           | label                                  |
        | register a Field                                | an English label of U+2800             |
        | create a Type with an ENUM option               | a Japanese option label of U+3164      |
        | change a Field label                            | a Vietnamese text of only U+200B       |
        | change a Field label                            | an English label holding U+202E        |
        | replace a Field label in a new Template version | an English label holding U+202E        |

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @GENERAL-FR-0001 @unit @medium @automated
    Scenario Outline: TICKETS-TC-0106: A label is measured after normalization: 200 characters fit, 201 and entries over 4,000 code units are refused, and a translation of only spaces is none.
      When a label is saved with <entered>
      Then it is <result>

      Examples:
        | entered                                             | result         |
        | 200 joined emoji with spaces around them            | accepted       |
        | 201 characters that lose one of two spaces in a row | accepted       |
        | 201 characters after normalization                  | refused        |
        | a short word and spaces, 4,001 code units in all    | refused        |
        | only no-break spaces and tabs as a translation      | no translation |
        | a null translation                                  | no translation |

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @unit @low @automated
    Scenario: TICKETS-TC-0101: The Field forms refuse a label entry of more than 4,000 code units, also when it would be short after normalization.

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @GENERAL-FR-0001 @unit @low @automated
    Scenario: TICKETS-TC-0102: The Field forms accept a label of 200 characters followed by the next-line character U+0085.

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0107: Changing one language succeeds although another language holds a label saved before these rules, and that label stays.
      Given a Field stored earlier with a Japanese label that holds U+200B
      When an authorized manager changes only the English label
      Then the change succeeds and the Japanese label is unchanged
      And the Field can still be read

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:fine @medium @automated
    Scenario: TICKETS-TC-0108: The Field and Template editors keep a refused label with its reason, and show a saved label normalized without a reload.
      Given the Field create form, the Field label editor and the Template editor
      When a label holding U+200B is saved
      Then the typed texts stay and a reason is shown for the refusal
      When the hidden character is removed and a label with double spaces is saved
      Then the Field label editor shows the label with single spaces

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @medium @automated
    Scenario: TICKETS-TC-0109: An option label replaced in a new Template version is stored normalized, and a hidden character in it is refused without publishing.
      Given a Ticket Type whose ENUM option "one" is published
      When an authorized manager publishes a new Template version with double spaces in the label of "one"
      Then the new version shows the label with single spaces
      When they publish another version with U+200B in that label
      Then it is refused as invalid input and no version is added

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:fine @medium @automated
    Scenario: TICKETS-TC-0103: The Field and Template editors accept a label that has 200 characters once it is normalized, though the typed text is longer.
      Given a label of 200 characters typed with a double space and a space at the end
      When an authorized manager saves it
      Then it is accepted and shown with its 200 characters

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:fine @low @automated
    Scenario: TICKETS-TC-0099: After a new version is activated, the Template editor shows its labels as stored, without a reload.
      Given a Field label typed with a double space in the Template editor
      When an authorized manager activates the version
      Then the editor shows the label with single spaces without a reload

    @feature/ticket-fields @feature/tickets @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @medium @automated
    Scenario: TICKETS-TC-0100: Tickets of a Field whose stored label holds a hidden character can still be read.
      Given a Ticket whose Field and Template labels were stored earlier with U+200B
      When an authorized member reads the Ticket
      Then it is returned with those labels unchanged

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:touch @medium @automated
    Scenario: TICKET-FIELDS-TC-0001: On a narrow screen, a label that the Template editor refuses still marks its Field with the reason after the sheet is closed, and opening the Field again shows the typed label.

  Rule: Values

    @feature/ticket-fields @TICKET-FIELD-BR-0002 @unit @high @automated
    Scenario: TICKETS-TC-0012: Length, number, date and date-time limits include both ends.

    @feature/ticket-fields @feature/general @GENERAL-AC-0001 @unit @high @automated
    Scenario: TICKETS-TC-0013: [#560] An emoji counts as one character, on the server and in the form.

    @feature/ticket-fields @feature/tickets @feature/audit @TICKET-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0014: [#653] Long, varied text is saved in full, with its history, and found by search.

    @feature/ticket-fields @none @integration @high @automated
    Scenario: TICKETS-TC-0015: [#653] The largest value of every column fits into every index.

    @feature/ticket-fields @feature/tickets @TICKET-AC-0003 @unit @high @automated
    Scenario: TICKETS-TC-0016: Zero, No and empty text are values, and a missing value stays missing.

    @feature/ticket-fields @TICKET-FIELD-FR-0009 @integration @medium @automated
    Scenario: TICKETS-TC-0017: Several options are stored once each, in the order of the version.

    @feature/ticket-fields @feature/tickets @TICKET-FIELD-BR-0002 @unit @high
    Scenario: TICKETS-TC-0018: A number entered in a Ticket or as a limit with more digits than the browser can hold is refused, and any other is saved unchanged.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-BR-0002 @unit @high
    Scenario: TICKETS-TC-0019: A new Template version never rounds a longer number limit that was set through the API.

    @feature/ticket-fields @feature/tickets @TICKET-FIELD-BR-0002 @TICKET-UI-0002 @browser:fine @medium
    Scenario: TICKETS-TC-0020: The Ticket form says why it refuses a long number and keeps the input.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-BR-0002 @TICKET-FIELD-UI-0001 @browser:fine @medium
    Scenario: TICKETS-TC-0021: The Template editor says that a number limit has too many digits.

    @feature/ticket-fields @feature/tickets @feature/general @GENERAL-FR-0002 @TICKET-UI-0002 @browser:fine @medium
    Scenario: TICKETS-TC-0022: A refused Ticket value is explained in the interface language.

  Rule: Reserved Field keys

    @feature/ticket-fields @feature/tickets @feature/search @TICKET-FIELD-FR-0004 @unit @medium @automated
    Scenario: TICKETS-TC-0098: Common Ticket attributes and expression words cannot be registered as custom Field keys.
      Given a custom Field key is a common Ticket attribute or expression word
      When the Field is registered
      Then registration is rejected
