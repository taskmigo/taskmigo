Feature: Shared Projects
  Requirements: docs/product/workspace.md.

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

    @feature/organizations @WORKSPACE-UI-0012 @browser:touch @medium @automated
    Scenario: SHARED-PROJECTS-TC-0001: On a narrow screen, the Organizations dialog of a Project with many Organizations stays inside the window, and the actions of the last one, the form to invite and Close can be scrolled to and tapped.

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
