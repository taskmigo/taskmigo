Feature: Test runs and Test Case Traceability
  Requirements: docs/product/general.md.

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
