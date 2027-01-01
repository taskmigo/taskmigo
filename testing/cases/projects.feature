Feature: Projects
  Requirements: docs/product/workspace.md.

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
