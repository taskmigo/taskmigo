Feature: General requirements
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

  Rule: Every screen

    @feature/general @none @browser:fine @medium
    Scenario: GENERAL-TC-0055: Opening and leaving any screen in development logs no console error or warning.

    @feature/general @none @e2e @medium
    Scenario: GENERAL-TC-0056: The main journey works in the oldest supported browsers with the production build.

    @feature/general @none @browser:fine @medium
    Scenario: GENERAL-TC-0057: The main screens pass the automated accessibility check as whole pages, in both themes.

  Rule: Component test runs

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0091: [#781] A component test run that is killed while it hangs has already logged which test files started and did not finish.
      Given a test run in CI in which the same two test files run in two test projects
      And in one of the projects one file blocks its thread for good, so that no test time limit can end it
      And every other file finishes
      When the run is killed without a chance to write anything more
      Then the log names the blocked file, with its project, as started and not finished
      And the log shows every other file and project that ran as finished

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0092: [#781] A test file that hangs while it loads, before any of its tests begins, is named as started and not finished.

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0093: A test file that fails, fails to load or has only skipped tests is logged as finished, not as still running.

    @feature/tooling @none @unit @medium
    Scenario: GENERAL-TC-0094: [#781] A client test run in CI logs which test files have not finished.

  Rule: Test Case Traceability: Fingerprint

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0058: A change to what a case specifies changes its fingerprint.
      Given a case with a title, steps, an Examples table and a layer
      When only <part> changes
      Then the fingerprint of the case differs from the earlier one
      And the fingerprint of every other case stays the same
      Examples:
        | part                      |
        | one word of the title     |
        | the text of one step      |
        | the keyword of one step   |
        | the order of two steps    |
        | a Data Table value        |
        | an Examples value         |
        | an Examples column name   |
        | an added Examples row     |
        | the layer                 |

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0059: A change that leaves the specification of a case as it was keeps its fingerprint.
      Given a case with a title, steps, an Examples table and a layer
      When only <part> changes
      Then the fingerprint of the case stays the same
      Examples:
        | part                                |
        | the `@automated` tag                |
        | the risk                            |
        | the requirement tags                |
        | the catalogue file and rule         |
        | the order of the tags               |
        | the indentation of the steps        |
        | the padding of the table columns    |
        | blank lines between the steps       |
        | the line endings, from LF to CRLF   |

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0060: Whitespace, letter case and symbols inside a literal value count towards the fingerprint.
      Given a step that contains the quoted value <before>
      When the value becomes <after>
      Then the fingerprint of the case changes
      Examples:
        | before      | after       |
        | "a b"       | "a  b"      |
        | "a"         | " a"        |
        | "a"         | "a "        |
        | "Open"      | "open"      |
        | "a_b_c"     | "abc"       |
        | "2 * 3 * 4" | "2 3 4"     |
        | "#1"        | "1"         |

    @feature/tooling @none @unit @low
    Scenario: GENERAL-TC-0079: Adding or removing a backslash in a table cell changes the fingerprint, also before a character that is not a Gherkin escape.
      Given a case with an Examples cell that contains "\d+"
      When the cell becomes "d+"
      Then the fingerprint of the case changes

    @feature/tooling @none @unit @medium @automated
    Scenario Outline: GENERAL-TC-0061: Two cases whose text is the same but divided differently have different fingerprints.
      Given two cases that differ only in <division>
      When their fingerprints are calculated
      Then the fingerprints differ
      Examples:
        | division                                                  |
        | whether a word ends one step or starts the next one       |
        | whether a word ends one table cell or starts the next one |
        | one cell with an escaped pipe or two cells                |
        | an empty first cell or an empty last cell                 |

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0062: The command line prints the fingerprint that a current reference to the case must contain.
      Given an active case EXAMPLE-TC-0001
      When its fingerprint is requested with "--fingerprint EXAMPLE-TC-0001" twice, from different working directories
      Then both runs print the same 8 characters from A-Z, a-z, 0-9, "-" and "_"
      And a test at the layer of the case that declares EXAMPLE-TC-0001 with the printed value is current

    @feature/tooling @none @unit @medium @automated
    Scenario Outline: GENERAL-TC-0063: The command line gives an error and no fingerprint for an ID that has no active case.
      When the fingerprint of <id> is requested
      Then the command fails and names the problem
      And it prints no fingerprint
      Examples:
        | id                  |
        | an unknown ID       |
        | a retired ID        |
        | a malformed ID      |
        | no ID               |

  Rule: Test Case Traceability: Result of each case and reference

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0064: The `@automated` tag and the references of a case decide its result.
      Given complete discovery and a case <tag>
      When discovery contains <reference> for it at its layer
      Then the result is <result>
      Examples:
        | tag                  | reference                                 | result                         |
        | without `@automated` | no reference                              | not implemented, with no error |
        | tagged `@automated`  | no reference                              | missing                        |
        | tagged `@automated`  | a matching fingerprint                    | current, with no error         |
        | tagged `@automated`  | a different fingerprint                   | outdated                       |
        | tagged `@automated`  | a fingerprint that differs in letter case | outdated                       |
        | without `@automated` | a matching fingerprint                    | catalogue outdated             |

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0065: A current implementation does not hide an outdated one of the same case, in either order of discovery.
      Given a case tagged `@automated` that two tests reference, one with the matching fingerprint and one with an older fingerprint
      When traceability is checked with the tests in one order and then in the other
      Then both checks report the older reference as outdated and name its test
      And neither check reports the other reference as outdated or the case as missing

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0066: Every reference that one test declares is judged on its own.
      Given one test that declares a current reference to EXAMPLE-TC-0001, an outdated one to EXAMPLE-TC-0002 and a malformed one
      When traceability is checked
      Then EXAMPLE-TC-0001 is current
      And EXAMPLE-TC-0002 is outdated
      And the malformed reference is invalid metadata

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0067: A case with several problems gets a diagnostic for each of them.
      Given a unit case without `@automated` that an integration test references with an older fingerprint
      When traceability is checked
      Then the result contains catalogue outdated, outdated and layer mismatch for that case

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0068: A reference from a test at another layer than its case is a layer mismatch, also when the fingerprint matches.

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0069: A reference to an unknown ID and a reference to a retired ID each get their own diagnostic, which names the test and the ID.

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0070: A reference with a missing or malformed part is invalid metadata and not an implementation.
      Given a case EXAMPLE-TC-0001 without `@automated`
      When complete discovery contains only a reference with <defect>
      Then the reference is reported as invalid metadata with the name of its test
      And EXAMPLE-TC-0001 is not implemented
      Examples:
        | defect                             |
        | no fingerprint                     |
        | an empty fingerprint               |
        | 7 characters                       |
        | 9 characters                       |
        | a plus sign or slash               |
        | a space around the fingerprint     |
        | an additional third part           |
        | a lowercase ID                     |
        | an empty value                     |

  Rule: Test Case Traceability: Evidence

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0071: Stale or incomplete discovery is insufficient evidence and never makes a case tagged `@automated` missing.
      Given a case tagged `@automated` that no discovered test references
      When the discovery evidence is <evidence>
      Then the result is insufficient evidence, which names what is absent or stale
      And the case is reported neither as missing nor as current
      Examples:
        | evidence                                 |
        | absent for one runner                    |
        | readable, but its runner reported a failure |
        | cut off before its end                   |
        | not readable                             |
        | from another revision                    |
        | incomplete after a file failed to load   |
        | empty after an interrupted discovery     |

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0072: Problems of the references that incomplete discovery did find are still reported.
      Given discovery that is absent for one runner
      And another runner's discovery with an outdated reference and an unknown ID
      When traceability is checked
      Then it reports insufficient evidence, the outdated reference and the unknown ID
      And it reports no case as missing

    @feature/tooling @none @integration @high
    Scenario: GENERAL-TC-0077: A server test tag that JUnit rejects makes discovery fail, and is not lost silently.
      Given a server test with the tag "testcase: EXAMPLE-TC-0001:abcdefgh", which has a space after the first colon
      When the references of the server tests are discovered
      Then the evidence is insufficient and names the tag or its test

    @feature/tooling @none @integration @high
    Scenario: GENERAL-TC-0078: A server test class that cannot be loaded makes discovery incomplete, and its cases are not reported as missing.

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0073: The outcome of a test does not change the traceability result of its case.
      Given a case tagged `@automated` whose only test declares a current reference
      When discovery is complete and the test <outcome>
      Then the case is current
      And traceability reports no error
      Examples:
        | outcome                   |
        | passes                    |
        | fails                     |
        | is skipped                |
        | passes after a retry      |
        | is discovered but not run |

    @feature/tooling @none @unit @high
    Scenario Outline: GENERAL-TC-0074: Each runner's own discovery supplies exactly the references that its tests declare.
      Given a <runner> fixture suite with a test that declares two references, a parameterized test with one, a skipped test with one and a test with none
      And the fixture source has another reference in a comment and in a string
      When <runner> discovers the suite and its real output is read
      Then the result has the four declared references with their tests and layers
      And it has neither the reference in the comment nor the one in the string
      Examples:
        | runner     |
        | JUnit      |
        | Vitest     |
        | Playwright |

  Rule: Test Case Traceability: Who changes what

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0075: Checking traceability and printing a fingerprint change no file, also when a reference or the catalogue is outdated.

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0076: A retired Test Case ID cannot be changed, removed or used again in a later revision.

  Rule: Test Case Traceability: Test Case IDs

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0080: [#759] A case with the prefix of its own catalogue file is accepted and can be referenced, also when the file name has a hyphen or the number has passed 9999.

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0081: [#759] A new case with the prefix of another catalogue file or an ID of the old form is rejected, and a case that moves to another file keeps its ID.

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0082: [#759] The retirement registry leads from each ID of the old form to its one new ID, and an old ID cannot be referenced or used again.

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0083: [#759] A retirement recorded before the new ID form, with a replacement of the old form, is still accepted unchanged.

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0095: An example ID in the guide of the catalogue is not a case, so changing or removing the example needs no retirement.

    @feature/tooling @none @unit @high @automated
    Scenario: GENERAL-TC-0096: A case that is removed without being retired is reported, also when the earlier revision kept it in a Markdown file.

    @feature/tooling @none @unit @high @automated
    Scenario Outline: GENERAL-TC-0097: Text of a catalogue file that the fingerprint would leave out is reported and not ignored.
      Given a catalogue file with a valid case
      When the file also holds <text>
      Then the check fails and names the file and the line
      Examples:
        | text                                                  |
        | a comment                                             |
        | a description under a case or a Rule                  |
        | a doc string                                          |
        | a Background                                          |
        | a tag on the Feature, a Rule or an Examples table     |
        | a step that starts with *                             |
        | text after the last cell separator of a table row     |

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0098: A case with a misspelled Scenario keyword above the first Rule is reported and not read as the description of the file.

    @feature/tooling @none @unit @medium @automated
    Scenario: GENERAL-TC-0099: A Markdown file of cases that is left in the catalogue directory is reported.
