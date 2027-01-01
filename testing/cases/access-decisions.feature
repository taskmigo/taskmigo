Feature: Access decisions and scopes
  Requirements: docs/product/access.md.

  Rule: Decision for one request

    @feature/access @AUTHORIZATION-BR-0014 @unit @high @automated
    Scenario: ACCESS-TC-0001: Without any matching Statement the request is denied.

    @feature/access @AUTHORIZATION-AC-0001 @integration @high @automated
    Scenario: ACCESS-TC-0002: A matching Deny wins over a matching Allow.

    @feature/access @AUTHORIZATION-BR-0014 @integration @medium @automated
    Scenario: ACCESS-TC-0003: A Deny whose condition is false leaves the Allow in force.

    @feature/access @AUTHORIZATION-AC-0003 @unit @high @automated
    Scenario: ACCESS-TC-0004: A condition that fails or gives something other than Yes or No denies the request.

    @feature/access @AUTHORIZATION-BR-0030 @unit @high @automated
    Scenario: ACCESS-TC-0005: [#630] A stored Statement that became invalid grants nothing, and the log names it.

    @feature/access @AUTHORIZATION-BR-0012 @unit @high @automated
    Scenario: ACCESS-TC-0006: A target matches the whole path without its query, and the exact method or every method.

    @feature/access @AUTHORIZATION-BR-0012 @AUTHORIZATION-BR-0014 @integration @high @automated
    Scenario: ACCESS-TC-0007: [#688] Every operation refuses an address that is written differently, such as with an encoded letter, another version or an identifier in capitals.

    @feature/access @AUTHORIZATION-BR-0014 @integration @high @automated
    Scenario: ACCESS-TC-0008: [#688] A denied change that is sent to such an address stores nothing.

    @feature/access @AUTHORIZATION-BR-0012 @integration @high @automated
    Scenario: ACCESS-TC-0009: The addresses that the product uses stay accepted, also with encoded text in the query.

    @feature/access @AUTHORIZATION-BR-0012 @AUTHORIZATION-BR-0014 @integration @high @automated
    Scenario: ACCESS-TC-0010: [#688] A request for headers only is allowed and denied like the request for the content.

    @feature/access @AUTHORIZATION-BR-0014 @unit @high @automated
    Scenario: ACCESS-TC-0011: A request uses the Statements that are in force when it arrives, not those of an earlier request.

  Rule: Decision for a resource

    @feature/access @AUTHORIZATION-BR-0004 @unit @high @automated
    Scenario: ACCESS-TC-0012: A resource without a matching Object Allow is not visible.

    @feature/access @AUTHORIZATION-AC-0002 @integration @high @automated
    Scenario: ACCESS-TC-0013: A resource hidden by an Object Deny is missing from the items and the total.

    @feature/access @AUTHORIZATION-BR-0004 @unit @high @automated
    Scenario: ACCESS-TC-0014: A condition on an unknown attribute fails closed.

    @feature/access @AUTHORIZATION-BR-0004 @unit @high @automated
    Scenario: ACCESS-TC-0015: The client cannot supply or change its own authorization data.

    @feature/access @AUTHORIZATION-BR-0009 @unit @high @automated
    Scenario: ACCESS-TC-0016: A Request condition can use only the approved operators.

    @feature/access @AUTHORIZATION-BR-0009 @unit @high @automated
    Scenario: ACCESS-TC-0017: A resource condition can use only the approved operators.

    @feature/access @AUTHORIZATION-BR-0009 @unit @high @automated
    Scenario: ACCESS-TC-0018: A resource condition that reads what the request sends or asks for Roles is refused when it is created.

    @feature/access @feature/search @AUTHORIZATION-BR-0004 @unit @high @automated
    Scenario: ACCESS-TC-0019: A filter with OR cannot reach records that access rules hide.

    @feature/access @AUTHORIZATION-BR-0030 @integration @high
    Scenario: ACCESS-TC-0020: Every operator on every attribute type that a new Statement may use also runs in the database.

  Rule: Access scopes

    @feature/access @feature/organizations @AUTHORIZATION-AC-0020 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0112: A Role of an Organization gives its access there, and nothing in the Instance, in another Organization or in a Project of that Organization, also when a Role with the same code exists there.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0113: A Role of a Project gives nothing in its Organization or in another Project of it.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0033 @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0114: An Administrator of the Instance without a grant in an Organization can neither read nor change its access rules, and an Organization Administrator none of a Project of the Organization.

    @feature/access @AUTHORIZATION-BR-0031 @integration @high @automated
    Scenario: ACCESS-TC-0115: Two Statements with the same code but another decision in two access scopes each decide by their own content, also right after the other was used and after one was deleted.

    @feature/access @AUTHORIZATION-BR-0031 @integration @medium @automated
    Scenario: ACCESS-TC-0116: The code of a Group, Role or Statement can be used once in each access scope. A second one in the same access scope is refused, for a Role and a Statement also when two requests use it at once.

    @feature/access @feature/organizations @AUTHORIZATION-AC-0020 @AUTHORIZATION-BR-0031 @integration @high @automated
    Scenario: ACCESS-TC-0117: Nothing of another access scope can be given: a Statement or child Role to a Role, a Role or child Group to a Group, a Role or Group to a person. Between the Instance and an Organization in both directions, between two Organizations, and between an Organization and its Project, it is refused like an unknown one, and nothing changes.

    @feature/access @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0118: Reading, changing or deleting a Group, Role or Statement of another access scope by its identity answers as if it did not exist and changes nothing, also for somebody who may manage both access scopes.

    @feature/access @feature/search @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0119: The list of Roles, with its filter and total, contains only what the selected access scope owns, in the Instance as well.

    @feature/access @feature/search @AUTHORIZATION-FR-0018 @integration @high
    Scenario: ACCESS-TC-0120: The lists of Groups and Statements, with their filters and totals, contain only what the selected access scope owns, in the Instance as well.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0121: Replacing the Roles of a person in one Organization leaves their profile and their grants in the Instance and in every other access scope, and a change of the person in the Instance leaves those of the Organizations.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high
    Scenario: ACCESS-TC-0122: The Groups of a person in an Organization or a Project are kept, replaced and ended like their Roles there.

    @feature/access @feature/people @feature/organizations @AUTHORIZATION-FR-0018 @USER-BR-0004 @integration @high @automated
    Scenario: ACCESS-TC-0123: An Organization Administrator and a System Operator cannot change their own Roles in an Organization.

    @feature/access @feature/people @feature/organizations @AUTHORIZATION-FR-0018 @USER-BR-0004 @integration @high @automated
    Scenario: ACCESS-TC-0124: A manager with a Role that people made, which allows changing grants and has no Deny for their own, cannot change their own Roles and Groups in an Organization or a Project either.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0125: Giving a Role in an Organization to a suspended or disabled person or to the System User is refused as for a person that does not exist, also for a System Operator.

    @feature/access @feature/organizations @feature/people @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0169: The list of people with access in an Organization has exactly the Users with a direct Group or Role there, page by page and by name, and is refused elsewhere and in the Instance.

    @feature/access @AUTHORIZATION-FR-0018 @integration @medium @automated
    Scenario: ACCESS-TC-0164: Somebody who is not ACTIVE is not in the list of people with access, even while a grant of theirs is still stored.

    @feature/access @feature/organizations @feature/people @AUTHORIZATION-FR-0018 @integration @medium
    Scenario: ACCESS-TC-0126: Reading the grants of a suspended or disabled person or of the System User in an Organization or a Project answers as for a person that does not exist.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0127: A deleted person receives no grant in an Organization.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high
    Scenario: ACCESS-TC-0128: A person who is deleted at the moment they receive a grant in an Organization or a Project has none afterwards.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0129: Deleting a person ends the Roles that they have in an Organization.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: ACCESS-TC-0130: In an Organization, an unknown reference, a cycle, a taken code and an invalid condition are refused as in the Instance, and nothing is stored.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @AUTHORIZATION-FR-0016 @integration @high @automated
    Scenario: ACCESS-TC-0131: Nobody changes or deletes the managed Role of an Organization or a Project or its Statements, also not its administrator or a System Operator.

    @feature/access @feature/organizations @feature/audit @AUTHORIZATION-FR-0018 @integration @medium @automated
    Scenario: ACCESS-TC-0132: The audit event of a change in an Organization or a Project names that access scope.

    @feature/access @feature/organizations @feature/audit @AUTHORIZATION-FR-0018 @integration @medium
    Scenario: ACCESS-TC-0133: A failed audit undoes a change of the grants of a person in an Organization or a Project.

  Rule: Selecting an access scope

    @feature/access @feature/organizations @AUTHORIZATION-AC-0021 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: ACCESS-TC-0134: An unknown Organization, a Project of another Organization, a Project without its Organization, a malformed identity and an Organization without access for the person get the same status, code and text, for reads and changes. Nothing changes, and nothing of the Instance is in the answer.

    @feature/access @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: ACCESS-TC-0135: A System Operator gets that refusal too for an access scope that does not exist or does not match.

    @feature/access @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: ACCESS-TC-0136: A selection that is empty, given twice or contradicts itself is refused and never read as the Instance.

    @feature/access @feature/tickets @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: ACCESS-TC-0137: Every operation that supports no selection refuses a request with one, such as a change of a person or of a Ticket, also for a System Operator, and does not answer from the Instance.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0034 @integration @medium @automated
    Scenario: ACCESS-TC-0138: The access rules and grants of an archived Project can be read, and every change is refused, also for its administrator and a System Operator. After it is restored, they can be changed again.

  Rule: Deciding in an access scope

    @feature/access @feature/organizations @AUTHORIZATION-BR-0032 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0139: A Statement of the Instance counts exactly where it says: the Instance, one named Organization, one named Project, every Organization, every Project, or everywhere. Each is tried in the Instance, the named and another Organization, and a Project of each, as Allow and as Deny, and in Request and Object scope.

    @feature/access @AUTHORIZATION-BR-0032 @AUTHORIZATION-BR-0036 @integration @medium
    Scenario: ACCESS-TC-0140: A Delegation Statement of the Instance counts exactly where it says, as Allow and as Deny.

    @feature/access @AUTHORIZATION-FR-0020 @AUTHORIZATION-BR-0032 @integration @high @automated
    Scenario: ACCESS-TC-0141: A Statement created without a choice counts only in the access scope that owns it.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0032 @integration @high @automated
    Scenario: ACCESS-TC-0142: A Statement that applies to every Organization gives nothing to a person who does not have it.

    @feature/access @feature/organizations @AUTHORIZATION-AC-0022 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0143: In an Organization, a Deny of the Instance that applies there wins over an Allow of the Organization, and a Deny of the Organization over an Allow of the Instance, also for a System Operator.

    @feature/access @feature/organizations @AUTHORIZATION-AC-0022 @integration @high @automated
    Scenario: ACCESS-TC-0144: A System Operator without a grant in an Organization or a Project manages its Groups, Roles, Statements and grants, and loses this at once with the Role.

    @feature/access @feature/organizations @AUTHORIZATION-AC-0022 @integration @high @automated
    Scenario: ACCESS-TC-0145: A Role with the code system-operator or administrator in an Organization gives no access that the Role of the Instance gives.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0035 @integration @high @automated
    Scenario: ACCESS-TC-0146: A condition that asks for the Roles of a person sees only those of the access scope that owns the Statement: a Statement of the Instance that applies in an Organization sees no Role of the Organization, and the other way round, also with the same code.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0033 @AUTHORIZATION-AC-0002 @integration @high
    Scenario: ACCESS-TC-0147: A Role that an Object Deny of an Organization hides is missing from the items and the total there, and Roles of the Instance stay visible.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @AUTHORIZATION-FR-0019 @integration @high
    Scenario: ACCESS-TC-0148: Signed in as Organization Administrator or Project Administrator, every operation in the own access scope answers as the installed rules say.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0036 @AUTHORIZATION-BR-0038 @integration @high @automated
    Scenario: ACCESS-TC-0149: An Organization Administrator gives ordinary access in the Organization, and is refused a Delegation Allow of their own making and leaving out a Deny that limits them.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0012 @integration @medium @automated
    Scenario: ACCESS-TC-0150: The ACL log entry of a request in an Organization keeps the Statements of the Instance and of the Organization that decided, also when they have the same code.

  Rule: Setting up an access scope

    @feature/access @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: ACCESS-TC-0151: A setup that names nobody, or somebody who is not ACTIVE, stores no access scope, Role, Statement or grant.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0019 @integration @high
    Scenario: ACCESS-TC-0152: An Organization or a Project whose setup fails at any step does not exist afterwards, and no Role, Statement or grant of it does.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: ACCESS-TC-0153: Only the named people receive the administrator Role. An administrator of the Organization of a new Project, a member and a System Operator who are not named receive no grant.

    @feature/access @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: ACCESS-TC-0154: Setting up again restores the managed Role and its Statements, and changes no grant and nothing that managers made.
