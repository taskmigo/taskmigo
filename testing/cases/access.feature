Feature: Roles and Statements
  Requirements: docs/product/access.md.

  Rule: Choosing where a Statement applies

    @feature/access @feature/organizations @AUTHORIZATION-FR-0020 @integration @high @automated
    Scenario: ACCESS-TC-0155: Each choice is stored and read back as chosen. In an Organization or a Project every choice except its own access scope is refused, also for a System Operator, and nothing is stored.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0020 @AUTHORIZATION-UI-0003 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0156: The choice of a draft in the playground is the one that is tested and stored, and a named Organization is offered by name unless it is archived.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0020 @integration @medium @automated
    Scenario: ACCESS-TC-0157: A Statement for an Organization that does not exist, or for a Project of another Organization, is refused and not stored.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0020 @AUTHORIZATION-FR-0010 @integration @medium @automated
    Scenario: ACCESS-TC-0158: In the playground, a draft with a choice and an input that names an Organization or a Project get the decision that the real request receives there.

    @feature/access @AUTHORIZATION-FR-0020 @integration @low @automated
    Scenario: ACCESS-TC-0159: A draft of Delegation scope is refused by the playground with a reason, and nothing is stored.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0003 @AUTHORIZATION-FR-0020 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0167: Inputs about work or access are decided in the chosen Organization, and those about the Instance never name one.

    @feature/access @AUTHORIZATION-UI-0001 @browser:fine @medium
    Scenario: ACCESS-TC-0161: Access rules shows in words where each rule applies, for every possible choice and in every interface language.

  Rule: Statements

    @feature/access @AUTHORIZATION-FR-0009 @integration @medium @automated
    Scenario: ACCESS-TC-0041: Creating stores the Statement, and the list shows it.

    @feature/access @AUTHORIZATION-AC-0012 @integration @high @automated
    Scenario: ACCESS-TC-0042: [#630] [#635] A Statement that cannot be evaluated is refused with the reason, and nothing is stored.

    @feature/access @AUTHORIZATION-FR-0009 @integration @medium @automated
    Scenario: ACCESS-TC-0043: A code that exists is refused, also when two requests use it at once.

    @feature/access @AUTHORIZATION-FR-0009 @integration @high @automated
    Scenario: ACCESS-TC-0044: Deleting removes the Statement and its assignments, not the Roles.

    @feature/access @AUTHORIZATION-BR-0012 @unit @high @automated
    Scenario: ACCESS-TC-0045: A target that would take the matcher too long is refused.

    @feature/access @AUTHORIZATION-UI-0001 @browser:fine @low
    Scenario: ACCESS-TC-0046: The Access rules list shows its rules, and tells loading, empty, denied and failed apart.

    @feature/access @AUTHORIZATION-UI-0001 @browser:touch @medium @automated
    Scenario: ACCESS-TC-0280: On a narrow screen, the Access rules list scrolls inside its own table up to Applies to, so effect, scope and target of each rule can be read while the page itself does not scroll sideways.

  Rule: Roles

    @feature/access @AUTHORIZATION-FR-0009 @integration @medium @automated
    Scenario: ACCESS-TC-0047: Creating accepts child Roles and Statements, and refuses a code that exists.

    @feature/access @AUTHORIZATION-FR-0009 @integration @high @automated
    Scenario: ACCESS-TC-0048: An unknown child Role or Statement changes nothing.

    @feature/access @AUTHORIZATION-AC-0017 @integration @high @automated
    Scenario: ACCESS-TC-0049: Saving replaces the profile and assignments, and a cycle changes nothing.

    @feature/access @AUTHORIZATION-FR-0016 @integration @medium
    Scenario: ACCESS-TC-0050: Two edits that are each valid but form a cycle together leave no cycle.

    @feature/access @feature/audit @AUTHORIZATION-FR-0016 @unit @medium @automated
    Scenario: ACCESS-TC-0051: A change is audited once, and a save without a change is not.

    @feature/access @AUTHORIZATION-AC-0018 @integration @high @automated
    Scenario: ACCESS-TC-0052: Deleting removes only the Role and its links, and an installed Role is refused.

    @feature/access @AUTHORIZATION-AC-0018 @AUTHORIZATION-FR-0009 @AUTHORIZATION-FR-0011 @integration @high @automated
    Scenario: ACCESS-TC-0053: [#690] Nobody changes what an installed Role allows: replacing its Statements, adding one from a draft or deleting one that it has is refused, also when a custom Role shares it, and nothing changes.

    @feature/access @AUTHORIZATION-BR-0023 @integration @high @automated
    Scenario: ACCESS-TC-0054: A Role gives the access of all its descendants once, also with shared paths.

    @feature/access @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0055: The details show Statements with their effect, and an installed Role has no edit action.

    @feature/access @AUTHORIZATION-FR-0016 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: ACCESS-TC-0226: A Role's page offers Delete for a Role that is not Built-in and none for a Built-in Role, also to a System Operator, and none to a User whom UI Statements do not let delete Roles.

    @feature/access @AUTHORIZATION-UI-0002 @AUTHORIZATION-AC-0018 @e2e @medium
    Scenario: ACCESS-TC-0227: Delete on a Role's page shows the confirmation of the Roles list, naming only that Role, and nothing is deleted before it is confirmed. After success the User is on the Roles list, is told the result and no longer finds the Role.

    @feature/access @AUTHORIZATION-UI-0002 @AUTHORIZATION-BR-0037 @browser:fine @high @automated
    Scenario: ACCESS-TC-0228: A refused or failed deletion from a Role's page keeps the User on the page, names the Role with the reason and can be tried again, also when a Delegation rule refuses it.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @e2e @high
    Scenario: ACCESS-TC-0229: Deleting from the page of an Organization's Group or Role deletes it in that Organization and returns to the list of the same Organization, not the Instance's or the default one.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: ACCESS-TC-0230: The pages of an Organization's Groups and Roles offer no Delete for the managed Role, in an archived Organization, or to a User whom UI Statements do not let delete them there, whatever they may delete in the Instance.

    @feature/access @AUTHORIZATION-UI-0002 @browser:touch @medium
    Scenario: ACCESS-TC-0281: On a narrow screen, two Roles with the same name can be told apart in the list, because each shows its code beside its description.

    @feature/access @AUTHORIZATION-UI-0002 @browser:touch @high @automated
    Scenario: ACCESS-TC-0282: With touch, tapping the checkbox of a Role in the compact list selects only that Role and does not open it, and the confirmation of Delete names exactly the selected Roles.

    @feature/access @AUTHORIZATION-UI-0002 @browser:touch @medium
    Scenario: ACCESS-TC-0291: With touch, the checkbox of each Role in the compact list is a target of at least 44 x 44 pixels.
