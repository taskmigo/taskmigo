Feature: Representation of Organizations in a Project
  Requirements: docs/product/people.md.

  Rule: Members of a Project

    @feature/people @feature/organizations @USER-BR-0006 @USER-FR-0010 @USER-FR-0011 @integration @high
    Scenario: PEOPLE-TC-0160: A membership in a Project and one in its Organization are recorded, listed, changed and ended independently for the same person and days, and the identity of one answers like an unknown one under the other.

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high
    Scenario: PEOPLE-TC-0161: Of two requests at once that add overlapping memberships of one person in one Project, one succeeds.

    @feature/people @feature/organizations @USER-FR-0010 @WORKSPACE-FR-0002 @integration @high
    Scenario: PEOPLE-TC-0162: A change of a membership that is being saved while its Project is archived is stored completely or refused, and nothing is stored after the archiving was confirmed.

    @feature/people @feature/organizations @feature/audit @USER-BR-0007 @USER-FR-0010 @integration @high
    Scenario: PEOPLE-TC-0163: Deleting a person ends their Current and removes their Upcoming memberships in active and archived Projects, and each is audited with its Project.

    @feature/people @feature/organizations @USER-FR-0011 @integration @medium
    Scenario: PEOPLE-TC-0164: Somebody who has nothing in the Project opens for a manager who may list People, also without permission to find people by username, and reads as unknown to a viewer who may do neither.

    @feature/people @feature/organizations @USER-FR-0010 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0165: Ending the membership of somebody who has, or may have, Groups or Roles in the Project says that they keep that access until it is removed.

    @feature/people @feature/organizations @USER-FR-0010 @USER-FR-0011 @USER-FR-0012 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0166: The Members page of a Project finds and adds a person, and a membership is added, changed, ended and removed in dialogs that keep the entered values and say why when refused; an archived Project offers none of it.

    @feature/people @feature/organizations @USER-FR-0011 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0167: The Members page of a Project does not claim to show people who have access in the Project but no membership.

  Rule: Representation of Organizations in a Project

    @feature/people @feature/organizations @feature/access @USER-BR-0008 @USER-AC-0020 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0168: Recording, changing, ending or removing a representation leaves every request of the person allowed or refused as before, in the Project and in the represented Organization, and changes no membership, engagement, Group, Role or Statement.

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0020 @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0169: A contractor without a membership in any Organization represents two Organizations in a Project on the same days.
      Given a Project in which "north" and "west" take part
      And a person with a Contractor engagement and no membership in "north" and nothing in "west"
      When a manager of the Project adds them as a member who represents "north" and "west" from today
      Then both representations are Current
      And the person has no membership in "north" or "west"
      And the person is not among the people of "west"

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0020 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0170: Nothing makes a member of a Project represent an Organization that nobody recorded.
      Given a member of a Project of "north" and "west" without a representation
      When <event>
      Then the member represents no Organization

      Examples:
        | event                                                                |
        | the person becomes a member and an Employee of "north"               |
        | the person gets a Role in "north" and in the Project                 |
        | "south" joins the Project                                            |
        | the membership in the Project ends and a new one is added            |

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0020 @integration @high @automated
    Scenario: PEOPLE-TC-0171: An Employee of the Organization that created the Project who is recorded as representing only another participating Organization is shown with that one alone.

    @feature/people @feature/organizations @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0172: A representation is accepted only when all of its days lie in one membership of the person in the Project.
      Given a person whose memberships in the Project run from 2026-03-01 to 2026-06-30 and from 2026-07-01 without an end date
      When a manager adds a representation from <start> to <end>
      Then the request is <result>
      And a refused request leaves the representations and the history as they were

      Examples:
        | start      | end        | result   |
        | 2026-03-01 | 2026-06-30 | accepted |
        | 2026-07-01 | no date    | accepted |
        | 2026-02-28 | 2026-06-30 | refused  |
        | 2026-06-30 | 2026-07-01 | refused  |
        | 2026-03-01 | no date    | refused  |

    @feature/people @feature/organizations @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0173: Adding a representation for a person who is not a member of the Project is refused and creates no membership, also when they are a member of the Organization or of another Project.

    @feature/people @feature/organizations @USER-BR-0008 @USER-BR-0007 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0174: Two representations of one Organization never share a day, while those of different Organizations may.
      Given a member of the Project since 2026-03-01 who represents "west" from 2026-04-01 to 2026-04-30
      When a manager adds a representation of <organization> from <start> to <end>
      Then the request is <result>

      Examples:
        | organization | start      | end        | result   |
        | "west"       | 2026-04-30 | 2026-05-31 | refused  |
        | "west"       | 2026-03-01 | no date    | refused  |
        | "west"       | 2026-05-01 | no date    | accepted |
        | "north"      | 2026-04-01 | 2026-04-30 | accepted |

    @feature/people @feature/organizations @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0175: Changing the dates of a representation so that a day lies outside its membership or is shared with another representation of the same Organization is refused and changes nothing.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @USER-BR-0008 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0176: A representation can be added only for an Organization that takes part in the Project and is not archived.
      Given a member of a Project of "north"
      When a manager adds a representation of an Organization that <state>
      Then the request is <result>
      And a refused request stores nothing

      Examples:
        | state                                       | result   |
        | owns the Project                            | accepted |
        | contributes to the Project                  | accepted |
        | contributes to the Project and is archived  | refused  |
        | has an open invitation to the Project       | refused  |
        | took part in the Project and left           | refused  |
        | is the parent of "north"                    | refused  |
        | never took part in the Project              | refused  |

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0177: A manager of the members of a Project cannot tell from a refused representation whether an Organization that never took part in the Project exists.

    @feature/people @feature/organizations @USER-FR-0013 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0178: For an Organization that left or is archived, a representation can lose days and gain none.
      Given today is 2026-06-15
      And a member of the Project since 2026-01-01 represents "west" from 2026-03-01 to <end>
      And "west" <state>
      When a manager changes the representation to run from <new start> to <new end>
      Then the request is <result>

      Examples:
        | end        | state                          | new start  | new end    | result  |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-03-01 | 2026-06-05 | saved   |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-03-02 | 2026-06-10 | saved   |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-03-01 | 2026-06-11 | refused |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-02-28 | 2026-06-01 | refused |
        | 2026-06-30 | is archived                    | 2026-03-01 | 2026-06-20 | saved   |
        | 2026-06-30 | is archived                    | 2026-03-01 | 2026-07-01 | refused |
        | 2026-06-30 | is archived                    | 2026-03-01 | no date    | refused |

    @feature/people @feature/organizations @USER-FR-0013 @WORKSPACE-BR-0005 @integration @medium @automated
    Scenario: PEOPLE-TC-0179: Archiving a participating Organization beside an active owner leaves its representations unchanged, and after it is restored representations of it can be added again.

    @feature/people @feature/organizations @USER-BR-0007 @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0180: A representation that has started cannot be removed or moved to start after today, an Ended one cannot become Current again, and an Upcoming one can be removed.

    @feature/people @feature/organizations @USER-FR-0013 @integration @medium @automated
    Scenario: PEOPLE-TC-0181: A representation keeps its Organization: a change that names another one is refused or without effect on it.

    @feature/people @feature/organizations @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0182: A change of a representation that was changed since it was read is refused and keeps the newer dates, also when a change of the membership or the participation shortened it.

    @feature/people @feature/organizations @USER-FR-0013 @WORKSPACE-BR-0005 @integration @high @automated
    Scenario: PEOPLE-TC-0183: In an archived Project and in one whose owners are all archived, representations can be read, and adding, changing, ending and removing one is refused, also for a System Operator.

    @feature/people @feature/organizations @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0184: Adding a representation for a suspended, disabled, retained or erased person or the System User is answered as for a person that does not exist and stores nothing.

    @feature/people @feature/organizations @USER-BR-0008 @WORKSPACE-BR-0005 @integration @medium @automated
    Scenario: PEOPLE-TC-0185: The representations of a member are the same under every participating Organization in the address, and those in another Project of the same Organizations are not shown.

  Rule: Representation follows membership, participation and deletion

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0021 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0186: When the days of a membership change, its representations keep only the days that are left.
      Given today is 2026-06-15
      And a member of the Project from 2026-03-01 without an end date
      And the member represents "west" from <start> to <end>
      When a manager changes the membership to run from <member from> to <member until>
      Then the representation is <representation>

      Examples:
        | start      | end        | member from | member until | representation                |
        | 2026-03-01 | no date    | 2026-03-01  | 2026-06-15   | from 2026-03-01 to 2026-06-15 |
        | 2026-03-01 | 2026-12-31 | 2026-03-01  | 2026-08-31   | from 2026-03-01 to 2026-08-31 |
        | 2026-03-01 | 2026-04-30 | 2026-04-01  | no date      | from 2026-04-01 to 2026-04-30 |
        | 2026-03-01 | 2026-04-30 | 2026-03-01  | 2026-06-15   | from 2026-03-01 to 2026-04-30 |
        | 2026-03-01 | 2026-04-30 | 2026-02-01  | no date      | from 2026-03-01 to 2026-04-30 |
        | 2026-07-01 | no date    | 2026-03-01  | 2026-07-01   | from 2026-07-01 to 2026-07-01 |
        | 2026-07-01 | no date    | 2026-03-01  | 2026-06-30   | removed                       |

    @feature/people @feature/organizations @USER-BR-0008 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0187: A change of a membership that would leave a started representation without a day is refused, and the membership and every representation stay as they were.
      Given today is 2026-06-15
      And a member of the Project from 2026-03-01 without an end date
      And the member represents "north" from 2026-03-01 without an end date
      And the member represents "west" from <start> to <end>
      When a manager changes the membership to run from <member from> to <member until>
      Then the request is refused
      And the membership, both representations and the history are as before

      Examples:
        | start      | end        | member from | member until |
        | 2026-03-01 | 2026-04-30 | 2026-05-01  | no date      |
        | 2026-06-15 | no date    | 2026-03-01  | 2026-06-14   |

    @feature/people @feature/organizations @USER-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0188: Removing an Upcoming membership removes its representations and leaves those of the person's other memberships in the Project.

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0022 @WORKSPACE-FR-0007 @WORKSPACE-BR-0005 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0189: When an Organization stops taking part, only its own representations end, and memberships and access stay.
      Given members of <project> with an Ended, a Current and an Upcoming representation of "west" and a Current one of "north"
      When <end of participation>
      Then the Current representation of "west" ends today in UTC and the Upcoming one is gone
      And the Ended one of "west" and the Current one of "north" are unchanged
      And every membership, Role and grant in the Project is unchanged

      Examples:
        | project                | end of participation                        |
        | an active Project      | the contributor "west" leaves               |
        | an active Project      | the owner "north" removes "west"            |
        | an active Project      | "west", an owner beside "north", leaves     |
        | an archived Project    | the contributor "west" leaves               |

    @feature/people @feature/organizations @USER-BR-0008 @WORKSPACE-FR-0007 @integration @medium @automated
    Scenario: PEOPLE-TC-0190: An owner that becomes a contributor, or a contributor that becomes an owner, keeps its representations.

    @feature/people @feature/organizations @USER-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0191: An Organization that takes part again restores no representation: those that ended keep their end date and the removed ones stay gone.

    @feature/people @feature/organizations @USER-BR-0008 @USER-BR-0007 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0192: Deleting a person ends their Current representations that day, removes the Upcoming ones and keeps the Ended ones, in active and archived Projects.
      Given a retention period of <days> days
      And a person with an Ended, a Current and an Upcoming representation in an active and in an archived Project
      When the person is deleted
      Then each Current representation has today in UTC as its end date
      And each Upcoming representation is gone
      And each Ended representation has its earlier dates

      Examples:
        | days |
        | 30   |
        | 0    |

    @feature/people @feature/organizations @USER-FR-0013 @USER-BR-0008 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0193: Two changes at the same moment, on any servers, never leave a representation that breaks a rule.
      Given a member of a Project of "north" and "west" without a representation of "west"
      When one manager adds a representation of "west" from today without an end date
      And at the same moment <other change>
      Then no two representations of "west" by the member share a day
      And every representation lies within a membership of the member
      And no representation of an Organization that left, or of a deleted person, lasts beyond today
      And every request that was answered as successful is stored completely with its history
      And a refused request stored nothing

      Examples:
        | other change                                                  |
        | another manager adds the same representation                   |
        | another manager ends the membership today                      |
        | "west" leaves the Project                                     |
        | the person is deleted                                         |

    @feature/people @feature/organizations @USER-FR-0013 @WORKSPACE-FR-0002 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0194: A representation that is added while its Project or its Organization is being archived is stored completely before the archiving or refused, and nothing is stored after the archiving was confirmed.

  Rule: Permission and history of representations

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0195: Each permission for the members of a Project allows only its own operations, by direct requests too.
      Given a User whose only Allow in a Project is to <permission>
      When they send every request that reads members, changes memberships and adds, changes, ends and removes representations
      Then only the requests to <permission> succeed
      And the refused ones store nothing

      Examples:
        | permission             |
        | view the members       |
        | change memberships     |
        | change representations |

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @USER-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0196: A manager who may change memberships but not representations can end a membership, and its representations end with it.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: PEOPLE-TC-0197: A Project Administrator can record representations in their Project and in no other, and an administrator or a member of a participating Organization without a grant in the Project can neither read nor change them.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0198: A representation of another person or another Project, named by its identity, reads as one that does not exist and is not changed or removed, also for a manager of both Projects.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0199: Whoever may view the members of a Project gets the names and keys of the Organizations that take part or are named in a representation, also of those that they cannot open and that left, and of no other, such as an invited one; whoever may not view the members gets none of them.

    @feature/people @feature/organizations @feature/audit @USER-FR-0013 @AUDIT-FR-0004 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0200: Every representation that is added, changed or removed leaves one audit event of the person that names the Project, the Organization, what changed and who did it.
      Given two members of a Project with a Current and an Upcoming representation of "west"
      When a manager <change>
      Then the history of each affected person has one event for each representation that changed or was removed
      And each event names the Project, "west" and the manager
      And a representation that stayed the same has no new event

      Examples:
        | change                                   |
        | changes the dates of one representation  |
        | removes one Upcoming representation      |
        | ends one membership today                |
        | ends the participation of "west"         |
        | deletes one of the two people            |

    @feature/people @feature/organizations @feature/audit @USER-FR-0013 @AUDIT-AC-0001 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0201: When the audit of a representation fails, the change that caused it is not stored either.
      Given a member with a Current representation of "west" and an audit that fails for representations
      When a manager <change>
      Then the request fails
      And the membership, the representation, the participation of "west" and the person are as before

      Examples:
        | change                           |
        | ends the representation          |
        | ends the membership              |
        | ends the participation of "west" |
        | deletes the person               |

  Rule: Representation on the page of a member

    @feature/people @feature/organizations @USER-UI-0009 @USER-FR-0013 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0202: A manager adds a representation, changes its dates, ends it and removes an Upcoming one in dialogs, and a refused one keeps the dialog open with every entered value and the reason; after a correction it is saved once.

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario Outline: PEOPLE-TC-0203: A refused representation says which rule it breaks.
      Given a manager entered a representation of "west" for a member
      When saving is refused because <cause>
      Then the dialog names that cause and no other
      And it keeps the Organization and the dates

      Examples:
        | cause                                                  |
        | a day lies outside the membership                      |
        | it shares a day with another representation of "west"   |
        | "west" left the Project meanwhile                      |
        | somebody else changed the representation meanwhile     |

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0204: Add representation offers exactly the Organizations that take part in the Project and are not archived, also those that the manager cannot open, and starts with today in UTC in every time zone of account and browser.

    @feature/people @feature/organizations @USER-UI-0009 @USER-BR-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0205: The Representation card lists Organization, dates and state with the newest start first, and says that a member without any representation takes part independently, which it does not say while loading or after a failure.

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0206: Somebody without a membership in the Project is told to add one first, and after it is added on the page a representation can be added without a reload.

    @feature/people @feature/organizations @USER-UI-0009 @USER-AC-0021 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0207: The dialog that ends a membership says that the representation ends with it only for somebody who has one, and after it is confirmed the card shows the new end date without a reload.

    @feature/people @feature/organizations @feature/access @USER-UI-0009 @USER-UI-0008 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0208: Each representation action is offered only to a manager who may use it, no action is offered in an archived Project, and a viewer who may view the members sees the representations without actions.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0008 @integration @medium @automated
    Scenario: PEOPLE-TC-0209: The list of the members of a Project gives for each member the Organizations that they represent today in UTC, and neither one whose representation ended yesterday nor one whose representation starts tomorrow.

    @feature/people @feature/organizations @USER-UI-0008 @USER-UI-0009 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0214: The Members page names every Organization that a member represents today beside that member, and none beside a member who represents nobody.

    @feature/people @feature/organizations @USER-UI-0009 @USER-BR-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0210: When saving a representation gets no answer, the dialog does not report success, and trying again or pressing Save twice never leaves it twice.

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0211: The dialogs of a representation can be used by keyboard alone and return the focus when they close.

    @feature/people @feature/organizations @USER-UI-0009 @USER-UI-0008 @visual @low @automated
    Scenario: PEOPLE-TC-0212: The Members page and the page of a member with several representations look as approved on desktop and mobile, in both themes, with the longest Organization names.

    @feature/people @feature/organizations @feature/access @USER-AC-0020 @USER-AC-0022 @USER-UI-0009 @e2e @high @automated
    Scenario: PEOPLE-TC-0213: A manager adds a person without any Organization as a member who represents two Organizations, the person can still not open either Organization, and after the contributing one is removed from the Project the member stays, its representation ends that day and it is no longer offered.

    @feature/people @feature/organizations @USER-UI-0008 @USER-UI-0009 @browser:touch @medium @automated
    Scenario: REPRESENTATION-TC-0001: On a narrow screen, the row of each member of a Project shows the membership and names every Organization that the member represents today, also with the longest names, without scrolling sideways.

    @feature/people @feature/organizations @USER-UI-0009 @browser:touch @high
    Scenario: REPRESENTATION-TC-0002: On a phone held sideways, a representation can be added, changed and ended: the title, fields, reason of a refusal and both buttons of each dialog can be scrolled completely into view and tapped.

    @feature/people @feature/organizations @USER-UI-0009 @USER-BR-0008 @browser:fine @high @automated
    Scenario Outline: REPRESENTATION-TC-0003: The dialogs of a membership say what happens to its representations before anything is saved.
      Given a member with <representation> within a membership of the Project
      When a manager <change>
      Then the dialog <says>

      Examples:
        | representation                 | change                                                                 | says                                                            |
        | a Current representation       | moves the end of the membership before the end of the representation   | says that the representation is shortened                        |
        | an Upcoming representation     | ends the membership before the representation starts                   | says that the representation is removed                          |
        | an Ended representation        | enters days for the membership that leave out the whole representation | says that it would lose every day and does not offer to save it |
        | no representation              | moves the end of the membership                                        | says nothing about representations                               |

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario: REPRESENTATION-TC-0004: The confirmation that removes an Upcoming membership says that its representations are removed too, and Cancel keeps both.

    @feature/people @feature/organizations @USER-UI-0009 @USER-BR-0008 @unit @medium @automated
    Scenario Outline: REPRESENTATION-TC-0005: Add representation suggests days within a membership.
      Given today is 2026-06-15 and a member whose memberships are <memberships>
      When a manager opens Add representation
      Then the suggested start date is <start> and the suggested end date is <end>

      Examples:
        | memberships                                     | start      | end        |
        | from 2026-01-01 without an end                  | 2026-06-15 | empty      |
        | from 2026-01-01 through 2026-12-31              | 2026-06-15 | 2026-12-31 |
        | from 2026-09-01 through 2026-10-31              | 2026-09-01 | 2026-10-31 |
        | 2024 as a whole and 2025-02-01 to 2025-03-31    | 2025-02-01 | 2025-03-31 |
