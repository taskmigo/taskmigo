Feature: Workspace, authentication and installation
  Requirements: docs/product/workspace.md.

  Rule: Sign in

    @feature/authentication @smoke @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0001: Valid credentials sign in and lead to the page that was asked for.

    @feature/authentication @AUTHENTICATION-UI-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0002: A failed sign-in says nothing about the account and can be repeated.

    @feature/authentication @AUTHENTICATION-AC-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0003: Retained and erased Users cannot sign in.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0004: A return address on another site is ignored.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0362: [#863] However a return address is written, sign-in never leads away from the application.
      Given any text as the return address
      When it is read at the start of sign-in, and what was kept is read again at the end
      Then the kept address and the page that sign-in leads to are both on the application origin
      And neither can be read as the address of another site
      And reading the return address raises no error

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0363: [#863] A return address that hides another site behind dot segments does not lead there.
      Given the application is at "https://app.example.test"
      When a person completes sign-in with the return address "<address>"
      Then they are on a page of "https://app.example.test"
      And the address remembered for the sign-in does not start with two slashes

      Examples:
        | address                                   |
        | /.//evil.example/path                     |
        | /%2e%2e//evil.example                     |
        | /.//app.example.test/.//evil.example      |
        | /.\\\\app.example.test/.\\\\evil.example      |

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0364: [#863] A return address that names no page does not make sign-in fail.
      Given the application is at "https://app.example.test"
      When a person completes sign-in with the return address "<address>"
      Then they are signed in on a page of "https://app.example.test"

      Examples:
        | address                      |
        | /.//                         |
        | /.//[                        |
        | /.//app.example.test/.//     |

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0365: A page of the application with two slashes after its start is returned to as asked.
      When a person completes sign-in with the return address "<address>"
      Then they are on "<address>" of the application

      Examples:
        | address                              |
        | /overview?from=//evil.example        |
        | /overview#//evil.example             |
        | /org/acme//tickets                   |

    @feature/authentication @smoke @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0005: Without a session, no workspace HTML is sent, also without JavaScript.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0102: An expired or revoked login gets a redirect to sign-in and no workspace HTML.

    @feature/authentication @AUTHENTICATION-FR-0001 @integration @medium
    Scenario: WORKSPACE-TC-0006: A new installation's admin account cannot sign in until a System Operator sets its password.

  Rule: Stay signed in

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0007: [#594] Many requests at the moment of renewal cause one renewal, on any server.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0008: [#563] A login that can no longer be renewed answers 401, also when the error comes from another module copy.

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0009: A provider or Redis that is away for a short time does not end the login.

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0010: A restart or a lost server fails no request and signs nobody out.

    @feature/authentication @AUTHENTICATION-FR-0003 @integration @high
    Scenario: WORKSPACE-TC-0011: A session without activity ends after 30 minutes, and activity extends it.

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @medium
    Scenario: WORKSPACE-TC-0012: An open page that nobody uses leads to sign-in once the login has ended, and back to the same page.

  Rule: Sign out and revoke

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0013: Sign-out in one tab ends the login in every tab.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0101: Sign-out while the login is being renewed is final: the late answer does not bring the login back.

    @feature/authentication @AUTHENTICATION-AC-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0014: Deleting a User ends their sessions on every server.

    @feature/authentication @smoke @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0015: A request from another site cannot change anything.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0016: The next User of the browser sees none of the earlier User's data.

  Rule: Change a temporary password

    @feature/authentication @AUTHENTICATION-AC-0009 @integration @high @automated
    Scenario: WORKSPACE-TC-0017: The form opens only after the temporary password, and a later reset by a manager ends it.

    @feature/authentication @AUTHENTICATION-FR-0006 @unit @medium @automated
    Scenario: WORKSPACE-TC-0018: A short, blank or oversized password is refused.

    @feature/authentication @AUTHENTICATION-UI-0002 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0019: The browser asks before an entered new password is lost.

    @feature/authentication @AUTHENTICATION-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0020: A refused change clears the fields and names no cause that reveals the account.

    @feature/authentication @AUTHENTICATION-AC-0009 @e2e @high @automated
    Scenario: WORKSPACE-TC-0021: A mismatch keeps the requirement.

  Rule: Installation

    @feature/installation @feature/tickets @INSTALLATION-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0022: The first installation creates one example Ticket, also when two run at once.

    @feature/installation @feature/ticket-types @feature/ticket-fields @feature/tickets @INSTALLATION-AC-0001 @integration @medium @automated
    Scenario: WORKSPACE-TC-0023: Without the example, Field and Type exist and no Ticket is added later.

    @feature/installation @INSTALLATION-AC-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0024: Running again restores managed data and leaves the rest.

    @feature/installation @INSTALLATION-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0025: A failed installation or upgrade leaves nothing behind.

    @feature/installation @INSTALLATION-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0026: An older version refuses to run on newer data.

    @feature/installation @feature/organizations @INSTALLATION-FR-0007 @INSTALLATION-AC-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0027: A fresh or supported existing installation has one deterministic default Organization and no Project, and repeat or concurrent migration does not duplicate it or change existing work.

    @feature/installation @feature/access @feature/organizations @INSTALLATION-FR-0007 @AUTHORIZATION-AC-0024 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0098: After a new installation the default Organization has the managed Role Organization Administrator, and only the admin account has it, also after two more migrations at once.

    @feature/installation @feature/access @feature/organizations @AUTHORIZATION-AC-0024 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0099: When a manager added a Role to the default Organization and removed the grant of the admin account, another migration leaves both as they are.

    @feature/installation @feature/people @INSTALLATION-AC-0002 @integration @high
    Scenario: WORKSPACE-TC-0103: Every installed User belongs to Global, also one whose declaration does not name it, and a repeated migration keeps the membership and records no change.

  Rule: Organization and Project

    @feature/organizations @WORKSPACE-BR-0001 @unit @medium @automated
    Scenario: WORKSPACE-TC-0028: Organization and Project keys have one canonical lowercase form.

    @feature/organizations @WORKSPACE-BR-0001 @unit @medium @automated
    Scenario: WORKSPACE-TC-0029: Organization and Project keys accept only 1 to 100 ASCII letters or digits separated by single hyphens.

    @feature/organizations @WORKSPACE-BR-0001 @WORKSPACE-AC-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0030: Organization keys are unique in the Instance; a Project requires an existing first owner, and its key cannot repeat among the Projects of one Organization but can in an unrelated one.

    @feature/organizations @WORKSPACE-FR-0002 @unit @medium @automated
    Scenario: WORKSPACE-TC-0031: Archiving and restoring a Project preserve its identity and creation time while changing its active state.

    @feature/organizations @feature/installation @INSTALLATION-FR-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0032: Organization work remains available when it has no Projects.

    @feature/organizations @WORKSPACE-FR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0033: A user authorized to manage Projects can create more than one Project within an Organization.

    @feature/organizations @feature/tickets @WORKSPACE-BR-0002 @integration @high
    Scenario: WORKSPACE-TC-0034: Each Project has separate Tickets, memberships, ACLs and configuration from its Organization and sibling Projects.

    @feature/organizations @WORKSPACE-BR-0002 @WORKSPACE-AC-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0035: Access to an Organization or Project does not grant access to its parent, child or sibling scopes.

    @feature/organizations @WORKSPACE-AC-0003 @integration @high
    Scenario: WORKSPACE-TC-0036: A user cannot read or change another scope's resources by ID or API, or infer them from lists, searches or totals.

    @feature/organizations @WORKSPACE-BR-0002 @integration @high
    Scenario: WORKSPACE-TC-0037: An unauthorized cross-scope resource association is refused and leaves both scopes unchanged.

    @feature/organizations @WORKSPACE-FR-0001 @WORKSPACE-AC-0004 @integration @high
    Scenario: WORKSPACE-TC-0038: A missing, unknown, unauthorized or parent-mismatched scope never falls back to the default Organization or a sibling scope.

    @feature/organizations @WORKSPACE-FR-0001 @integration @high
    Scenario: WORKSPACE-TC-0039: Revoking access to a selected scope stops later reads and changes from an already open page.

    @feature/organizations @feature/people @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0100: A new Project starts active, gives Project-administrator access to the people named as its first administrators and not to an unnamed creator, and receives no other automatic memberships, grants or Organization resources.

    @feature/organizations @WORKSPACE-BR-0002 @WORKSPACE-FR-0002 @WORKSPACE-AC-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0040: An Organization administrator can create, archive, restore and provision initial Project administrators, but that authority alone does not grant access to Project work.

    @feature/organizations @WORKSPACE-FR-0001 @WORKSPACE-AC-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0041: An existing unscoped workspace operation continues to use the default Organization.

    @feature/organizations @WORKSPACE-FR-0001 @browser:fine @high
    Scenario: WORKSPACE-TC-0042: A direct link or in-workspace navigation stays in the selected Organization or Project and does not show data from another or previously selected scope.

    @feature/organizations @feature/audit @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0043: Authorized Organization administrators see an archived Project's state; Users with read permission can read its retained resources and history, while mutations are refused.

    @feature/organizations @feature/audit @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0044: An Organization administrator can restore an archived Project, after which its retained resources, access and history remain available.

  Rule: Organization hierarchy

    @feature/organizations @WORKSPACE-FR-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0104: An Organization can be created as a root or under a parent, renamed, moved and detached, and its key and identity never change.

    @feature/organizations @WORKSPACE-BR-0003 @WORKSPACE-AC-0006 @integration @high @automated
    Scenario: WORKSPACE-TC-0105: A move below the Organization itself or any of its descendants is refused, and every Organization keeps its parent.

    @feature/organizations @WORKSPACE-BR-0003 @WORKSPACE-FR-0003 @WORKSPACE-AC-0006 @integration @high @automated
    Scenario: WORKSPACE-TC-0106: A new Organization is accepted on level five, and level six is refused for a new Organization and for a move.

    @feature/organizations @WORKSPACE-BR-0003 @WORKSPACE-FR-0003 @WORKSPACE-AC-0006 @unit @high @automated
    Scenario: WORKSPACE-TC-0179: A move counts every level that the Organization takes along, archived Organizations included, and is refused when the deepest would be on level six.

    @feature/organizations @WORKSPACE-BR-0003 @WORKSPACE-FR-0003 @WORKSPACE-FR-0004 @WORKSPACE-AC-0006 @integration @high @automated
    Scenario: WORKSPACE-TC-0107: Two changes at the same moment, on any servers, never leave a cycle, a sixth level or an active Organization under an archived one, whether they move, create, archive or restore.

    @feature/organizations @WORKSPACE-FR-0003 @integration @medium @automated
    Scenario: WORKSPACE-TC-0108: An unknown or archived parent is refused for a new Organization and for a move, and nothing changes.

    @feature/organizations @feature/tickets @feature/audit @WORKSPACE-FR-0003 @WORKSPACE-AC-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0109: After a move to another root and a detach, everything below the Organization and all Tickets, discussions and history are the same as before.

    @feature/organizations @WORKSPACE-BR-0001 @integration @medium @automated
    Scenario: WORKSPACE-TC-0110: The key of an archived Organization cannot be used again, and of two requests that create one key at once one succeeds and the other is told that the key exists.

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0001 @unit @medium @automated
    Scenario: WORKSPACE-TC-0111: Spaces, tabs and line breaks around a name are removed, and the name is refused when nothing is left or when it has 201 characters after normalization.

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0001 @unit @low @automated
    Scenario: WORKSPACE-TC-0186: [#721] An Organization name of only non-breaking spaces, or with U+0000, is refused on create and on rename.

    @feature/organizations @WORKSPACE-FR-0003 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0191: A name that would appear empty is refused on create and on rename.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the name is refused

      Examples:
        | name                                                       |
        | one zero-width space U+200B                                |
        | a joiner U+200D and a non-joiner U+200C only               |
        | a word joiner U+2060, a soft hyphen U+00AD and U+200F only |
        | one control character U+0001                               |
        | one variation selector U+FE0F                              |
        | tag characters only, from the supplementary planes         |
        | one Hangul filler U+3164                                   |
        | blank Braille patterns U+2800 only                         |
        | spaces, tabs, line breaks and zero-width spaces mixed      |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0001 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0193: A joiner or non-joiner that a script needs is accepted and stays in the stored name.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is exactly the entered one

      Examples:
        | name                                                  |
        | a Malayalam name that ends with U+200D after a virama |
        | a Sinhala name with U+200D directly after the virama  |
        | a Devanagari name with U+200C after a virama          |
        | a Persian word with U+200C between letters that join  |
        | a Persian word with a vowel mark before that U+200C   |

    @feature/organizations @WORKSPACE-FR-0003 @integration @medium @automated
    Scenario: WORKSPACE-TC-0192: A direct request with a name that would appear empty creates and changes nothing.
      Given an authorized manager and an Organization with the name "Acme"
      When the manager sends a request to create an Organization and a request to rename this one, each with a name of only U+200B
      Then both requests are refused as invalid input
      And no Organization, access rule or history event is added
      And the existing Organization keeps the name "Acme"

    @feature/organizations @WORKSPACE-FR-0003 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0194: A name with an unpaired surrogate is refused, also beside visible characters.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the name is refused and not stored

      Examples:
        | name                                          |
        | a lone high surrogate between two letters     |
        | a lone low surrogate after a name             |
        | a low and a high surrogate in the wrong order |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0001 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0206: The limit of 200 characters applies to the normalized name, not to the entered one.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the name is <result>

      Examples:
        | entered                                             | result   |
        | 201 characters that lose one of two spaces in a row | accepted |
        | 202 characters that lose one of two spaces in a row | refused  |
        | 200 characters with spaces around them              | accepted |

    @feature/organizations @WORKSPACE-FR-0003 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0195: A name is normalized on create and on rename, and the normalized name is the one stored.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the stored name is <stored>

      Examples:
        | entered                                     | stored                 |
        | A, a no-break space, B                      | A B                    |
        | A, an ideographic space, B                  | A B                    |
        | A, three ordinary spaces, B                 | A B                    |
        | A, a no-break space, an em space, B         | A B                    |
        | A and B between no-break spaces             | A B without them       |
        | Vietnamese typed with separate accent marks | the same name composed |
        | Thai น้ำ                                    | unchanged              |
        | Korean ㅋㅋ or ㄱㄴㄷ                            | unchanged              |
        | full-width ＡＢＣ                              | unchanged              |
        | Team ①                                      | unchanged              |
        | half-width Japanese katakana                | unchanged              |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0196: A name that holds a disallowed character beside visible ones is refused on create and on rename.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the name is refused

      Examples:
        | name                                       |
        | Thai words with U+200B between them        |
        | Latin words with a soft hyphen             |
        | Latin words with a direction mark U+200F   |
        | letters with U+200B before and after       |
        | two letters with a line break between them |
        | two letters with U+0001 between them       |
        | a letter and the Hangul filler U+3164      |
        | a private-use code point U+E000            |
        | an unassigned code point U+0378            |
        | a Latin letter, U+200D, a Latin letter     |
        | a Latin letter, U+200C, a Latin letter     |
        | a Malayalam virama, a letter, then U+200D  |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0197: Punctuation and signs of any language are accepted wherever they stand.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is exactly the entered one

      Examples:
        | name                                              |
        | Team · Alpha, a middle dot between words          |
        | a Greek numeral sign U+0375 before a Latin letter |
        | a Hebrew geresh after a Latin letter              |
        | A・B, a katakana middle dot between Latin letters  |
        | an Arabic word with the tatweel U+0640            |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0198: Digits of several writing systems stay as entered, also mixed in one name.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is exactly the entered one

      Examples:
        | name                                               |
        | an ASCII digit and an Arabic-Indic digit           |
        | an Arabic-Indic and an Extended Arabic-Indic digit |
        | a Thai, a Devanagari and a Bengali digit           |
        | a full-width and an Arabic-Indic digit             |
        | a Myanmar and an Adlam digit                       |
        | superscript, circled and Roman numeral characters  |

    @feature/organizations @WORKSPACE-FR-0003 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0199: Combining marks that real words need are accepted, and a stray, repeated or fifth nonspacing mark is refused.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the name is <result>

      Examples:
        | name                                                | result   |
        | Vietnamese, Thai and Hindi words with their marks   | accepted |
        | x with four different nonspacing marks              | accepted |
        | x with five different nonspacing marks              | refused  |
        | ế followed by three more different nonspacing marks | refused  |
        | x with the acute accent U+0301 twice                | refused  |
        | é followed by another acute accent U+0301           | refused  |
        | a combining mark only                               | refused  |
        | a combining mark before the first letter            | refused  |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @GENERAL-FR-0001 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0200: Emoji sequences are accepted and stay as entered.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is exactly the entered one

      Examples:
        | name                                                    |
        | a heart with the variation selector U+FE0F              |
        | a copyright sign with U+FE0F after a word               |
        | the keycap 1 as digit, U+FE0F and U+20E3                |
        | a family joined by U+200D                               |
        | a rainbow flag, with U+FE0F before U+200D               |
        | a woman technologist with a skin tone                   |
        | the flag of England                                     |
        | the flag of Scotland                                    |
        | the flag of Wales                                       |
        | the flag of Vietnam beside a thumbs up with a skin tone |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0201: Names that mix scripts, look like another name or use compatibility letters are accepted unchanged.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is exactly the entered one

      Examples:
        | name                                                   |
        | Alpha Мир                                              |
        | Team Ω                                                 |
        | Latin beside Japanese, Arabic and Thai                 |
        | brackets, an ampersand and a currency sign             |
        | Acme with a Cyrillic А as first letter                 |
        | ｉ, İ, ß and ﬁ, with their case and compatibility forms |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0001 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0202: Characters that are new in Unicode 17.0 are accepted in a name.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is the entered one

      Examples:
        | name                                |
        | a Sidetic letter U+10940            |
        | the Saudi riyal sign U+20C1         |
        | a CJK Extension J ideograph U+323B0 |
        | the distorted face emoji U+1FAEA    |

    @feature/organizations @WORKSPACE-FR-0003 @unit @low @automated
    Scenario Outline: WORKSPACE-TC-0203: An entry of more than 4,000 UTF-16 code units is refused as too long, even when its normalized name would be short.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the name is <result>

      Examples:
        | entered                                       | result              |
        | A, spaces and B, 4,000 code units in all      | accepted as A B     |
        | A, spaces and B, 4,001 code units in all      | refused as too long |
        | A followed by spaces, 4,001 code units in all | refused as too long |

    @feature/organizations @WORKSPACE-FR-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0204: A direct request stores and reports only the normalized name, and renaming to another form of the current name changes nothing.
      Given an authorized manager
      When they send a request to create an Organization named "Việt  Nam", with separate accent marks and two spaces
      Then the response, the detail, the list and the history show the composed "Việt Nam" with one space
      When they send a request to rename it to the entry they created it with
      Then the request succeeds, the name stays and no history event is added
      When they send a request to rename it to "Việt", U+200B, "Nam"
      Then the request is refused as invalid input and the name stays

    @feature/organizations @WORKSPACE-UI-0011 @WORKSPACE-FR-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0205: A name refused for its characters keeps the Rename dialog open with the typed name and a reason that does not call it empty, and a saved name appears normalized without a reload.

    @feature/organizations @WORKSPACE-FR-0003 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0207: English company and team names are accepted with their punctuation and signs, and pasted extra spaces are tidied.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the stored name is <stored>

      Examples:
        | entered                                                               | stored                 |
        | O'Brien & Sons, Inc.                                                  | the same               |
        | O’Brien – R&D — (EMEA) #2, with curly apostrophe and dashes           | the same               |
        | Acme® Labs™ © 2026                                                    | the same               |
        | ACME/IT: Q&A? 100% + 1!                                               | the same               |
        | Acme Research and Development, pasted with no-break and double spaces | single ordinary spaces |
        | Acme Sales between a tab and a line break                             | Acme Sales             |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0208: An English name pasted with a hidden character is refused.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the name is refused

      Examples:
        | entered                                                           |
        | Acme, a zero-width space U+200B, Sales, as copied from a web page |
        | a word holding a soft hyphen U+00AD, as copied from a document    |

    @feature/organizations @feature/people @WORKSPACE-FR-0003 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0209: Japanese names are accepted as people type them, in every script and width, and an ideographic space becomes an ordinary space.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the stored name is <stored>

      Examples:
        | entered                                    | stored       |
        | 株式会社タスクミーゴ                                 | the same     |
        | ㈱山田商店                                      | the same     |
        | 佐々木, an ideographic space, 開発部             | 佐々木 開発部      |
        | 髙﨑工業, with the variant kanji               | the same     |
        | 開発・運用チーム                                   | the same     |
        | 「新規」【東京】（本社）〜～                             | the same     |
        | half-width katakana ｶﾞｲﾄﾞ･ﾁｰﾑ              | the same     |
        | ガイド typed with separate voiced sound marks | ガイド composed |
        | 第１営業部２課, all full-width digits             | the same     |
        | 第１営業部2課, a full-width and a half-width digit | the same     |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0210: A Japanese name with a middle dot, a kanji variant selector or an emoji sign is accepted and stays as entered.
      Given an authorized manager
      When they create an Organization or rename one with <name>
      Then the stored name is exactly the entered one

      Examples:
        | name                                                  |
        | A・B, a katakana middle dot between Latin letters only |
        | 葛飾区 with an ideographic variation selector on 葛       |
        | チーム❤️, a heart with the variation selector U+FE0F     |

    @feature/organizations @WORKSPACE-FR-0003 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0211: Vietnamese names are accepted in composed or separately typed accents and keep the tone placement the user chose.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the stored name is <stored>

      Examples:
        | entered                                              | stored                 |
        | Công ty TNHH Một Thành Viên Đông Á                   | the same               |
        | TP. Hồ Chí Minh – Chi nhánh số 2                     | the same               |
        | Nhóm Hoà / Hòa, both tone placements                 | the same               |
        | Phòng Kế toán, ê followed by a separate acute accent | the composed ế         |
        | Quỹ 1.000₫                                           | the same               |
        | Phòng Kỹ thuật with a no-break space and two spaces  | single ordinary spaces |

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0212: A Vietnamese name with a hidden character or a tone mark typed twice is refused.
      Given an authorized manager
      When they create an Organization or rename one with <entered>
      Then the name is refused

      Examples:
        | entered                                            |
        | Phòng, U+200B, Kỹ thuật, as copied from a web page |
        | Hạ followed by another dot below U+0323            |

    @feature/organizations @WORKSPACE-UI-0011 @WORKSPACE-FR-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0213: A name refused for its characters keeps the Create dialog open with every entered value and a reason that does not call it empty, and a saved name appears normalized without a reload.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0187: The ACL log explanation of a request on a comment does not describe a comment of another Organization.

    @feature/organizations @feature/access @feature/tickets @AUTHORIZATION-FR-0012 @WORKSPACE-FR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0188: [#721] The ACL log explanation of an edit, deletion or restore of a comment describes that comment of the selected Organization and does not report it as missing.

    @feature/organizations @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0006 @GENERAL-FR-0001 @integration @medium @automated
    Scenario: WORKSPACE-TC-0214: An Organization name of 200 characters made of joined emoji or letters with several marks is stored and read back unchanged.
      Given an authorized manager
      When they create one Organization with 200 family emoji and another with 200 letters that each carry four marks
      Then both names are accepted
      And the detail, the list and the history show them unchanged

    @feature/organizations @WORKSPACE-FR-0003 @integration @low @automated
    Scenario: WORKSPACE-TC-0112: Two Organizations can have the same name, also below the same parent.

    @feature/organizations @feature/audit @feature/general @WORKSPACE-FR-0003 @GENERAL-FR-0001 @integration @medium @automated
    Scenario: WORKSPACE-TC-0113: A normalized name of 200 Vietnamese, Japanese or single code point emoji characters is stored, recorded in the history and read back unchanged.

    @feature/organizations @feature/installation @INSTALLATION-FR-0007 @WORKSPACE-FR-0003 @integration @medium @automated
    Scenario: WORKSPACE-TC-0114: Running the migration again keeps a changed name and parent of the default Organization.

  Rule: Archived Organization

    @feature/organizations @WORKSPACE-FR-0004 @unit @low @automated
    Scenario: WORKSPACE-TC-0115: An Organization can be archived right after it was created, also when the clocks of the servers differ slightly.

    @feature/organizations @WORKSPACE-FR-0004 @WORKSPACE-AC-0008 @integration @high @automated
    Scenario: WORKSPACE-TC-0116: An Organization with an active child and the default Organization cannot be archived, and archiving works once the child is archived.

    @feature/organizations @WORKSPACE-FR-0004 @WORKSPACE-AC-0008 @integration @medium @automated
    Scenario: WORKSPACE-TC-0180: An Organization can be archived once its last active child was moved away.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @WORKSPACE-FR-0004 @WORKSPACE-AC-0008 @integration @high @automated
    Scenario: WORKSPACE-TC-0117: In an archived Organization every change is refused and stores nothing: rename, move, a new child, creating or changing a Ticket, discussion, Field, Type or Template, and adding, editing, deleting or restoring a comment.

    @feature/organizations @WORKSPACE-FR-0004 @integration @medium @automated
    Scenario: WORKSPACE-TC-0189: A rule of the Instance that names or applies to an archived Organization can still be created and deleted.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @feature/audit @WORKSPACE-FR-0004 @WORKSPACE-AC-0008 @integration @high @automated
    Scenario: WORKSPACE-TC-0118: Tickets, discussions, history, Fields, Types and Templates of an archived Organization stay readable and searchable for Users who may read them.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0004 @TICKET-FR-0014 @integration @high @automated
    Scenario: WORKSPACE-TC-0119: In an archived Organization no comment offers Edit, Delete or Restore, and after restoring the Organization a deleted comment can be restored with its text.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0004 @TICKET-FR-0013 @integration @high @automated
    Scenario: WORKSPACE-TC-0120: Editing, deleting and restoring a comment of a hidden Ticket in an archived Organization answers like an unknown comment.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0004 @TICKET-FR-0015 @integration @high @automated
    Scenario: WORKSPACE-TC-0121: A deleted comment of an archived Organization is still removed when its retention time ends.

    @feature/organizations @WORKSPACE-FR-0004 @WORKSPACE-AC-0008 @integration @high @automated
    Scenario: WORKSPACE-TC-0122: Restoring is refused while the parent is archived, and afterwards the same work can be changed again.

    @feature/organizations @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0123: Work saved while the Organization is being archived is stored completely or refused, and nothing is stored after the archiving was confirmed.

    @feature/organizations @feature/access @feature/people @WORKSPACE-FR-0004 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0176: A new access rule, Role or Group whose request was accepted before the Organization was archived is refused afterwards, and nothing is stored.

    @feature/organizations @feature/access @WORKSPACE-FR-0004 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0177: A change of access that arrives while its Organization is being archived waits and is then refused like missing permission.
      Given an active Organization whose administrator may change its access
      And its archiving is made but not yet stored
      When the administrator sends the request to <change>
      Then the request waits until the archiving is stored
      And it answers 403
      And the access of the Organization and its history are the same as before

      Examples:
        | change                                 |
        | create an access rule                  |
        | delete an access rule                  |
        | create a Role                          |
        | change the access rules of a Role      |
        | delete a Role                          |
        | create a Group                         |
        | change the members or Roles of a Group |
        | delete a Group                         |
        | change what a User has there           |

    @feature/organizations @feature/access @WORKSPACE-FR-0004 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0178: A change of access that is being saved when its Organization is archived is kept completely, and the archiving waits for it.

  Rule: Work of several Organizations

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @feature/search @WORKSPACE-BR-0003 @WORKSPACE-BR-0004 @WORKSPACE-AC-0009 @integration @high @automated
    Scenario: WORKSPACE-TC-0124: Lists, filters, searches and totals of a parent, a child and an unrelated root each show only their own Tickets, Fields and Types.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @feature/audit @WORKSPACE-FR-0005 @WORKSPACE-AC-0009 @integration @high @automated
    Scenario: WORKSPACE-TC-0125: The identity of a Ticket, discussion, comment, Type, Template or Field of another Organization gives the same answer as an unknown one for every read and change, including the Ticket history, and changes nothing.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @WORKSPACE-BR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0126: A Ticket cannot use a Type of another Organization, and neither a new Type nor a new Template version can use a Field of another one. Nothing is stored.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/search @WORKSPACE-BR-0004 @WORKSPACE-FR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0127: Two Organizations use one Field key with different data types, and one Type key, and each filters, sorts and validates by its own definition.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @WORKSPACE-BR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0128: Renaming, archiving or retiring a Field or Type leaves the one with the same key in another Organization unchanged.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @WORKSPACE-BR-0003 @WORKSPACE-BR-0004 @WORKSPACE-FR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0129: A new Organization, also one under a parent, has no Fields, Types or Tickets, and a Field, a Type and a Ticket can then be created in it without a Project.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @feature/audit @WORKSPACE-BR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0130: When the Organization step of a migration runs again on an installation with work, every Ticket, Field, Type and Template with its values, discussions and history is in the default Organization and stored as before.

    @feature/organizations @feature/access @WORKSPACE-FR-0005 @AUTHORIZATION-BR-0032 @integration @high @automated
    Scenario: WORKSPACE-TC-0131: An access rule that applies to every Organization decides the same action alike in all of them.

    @feature/organizations @feature/audit @feature/access @feature/tickets @AUDIT-FR-0012 @AUTHORIZATION-BR-0032 @integration @high @automated
    Scenario: WORKSPACE-TC-0132: In every Organization the creator of a Ticket reads its history, and the Organization Administrator, who can read the Ticket, does not.

    @feature/organizations @feature/audit @feature/access @feature/tickets @AUDIT-FR-0012 @AUTHORIZATION-BR-0032 @integration @high @automated
    Scenario: WORKSPACE-TC-0184: [#721] A creator who can no longer view a Ticket, such as one removed from its Organization, is refused its history like that of an unknown Ticket.

    @feature/organizations @feature/audit @feature/access @feature/tickets @AUDIT-FR-0012 @AUTHORIZATION-BR-0032 @integration @high @automated
    Scenario: WORKSPACE-TC-0185: [#721] A creator from whom an access rule hides their own Ticket, while other Tickets stay open to them, is refused its history like that of an unknown Ticket.

    @feature/organizations @feature/ticket-types @feature/tickets @WORKSPACE-FR-0005 @integration @medium @automated
    Scenario: WORKSPACE-TC-0133: The address that is returned for a new Ticket, Type or discussion opens it in the Organization in which it was created.

    @feature/organizations @feature/access @feature/ticket-fields @WORKSPACE-FR-0005 @AUTHORIZATION-FR-0020 @integration @high @automated
    Scenario: WORKSPACE-TC-0134: An access rule that names a Field is accepted only for the Organization that has it with a fitting type, and decides there and nowhere else.

  Rule: Access to an Organization

    @feature/organizations @feature/access @feature/ticket-types @feature/ticket-fields @feature/tickets @feature/audit @WORKSPACE-BR-0004 @WORKSPACE-FR-0005 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0135: Reading and changing Tickets, discussions, comments, Types, Templates and Fields works only in an Organization in which the User has access, and every such request elsewhere answers 403 without data and stores nothing; history there is refused like that of an unknown Ticket.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0136: Neither a Role of the Instance that applies only there nor access to a Project opens work of any Organization.

    @feature/organizations @feature/access @WORKSPACE-FR-0001 @WORKSPACE-FR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0137: An unknown, malformed or repeated Organization answers like one without access.

    @feature/organizations @feature/access @WORKSPACE-FR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0138: A User is told exactly about the Organizations of which they can open a page, archived ones included, without the identity of a parent that they cannot open, and loses one at once with the last permission.

    @feature/organizations @feature/access @WORKSPACE-FR-0003 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0139: A new Organization can be used at once by the administrators that were named, and neither its creator nor the administrator of its parent has access to its work and access rules.

    @feature/organizations @feature/access @WORKSPACE-FR-0003 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0140: Without an administrator, or with one who is unknown, not ACTIVE or the System User, nothing is created, and the reason never tells which it was.

    @feature/organizations @feature/access @feature/tickets @WORKSPACE-UI-0011 @WORKSPACE-FR-0006 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0141: The list of Organizations opens the Tickets only of those in which the User has access.

    @feature/organizations @feature/access @feature/people @WORKSPACE-UI-0011 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0142: The dialog suggests the creator as administrator, offers only active people instead, and needs at least one.

    @feature/organizations @feature/access @WORKSPACE-UI-0011 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0182: A creator who cannot be an administrator, as the System User, is not suggested, and the dialog creates nothing until someone is chosen.

    @feature/organizations @feature/access @WORKSPACE-UI-0011 @unit @high @automated
    Scenario: WORKSPACE-TC-0183: A sign-in tells the web application which User signed in, not only the username, and keeps it across renewals.

    @feature/organizations @feature/access @WORKSPACE-FR-0004 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0143: In an archived Organization the access rules can be read and not changed, also by a System Operator, and work again after restoring.

    @feature/organizations @feature/access @WORKSPACE-FR-0006 @integration @high @automated
    Scenario: WORKSPACE-TC-0144: A User without a matching access rule can do nothing with Organizations.

    @feature/organizations @feature/access @feature/ticket-fields @WORKSPACE-FR-0005 @integration @medium @automated
    Scenario: WORKSPACE-TC-0145: Expression suggestions describe only lists that the User may open, with the Fields of the selected Organization.

    @feature/organizations @feature/access @WORKSPACE-FR-0006 @WORKSPACE-UI-0002 @WORKSPACE-UI-0005 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0146: The navigation and Settings show only the pages of the current scope that the User can open, and links to the pages of an Organization name it by its key.

    @feature/organizations @feature/access @WORKSPACE-FR-0006 @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0147: A User without access to the default Organization starts in one that they can open.

  Rule: Projects of an Organization

    @feature/organizations @WORKSPACE-FR-0002 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0242: A Project without an administrator, or with one who is unknown, not ACTIVE or the System User, is not created, and its key can be used by the next attempt.

    @feature/organizations @feature/access @WORKSPACE-FR-0002 @AUTHORIZATION-FR-0019 @integration @high
    Scenario: WORKSPACE-TC-0243: When the setup of access of a new Project fails, no Project, Role, Statement or grant of it remains, and the same request succeeds afterwards.

    @feature/organizations @WORKSPACE-BR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0244: Of two requests that create a Project with one key in one Organization at once, one succeeds and the other is told that the key exists.

    @feature/organizations @WORKSPACE-BR-0001 @WORKSPACE-FR-0002 @integration @medium @automated
    Scenario: WORKSPACE-TC-0245: The key of an archived Project cannot be used again in its Organization, and can be used in another one.

    @feature/organizations @feature/access @WORKSPACE-BR-0002 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: WORKSPACE-TC-0246: Without a Role in the Organization, creating, archiving and restoring its Projects is refused and changes nothing for an administrator of its parent, of a sibling Organization, of a Project in it or of the Instance only.

    @feature/organizations @WORKSPACE-FR-0001 @WORKSPACE-AC-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0247: Archiving or restoring a Project under an Organization that takes no part in it is refused like for an unknown Project and changes nothing, also for somebody who manages both.

    @feature/organizations @WORKSPACE-FR-0001 @WORKSPACE-AC-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0248: The Projects that somebody is shown in an Organization never include one in which it takes no part, and their number does not count it.

    @feature/organizations @WORKSPACE-FR-0002 @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0282: A User who may see the Projects page reaches it from the navigation of the Organization without typing its address.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0283: An Organization with the key "project" opens its Tickets, People and settings like any other one, with its name in the switcher and its own navigation.

    @feature/organizations @WORKSPACE-FR-0002 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0284: Creating a Project in the dialog suggests the key and the creator as administrator, and the new Project can be opened from the list only by somebody who has access in it.

    @feature/organizations @feature/people @WORKSPACE-FR-0002 @USER-FR-0012 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0290: An Organization Administrator who may not list the People of the Instance can name another person as the administrator of a new Project.

    @feature/organizations @WORKSPACE-FR-0002 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0285: When creating or renaming a Project is refused, the dialog stays open with the reason and the entered values; a used key and an archived Project each have their own reason, and a refusal for missing permission or an archived Organization names both.

    @feature/organizations @feature/access @WORKSPACE-FR-0002 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0286: Archiving a Project asks first and says that it becomes read-only, the list then shows it as Archived with Restore in place of Rename and Archive, and a User sees only the actions that they may use.

    @feature/organizations @feature/access @WORKSPACE-FR-0002 @WORKSPACE-FR-0004 @integration @high
    Scenario: WORKSPACE-TC-0287: An archived Organization shows its Projects, and refuses to create, rename, archive or restore one and to change its members or access rules.

    @feature/organizations @feature/audit @WORKSPACE-FR-0002 @integration @medium
    Scenario: WORKSPACE-TC-0288: The history of a Project names who created, renamed, archived and restored it, when and how, has no entry for a change to the same value, and is refused to somebody without a Role in the Organization.

    @feature/organizations @WORKSPACE-FR-0002 @GENERAL-FR-0006 @integration @medium
    Scenario: WORKSPACE-TC-0289: A Project name of 200 user-perceived characters is stored and one of 201 is refused, on creating and on renaming.

  Rule: Work of a Project

    @feature/organizations @feature/tickets @feature/search @feature/ticket-fields @feature/ticket-types @WORKSPACE-BR-0002 @WORKSPACE-AC-0003 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0249: The lists, filters, sorting, totals and expression suggestions of an Organization, of its Project and of a sibling Project each contain only their own Tickets, Fields and Types.
      Given an Organization and two of its Projects, each with one Ticket, Field and Type that the others do not have
      And a User who may list work in all three
      When the User lists the Tickets, Fields and Types and asks for expression suggestions in <scope>
      Then only the work of <scope> is returned
      And the totals count only the work of <scope>

      Examples:
        | scope               |
        | the Organization    |
        | the first Project   |
        | the second Project  |

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-FR-0001 @WORKSPACE-AC-0003 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0250: The identity of a Ticket, discussion, comment, Type, Template or Field that belongs to another scope answers like an unknown one for every read and change, including the history, and changes nothing.
      Given work that belongs to <owner>
      And a User who may read and change work in <owner> and in <selected>
      When the User reads and changes it by its identity with <selected> selected
      Then every answer equals the one for an identity that does not exist
      And the work is unchanged

      Examples:
        | owner             | selected                            |
        | a Project         | its Organization                    |
        | the Organization  | one of its Projects                 |
        | a Project         | a sibling Project                   |
        | a Project         | a Project of another Organization   |

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-BR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0251: A Ticket cannot use a Type, and a Type or Template version cannot use a Field, of another scope: between an Organization and its Project in both directions and between sibling Projects. Nothing is stored.

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-BR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0252: The database refuses a Ticket of a Project with a Type of its Organization, and one of an Organization with a Type of its Project.

    @feature/organizations @feature/ticket-fields @feature/ticket-types @feature/search @WORKSPACE-BR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0253: An Organization and two of its Projects use one Field key with different data types and one Type key, and each filters, sorts and validates by its own definition.

    @feature/organizations @feature/ticket-fields @feature/ticket-types @WORKSPACE-BR-0002 @TICKET-FIELD-FR-0006 @integration @high @automated
    Scenario: WORKSPACE-TC-0254: Two requests at once that register one Field key, or one Type key, in one scope create exactly one, in an Organization with Projects as well as in a Project.

    @feature/organizations @feature/ticket-fields @feature/ticket-types @WORKSPACE-BR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0255: A change of a Field, Type or Template in an Organization or a Project leaves the one with the same key in the other scope, and the Tickets there, unchanged.

    @feature/organizations @feature/ticket-fields @feature/ticket-types @feature/access @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0256: A Project of an Organization with Fields, Types, Groups, Roles and access rules starts without any of them, and its administrator can then register a Field and a Type and create a Ticket.

    @feature/organizations @feature/access @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-BR-0002 @WORKSPACE-AC-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0257: A Project administrator without another grant works with Tickets, discussions, comments, Fields, Types and Templates of the Project, and every such request for its Organization or a sibling Project is refused without data.

    @feature/organizations @feature/access @WORKSPACE-BR-0002 @WORKSPACE-FR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0258: An Organization Administrator who created a Project without being named reads and changes none of its work and access rules, neither by list, by identity nor through the history.

    @feature/organizations @feature/access @WORKSPACE-FR-0001 @WORKSPACE-AC-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0259: A Project without its Organization, one of another Organization, an unknown, malformed or repeated one, and one without access get the same refusal for every operation on work, and nothing of the default Organization is read or changed.

    @feature/organizations @feature/access @feature/tickets @AUTHORIZATION-BR-0032 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: WORKSPACE-TC-0260: A Statement that applies to every Project decides work in every Project and in no Organization, and one that applies to every Organization decides no work of a Project, for Allow and Deny.

    @feature/organizations @feature/access @feature/tickets @feature/audit @AUDIT-FR-0012 @integration @high @automated
    Scenario: WORKSPACE-TC-0261: In a Project the creator of a Ticket who can view it reads its history, and the Project Administrator who did not create it is refused like for an unknown Ticket.

    @feature/organizations @feature/tickets @feature/ticket-types @WORKSPACE-FR-0001 @integration @medium @automated
    Scenario: WORKSPACE-TC-0262: The address that is returned for a new Ticket, Type or discussion of a Project opens it in that Project.

    @feature/organizations @feature/ticket-types @TICKET-TEMPLATE-AC-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0263: Of two Template activations in a Project from the same version one succeeds, and the Templates of its Organization stay as they are.

    @feature/organizations @feature/access @WORKSPACE-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0264: Losing the last grant in a Project refuses the next read and change there, and leaves the access to its Organization and other Projects.

  Rule: Archived Project

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0265: In an archived Project every change of work is refused and stores nothing, also for a System Operator and in the default Organization: Tickets, discussions, Fields, Types, Templates, and adding, editing, deleting or restoring a comment.

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-FR-0002 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0291: While its Organization is archived, the work of an active Project stays readable and every change of it is refused and stores nothing; after the Organization is restored it can be changed again.

    @feature/organizations @WORKSPACE-FR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0266: Archiving a Project leaves the work and the access rules of its Organization and of sibling Projects changeable.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0267: A change of work that is being saved while its Project is archived is stored completely or refused, and nothing is stored after the archiving was confirmed.

    @feature/organizations @feature/access @WORKSPACE-FR-0002 @AUTHORIZATION-BR-0034 @integration @high
    Scenario Outline: WORKSPACE-TC-0268: [#751] A change of access whose request was accepted before the Project was archived is refused afterwards like missing permission, and nothing is stored.
      Given an active Project in <organization>
      And a permitted request for <change> in the Project was accepted and has stored nothing yet
      When the Project is archived and the request then continues
      Then the request is refused like one without permission
      And the access rules and grants of the Project are as before

      Examples:
        | organization               | change                            |
        | the default Organization   | a new Role, Group or Statement    |
        | the default Organization   | the Roles and Groups of a person  |
        | another Organization       | a new Role, Group or Statement    |
        | another Organization       | the Roles and Groups of a person  |

    @feature/organizations @feature/access @WORKSPACE-FR-0002 @AUTHORIZATION-BR-0034 @integration @high
    Scenario: WORKSPACE-TC-0269: [#751] A change of access that is being saved when its Project is archived is kept completely, and the archiving waits for it.

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @feature/audit @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0270: The Tickets, discussions, history, Fields, Types and Templates of an archived Project stay readable and searchable for Users who may read them.

    @feature/organizations @feature/tickets @TICKET-FR-0015 @integration @high @automated
    Scenario: WORKSPACE-TC-0271: A deleted comment of an archived Project is still removed when its retention time ends.

    @feature/organizations @feature/access @feature/people @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0272: Deleting a person ends their grants in an archived Project.

  Rule: Project in the workspace

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-FR-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0273: After switching between an Organization, its Project and a sibling Project, no Ticket, Field, Type, count, filter or selection of the previous scope appears, also while loading and when an old answer arrives late.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0274: A change that was sent before switching between an Organization and its Project is stored where it was entered, and its late answer does not move the user back.

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @feature/search @WORKSPACE-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0275: Every request for the work of a Project and for the expression suggestions about it names both the Project and its Organization, whatever the page passes.

    @feature/organizations @feature/tickets @feature/ticket-fields @feature/ticket-types @WORKSPACE-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0276: Links, breadcrumbs, Back, Forward and a reload on the Ticket, Type and Field pages of a Project stay in that Project.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0001 @WORKSPACE-BR-0002 @e2e @high @automated
    Scenario: WORKSPACE-TC-0277: With one tab in an Organization and one in its Project, a Ticket saved in each is found after a reload only where it was entered.

    @feature/organizations @WORKSPACE-FR-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0278: The address of an unknown Project, of one without access and of one under another Organization's address show the same message as a page that the user may not see, and no data of the Organization.

    @feature/organizations @feature/ticket-fields @feature/ticket-types @WORKSPACE-UI-0005 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0292: Project settings names the Project and offers its Ticket types and Ticket fields only, and the settings address of an unknown Project shows the same message as a page that the user may not see.

    @feature/organizations @feature/general @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0279: Leaving a Project with unsaved changes for its Organization or another Project asks first, and Keep editing keeps the Project and the entered values.

    @feature/organizations @WORKSPACE-FR-0002 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0280: A form that was open when its Project was archived keeps every entered value when the save is refused and says why.

    @feature/organizations @feature/ticket-types @feature/tickets @WORKSPACE-FR-0002 @WORKSPACE-AC-0005 @e2e @high @automated
    Scenario: WORKSPACE-TC-0281: An Organization Administrator creates a Project for another person, who registers a Type in it and creates a Ticket; the administrator archives the Project, the person can only read the Ticket, and after restoring can change it.

  Rule: Shared Project

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @feature/people @feature/access @feature/audit @WORKSPACE-BR-0005 @WORKSPACE-AC-0010 @integration @high @automated
    Scenario: WORKSPACE-TC-0293: A Project of two owners under unrelated roots is one Project: work, members, access rules and history changed under one Organization are the same under the other, and nothing is copied.
      Given a Project of "north" with a Ticket, a Field, a Type, a member, a Role and history
      And "south" under another root accepted to become its owner
      And a User with the Project Administrator Role
      When the User opens the Project under "south", changes the Ticket and adds another one
      Then the identities of the Project, its first Ticket, Field, Type, member and Role are the same as under "north"
      And both Tickets, the change and its history are found under "north"
      And neither "north" nor "south" has any of this work as its own

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @feature/people @feature/access @feature/audit @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @WORKSPACE-FR-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0294: After the Organization that created a Project has left it, every Ticket, discussion, Field, Type, Template, member, grant and history entry is still there, and work, membership, access and the name can be changed under the remaining owner.

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @feature/search @feature/people @WORKSPACE-BR-0005 @integration @high
    Scenario: WORKSPACE-TC-0295: Lists, filters, searches and totals of a Project with several Organizations contain each Ticket, Field, Type and member once.

    @feature/organizations @WORKSPACE-FR-0002 @WORKSPACE-UI-0012 @integration @high
    Scenario: WORKSPACE-TC-0296: The Project list of an Organization contains a Project with several other Organizations once, with its own role and the others, and its total and pages count it once.

    @feature/organizations @feature/tickets @feature/people @feature/access @feature/search @WORKSPACE-BR-0005 @WORKSPACE-AC-0013 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: WORKSPACE-TC-0297: After an Organization joins a Project, its administrators and members without a grant in the Project can neither open, list, search nor count its work, members and access rules, and a Project Administrator without a grant in that Organization has no access there and is not among its people.

    @feature/organizations @feature/people @feature/access @WORKSPACE-BR-0005 @WORKSPACE-AC-0013 @integration @high @automated
    Scenario: WORKSPACE-TC-0298: Joining a Project and leaving it add, change and remove no membership, engagement, Role, Group or grant, in the Project and in every Organization.

    @feature/organizations @feature/access @feature/tickets @WORKSPACE-FR-0001 @AUTHORIZATION-BR-0034 @WORKSPACE-AC-0011 @WORKSPACE-AC-0013 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0299: A request that names a Project with an Organization that was only invited, declined, left or was removed is refused exactly like one for an unknown Project, also for somebody with a grant in the Project and for a System Operator, while the same request under a participating Organization succeeds.
      Given a Project of "north" with a Ticket
      And "south" <relation>
      And a User who may read and change work in the Project
      When the User reads and changes the Ticket with "south" and the Project selected
      Then every answer equals the one for a Project that does not exist
      And nothing of the default Organization, "north" or "south" is read or changed
      And the same requests with "north" and the Project selected succeed

      Examples:
        | relation                               |
        | has an open invitation to the Project  |
        | declined its invitation to the Project |
        | left the Project                       |
        | was removed from the Project           |

    @feature/organizations @feature/access @WORKSPACE-BR-0005 @AUTHORIZATION-BR-0033 @integration @high
    Scenario: WORKSPACE-TC-0300: The access of a User in a Project is the same under each of its Organizations: a Deny, a Role and a Statement of the Instance for every Project or for this one decide alike.

    @feature/organizations @feature/tickets @feature/ticket-types @WORKSPACE-FR-0001 @integration @medium
    Scenario: WORKSPACE-TC-0301: The address that is returned for a new Ticket, Type or discussion of a shared Project opens it under the Organization that was selected.

    @feature/organizations @feature/access @WORKSPACE-BR-0005 @AUTHORIZATION-BR-0034 @AUTHORIZATION-FR-0019 @integration @medium
    Scenario: WORKSPACE-TC-0302: Running the migration again on a Project whose first owner left restores its managed Role, and neither brings that Organization back nor adds a second access scope or grant.

  Rule: Invite an Organization to a Project

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-AC-0011 @integration @high @automated
    Scenario: WORKSPACE-TC-0303: An invitation alone changes nothing: until it is accepted, the invited Organization does not list the Project and appears only as invited, and after a decline or a withdrawal it cannot be accepted any more.

    @feature/organizations @feature/audit @WORKSPACE-FR-0007 @WORKSPACE-BR-0005 @integration @high
    Scenario: WORKSPACE-TC-0304: An accepted invitation makes the Organization take part in the offered role, and once with one history entry when two managers accept at the same moment.

    @feature/organizations @feature/access @WORKSPACE-FR-0007 @WORKSPACE-BR-0002 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0305: A change of an invitation or a participation is refused and changes nothing for somebody without the permission in the Organization that has to decide.
      Given a Project of the owner "north" with the contributor "west" and an open invitation for "south"
      When <actor> asks to <change>
      Then the request is refused
      And the Organizations of the Project, its invitations and its history are as before

      Examples:
        | actor                                                  | change                              |
        | a manager of the Projects of "west"                    | invite another Organization         |
        | a manager of the Projects of "west"                    | withdraw the invitation for "south" |
        | a manager of the Projects of "west"                    | end the participation of "north"    |
        | a manager of the Projects of "west"                    | make "north" a contributor          |
        | a manager of the Projects of "south"                   | end the participation of "west"     |
        | a manager of the Projects of "north"                   | accept the invitation for "south"   |
        | a manager of the Projects of "north"                   | decline the invitation for "south"  |
        | a manager of the Projects of the parent of "south"     | accept the invitation for "south"   |
        | a manager of the Projects of an unrelated Organization | accept the invitation for "south"   |
        | the Project Administrator without another Role         | invite another Organization         |
        | the Project Administrator without another Role         | end the participation of "west"     |

    @feature/organizations @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0306: Nobody ends the participation of another owner or makes it a contributor, whichever owner joined first.

    @feature/organizations @feature/access @feature/audit @WORKSPACE-BR-0005 @WORKSPACE-FR-0002 @integration @high
    Scenario: WORKSPACE-TC-0307: A contributor cannot rename, archive or restore the Project or read its history, and an owner that joined later can do all of it.

    @feature/organizations @feature/access @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0308: An Organization that became a contributor, left or was removed loses at once what only an owner may do, also from a page or request that was already open.

    @feature/organizations @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0309: Inviting an unknown Organization and an archived one gives the same status, code and text, and stores nothing.

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-BR-0001 @integration @medium
    Scenario: WORKSPACE-TC-0310: The key of the invited Organization is accepted with other letter case and with spaces around it, and a name or a part of the key finds nothing.

    @feature/organizations @WORKSPACE-FR-0007 @integration @medium @automated
    Scenario: WORKSPACE-TC-0311: A second invitation of an Organization with an open one, and an invitation in a role that it already has, are refused and leave the first invitation and the role as they were.

    @feature/organizations @feature/access @WORKSPACE-FR-0007 @integration @high
    Scenario: WORKSPACE-TC-0312: Somebody who may manage the Projects of both Organizations adds the other one at once, under the same checks for its key, its archived state and a read-only Project, and losing one of the two permissions leaves only an invitation.

    @feature/organizations @WORKSPACE-FR-0007 @integration @high
    Scenario: WORKSPACE-TC-0313: A contributor that accepts an invitation as owner takes part once, as an owner, and keeps its role when it declines.

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-BR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0314: Accepting is refused while the invited Organization or every owner is archived or the Project is archived, and nothing changes.

    @feature/organizations @feature/audit @WORKSPACE-FR-0007 @WORKSPACE-FR-0002 @integration @medium
    Scenario: WORKSPACE-TC-0315: The history of a Project names who invited, accepted, declined, withdrew, changed a role, left or removed which Organization and when, once for each change and never for a refused one.

    @feature/organizations @feature/audit @WORKSPACE-FR-0007 @AUDIT-FR-0010 @integration @medium
    Scenario: WORKSPACE-TC-0316: When the history of a change of participation cannot be stored, the change is not stored either.

  Rule: Key of a shared Project

    @feature/organizations @WORKSPACE-BR-0001 @WORKSPACE-FR-0007 @WORKSPACE-AC-0011 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0317: Accepting an invitation is refused when the Organization already takes part in another Project with the same key, and both Projects, their Organizations and their work stay as they were.
      Given "south" was invited to the Project "delivery" of "north"
      And "south" is <role> of another Project with the key "delivery" that is <status>
      When a manager of "south" accepts the invitation
      Then this is refused because of the key
      And "south" lists only its earlier Project with the key "delivery"
      And the Organizations and the work of both Projects are as before

      Examples:
        | role          | status   |
        | an owner      | active   |
        | an owner      | archived |
        | a contributor | active   |

    @feature/organizations @WORKSPACE-BR-0001 @integration @high
    Scenario: WORKSPACE-TC-0318: An Organization cannot create a Project with the key of a Project in which it only contributes, and can once it has left that Project.

    @feature/organizations @WORKSPACE-BR-0001 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0319: Two changes at the same moment, on any servers, never make an Organization take part in two Projects with one key.
      Given "south" takes part in no Project with the key "delivery"
      And "south" has an open invitation to the Project "delivery" of "north"
      When a manager of "south" accepts it while <other change>
      Then exactly one of the two changes succeeds and the other is refused because of the key
      And "south" takes part in exactly one Project with the key "delivery"

      Examples:
        | other change                                                                         |
        | another manager creates the Project "delivery" in "south"                            |
        | another manager accepts an invitation of "south" to the Project "delivery" of "west" |

  Rule: Keep an owner

    @feature/organizations @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @WORKSPACE-AC-0012 @integration @high @automated
    Scenario: WORKSPACE-TC-0320: The only owner can neither leave nor become a contributor, also when the Project has contributors or an open invitation for another owner.

    @feature/organizations @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0321: The last owner that is not archived can neither leave nor become a contributor while the other owners are archived, and can once one of them is restored.

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-AC-0012 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0322: Two changes at the same moment, on any servers, never leave a Project without an owner that is not archived.
      Given an active Project with exactly the two active owners "north" and "south"
      When "north" asks to <first> and "south" to <second> at the same moment
      Then exactly one of the two requests succeeds
      And the Project has an owner that is not archived
      And its history names only the change that succeeded

      Examples:
        | first                | second               |
        | leave                | leave                |
        | leave                | become a contributor |
        | become a contributor | become a contributor |

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0323: An owner that asks to leave while the only other owner is being archived waits, and is refused once that one is archived.

    @feature/organizations @feature/audit @WORKSPACE-FR-0007 @integration @high
    Scenario Outline: WORKSPACE-TC-0324: Of two answers to one invitation at the same moment, one counts and the other is refused, and the Organizations and the history of the Project agree with the one that counted.
      Given "south" has an open invitation to a Project of "north"
      When a manager of "south" accepts it while <other change>
      Then exactly one of the two changes succeeds
      And "south" takes part at most once, and only if the accept succeeded
      And the invitation is no longer open

      Examples:
        | other change                           |
        | another manager of "south" declines it |
        | a manager of "north" withdraws it      |

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-BR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0325: An invitation that is accepted while its Project or the invited Organization is being archived is either complete before the archiving or refused, and nothing is stored after the archiving was confirmed.

    @feature/organizations @WORKSPACE-FR-0007 @WORKSPACE-BR-0005 @integration @medium @automated
    Scenario: WORKSPACE-TC-0344: An Organization that is archived while somebody who may manage the Projects of both adds it at once is either added before the archiving is confirmed or refused, never added after it.

  Rule: Read-only shared Project

    @feature/organizations @feature/tickets @feature/people @feature/access @WORKSPACE-BR-0005 @integration @high @automated
    Scenario: WORKSPACE-TC-0326: Work, members, access rules and the name of a Project can be changed under an active owner while another owner or a contributor is archived.

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @feature/people @feature/access @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario Outline: WORKSPACE-TC-0327: While every owner of a Project is archived, its work, members, access rules, name and Organizations stay readable and cannot be changed under any of its Organizations; restoring one owner opens them again.
      Given an active Project whose owners "north" and "south" are both archived
      And its active contributor is <contributor>
      And a User with the Project Administrator Role
      When the User reads and changes its Tickets, comments, Fields, Types, members and access rules under <contributor>
      Then every read succeeds
      And every change is refused and stores nothing
      When "south" is restored
      Then the same changes succeed under <contributor> and under "south"

      Examples:
        | contributor              |
        | the default Organization |
        | another Organization     |

    @feature/organizations @feature/tickets @WORKSPACE-BR-0005 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0328: A change of work under one Organization that is being saved while the last active owner is archived is stored completely or refused, and nothing is stored after the archiving was confirmed.

    @feature/organizations @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: WORKSPACE-TC-0329: In an archived Project no Organization is added and no role changes, while a contributor, and an owner beside another active owner, can still leave.

    @feature/organizations @feature/tickets @WORKSPACE-BR-0005 @TICKET-FR-0015 @integration @medium
    Scenario: WORKSPACE-TC-0330: A deleted comment of a Project whose owners are all archived is still removed when its retention time ends.

  Rule: Shared Project in the workspace

    @feature/organizations @WORKSPACE-UI-0012 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0331: The Projects page marks its Organization as Owner or Contributor of each Project, names the other Organizations of a shared one, also those that the User cannot open and without a link to them, and names none for a Project that is not shared.

    @feature/organizations @WORKSPACE-UI-0012 @browser:fine @medium
    Scenario: WORKSPACE-TC-0332: Open invitations stand above the Projects with the Project, the offered role and the owners; after Accept the Project is in the list and in the switcher of a User who can open it, and after Decline the invitation is gone, both without a reload.

    @feature/organizations @WORKSPACE-UI-0012 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0333: A refused Accept or Decline keeps the invitation with the reason, and a second attempt can succeed.

    @feature/organizations @feature/access @WORKSPACE-UI-0012 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0334: The Organizations of a Project offer an owner Invite, Withdraw, Make contributor and Leave for itself and Remove for contributors only, a contributor nothing but Leave, and somebody whom the UI Statements do not allow it nothing.

    @feature/organizations @WORKSPACE-UI-0012 @WORKSPACE-FR-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0335: A refused invitation keeps the dialog open with the entered key, the chosen role and the reason, and the dialog offers no list of Organizations.

    @feature/organizations @WORKSPACE-UI-0012 @WORKSPACE-FR-0007 @browser:fine @medium
    Scenario: WORKSPACE-TC-0346: After an owner invites, the dialog says that the Organization was invited, also when it is a contributor that is offered the role of an owner, and says that it takes part at once only when it was added without an invitation.

    @feature/organizations @WORKSPACE-UI-0012 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0336: Leave and Remove ask first and say that members and their access in the Project stay, and cancelling changes nothing.

    @feature/organizations @feature/people @WORKSPACE-UI-0012 @USER-UI-0009 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0347: Leave and Remove say before they are confirmed that members stop representing the Organization, also to somebody who may not view the members of the Project and without telling whether there are any.

    @feature/organizations @WORKSPACE-UI-0012 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0337: An owner that may not leave is told that another owner is needed first.

    @feature/organizations @WORKSPACE-UI-0012 @WORKSPACE-UI-0010 @browser:fine @medium
    Scenario: WORKSPACE-TC-0338: A User who can open a shared Project finds it once below each of its Organizations in the switcher, also after a search, and only the one of the current address is marked.

    @feature/organizations @feature/tickets @WORKSPACE-UI-0012 @WORKSPACE-FR-0001 @browser:fine @high
    Scenario: WORKSPACE-TC-0339: After switching from a shared Project under one Organization to the same Project under another, the address, links, breadcrumb and requests name the new Organization, and a change saved before is shown.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0001 @WORKSPACE-AC-0013 @browser:fine @high
    Scenario: WORKSPACE-TC-0340: When the Organization in the address leaves the Project, an open page shows no further data and falls back to no other scope, and a form keeps the entered values when the save is refused.

    @feature/organizations @feature/tickets @feature/people @WORKSPACE-BR-0005 @WORKSPACE-UI-0010 @browser:fine @medium
    Scenario: WORKSPACE-TC-0345: A Project with an active owner that is opened under an archived Organization offers the same changes of work and members as under the active one, and no page of it says that it is read-only.

    @feature/organizations @WORKSPACE-UI-0012 @visual @low
    Scenario: WORKSPACE-TC-0341: The Projects page with owners, contributors and invitations and the Organizations dialog look as approved in both themes and all sizes, with the longest names and without horizontal scrolling on a phone.

    @feature/organizations @feature/tickets @feature/access @WORKSPACE-BR-0005 @WORKSPACE-FR-0007 @WORKSPACE-AC-0010 @WORKSPACE-AC-0013 @e2e @high
    Scenario: WORKSPACE-TC-0342: An owner invites an Organization under another root by its key, the manager of that one accepts, and a person with access in the Project changes one and the same Ticket under both; after the first owner has left, the Ticket opens under the second and no longer under the first.

    @feature/organizations @feature/tickets @feature/access @WORKSPACE-UI-0012 @WORKSPACE-FR-0001 @e2e @high
    Scenario Outline: WORKSPACE-TC-0343: The address of a shared Project keeps opening it under every participating Organization for a User with access in the Project who can open none or only another one of them.
      Given a User with access in the Project "delivery" of "north" who can open <organizations>
      And the User kept the address of a Ticket of "delivery" under "north"
      When "acme" joins the Project as an owner
      And the User opens the kept address
      Then the Ticket is shown and the address still names "north"
      And the same Ticket opens under "acme"

      Examples:
        | organizations          |
        | no Organization        |
        | "acme" and not "north" |

  Rule: Organization switcher

    @feature/organizations @WORKSPACE-FR-0006 @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0148: For a User without any Instance page who can open only one active Organization, also beside archived ones, there is no switcher, and it appears without a reload once there is a second active one.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0149: In an archived or unknown Organization the switcher leads back to the default one, even if that is the only choice.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0150: After switching, work of the previous Organization does not appear, also while loading and when an old answer arrives late.

    @feature/organizations @feature/tickets @WORKSPACE-UI-0010 @e2e @high @automated
    Scenario: WORKSPACE-TC-0151: After switching and going Back, the Ticket list and the Create ticket form show only what belongs to the Organization in the address.

    @feature/organizations @feature/tickets @feature/search @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0152: A filter, its counts and the page of the Ticket list do not carry over to another Organization.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0005 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0153: A change that was sent before switching is stored in the Organization in which it was entered, and its late answer does not move the user back.

    @feature/organizations @feature/tickets @WORKSPACE-UI-0010 @e2e @high @automated
    Scenario: WORKSPACE-TC-0154: The addresses of Ticket pages name their Organization by its key, also the default one, and links, breadcrumbs, creating a Ticket, Back and a reload stay in it.

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @WORKSPACE-UI-0010 @e2e @high @automated
    Scenario: WORKSPACE-TC-0155: Links, breadcrumbs, Back and a reload on Ticket type pages, and Ticket fields opened from Settings, stay in the Organization.

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0156: A save on a Ticket type or Ticket field page stays in the Organization.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0005 @e2e @high @automated
    Scenario: WORKSPACE-TC-0157: A tab keeps reading its own Organization after another tab opened a different one.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0005 @e2e @high @automated
    Scenario: WORKSPACE-TC-0158: With two tabs open in different Organizations, a change saved in each is stored in its own.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0007 @e2e @high @automated
    Scenario: WORKSPACE-TC-0159: Switching with unsaved changes asks first, and Keep editing keeps the Organization and the entered values.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0160: The list shows active Organizations in their hierarchy with the selected one marked, a search finds them by name or key, and an archived one shows only when it is selected or found, marked Archived.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0161: An archived Organization says that it is read-only above its Tickets, Types and Fields, and no page offers to create, edit, comment, archive, retire or activate.

    @feature/organizations @WORKSPACE-FR-0004 @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0162: A form that was open when its Organization was archived keeps its input when the save is refused and says why.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0163: An address with an unknown Organization shows the message of a page that the User may not see, and no data of the default Organization.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0005 @WORKSPACE-AC-0009 @e2e @high @automated
    Scenario: WORKSPACE-TC-0164: A Ticket created in a second Organization is found there after a reload and not in the default one.

  Rule: Organizations page

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0165: The page shows every Organization in its hierarchy with name, key and status, and tells loading and a failure with a retry apart.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0166: The key follows the name until the user edits it, and later changes of the name leave the edited key alone.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0167: A refused create, rename, move, archive or restore keeps the dialog open with the reason and every entered value, and a second attempt can succeed.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0168: When the chosen parent can no longer be used, for example because it was archived meanwhile, the refused dialog still shows that parent and not No parent.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0169: Move offers No parent and only Organizations that can become the parent: not itself, a descendant or an archived one.

    @feature/organizations @WORKSPACE-UI-0011 @WORKSPACE-BR-0003 @unit @medium @automated
    Scenario: WORKSPACE-TC-0181: No parent is offered that leads to a sixth level, neither for a new Organization nor for one that takes others along, archived ones included.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0170: The default Organization offers no Archive, and Archive of another one asks first and says that the work becomes read-only.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0171: After a create, rename, move, archive or restore, the page shows the new state without a reload.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0172: After a rename or an archive on the page, the switcher shows the new state without a reload.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0190: After a create, a move or a restore on the page, the switcher shows the new state without a reload.

    @feature/organizations @feature/audit @WORKSPACE-UI-0011 @AUDIT-FR-0015 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0173: View history shows who changed which name, parent or status and when, newest first and only for that Organization.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0011 @visual @medium @automated
    Scenario: WORKSPACE-TC-0174: The switcher, the compact rail with the icon alone, the page and its dialogs look as approved in both themes and all sizes, with five levels and the longest name and without horizontal scrolling on a phone.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0175: The switcher and the actions of an Organization work with the keyboard, the icon on the compact rail is read out with the Organization's name, and a closed dialog gives the focus back.

  Rule: Instance Administration

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0002 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0215: An Instance administrator finds Instance Administration above the Organizations and set apart from them, and choosing it shows only the Instance pages, none of an Organization.

    @feature/organizations @feature/people @WORKSPACE-UI-0002 @WORKSPACE-UI-0005 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0216: With an Organization selected, the navigation and Settings offer no page of the Instance, such as Users, Global Groups, Global Roles or Organizations.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @WORKSPACE-UI-0002 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0217: A User who is shown only some Instance pages finds exactly those in Instance Administration, also when they may call the operations of the others.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0218: With only one Organization to open, an Instance administrator can still switch to Instance Administration and back.

    @feature/organizations @feature/access @WORKSPACE-UI-0010 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0219: An Administrator who can open no Organization reaches Instance Administration, and no Organization or its data is shown to them.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0220: While UI decisions are being read or cannot be read, no Instance page is offered, and a successful retry offers the permitted ones.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0221: Reload, a copied link, Back and Forward between Instance and Organization pages restore the scope of the address in the switcher, navigation, breadcrumb and data.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium
    Scenario: WORKSPACE-TC-0222: The switcher and breadcrumb tell Instance Administration from an Organization, also from one that is named Instance Administration.

    @feature/organizations @feature/access @feature/people @WORKSPACE-UI-0010 @AUTHORIZATION-UI-0006 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0223: After switching between the Groups, Roles or people of the Instance and of an Organization, no row, count, search or selection of the previous one appears, also while loading and when an old answer arrives late.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0224: A dialog that is open when Back or Forward changes between Instance and Organization never changes anything in the other scope.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0225: A change that was sent before switching between Instance and Organization is stored where it was entered, and its late answer does not move the User back.

    @feature/organizations @feature/people @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0226: With one tab in Instance Administration and one in an Organization, a Group saved in each is stored in its own scope.

    @feature/organizations @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0227: Switching between Instance Administration and an Organization with unsaved changes asks first, and Keep editing keeps the scope and the entered values.

    @feature/organizations @feature/access @smoke @AUTHORIZATION-BR-0039 @AUTHORIZATION-BR-0040 @e2e @high @automated
    Scenario: WORKSPACE-TC-0228: When a User loses their access to the Instance while in Instance Administration, its pages close with the next reading and later changes are refused.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0229: From an archived or unknown Organization, Instance Administration can be entered, and its pages carry no read-only notice and offer their permitted actions.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0230: Manage organizations opens the Organizations page in Instance Administration, and is missing for a User to whom that page is not shown.

    @feature/organizations @feature/access @feature/people @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: WORKSPACE-TC-0231: Changing or removing what a person has in an Organization leaves their account, its status and its access in the Instance and elsewhere unchanged.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0002 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0232: Instance Administration can be chosen with the keyboard and from the mobile drawer, is announced as selected, and the drawer closes.

    @feature/organizations @WORKSPACE-UI-0002 @WORKSPACE-UI-0010 @visual @medium
    Scenario: WORKSPACE-TC-0233: The switcher with Instance Administration and the navigation of both scopes look as approved in both themes, on the compact rail and on a phone, without horizontal scrolling.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0234: When the UI decisions of the selected Organization cannot be read, the permitted Instance pages stay available and no Organization page is offered.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @WORKSPACE-UI-0005 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0235: A User without any Instance page who opens the address of Instance settings or of another Instance page is refused there and is shown no settings or data of an Organization under that address.

    @feature/organizations @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0237: A User who is shown only one page of a scope, such as Roles of an Organization or Organizations of the Instance, finds a way to it on Overview and is not shown a blank page.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0238: When the list of Organizations cannot be read, a User who is shown Instance pages can still reach Instance Administration, and the navigation does not stay loading.

    @feature/organizations @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0239: After signing in, a User who is shown Instance pages and can open an Organization that shows them none of its pages is not told on Overview that no workspace resources are available.

    @feature/organizations @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0240: Every page that Overview offers, also the Users and Global groups of the Instance to a User whose Organization shows them none, has a title and a description in words in each language.

    @feature/organizations @feature/tickets @feature/people @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0241: A User who is shown Roles of a scope beside other pages, such as Tickets, but no people or Groups of it, finds a way to Roles on Overview.

  Rule: Shell and navigation

    @feature/general @WORKSPACE-UI-0002 @WORKSPACE-UI-0003 @WORKSPACE-UI-0005 @visual @medium @automated
    Scenario: WORKSPACE-TC-0045: Overview, Settings, navigation and account menu look as approved.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0046: A failed discovery says so and offers a retry.

    @feature/general @feature/access @WORKSPACE-UI-0002 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0047: A User to whom no UI Allow shows a destination sees no link to it, also when they may call its operations, and its address shows no data.

    @feature/general @WORKSPACE-UI-0003 @browser:fine @medium
    Scenario: WORKSPACE-TC-0048: Overview and Settings tell a User without any access apart from a failed discovery.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0049: My account opens over the page and gives focus back to the account menu when it closes.

    @feature/general @WORKSPACE-UI-0004 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0366: On a narrow screen, My account opened from the navigation drawer takes the place of the drawer, and closing it gives the focus back to the button that opens the navigation.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium
    Scenario: WORKSPACE-TC-0050: Text that is entered but not saved is still there after Account was opened and closed.

    @feature/general @WORKSPACE-UI-0004 @unit @medium @automated
    Scenario: WORKSPACE-TC-0051: Searching the time zones by city, region, current or old name, or offset finds the place.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0052: A time zone chosen in Account applies to every time at once and says saved, and the list loads again at each opening but not for a search.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0053: A list of time zones that cannot be loaded says so, offers a retry and leaves the time zone alone.

    @feature/general @WORKSPACE-UI-0004 @GENERAL-AC-0008 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0054: A time zone that could not be saved is explained, and the earlier one stays.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0055: The time shown beside the time zone stays the current time while Account is open.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0056: After a time zone was chosen with the keyboard, the focus is on the field again, also while it is saved.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0057: A long list is searched and chosen from with the keyboard, and leaving it or typing on the closed field changes nothing.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0058: What is typed on the closed field or right after opening a long list reaches the search, in every supported browser.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0059: Enter chooses the first match of a long list, also when the search was typed before the search box or the options were ready.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0060: A long list opens at the current choice.

    @feature/general @WORKSPACE-UI-0004 @unit @low @automated
    Scenario: WORKSPACE-TC-0061: A city is found when its name is typed with spaces or hyphens, such as port au prince.

    @feature/general @WORKSPACE-UI-0001 @WORKSPACE-UI-0004 @visual @low @automated
    Scenario: WORKSPACE-TC-0062: Home and Account look as approved.

    @feature/general @WORKSPACE-UI-0006 @unit @low @automated
    Scenario: WORKSPACE-TC-0063: Pages sit in one Content Card.

  Rule: Time zone suggestion

    @feature/general @WORKSPACE-UI-0009 @GENERAL-AC-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0064: The device's time zone is offered under its current name, and either answer is saved and ends the question.

    @feature/general @WORKSPACE-UI-0009 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0065: Choosing UTC in Account also ends the question, and ends the warning about a time zone that is no longer supported.

    @feature/general @WORKSPACE-UI-0009 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0066: A device in UTC or with a technical name gets no question.

    @feature/general @WORKSPACE-UI-0009 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0067: An answer that could not be saved keeps the question and says so.

    @feature/general @WORKSPACE-UI-0009 @visual @medium
    Scenario: WORKSPACE-TC-0068: The question shows above the content of workspace pages, looks as approved, and goes away once answered.

  Rule: Unsaved changes

    @feature/general @WORKSPACE-AC-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0069: A link, Back, Forward and sign-out ask first, and Keep editing keeps every value.

    @feature/general @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0070: [#663] Pressing Back several times quickly keeps address and page together.

    @feature/general @feature/tickets @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0071: Creating and editing a Ticket ask only while a value differs.

    @feature/general @WORKSPACE-UI-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0072: The Set password dialog asks before its entry is lost.

    @feature/general @feature/ticket-types @feature/ticket-fields @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0073: Creating and editing a Type or a Field ask only while something is not saved, and not after a save.

    @feature/general @feature/ticket-fields @feature/tickets @feature/people @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0074: Leaving while a new person, Group, Ticket Field or Ticket is sent does not pull the user back or drop what they enter on the next page.

    @feature/general @feature/ticket-types @feature/people @WORKSPACE-UI-0007 @browser:fine @high
    Scenario: WORKSPACE-TC-0075: The forms for people and Templates and the playground ask before their entries are lost, and not after a save.

  Rule: Connecting

    @feature/authentication @WORKSPACE-UI-0008 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0076: The page is covered until it is ready, and a failure offers a retry and sign-out.

    @feature/authentication @WORKSPACE-UI-0008 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0077: A Worker that dies reports it and can be replaced.

  Rule: Appearance

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0078: [#637] On a wide screen, either appearance control changes Light to Dark and Dark to Light together across the workspace, including the Statement playground's table and editors, sidebar, content cards and open account popup, without flicker or inconsistent intermediate colors.

    @feature/general @WORKSPACE-UI-0002 @browser:touch @medium
    Scenario: WORKSPACE-TC-0367: [#637] On a narrow screen, choosing Light or Dark in the account menu changes the whole workspace together, including the Statement playground's table and editors, the content cards, the open navigation drawer and the open account popup, without flicker or inconsistent intermediate colors.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0079: Rapid repeated header toggles and direct account-menu choices, including switching from one control to the other before the preceding change finishes, follow the last choice in both the menu and the whole page.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium
    Scenario: WORKSPACE-TC-0080: An appearance change does not discard a theme-color choice that is still being applied, and a theme-color update does not discard an appearance choice.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0081: The latest appearance remains selected and applies on the first visible page after reload or workspace re-entry; restoring it does not cause a flash or an unnecessary transition.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0082: System appearance follows the device's light or dark setting, including changes while the workspace is open, while explicit Light or Dark overrides it.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0083: With reduced motion, changing appearance through either control changes the visible interface immediately and coherently, and browsers without an appearance animation still switch coherently.

    @feature/general @WORKSPACE-UI-0002 @WORKSPACE-UI-0007 @browser:fine @high
    Scenario: WORKSPACE-TC-0084: Changing appearance repeatedly leaves unsaved playground editor contents, selection, and typed input intact.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0085: During appearance switching the page layout and focus remain stable apart from ordinary interaction with the chosen control, and menus and other controls keep responding.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @low
    Scenario: WORKSPACE-TC-0086: Choosing the already-selected appearance leaves it unchanged without an unnecessary flash, animation, or disruption to the page.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @e2e @medium
    Scenario: WORKSPACE-TC-0087: A click, key press or typed text during an appearance or theme color change, also while it is being prepared, takes effect once, on the control the user aimed at.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium
    Scenario: WORKSPACE-TC-0088: After an appearance or theme color change ends, is replaced by another one or cannot animate, hover effects, menus, loading indicators and other motion on the page work as before it, and nothing stays frozen or hidden.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @e2e @medium
    Scenario: WORKSPACE-TC-0089: A change made just before leaving for another page or hiding the tab ends with the last choice everywhere, on a page that can be used.

    @feature/general @WORKSPACE-UI-0002 @e2e @low
    Scenario: WORKSPACE-TC-0090: On a verified 60 Hz display, the crossfade in both directions, with either appearance control, misses at most 1% of frames over all repeated runs, with 95% of frame intervals at most 18 ms and 99% at most 20 ms, on the Statement playground and on workspace pages full of long content.

    @feature/general @WORKSPACE-UI-0002 @e2e @low
    Scenario: WORKSPACE-TC-0091: On a verified 120 Hz display, the same crossfades miss at most 1% of frames, with 95% of frame intervals at most 9 ms and 99% at most 10 ms.

    @feature/general @WORKSPACE-UI-0002 @e2e @medium
    Scenario: WORKSPACE-TC-0092: An appearance change, in either direction and with either control, never holds the page still for more than 50 ms, on the Statement playground and on workspace pages full of long content.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0093: Midway through an appearance or theme color crossfade, every part of the page shows a color between its old and its new one, without a bright flash and without jumping to the new page at once.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0094: While an appearance or theme color change fades, elements take their new colors at once, and their own color transitions work again afterwards.

  Rule: Saved order of discussions and comments

    @feature/tickets @feature/general @none @e2e @medium
    Scenario: WORKSPACE-TC-0095: Account saves each order, which applies after a reload and on another device, and the next User of the browser gets their own.

    @feature/tickets @feature/general @WORKSPACE-UI-0004 @browser:fine @medium
    Scenario: WORKSPACE-TC-0096: A saved order applies at once to an open page without a temporary order, and a failed save keeps the earlier one and says so.

    @feature/tickets @feature/general @none @e2e @medium
    Scenario: WORKSPACE-TC-0097: A System Operator changes the comment retention in Settings, and it is still there after a restart.

  Rule: Organization directory

    @feature/organizations @feature/access @WORKSPACE-FR-0009 @WORKSPACE-AC-0017 @integration @high @automated
    Scenario: WORKSPACE-TC-0348: A Project in which several sources take part is listed and counted once, with each of those sources and whether it owns or contributes, and Projects that share only a key stay apart.
      Given two children that own one Project, a grandchild that contributes to it and two other Projects with the same key in two of these Organizations
      When a User who may list the Projects of all of them pages through the directory of the parent with the Organizations below
      Then the shared Project appears once with all three and their roles
      And the two other Projects appear separately, each with its Organization

    @feature/organizations @feature/access @WORKSPACE-FR-0009 @integration @medium @automated
    Scenario: WORKSPACE-TC-0349: Project directory sources start with the Organization itself, include all below only when asked, also archived Projects, and are searched by name and key, narrowed to one source and ordered by name, with totals to match.

    @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: WORKSPACE-TC-0350: A Project is listed only through a source in which the User may list Projects, and names only those sources, not another owner or contributor, also when narrowed, searched or counted.
      Given a Project that a readable child, an unreadable child and an unrelated root take part in
      And a Project of the unreadable child alone
      When the User opens the directory of the parent with the Organizations below
      Then the first Project names the readable child only
      And the second is not listed, counted or found by its name or key

    @feature/organizations @feature/access @feature/tickets @WORKSPACE-BR-0006 @WORKSPACE-AC-0013 @integration @high @automated
    Scenario: WORKSPACE-TC-0351: Being able to see a Project in a directory gives no access to open, list, search or count its work or members, or to rename, archive or change its participation.

    @feature/organizations @feature/access @feature/tickets @WORKSPACE-BR-0006 @WORKSPACE-BR-0004 @integration @high @automated
    Scenario: WORKSPACE-TC-0352: Tickets, their filters and counts, Ticket Types and Fields of an Organization contain nothing of the Organizations and Projects below it, also for a User with every permission there.

    @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0016 @WORKSPACE-AC-0017 @integration @medium @automated
    Scenario: WORKSPACE-TC-0353: The Project directory follows a moved Organization, an accepted or ended participation and a changed permission with the next request, and the Project keeps its identity, key and name.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0354: Directory is offered in the navigation only when UI Statements show it, its address is refused otherwise like that of an unknown Organization, and it offers no action that changes anything.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0355: The directory never shows results of another Organization, User, view, switch setting or hierarchy, also while loading, when an old answer arrives late and after signing in as somebody else in the same tab.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0356: The switch is off at first, and changing it, the search, the source or the kind of relationship updates the number of results and starts again on the first page.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0357: The directory shows Direct or Indirect, every relationship with its Organization or Project, the participating Organizations with their roles and a mark on archived ones.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0358: The directory tells loading, no result and failure with a retry apart, and a failure never appears as a shorter list with a smaller number.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @WORKSPACE-FR-0006 @e2e @high @automated
    Scenario: WORKSPACE-TC-0359: A manager opens the directory of a parent Organization, includes those below, finds a contractor of a child's Project once as Indirect with its source, and the same after a reload.

    @feature/organizations @feature/access @WORKSPACE-FR-0006 @WORKSPACE-UI-0013 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0360: In a workspace with only the default Organization, its directory lists its people and its Projects with that Organization as their source.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @visual @low @automated
    Scenario: WORKSPACE-TC-0361: The directory with several long sources per row looks as approved on desktop and mobile, in both themes.
