Feature: Access to an Organization
  Requirements: docs/product/workspace.md.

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

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:touch @medium @automated
    Scenario: ORGANIZATION-ACCESS-TC-0001: On a narrow screen, each person in the directory still shows Direct or Indirect and every relationship with its source, and each Project its key, every listed Organization with its role and a mark when it is archived.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:touch @medium @automated
    Scenario: ORGANIZATION-ACCESS-TC-0002: With touch on a narrow screen, taps turn the Organizations below on, change the view, the source, the kind of relationship and the page, and the results and their number follow.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:touch @medium
    Scenario: ORGANIZATION-ACCESS-TC-0003: With touch, the switch, the views and the choices of a source and of a kind of relationship in the directory, each option of these choices included, have targets at least 44 pixels high.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0358: The directory tells loading, no result and failure with a retry apart, and a failure never appears as a shorter list with a smaller number.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @WORKSPACE-FR-0006 @e2e @high @automated
    Scenario: WORKSPACE-TC-0359: A manager opens the directory of a parent Organization, includes those below, finds a contractor of a child's Project once as Indirect with its source, and the same after a reload.

    @feature/organizations @feature/access @WORKSPACE-FR-0006 @WORKSPACE-UI-0013 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0360: In a workspace with only the default Organization, its directory lists its people and its Projects with that Organization as their source.

    @feature/organizations @feature/access @WORKSPACE-UI-0013 @visual @low @automated
    Scenario: WORKSPACE-TC-0361: The directory with several long sources per row looks as approved on desktop and mobile, in both themes.
