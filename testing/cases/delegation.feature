Feature: Delegating access
  Requirements: docs/product/access.md.

  Rule: Installed Roles

    @feature/access @AUTHORIZATION-FR-0009 @integration @medium @automated
    Scenario: ACCESS-TC-0021: Installing grants the installed Statements to System Operator and Administrator.

    @feature/access @AUTHORIZATION-FR-0009 @unit @high @automated
    Scenario: ACCESS-TC-0022: An upgrade still replaces the name and the Statements of an installed Role.

    @feature/access @AUTHORIZATION-FR-0009 @integration @high
    Scenario: ACCESS-TC-0023: Signed in as Administrator, every operation answers as the installed rules say.

    @feature/access @feature/people @feature/tickets @feature/audit @AUTHORIZATION-FR-0009 @USER-BR-0005 @integration @high
    Scenario: ACCESS-TC-0024: Signed in as Basic User, every operation is refused except listing Groups and the history of a Ticket they created.

    @feature/access @feature/search @AUTHORIZATION-BR-0004 @integration @high
    Scenario: ACCESS-TC-0025: An Administrator never finds the System User in People, by list, filter, address or total.

    @feature/access @AUTHORIZATION-FR-0010 @AUTHORIZATION-FR-0015 @integration @high @automated
    Scenario: ACCESS-TC-0026: Administrator carries the Deny for the playground and the ACL log.

  Rule: Giving the System Operator Role

    @feature/access @AUTHORIZATION-FR-0017 @AUTHORIZATION-AC-0019 @integration @high @automated
    Scenario: ACCESS-TC-0027: An Administrator, and a manager with a custom Role in the Global Group, cannot give it to a person, Group or Role, new or existing, directly or through what brings it, and nothing is stored.

    @feature/access @AUTHORIZATION-FR-0017 @AUTHORIZATION-AC-0019 @integration @high @automated
    Scenario: ACCESS-TC-0028: A System Operator gives it in all these ways, and the person who got it can give it on.

    @feature/access @AUTHORIZATION-FR-0017 @integration @medium @automated
    Scenario: ACCESS-TC-0029: Whoever has it only through a Group, a child Group or a parent Role can give it.

    @feature/access @AUTHORIZATION-FR-0017 @integration @high @automated
    Scenario: ACCESS-TC-0030: A manager who lost it cannot give it with the sign-in they still have.

    @feature/access @AUTHORIZATION-FR-0017 @AUTHORIZATION-AC-0019 @integration @high @automated
    Scenario: ACCESS-TC-0031: A person, Group or Role that has it directly keeps it when an Administrator changes something else.

    @feature/access @AUTHORIZATION-FR-0017 @integration @medium @automated
    Scenario: ACCESS-TC-0032: The same holds for one that has it only through a Group or another Role.

    @feature/access @AUTHORIZATION-FR-0017 @integration @medium @automated
    Scenario: ACCESS-TC-0033: An Administrator can remove it, but not add it again.

    @feature/access @AUTHORIZATION-FR-0017 @integration @high @automated
    Scenario: ACCESS-TC-0082: An Administrator still gives the Administrator Role, directly and through a Group or Role that brings it.

    @feature/access @AUTHORIZATION-FR-0017 @AUTHORIZATION-BR-0009 @integration @high @automated
    Scenario: ACCESS-TC-0034: A request whose lists are repeated, malformed or in another character set is refused, and nothing is stored.

    @feature/access @AUTHORIZATION-BR-0009 @unit @high @automated
    Scenario: ACCESS-TC-0035: A failed search for the Roles refuses the request.

    @feature/access @AUTHORIZATION-FR-0017 @unit @high @automated
    Scenario: ACCESS-TC-0036: After a rule has read the request, the operation still gets all of it, also when it is very large.

    @feature/access @AUTHORIZATION-FR-0017 @AUTHORIZATION-BR-0009 @integration @high @automated
    Scenario: ACCESS-TC-0037: A signed-in person without this access who sends thousands of made-up Groups is refused after a few queries.

    @feature/access @AUTHORIZATION-FR-0017 @integration @high @automated
    Scenario: ACCESS-TC-0038: A migration gives Basic User and Administrator the Denies of this rule.

    @feature/access @AUTHORIZATION-FR-0017 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0039: A refused save of a Group or Role says that it is not allowed and keeps what was entered.

    @feature/access @AUTHORIZATION-FR-0017 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0040: A refused save of a person, and a refused creation of a person, Group or Role, does the same.

  Rule: Giving no more access than delegated

    @feature/access @feature/tickets @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0036 @integration @high @automated
    Scenario: ACCESS-TC-0083: An Administrator cannot give access to the ACL log, the playground, the effective Statements of a User or the comment retention, a Statement that applies outside the Instance, or a Delegation Allow of their own making. Each is refused on every way: creating a Statement, and giving it by Statement, Role, child Role, Group or child Group to a new or existing person, Group or Role. Nothing is stored.

    @feature/access @feature/tickets @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0038 @integration @high @automated
    Scenario: ACCESS-TC-0084: An Administrator cannot give a person more of a kept operation than they have: a permission to change the comment retention to one who may only read it, or an Allow without a condition to one whose Allow has a condition.

    @feature/access @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0038 @integration @medium
    Scenario: ACCESS-TC-0085: An Administrator cannot give a Group or a Role more of a kept operation than it has.

    @feature/access @AUTHORIZATION-BR-0036 @AUTHORIZATION-FR-0011 @integration @medium
    Scenario: ACCESS-TC-0086: A manager who may use the playground but has no Delegation Allow is refused creating a Statement from a draft, with and without Roles.

    @feature/access @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0037 @integration @high @automated
    Scenario: ACCESS-TC-0087: An Administrator cannot remove a Deny that keeps somebody from such access, while the Allow stays: by deleting the Statement, taking it from a Role, taking away the Role, child Role, Group or child Group that brings it, or deleting that Role or Group.

    @feature/access @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0037 @integration @high
    Scenario: ACCESS-TC-0088: An Administrator cannot take away a Deny on the ACL log together with an Allow for only some of the operations that the Deny refuses, also when they added that Allow themselves before.

    @feature/access @feature/organizations @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0037 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0089: An Administrator cannot take a Deny of the Instance that applies in every Organization from a person who has an Allow there.

    @feature/access @AUTHORIZATION-BR-0038 @integration @high @automated
    Scenario: ACCESS-TC-0090: A Statement for all methods, or for a pattern of addresses that includes the ACL log, counts as access to the ACL log.

    @feature/access @AUTHORIZATION-BR-0037 @AUTHORIZATION-BR-0038 @unit @high @automated
    Scenario: ACCESS-TC-0091: A Deny keeps an operation away from a broad Allow only when it covers every method and its condition is always true.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0037 @AUTHORIZATION-BR-0038 @integration @high @automated
    Scenario: ACCESS-TC-0092: An Organization Administrator is refused giving a broad Allow with a Deny for the ACL log and the playground whose condition is not always true, or which covers only some of the addresses or methods. With a Deny that is certain for all of them, the change is saved.

    @feature/access @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0037 @integration @high @automated
    Scenario: ACCESS-TC-0093: An Administrator cannot open the ACL log for somebody by giving, taking away or deleting the Role that a condition of their Allow or Deny names, directly or through a Group. A Role that no condition names can be given.

    @feature/access @AUTHORIZATION-BR-0037 @unit @medium @automated
    Scenario: ACCESS-TC-0094: The same holds when the condition writes the code of the Role with an escape such as \u002d, or compares the whole list of Roles.

    @feature/access @AUTHORIZATION-AC-0023 @AUTHORIZATION-BR-0037 @integration @medium
    Scenario: ACCESS-TC-0095: An Administrator cannot open the ACL log for somebody whose condition names a Role or Group by its identity, by giving that Role or Group a Role or taking one from it, also when nobody has it.

    @feature/access @AUTHORIZATION-BR-0037 @integration @medium @automated
    Scenario: ACCESS-TC-0096: A manager without a Delegation Allow takes away or deletes a Role whose code is only a part of a name in a condition, such as operator in system-operator.

    @feature/access @AUTHORIZATION-BR-0036 @AUTHORIZATION-AC-0023 @integration @high @automated
    Scenario: ACCESS-TC-0097: A manager whose Role allows changing People, Groups, Roles and Statements but has no Delegation Allow is refused every way of giving access, and with a Delegation Allow the same changes are saved.

    @feature/access @AUTHORIZATION-BR-0037 @AUTHORIZATION-AC-0023 @integration @high @automated
    Scenario: ACCESS-TC-0098: The same manager without a Delegation Allow still changes names, saves the same lists again, takes Allows away, and creates a Group or Role without access.

    @feature/access @AUTHORIZATION-BR-0037 @integration @medium
    Scenario: ACCESS-TC-0099: A manager without a Delegation Allow still creates a person without access.

    @feature/access @AUTHORIZATION-BR-0037 @integration @medium
    Scenario: ACCESS-TC-0100: Taking away a Role that brings both an Allow and the Deny for it needs no delegation when no other Allow for it remains.

    @feature/access @AUTHORIZATION-BR-0037 @integration @medium @automated
    Scenario: ACCESS-TC-0101: A Role that already gives more than an Administrator may give can still be renamed by them and receive an ordinary Statement.

    @feature/access @AUTHORIZATION-BR-0036 @integration @high @automated
    Scenario: ACCESS-TC-0102: A Delegation Allow alone changes nothing: without the Request Allow, or without the Object Allow for the changed Role, the change is refused.

    @feature/access @AUTHORIZATION-BR-0036 @integration @high @automated
    Scenario: ACCESS-TC-0103: A matching Delegation Deny refuses a change, also of a System Operator.

    @feature/access @AUTHORIZATION-BR-0038 @integration @high @automated
    Scenario: ACCESS-TC-0104: A manager gives on a Delegation Allow that they have together with the Delegation Denies that limit them, and is refused when one of these Denies is left out or removed.

    @feature/access @AUTHORIZATION-BR-0038 @unit @medium @automated
    Scenario: ACCESS-TC-0105: A Delegation condition decides by each fact it can use: codes of the Roles given, codes of the Statements given, a Statement that applies elsewhere, more delegation than the User has, and access to a named operation.

    @feature/access @AUTHORIZATION-BR-0038 @unit @high @automated
    Scenario: ACCESS-TC-0106: A Delegation condition that fails, gives something other than Yes or No, or needs Roles that cannot be read refuses the change, in an Allow and in a Deny.

    @feature/access @AUTHORIZATION-BR-0030 @AUTHORIZATION-BR-0038 @integration @medium @automated
    Scenario: ACCESS-TC-0107: A Statement of Delegation scope with a condition that cannot be evaluated is refused at creation with the reason.

    @feature/access @AUTHORIZATION-BR-0036 @AUTHORIZATION-BR-0014 @integration @high
    Scenario: ACCESS-TC-0108: A manager who lost their Delegation Allow cannot give access with the sign-in they still have.

    @feature/access @AUTHORIZATION-BR-0037 @integration @high @automated
    Scenario: ACCESS-TC-0109: An administrator who gives a Role while its access changes waits for that change and is judged by its result. The same holds for its child Role and for a Group.

    @feature/access @AUTHORIZATION-BR-0037 @integration @high
    Scenario: ACCESS-TC-0110: Every other change of access rules waits for one that is running in the same access scope: a Statement given to or taken from a Role, a changed Role or Group, a deletion, and a new or changed person.

    @feature/access @feature/audit @AUTHORIZATION-FR-0012 @AUTHORIZATION-BR-0036 @integration @medium @automated
    Scenario: ACCESS-TC-0111: A change that Delegation refuses is in the ACL log as refused, never as allowed, and has no audit event.
