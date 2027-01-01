Feature: Organizations
  Requirements: docs/product/workspace.md.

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

  Rule: Organizations page

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0165: The page shows every Organization in its hierarchy with name, key and status, and tells loading and a failure with a retry apart.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0166: The key follows the name until the user edits it, and later changes of the name leave the edited key alone.

    @feature/organizations @WORKSPACE-UI-0011 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0167: A refused create, rename, move, archive or restore keeps the dialog open with the reason and every entered value, and a second attempt can succeed.

    @feature/organizations @WORKSPACE-UI-0011 @WORKSPACE-FR-0003 @browser:touch @high
    Scenario Outline: ORGANIZATIONS-TC-0001: On a small screen, an Organization can be created although the dialog is taller than the window.
      Given the New organization dialog with three administrators on a screen of <size>
      When the first attempt is refused and shows its reason
      Then the reason, every field, Cancel and Create can be brought completely into the window and tapped
      And a second attempt with Create can succeed

      Examples:
        | size                            |
        | 360 × 640 pixels                |
        | 667 × 375 pixels, held sideways |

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
