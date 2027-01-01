Feature: Text, names and theme
  Requirements: docs/product/general.md.

  Rule: Text

    @feature/general @GENERAL-FR-0001 @unit @high @automated
    Scenario: GENERAL-TC-0001: [#560] Client and server count characters by the same Unicode test file.

    @feature/general @GENERAL-AC-0001 @unit @high @automated
    Scenario: GENERAL-TC-0002: [#560] Ten emoji fit a limit of ten, and eleven do not.

  Rule: Names that people read

    @feature/general @GENERAL-FR-0006 @unit @high @automated
    Scenario Outline: GENERAL-TC-0085: A name made only of invisible, blank or combining characters is refused, also when they are mixed.
      When a name that people read is checked as <name>
      Then the name is refused

      Examples:
        | name                                                     |
        | the Hangul fillers U+115F, U+1160, U+3164 and U+FFA0     |
        | blank Braille U+2800, spaces and U+200B mixed            |
        | the Khmer inherent vowels U+17B4 and U+17B5              |
        | the Khitan filler U+16FE4                                |
        | the musical null notehead U+1D159                        |
        | invisible operators U+2063 and U+2064 with U+FEFF        |
        | a space followed by a combining mark                     |
        | U+2800 followed by a combining mark                      |
        | combining grapheme joiner U+034F and variation selectors |
        | the supplementary variation selector U+E0100             |
        | a virama, U+200D and U+200C without a letter             |
        | an enclosing circle U+20DD alone                         |
        | interlinear annotation controls U+FFF9 to U+FFFB         |

    @feature/general @GENERAL-FR-0006 @unit @high @automated
    Scenario Outline: GENERAL-TC-0086: An invisible or filler character inside a visible name is refused.
      When a name that people read is checked as <name>
      Then the name is refused

      Examples:
        | name                                                                        |
        | Ad, a right-to-left override U+202E, min                                    |
        | a word with a left-to-right isolate U+2066 or the Arabic letter mark U+061C |
        | a word joiner U+2060 inside a word                                          |
        | a variation selector where Unicode defines no sequence, as after d or 1     |
        | U+180F after a Mongolian digit                                              |
        | an ideographic variation selector after a Tangut ideograph                  |
        | a byte order mark U+FEFF before the first letter                            |
        | a Japanese word with U+3164 or U+FFA0 inside                                |
        | a Khmer word with a zero-width space                                        |
        | a Latin word with U+034F before a letter                                    |
        | two Latin letters with U+180E between them                                  |
        | a Latin letter followed by a tag character                                  |
        | a black flag with tag characters that spell no listed flag                  |
        | an emoji followed by U+200D at the end                                      |
        | a Devanagari virama followed by two U+200D                                  |
        | two Arabic letters that do not join with U+200C between them                |
        | a Latin letter followed by a Mongolian variation selector                   |
        | a noncharacter U+FFFF after a letter                                        |
        | the line separator U+2028 between two words                                 |
        | the next-line control U+0085 or delete U+007F between letters               |

    @feature/general @GENERAL-FR-0006 @unit @high @automated
    Scenario Outline: GENERAL-TC-0087: Invisible characters that change what is written are accepted and stay in the name.
      When a name that people read is checked as <name>
      Then the name is accepted and keeps every code point

      Examples:
        | name                                                        |
        | a Bengali word with U+200D directly before a virama         |
        | a Sinhala conjunct with virama, U+200D and a consonant      |
        | a Kannada word with U+200C after a virama                   |
        | the Persian abbreviation heh, U+200D, full stop             |
        | U+200D directly before a joining Arabic letter              |
        | an Urdu word with U+200C between letters that join           |
        | a Mongolian word with U+180E before its final vowel         |
        | a Mongolian letter followed by a free variation selector    |
        | a letter, U+034F and a combining mark                       |
        | two Egyptian hieroglyphs with a format control between them |
        | a standardized variation sequence after a visible symbol    |
        | a kanji with the variation selector U+E0100                 |
        | Khmer words with U+200C or U+200D before a consonant shifter |

    @feature/general @GENERAL-FR-0006 @unit @medium @automated
    Scenario: GENERAL-TC-0084: A name with U+180F after a Mongolian letter is accepted and keeps the selector.

    @feature/general @GENERAL-FR-0006 @unit @medium @automated
    Scenario Outline: GENERAL-TC-0088: A name is normalized in one fixed way, also for tabs, edge characters and unusual spaces.
      When a name that people read is normalized from <entered>
      Then the result is <stored>

      Examples:
        | entered                                   | stored                 |
        | A, one tab, B                             | A B                    |
        | A, a tab, two ideographic spaces, B       | A B                    |
        | a tab, A, a tab                           | A                      |
        | A between line breaks and no-break spaces | A                      |
        | Hangul typed as separate jamo             | the composed syllables |
        | the angstrom sign U+212B                  | the letter Å           |
        | a normalized name entered again           | the same               |

    @feature/general @GENERAL-FR-0006 @unit @high @automated
    Scenario Outline: GENERAL-TC-0089: Real words of many languages are accepted unchanged.
      When a name that people read is checked as <name>
      Then the name is accepted and keeps every code point

      Examples:
        | name                                            |
        | Arabic with shadda and vowel marks              |
        | Hebrew with points                              |
        | Tibetan with stacked letters                    |
        | Myanmar with medials and asat                   |
        | Khmer with coeng                                |
        | Tamil, Telugu and Malayalam words               |
        | Amharic in Ethiopic script                      |
        | Thai and Lao with vowel and tone marks          |
        | an N’Ko and an Adlam word written right to left |
        | Arabic, Latin and digits mixed in one name      |

    @feature/general @GENERAL-FR-0006 @unit @low @automated
    Scenario: GENERAL-TC-0090: A number sign drawn around digits, such as U+06DD, is refused as a name on its own and accepted before digits.

  Rule: Theme color

    @feature/general @GENERAL-FR-0003 @unit @medium @automated
    Scenario: GENERAL-TC-0011: The account stores each offered color, and refuses others.

    @feature/general @GENERAL-AC-0005 @browser:fine @medium
    Scenario: GENERAL-TC-0012: A chosen color stays with a slow first read and after the connection restarts.

    @feature/general @GENERAL-AC-0005 @browser:fine @medium
    Scenario: GENERAL-TC-0013: The color of the account applies on a device that shows another one.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0014: The chosen color changes the whole page, not only the choice in the menu, and a refused one changes it back.

    @feature/general @GENERAL-AC-0005 @browser:fine @low
    Scenario: GENERAL-TC-0015: A color chosen in one tab stays when another tab that is still open restarts its connection.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0016: A color that could not be saved is explained in the open menu and not shown as chosen.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0017: A color that is refused after the menu closed is not shown as chosen.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0018: A color that is refused after the menu closed is explained when the menu opens again.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0019: A color that is chosen without a connection is refused at once.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0020: When the account stored a color but the answer was lost, the color of the account shows.

    @feature/general @GENERAL-FR-0003 @browser:fine @low
    Scenario: GENERAL-TC-0021: When the answer to a stored color is lost while the first read of the account is still running, the color of the account shows.

    @feature/general @GENERAL-FR-0003 @browser:fine @medium
    Scenario: GENERAL-TC-0022: After a refusal the color of the account shows, also when the browser showed another color before.

    @feature/general @GENERAL-FR-0003 @browser:fine @low
    Scenario: GENERAL-TC-0023: When a second color is chosen before the first is refused, and both are refused, the color of the account shows.

    @feature/general @GENERAL-FR-0003 @browser:fine @low
    Scenario: GENERAL-TC-0024: When two choices overlap, the last one stays, whichever answer comes first.

    @feature/general @GENERAL-FR-0003 @browser:fine @low
    Scenario: GENERAL-TC-0025: A choice does not flash back while it is being saved.

    @feature/general @GENERAL-FR-0003 @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: GENERAL-TC-0026: Choosing a color with the keyboard keeps the focus on it, also while a slow answer is awaited.

  Rule: Every screen

    @feature/general @none @browser:fine @medium
    Scenario: GENERAL-TC-0055: Opening and leaving any screen in development logs no console error or warning.

    @feature/general @none @e2e @medium
    Scenario: GENERAL-TC-0056: The main journey works in the oldest supported browsers with the production build.

    @feature/general @none @browser:fine @medium
    Scenario: GENERAL-TC-0057: The main screens pass the automated accessibility check as whole pages, in both themes.

    @feature/ui-kit @none @browser:touch @medium
    Scenario Outline: GENERAL-TC-0101: With a coarse pointer, each shared control answers to a tap anywhere within at least 44 x 44 pixels, and only once.
      Given a viewport 390 pixels wide with touch and a shared <control>
      When a person taps near an edge of its 44 x 44 pixels
      Then <result> happens exactly once
      And nothing beside the control reacts

      Examples:
        | control                             | result                         |
        | Button of each size                 | its action                     |
        | icon-only Button of each size       | its action                     |
        | text input and search input         | focus of the input             |
        | checkbox without a visible label    | its change                     |
        | switch                              | its change                     |
        | select and each of its options      | opening and choosing           |
        | search select and each of its options | opening and choosing         |
        | remove button of a chosen option    | the removal of that one option |
        | tab and toggle item                 | its selection                  |
        | Previous and Next of a list         | one page change                |
        | rows per page of a list             | opening its sizes              |
        | close button of a dialog and sheet  | closing                        |

    @feature/ui-kit @none @browser:touch @medium @automated
    Scenario: GENERAL-TC-0102: With touch, closing a dialog, sheet, confirmation or popover gives the focus back to the control that was tapped to open it, also in browsers where a tap does not focus a button.
