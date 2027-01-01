Feature: Groups
  Requirements: docs/product/people.md.

  Rule: See the Global Group

    @feature/people @feature/access @feature/search @USER-BR-0005 @AUTHORIZATION-BR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0078: A User with only the installed access lists only the Global Group, with a total of one, also when filtering, sorting or paging while other Groups exist.

    @feature/people @feature/access @USER-BR-0005 @AUTHORIZATION-FR-0009 @integration @high @automated
    Scenario: PEOPLE-TC-0079: A User with only the installed access cannot open, change or delete any Group, Global included, by a direct request.

    @feature/people @USER-BR-0005 @USER-UI-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0080: A manager who may register people and has no Group grant of their own gets Global from the Group lookup of Add person and from its Group picker.

    @feature/people @feature/access @USER-BR-0005 @AUTHORIZATION-BR-0004 @integration @medium @automated
    Scenario: PEOPLE-TC-0081: A User whose Role lets them see certain other Groups lists those and Global, and no others.

    @feature/people @feature/access @feature/organizations @USER-BR-0005 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0082: A User with only the installed access and no grant in an Organization or a Project is refused its Group list as before.

    @feature/people @feature/access @USER-BR-0005 @AUTHORIZATION-FR-0009 @integration @medium @automated
    Scenario: PEOPLE-TC-0083: A User with only the installed access whom a Deny keeps from listing Groups, or from seeing Global, no longer gets Global from the Group list.

    @feature/people @USER-BR-0005 @GROUP-UI-0002 @e2e @medium
    Scenario: PEOPLE-TC-0084: A User with only the installed access opens Groups from the navigation, sees Global alone, and on following it is told that the page is unavailable.

  Rule: Groups

    @feature/people @GROUP-FR-0002 @integration @medium @automated
    Scenario: PEOPLE-TC-0043: Creating accepts children and Roles, and refuses a code that exists or an unknown link.

    @feature/people @GROUP-FR-0003 @GROUP-AC-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0044: Saving replaces the profile and links, and a cycle changes nothing.

    @feature/people @GROUP-BR-0001 @integration @medium
    Scenario: PEOPLE-TC-0045: Two edits that are each valid but form a cycle together leave no cycle.

    @feature/people @GROUP-AC-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0046: Deleting removes the Group, its links and the access its members had through it. An installed Group is refused.

    @feature/people @GROUP-UI-0001 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0047: Select all skips built-in Groups, and a failed deletion stays selected.

    @feature/people @GROUP-UI-0002 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0048: A refused save keeps the form, and a hidden Group reads the same as a missing one.

    @feature/people @GROUP-UI-0002 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0049: After a Group is added, another click before the list opens sends nothing.

    @feature/people @feature/access @GROUP-UI-0002 @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0050: The access of a new Group or Role cannot be changed while it is sent and before the list opens, and the list opens.

    @feature/people @GROUP-FR-0003 @GROUP-AC-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0071: Nobody, including a System Operator, can rename, edit or delete Global or change its Roles or child Groups by a direct request.

    @feature/people @GROUP-UI-0001 @browser:touch @medium
    Scenario: GROUPS-TC-0001: On a narrow screen, each row of the Groups list shows the name, the code and the description of the Group, and marks a Built-in one, which cannot be selected.

    @feature/people @GROUP-UI-0002 @browser:fine @medium @automated
    Scenario: GROUPS-TC-0002: When child Groups are chosen on the edit page of a Group, the Group itself and every Group that already contains it cannot be chosen.
