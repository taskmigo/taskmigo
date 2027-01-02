Feature: Memberships and engagements
  Requirements: docs/product/people.md.

  Rule: Memberships and engagements

    @feature/people @feature/access @feature/organizations @USER-BR-0006 @USER-AC-0014 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0098: Recording, changing, ending or removing a membership or an engagement leaves every request of the person allowed or refused as before, and changes no Group, Role or Statement of anybody.

    @feature/people @feature/organizations @USER-BR-0006 @USER-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0099: A person with a Contractor engagement and no membership is listed with that engagement and with Membership none, in one Organization while being an Employee in another.

    @feature/people @feature/organizations @USER-BR-0006 @USER-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0100: Nothing records a membership or an engagement by itself: not the other record, not a Group or Role there, not being named as administrator, not a record in a parent, child or sibling Organization, and not a Project.

    @feature/people @feature/organizations @USER-AC-0015 @USER-BR-0006 @integration @high @automated
    Scenario: PEOPLE-TC-0101: Ending the membership in one of two root Organizations leaves the other Current, and moving an Organization under another one changes no record.

    @feature/people @feature/organizations @USER-BR-0007 @unit @high @automated
    Scenario Outline: PEOPLE-TC-0102: A record is Upcoming, Current or Ended by the date in UTC, also on its first and last day and in a year with 29 February.
      Given a record that starts on <start> and ends on <end>
      When the time is <now>
      Then the record is <state>

      Examples:
        | start      | end        | now                       | state    |
        | 2028-02-29 | 2028-03-01 | 2028-02-28T23:59:59Z      | Upcoming |
        | 2028-02-29 | 2028-03-01 | 2028-02-29T00:00:00Z      | Current  |
        | 2028-02-29 | 2028-03-01 | 2028-03-01T23:59:59Z      | Current  |
        | 2028-02-29 | 2028-03-01 | 2028-03-02T00:00:00Z      | Ended    |
        | 2028-02-29 | 2028-02-29 | 2028-02-29T12:00:00Z      | Current  |
        | 2028-02-29 | no date    | 2040-01-01T00:00:00Z      | Current  |
        | 2028-02-29 | no date    | 2028-02-29T06:00:00+07:00 | Upcoming |

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0103: A record without a start date, with a date that does not exist, or with an end date before its start date is refused and stores nothing, when it is added and when it is changed; an end date equal to the start date is accepted.

    @feature/people @feature/organizations @USER-BR-0007 @USER-AC-0016 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0104: A record that shares a day with another membership, or with another engagement of the same type, is refused, and one that only touches it is accepted.
      Given a person whose only <existing> runs from <from> to <to>
      When a manager adds a <new> from <start> to <end>
      Then the request is <result>
      And a refused request leaves the records and the history as they were

      Examples:
        | existing   | from       | to         | new        | start      | end        | result   |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-06-30 | no date    | refused  |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-07-01 | no date    | accepted |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-01-01 | 2026-03-01 | refused  |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-01-01 | 2026-02-28 | accepted |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-04-01 | 2026-04-30 | refused  |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-01-01 | no date    | refused  |
        | membership | 2026-03-01 | no date    | membership | 2030-01-01 | no date    | refused  |
        | Contractor | 2026-03-01 | no date    | Contractor | 2026-04-01 | no date    | refused  |
        | Contractor | 2026-03-01 | no date    | Employee   | 2026-04-01 | no date    | accepted |
        | Contractor | 2026-03-01 | no date    | membership | 2026-04-01 | no date    | accepted |

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0105: Changing the dates of a record so that it shares a day with another membership or engagement of its type is refused and leaves both unchanged; its own earlier dates never count against it.

    @feature/people @feature/organizations @USER-AC-0016 @USER-FR-0010 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0106: Two changes at once never leave memberships, or engagements of one type, that share a day.
      Given a person with <records> in an Organization
      When one manager sends a request to <first>
      And another manager sends a request to <second> at the same time
      Then no two of these records share a day
      And every request that was answered as successful is stored completely with one audit event
      And a refused request stored nothing

      Examples:
        | records                                              | first                           | second                                 |
        | no record                                            | add a membership from 1 March   | add a membership from 1 April          |
        | no record                                            | add a Guest from 1 March        | add a Guest from 1 April               |
        | a membership until 31 March                          | remove its end date             | add a membership from 1 April          |
        | memberships until 31 March and from 1 May to 30 June | end the first one on 30 April   | start the second one on 15 April       |

    @feature/people @feature/organizations @USER-AC-0016 @USER-BR-0007 @integration @medium @automated
    Scenario: PEOPLE-TC-0107: Two managers who add engagements of different types to one person at once both succeed.

    @feature/people @feature/organizations @feature/audit @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0108: A record is removed only while it is Upcoming: once its start date has come in UTC the removal is refused, also from a page that was opened before, and the record and its history stay.

    @feature/people @feature/organizations @USER-FR-0010 @USER-BR-0006 @integration @medium @automated
    Scenario: PEOPLE-TC-0109: An engagement keeps its type: a change that names another one is refused or without effect on it, and no type other than Employee, Contractor, Partner and Guest is accepted.

    @feature/people @feature/organizations @USER-AC-0017 @USER-BR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0110: Somebody who comes back gets a new record, and the Ended one keeps its identity and dates.

    @feature/people @feature/organizations @USER-AC-0017 @USER-BR-0006 @integration @high @automated
    Scenario: PEOPLE-TC-0111: Ending a membership leaves the person's Groups, Roles and engagements in the Organization, and they can still do what these allow.

    @feature/people @feature/access @feature/organizations @USER-FR-0010 @AUTHORIZATION-FR-0018 @integration @medium @automated
    Scenario: PEOPLE-TC-0112: A manager records, changes and ends their own membership and engagements, and still cannot change their own Groups and Roles.

    @feature/people @feature/organizations @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0113: Recording something about a suspended, disabled, retained or erased person or the System User is answered exactly as for a person that does not exist and stores nothing, also for a System Operator.

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0152: A request that moves the start of a started record after today, or that leaves an Ended record with no end date or with one from today on, is refused and changes nothing; other corrections of these dates are saved.

    @feature/people @feature/organizations @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0153: A change of a record that another manager changed since it was read is refused, and the other manager's dates stay.

  Rule: Permission for the people of an Organization

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @USER-FR-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0114: Each permission allows only its own operations, by direct requests too.
      Given a User whose only Allows in an Organization are for <permission>
      When they send every request that lists, adds, changes, ends and removes memberships and engagements, finds a person by username, lists and changes access there, and creates and changes a User
      Then only the requests for <permission> succeed
      And the refused ones store nothing

      Examples:
        | permission                 |
        | memberships                |
        | engagements                |
        | the access of people there |
        | finding by username        |
        | People of the Instance     |

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0115: An engagement cannot be read, changed or removed through the operations for memberships, nor a membership through those for engagements.

    @feature/people @feature/organizations @feature/access @USER-AC-0015 @USER-FR-0010 @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0116: A record of another Organization or of another person, named by its identity, reads as one that does not exist and is not changed or removed, also for a manager of both Organizations.

    @feature/people @feature/access @feature/organizations @AUTHORIZATION-BR-0034 @USER-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0117: Without a named Organization, or with an unknown one, a Project or one in which the manager has nothing, every request about memberships and engagements is refused like missing permission and never falls back to another Organization.

    @feature/people @feature/access @feature/organizations @USER-AC-0015 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0118: A manager of a parent Organization without a grant in its child can neither see nor change the records of the child, and the other way round.

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0119: In an archived Organization the records can be read, and adding, changing, ending and removing one is refused, also for a System Operator; after restoring they work again.

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0120: A change of a record that arrives while its Organization is being archived is refused and stores nothing, and one that is being saved is kept completely.

    @feature/people @feature/audit @feature/organizations @feature/access @USER-FR-0010 @AUDIT-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0121: Adding, changing, ending and removing a record each leave one audit event that names the Organization, the person, what changed and who did it; a refused or unchanged request leaves none.

    @feature/people @feature/audit @feature/organizations @feature/access @USER-FR-0010 @AUDIT-AC-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0122: When the audit fails, no membership or engagement is added, changed or removed.

  Rule: Deleting a person with records

    @feature/people @feature/organizations @USER-AC-0019 @USER-BR-0007 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0123: Deleting a person ends every Current record that day, removes every Upcoming one and leaves Ended ones unchanged, in every Organization.
      Given a retention period of <days> days
      And a person with memberships and engagements in two active Organizations and an archived one
      And in each of them one record is Ended, one Current without an end date, one Current that ends next month and one Upcoming
      When the person is deleted
      Then each Current record has today in UTC as its end date
      And each Upcoming record is gone
      And each Ended record has its earlier dates

      Examples:
        | days |
        | 30   |
        | 0    |

    @feature/people @feature/organizations @USER-BR-0007 @USER-RETENTION-FR-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0124: When the deletion of a person fails, all their records stay as they were, together with their access.

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0125: A record that is added or changed while the person is being deleted leaves them without a Current or Upcoming record that lasts beyond that day.

    @feature/people @feature/audit @feature/organizations @USER-BR-0007 @USER-RETENTION-FR-0010 @AUDIT-FR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0126: Erasing a retained person later keeps their Ended records with the stable identity, does not move their end dates, and leaves no username or name in the records or their history.

  Rule: List of the people of an Organization

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0127: For a viewer with every permission there, in an Organization that manages no account, the list has each ACTIVE person once who has a membership or an engagement of any date, or a Group or a Role there, and nobody else, in the pages and in the total.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0128: Suspended, disabled and retained people whom the Organization does not manage are missing from the items and the total, also while records of theirs are stored.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0129: A viewer who may not list access there gets no Groups or Roles of anybody, and neither the list, its total, its search nor a direct request tells that somebody has only those.

    @feature/people @feature/organizations @USER-FR-0011 @USER-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0130: The records, Groups and Roles that a person has in another Organization, a child or the Instance appear neither in the list nor on the person's page, and change neither state nor total.

    @feature/people @feature/organizations @USER-FR-0011 @integration @medium @automated
    Scenario: PEOPLE-TC-0131: The search finds people by a part of their username or name, finds wildcard characters such as % and _ as text, and counts only what it found.

    @feature/people @feature/organizations @USER-FR-0011 @integration @medium @automated
    Scenario: PEOPLE-TC-0132: A person's page has every membership and engagement, newest first, also when there are more than one page of a list holds.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario Outline: PEOPLE-TC-0133: The list shows Member, Upcoming, Former member or none, and only the types of engagement that are Current.
      Given a person whose only membership is <membership>
      And whose engagements are <engagements>
      When a manager opens People of the Organization
      Then Membership shows <shown>
      And Engagement shows <types>

      Examples:
        | membership | engagements                              | shown         | types                 |
        | Current    | a Current Employee                       | Member        | Employee              |
        | Upcoming   | an Upcoming Employee                     | Upcoming      | no type               |
        | Ended      | an Ended Employee and a Current Partner  | Former member | Partner               |
        | none       | a Current Contractor and a Current Guest | none          | Contractor and Guest  |

    @feature/people @feature/access @feature/organizations @USER-UI-0008 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0134: Memberships, engagements, Groups and Roles are shown only to a viewer to whom UI Statements show them, in the list and on the person's page, and the actions only to one who may use them.

    @feature/people @feature/organizations @USER-UI-0008 @USER-FR-0011 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0135: After switching the Organization, the list and an open person's page never show records of the earlier one, also when its answer arrives late.

    @feature/people @feature/access @feature/organizations @USER-UI-0008 @AUTHORIZATION-UI-0006 @WORKSPACE-UI-0002 @visual @low @automated
    Scenario: PEOPLE-TC-0136: The People entry, the list and a person's page look as approved on desktop and mobile, in both themes.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0154: The page of somebody who has nothing in the Organization and is not managed by it opens for a manager who may list People or find them by username, and is answered to any other viewer like that of an unknown person.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0159: Somebody whose only Groups and Roles are in a Project is not among the people of its Organization, and is not counted there.

    @feature/people @feature/organizations @USER-UI-0008 @browser:touch @medium @automated
    Scenario: MEMBERSHIPS-TC-0001: On a narrow screen, a person's row in People of an Organization shows the same name, username, Membership, Current engagements, Groups and Roles as the table, and tapping the name opens that person in the same Organization.

  Rule: Add a person to an Organization

    @feature/people @feature/organizations @USER-FR-0012 @USER-AC-0018 @integration @high @automated
    Scenario: PEOPLE-TC-0137: The exact username of an ACTIVE person whom the access rules let the manager see finds that person alone; a part of a username, a name, an email address or a wildcard finds nobody.

    @feature/people @feature/organizations @USER-FR-0012 @USER-AC-0018 @integration @high @automated
    Scenario: PEOPLE-TC-0138: An unknown username and that of a suspended, disabled, retained, erased, hidden or protected account get the same status, code, text and headers apart from the Request ID.

    @feature/people @feature/organizations @feature/audit @USER-FR-0012 @USER-AC-0018 @integration @medium @automated
    Scenario: PEOPLE-TC-0139: Finding a person by username stores no record, grant, account or audit event about them, and sends no message.

    @feature/people @feature/organizations @USER-UI-0008 @USER-AC-0018 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0140: Add person offers the list of People to a manager who may list them and the username field to one who may not, and either way opens the page of the chosen person in the same Organization.

    @feature/people @feature/organizations @USER-UI-0008 @USER-FR-0012 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0141: A username that is not found keeps what was entered and says so without a reason, and a failed request is told apart from it and can be tried again.

    @feature/people @feature/organizations @USER-AC-0014 @USER-AC-0017 @USER-AC-0018 @e2e @high @automated
    Scenario: PEOPLE-TC-0142: An Organization manager who may not list People adds a person by username, records a Contractor engagement and later a membership, ends the membership and records a new one, and all of it is still there after a reload.

  Rule: Page of a person in an Organization

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0143: A refused record, such as one that overlaps, keeps the dialog open with every entered value and the reason; after a correction it is saved once.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0144: When saving a record gets no answer, the dialog does not report success, and trying again never leaves the record twice.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0145: Pressing Save twice quickly in a dialog of a record sends one request.

    @feature/people @feature/organizations @USER-UI-0008 @USER-AC-0017 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0146: Ending the membership of somebody who has Groups or Roles there says before it is confirmed that they keep that access, and the person's page still says so afterwards.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @high @automated
    Scenario Outline: PEOPLE-TC-0147: The cards show the dates that were chosen and the state by the date in UTC, whatever the time zone of the account and of the browser.
      Given an account and a browser in the time zone <zone>
      And the time is <now>
      When a manager records a membership from <start>
      Then the request contains <start>
      And the card shows <start> as its start date and the state <state>

      Examples:
        | zone                | now                  | start      | state    |
        | Asia/Ho_Chi_Minh    | 2026-12-30T23:30:00Z | 2026-12-30 | Current  |
        | Asia/Ho_Chi_Minh    | 2026-12-30T23:30:00Z | 2026-12-31 | Upcoming |
        | America/Los_Angeles | 2026-12-31T02:00:00Z | 2026-12-31 | Current  |
        | America/Los_Angeles | 2026-12-31T02:00:00Z | 2027-01-01 | Upcoming |

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0148: Remove is offered only for an Upcoming record, and when the record has started meanwhile the refusal is explained and the record stays shown.

    @feature/people @feature/organizations @USER-UI-0008 @WORKSPACE-FR-0004 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0149: In an archived Organization the list and the cards are shown without any action, and a dialog that was open when it was archived keeps its values and says why the save is refused.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0150: Loading, no record, refused and failed are told apart in each card, and one failing card leaves the others usable.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0151: The dialogs of a record can be used by keyboard alone and return the focus when they close.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0155: A change of dates that is refused because the record has started or has Ended says so, and does not blame an overlap or another manager.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0156: When reading the records again fails after they were shown, the person's page has one Membership card and one Engagements card.

    @feature/people @feature/organizations @USER-UI-0008 @WORKSPACE-UI-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0157: Reading the records again after they failed to load keeps the Groups and Roles that were added or removed on the page but not saved yet.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0158: A viewer who may see the people but not their access is told that reading the records failed and can try again, and is not told that the person is unavailable.

    @feature/people @feature/organizations @USER-UI-0008 @USER-AC-0017 @browser:touch @high
    Scenario Outline: MEMBERSHIPS-TC-0002: On a phone held sideways, every dialog of a membership or an engagement can be read and completed.
      Given a viewport of 667 x 375 and a person who has Groups in the Organization
      When a manager opens the dialog that <action> and the server refuses what they save
      Then the title, the fields, <notice> and the reason of the refusal can be scrolled completely into view
      And both buttons can be scrolled completely into view and tapped

      Examples:
        | action                        | notice                                       |
        | adds an engagement            | the type                                     |
        | changes the dates of a record | both dates                                   |
        | ends the membership           | the notice that the person keeps that access |

  Rule: Consolidated People of an Organization and its descendants

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-FR-0008 @WORKSPACE-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0215: The people of an Organization directory come from the Organization alone until those below are included, and then from every level below, never from a parent, a sibling or an unrelated root.
      Given an Organization with four levels below it, one of them archived, with Projects that some of them own or only contribute to
      And people with a membership, only an engagement or only a membership in such a Project, and others only in the parent, a sibling and an unrelated root
      When a User who may read all of these opens the directory without and then with the Organizations below
      Then without them only people of the Organization and of its Projects are listed
      And with them also those of all four levels and their Projects, and nobody from elsewhere

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @WORKSPACE-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0216: The directory lists a person with several relationships once, with each relationship that the User may see and its source, and the total and pages count the person once.
      Given a person with a membership of two sources, two engagement types of a third, a membership of a Project in which two sources take part and representations of one of them
      When a User who may read all of these pages through the directory with two people per page
      Then the person is on exactly one page and counted once
      And each membership, each engagement type and the Project with its participating and represented sources is listed

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0217: A person is Direct exactly when they have a current membership or engagement of the Organization itself, so a member of only its own Project and a person known only from below are Indirect.

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0218: Only relationships that are current by the date in UTC make somebody listed or are shown: one that starts or ends today counts, one that ended yesterday or starts tomorrow does not, also for Project memberships and representations.
      Given people whose only relationship or representation starts today, ends today, ended yesterday or starts tomorrow
      When the directory is read while the account's time zone has another date than UTC
      Then only what starts or ends today in UTC, or spans it, is listed and counted

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0219: Suspended, disabled, retained and erased people and the System User are in no directory and no total, and somebody who has only Groups or Roles is not listed.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @USER-BR-0006 @WORKSPACE-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0220: Reading, searching and filtering a directory records no membership, engagement, representation, Role, Group or grant, and lets neither the reader nor the listed people open anything that was refused before.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0221: Permission in a parent alone gives no relationship, name or count of an Organization below it or of its Projects, also by direct requests with every search, filter and page.
      Given a User who may read the directory and the people of a parent and has no grant below it
      When they include the Organizations below, search for a person of a child, narrow to the child and page past the end
      Then only the parent's own people are returned and counted
      And asking for the child as a source is answered like asking for an unknown Organization

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0222: A refused source in the middle of a hierarchy is left out without a trace, the permitted sources below it still count, and nobody shows a relationship of it.
      Given A with B below it and C below B, and a User who may read the people of A and C but not of B
      And a person who is in A, B and C and another who is only in B
      When the User opens the directory of A with the Organizations below
      Then the first person is listed with A and C only, and the second is neither listed, counted nor found
      And B is not named, offered as a source or given as the parent of C

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0223: Members of a Project appear only to a User who may list Projects in a participating source and view the members of that Project, and either permission alone shows none of them.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @integration @high @automated
    Scenario: PEOPLE-TC-0224: A directory names no Organization that the User cannot read, not as a participant of a member's Project and not as one that the member represents.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: PEOPLE-TC-0225: A Deny on a source, a Project or a person, also one of the Instance that applies there and also for a System Operator, removes what it covers before merging, counting and paging.
      Given a User who is allowed to read every source
      When a matching Deny covers the people of one child, the members of one Project or one person in one source
      Then items, relationships, Direct or Indirect, total and pages are those of what remains
      And every page before the last one is full

    @feature/people @feature/organizations @feature/access @feature/search @WORKSPACE-FR-0008 @WORKSPACE-BR-0006 @integration @medium @automated
    Scenario: PEOPLE-TC-0226: People are searched by name and username and ordered by name across all sources, wildcard characters are found as text, and pages hold every match once, also with equal names.

    @feature/people @feature/organizations @feature/access @feature/search @WORKSPACE-FR-0008 @integration @medium @automated
    Scenario: PEOPLE-TC-0227: Narrowing to a source or to a kind of relationship keeps the people who have such a relationship, still shows all of theirs, and counts only those people.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0016 @integration @high @automated
    Scenario: PEOPLE-TC-0228: After an Organization moves, the next directory of the old parent no longer shows what came through it and that of the new parent does, with every record unchanged.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @integration @medium
    Scenario: PEOPLE-TC-0229: A move that happens while a directory is being read gives items and a total that both belong to the hierarchy before it or both to the one after it.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0230: An ended membership or participation, a deleted or suspended person and a revoked permission are gone from the next request of every directory, and another User's earlier result is never returned.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @e2e @medium
    Scenario: PEOPLE-TC-0231: A record or permission that is changed through one server is followed by the next directory read from another server.
