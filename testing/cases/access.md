# Access control

Requirements: [access.md](../../docs/product/access.md).

## Decision for one request

- [x] ACCESS-TC-0001: Without any matching Statement the request is denied.\
      `@feature/access` `@AUTHORIZATION-BR-0014` `@unit` `@high`
- [x] ACCESS-TC-0002: A matching Deny wins over a matching Allow.\
      `@feature/access` `@AUTHORIZATION-AC-0001` `@integration` `@high`
- [x] ACCESS-TC-0003: A Deny whose condition is false leaves the Allow in force.\
      `@feature/access` `@AUTHORIZATION-BR-0014` `@integration` `@medium`
- [x] ACCESS-TC-0004: A condition that fails or gives something other than Yes or No denies the request.\
      `@feature/access` `@AUTHORIZATION-AC-0003` `@unit` `@high`
- [x] ACCESS-TC-0005: [#630] A stored Statement that became invalid grants nothing, and the log names it.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@unit` `@high`
- [x] ACCESS-TC-0006: A target matches the whole path without its query, and the exact method or every method.\
      `@feature/access` `@AUTHORIZATION-BR-0012` `@unit` `@high`
- [x] ACCESS-TC-0007: [#688] Every operation refuses an address that is written differently, such as with an encoded letter, another version or an identifier in capitals.\
      `@feature/access` `@AUTHORIZATION-BR-0012` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] ACCESS-TC-0008: [#688] A denied change that is sent to such an address stores nothing.\
      `@feature/access` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] ACCESS-TC-0009: The addresses that the product uses stay accepted, also with encoded text in the query.\
      `@feature/access` `@AUTHORIZATION-BR-0012` `@integration` `@high`
- [x] ACCESS-TC-0010: [#688] A request for headers only is allowed and denied like the request for the content.\
      `@feature/access` `@AUTHORIZATION-BR-0012` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] ACCESS-TC-0011: A request uses the Statements that are in force when it arrives, not those of an earlier request.\
      `@feature/access` `@AUTHORIZATION-BR-0014` `@unit` `@high`

## Decision for a resource

- [x] ACCESS-TC-0012: A resource without a matching Object Allow is not visible.\
      `@feature/access` `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [x] ACCESS-TC-0013: A resource hidden by an Object Deny is missing from the items and the total.\
      `@feature/access` `@AUTHORIZATION-AC-0002` `@integration` `@high`
- [x] ACCESS-TC-0014: A condition on an unknown attribute fails closed.\
      `@feature/access` `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [x] ACCESS-TC-0015: The client cannot supply or change its own authorization data.\
      `@feature/access` `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [x] ACCESS-TC-0016: A Request condition can use only the approved operators.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] ACCESS-TC-0017: A resource condition can use only the approved operators.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] ACCESS-TC-0018: A resource condition that reads what the request sends or asks for Roles is refused when it is created.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] ACCESS-TC-0019: A filter with OR cannot reach records that access rules hide.\
      `@feature/access` `@feature/search` `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [ ] ACCESS-TC-0020: Every operator on every attribute type that a new Statement may use also runs in the database.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@integration` `@high`

## Installed Roles

- [x] ACCESS-TC-0021: Installing grants the installed Statements to System Operator and Administrator.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] ACCESS-TC-0022: An upgrade still replaces the name and the Statements of an installed Role.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@unit` `@high`
- [ ] ACCESS-TC-0023: Signed in as Administrator, every operation answers as the installed rules say.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [ ] ACCESS-TC-0024: Signed in as Basic User, every operation is refused except listing Groups and the history of a Ticket they created.\
      `@feature/access` `@feature/people` `@feature/tickets` `@feature/audit` `@AUTHORIZATION-FR-0009` `@USER-BR-0005` `@integration` `@high`
- [ ] ACCESS-TC-0025: An Administrator never finds the System User in People, by list, filter, address or total.\
      `@feature/access` `@feature/search` `@AUTHORIZATION-BR-0004` `@integration` `@high`
- [x] ACCESS-TC-0026: Administrator carries the Deny for the playground and the ACL log.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@AUTHORIZATION-FR-0015` `@integration` `@high`

## Giving the System Operator Role

- [x] ACCESS-TC-0027: An Administrator, and a manager with a custom Role in the Global Group, cannot give it to a person, Group or Role, new or existing, directly or through what brings it, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-AC-0019` `@integration` `@high`
- [x] ACCESS-TC-0028: A System Operator gives it in all these ways, and the person who got it can give it on.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-AC-0019` `@integration` `@high`
- [x] ACCESS-TC-0029: Whoever has it only through a Group, a child Group or a parent Role can give it.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] ACCESS-TC-0030: A manager who lost it cannot give it with the sign-in they still have.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] ACCESS-TC-0031: A person, Group or Role that has it directly keeps it when an Administrator changes something else.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-AC-0019` `@integration` `@high`
- [x] ACCESS-TC-0032: The same holds for one that has it only through a Group or another Role.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] ACCESS-TC-0033: An Administrator can remove it, but not add it again.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] ACCESS-TC-0082: An Administrator still gives the Administrator Role, directly and through a Group or Role that brings it.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] ACCESS-TC-0034: A request whose lists are repeated, malformed or in another character set is refused, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] ACCESS-TC-0035: A failed search for the Roles refuses the request.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] ACCESS-TC-0276: [#739] A rule that asks for the Roles of a User, Group or Role that does not exist or was erased refuses the request, whether the rule is an Allow or a Deny.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] ACCESS-TC-0277: [#739] One unknown Group or Role among known ones refuses the request too, also when it is the ID of something of another kind.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] ACCESS-TC-0278: Known Groups and Roles are never taken for unknown: listed twice, with shared descendants, or without any Role of their own.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] ACCESS-TC-0279: A list that is left out, null or empty asks for nobody's Roles, so an Administrator still creates and renames people, Groups and Roles without it.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] ACCESS-TC-0280: [#739] An Administrator who sends a Role or Group that was deleted meanwhile is refused, and nothing of the change is stored.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] ACCESS-TC-0281: A System Operator who sends an unknown Role or Group still reads that it does not exist, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] ACCESS-TC-0282: The ACL log says that a permitted deletion of a Group or Role was allowed, also when another rule asks for the Roles of what is gone by then.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@integration` `@medium`
- [x] ACCESS-TC-0283: [#739] The ACL log names the rule that failed because a Role or Group is unknown.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@integration` `@medium`
- [x] ACCESS-TC-0298: [#739] A rule of the Instance that counts everywhere knows the Groups and Roles of the Organization in which the request is made, and refuses one of another Organization exactly like one that does not exist.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-BR-0031` `@integration` `@high`
- [x] ACCESS-TC-0036: After a rule has read the request, the operation still gets all of it, also when it is very large.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@unit` `@high`
- [x] ACCESS-TC-0037: A signed-in person without this access who sends thousands of made-up Groups is refused after a few queries.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] ACCESS-TC-0038: A migration gives Basic User and Administrator the Denies of this rule.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] ACCESS-TC-0039: A refused save of a Group or Role says that it is not allowed and keeps what was entered.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@browser` `@medium`
- [x] ACCESS-TC-0040: A refused save of a person, and a refused creation of a person, Group or Role, does the same.\
      `@feature/access` `@AUTHORIZATION-FR-0017` `@browser` `@medium`

## Giving no more access than delegated

- [x] ACCESS-TC-0083: An Administrator cannot give access to the ACL log, the playground, the effective Statements of a User or the comment retention, a Statement that applies outside the Instance, or a Delegation Allow of their own making. Each is refused on every way: creating a Statement, and giving it by Statement, Role, child Role, Group or child Group to a new or existing person, Group or Role. Nothing is stored.\
      `@feature/access` `@feature/tickets` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0036` `@integration` `@high`
- [x] ACCESS-TC-0084: An Administrator cannot give a person more of a kept operation than they have: a permission to change the comment retention to one who may only read it, or an Allow without a condition to one whose Allow has a condition.\
      `@feature/access` `@feature/tickets` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [ ] ACCESS-TC-0085: An Administrator cannot give a Group or a Role more of a kept operation than it has.\
      `@feature/access` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0038` `@integration` `@medium`
- [ ] ACCESS-TC-0086: A manager who may use the playground but has no Delegation Allow is refused creating a Statement from a draft, with and without Roles.\
      `@feature/access` `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-FR-0011` `@integration` `@medium`
- [x] ACCESS-TC-0087: An Administrator cannot remove a Deny that keeps somebody from such access, while the Allow stays: by deleting the Statement, taking it from a Role, taking away the Role, child Role, Group or child Group that brings it, or deleting that Role or Group.\
      `@feature/access` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [ ] ACCESS-TC-0088: An Administrator cannot take away a Deny on the ACL log together with an Allow for only some of the operations that the Deny refuses, also when they added that Allow themselves before.\
      `@feature/access` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] ACCESS-TC-0089: An Administrator cannot take a Deny of the Instance that applies in every Organization from a person who has an Allow there.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] ACCESS-TC-0090: A Statement for all methods, or for a pattern of addresses that includes the ACL log, counts as access to the ACL log.\
      `@feature/access` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] ACCESS-TC-0091: A Deny keeps an operation away from a broad Allow only when it covers every method and its condition is always true.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-BR-0038` `@unit` `@high`
- [x] ACCESS-TC-0092: An Organization Administrator is refused giving a broad Allow with a Deny for the ACL log and the playground whose condition is not always true, or which covers only some of the addresses or methods. With a Deny that is certain for all of them, the change is saved.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] ACCESS-TC-0093: An Administrator cannot open the ACL log for somebody by giving, taking away or deleting the Role that a condition of their Allow or Deny names, directly or through a Group. A Role that no condition names can be given.\
      `@feature/access` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] ACCESS-TC-0094: The same holds when the condition writes the code of the Role with an escape such as \u002d, or compares the whole list of Roles.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@unit` `@medium`
- [ ] ACCESS-TC-0095: An Administrator cannot open the ACL log for somebody whose condition names a Role or Group by its identity, by giving that Role or Group a Role or taking one from it, also when nobody has it.\
      `@feature/access` `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] ACCESS-TC-0096: A manager without a Delegation Allow takes away or deletes a Role whose code is only a part of a name in a condition, such as operator in system-operator.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] ACCESS-TC-0097: A manager whose Role allows changing People, Groups, Roles and Statements but has no Delegation Allow is refused every way of giving access, and with a Delegation Allow the same changes are saved.\
      `@feature/access` `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-AC-0023` `@integration` `@high`
- [x] ACCESS-TC-0098: The same manager without a Delegation Allow still changes names, saves the same lists again, takes Allows away, and creates a Group or Role without access.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-AC-0023` `@integration` `@high`
- [ ] ACCESS-TC-0099: A manager without a Delegation Allow still creates a person without access.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [ ] ACCESS-TC-0100: Taking away a Role that brings both an Allow and the Deny for it needs no delegation when no other Allow for it remains.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] ACCESS-TC-0101: A Role that already gives more than an Administrator may give can still be renamed by them and receive an ordinary Statement.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] ACCESS-TC-0102: A Delegation Allow alone changes nothing: without the Request Allow, or without the Object Allow for the changed Role, the change is refused.\
      `@feature/access` `@AUTHORIZATION-BR-0036` `@integration` `@high`
- [x] ACCESS-TC-0103: A matching Delegation Deny refuses a change, also of a System Operator.\
      `@feature/access` `@AUTHORIZATION-BR-0036` `@integration` `@high`
- [x] ACCESS-TC-0104: A manager gives on a Delegation Allow that they have together with the Delegation Denies that limit them, and is refused when one of these Denies is left out or removed.\
      `@feature/access` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] ACCESS-TC-0105: A Delegation condition decides by each fact it can use: codes of the Roles given, codes of the Statements given, a Statement that applies elsewhere, more delegation than the User has, and access to a named operation.\
      `@feature/access` `@AUTHORIZATION-BR-0038` `@unit` `@medium`
- [x] ACCESS-TC-0106: A Delegation condition that fails, gives something other than Yes or No, or needs Roles that cannot be read refuses the change, in an Allow and in a Deny.\
      `@feature/access` `@AUTHORIZATION-BR-0038` `@unit` `@high`
- [x] ACCESS-TC-0107: A Statement of Delegation scope with a condition that cannot be evaluated is refused at creation with the reason.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@AUTHORIZATION-BR-0038` `@integration` `@medium`
- [ ] ACCESS-TC-0108: A manager who lost their Delegation Allow cannot give access with the sign-in they still have.\
      `@feature/access` `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] ACCESS-TC-0109: An administrator who gives a Role while its access changes waits for that change and is judged by its result. The same holds for its child Role and for a Group.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [ ] ACCESS-TC-0110: Every other change of access rules waits for one that is running in the same access scope: a Statement given to or taken from a Role, a changed Role or Group, a deletion, and a new or changed person.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] ACCESS-TC-0111: A change that Delegation refuses is in the ACL log as refused, never as allowed, and has no audit event.\
      `@feature/access` `@feature/audit` `@AUTHORIZATION-FR-0012` `@AUTHORIZATION-BR-0036` `@integration` `@medium`

## Access scopes

- [x] ACCESS-TC-0112: A Role of an Organization gives its access there, and nothing in the Instance, in another Organization or in a Project of that Organization, also when a Role with the same code exists there.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0020` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] ACCESS-TC-0113: A Role of a Project gives nothing in its Organization or in another Project of it.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] ACCESS-TC-0114: An Administrator of the Instance without a grant in an Organization can neither read nor change its access rules, and an Organization Administrator none of a Project of the Organization.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0033` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0115: Two Statements with the same code but another decision in two access scopes each decide by their own content, also right after the other was used and after one was deleted.\
      `@feature/access` `@AUTHORIZATION-BR-0031` `@integration` `@high`
- [x] ACCESS-TC-0116: The code of a Group, Role or Statement can be used once in each access scope. A second one in the same access scope is refused, for a Role and a Statement also when two requests use it at once.\
      `@feature/access` `@AUTHORIZATION-BR-0031` `@integration` `@medium`
- [x] ACCESS-TC-0117: Nothing of another access scope can be given: a Statement or child Role to a Role, a Role or child Group to a Group, a Role or Group to a person. Between the Instance and an Organization in both directions, between two Organizations, and between an Organization and its Project, it is refused like an unknown one, and nothing changes.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0020` `@AUTHORIZATION-BR-0031` `@integration` `@high`
- [x] ACCESS-TC-0118: Reading, changing or deleting a Group, Role or Statement of another access scope by its identity answers as if it did not exist and changes nothing, also for somebody who may manage both access scopes.\
      `@feature/access` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0119: The list of Roles, with its filter and total, contains only what the selected access scope owns, in the Instance as well.\
      `@feature/access` `@feature/search` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] ACCESS-TC-0120: The lists of Groups and Statements, with their filters and totals, contain only what the selected access scope owns, in the Instance as well.\
      `@feature/access` `@feature/search` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0121: Replacing the Roles of a person in one Organization leaves their profile and their grants in the Instance and in every other access scope, and a change of the person in the Instance leaves those of the Organizations.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] ACCESS-TC-0122: The Groups of a person in an Organization or a Project are kept, replaced and ended like their Roles there.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0123: An Organization Administrator and a System Operator cannot change their own Roles in an Organization.\
      `@feature/access` `@feature/people` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@USER-BR-0004` `@integration` `@high`
- [x] ACCESS-TC-0124: A manager with a Role that people made, which allows changing grants and has no Deny for their own, cannot change their own Roles and Groups in an Organization or a Project either.\
      `@feature/access` `@feature/people` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@USER-BR-0004` `@integration` `@high`
- [x] ACCESS-TC-0125: Giving a Role in an Organization to a suspended or disabled person or to the System User is refused as for a person that does not exist, also for a System Operator.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0169: The list of people with access in an Organization has exactly the Users with a direct Group or Role there, page by page and by name, and is refused elsewhere and in the Instance.\
      `@feature/access` `@feature/organizations` `@feature/people` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0164: Somebody who is not ACTIVE is not in the list of people with access, even while a grant of theirs is still stored.\
      `@feature/access` `@AUTHORIZATION-FR-0018` `@integration` `@medium`
- [ ] ACCESS-TC-0126: Reading the grants of a suspended or disabled person or of the System User in an Organization or a Project answers as for a person that does not exist.\
      `@feature/access` `@feature/organizations` `@feature/people` `@AUTHORIZATION-FR-0018` `@integration` `@medium`
- [x] ACCESS-TC-0127: A deleted person receives no grant in an Organization.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] ACCESS-TC-0128: A person who is deleted at the moment they receive a grant in an Organization or a Project has none afterwards.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0129: Deleting a person ends the Roles that they have in an Organization.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0130: In an Organization, an unknown reference, a cycle, a taken code and an invalid condition are refused as in the Instance, and nothing is stored.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] ACCESS-TC-0131: Nobody changes or deletes the managed Role of an Organization or a Project or its Statements, also not its administrator or a System Operator.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@AUTHORIZATION-FR-0016` `@integration` `@high`
- [x] ACCESS-TC-0132: The audit event of a change in an Organization or a Project names that access scope.\
      `@feature/access` `@feature/organizations` `@feature/audit` `@AUTHORIZATION-FR-0018` `@integration` `@medium`
- [ ] ACCESS-TC-0133: A failed audit undoes a change of the grants of a person in an Organization or a Project.\
      `@feature/access` `@feature/organizations` `@feature/audit` `@AUTHORIZATION-FR-0018` `@integration` `@medium`

## Selecting an access scope

- [x] ACCESS-TC-0134: An unknown Organization, a Project of another Organization, a Project without its Organization, a malformed identity and an Organization without access for the person get the same status, code and text, for reads and changes. Nothing changes, and nothing of the Instance is in the answer.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0021` `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] ACCESS-TC-0135: A System Operator gets that refusal too for an access scope that does not exist or does not match.\
      `@feature/access` `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] ACCESS-TC-0136: A selection that is empty, given twice or contradicts itself is refused and never read as the Instance.\
      `@feature/access` `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] ACCESS-TC-0137: Every operation that supports no selection refuses a request with one, such as a change of a person or of a Ticket, also for a System Operator, and does not answer from the Instance.\
      `@feature/access` `@feature/tickets` `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] ACCESS-TC-0138: The access rules and grants of an archived Project can be read, and every change is refused, also for its administrator and a System Operator. After it is restored, they can be changed again.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0034` `@integration` `@medium`

## Deciding in an access scope

- [x] ACCESS-TC-0139: A Statement of the Instance counts exactly where it says: the Instance, one named Organization, one named Project, every Organization, every Project, or everywhere. Each is tried in the Instance, the named and another Organization, and a Project of each, as Allow and as Deny, and in Request and Object scope.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0032` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [ ] ACCESS-TC-0140: A Delegation Statement of the Instance counts exactly where it says, as Allow and as Deny.\
      `@feature/access` `@AUTHORIZATION-BR-0032` `@AUTHORIZATION-BR-0036` `@integration` `@medium`
- [x] ACCESS-TC-0141: A Statement created without a choice counts only in the access scope that owns it.\
      `@feature/access` `@AUTHORIZATION-FR-0020` `@AUTHORIZATION-BR-0032` `@integration` `@high`
- [x] ACCESS-TC-0142: A Statement that applies to every Organization gives nothing to a person who does not have it.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0032` `@integration` `@high`
- [x] ACCESS-TC-0143: In an Organization, a Deny of the Instance that applies there wins over an Allow of the Organization, and a Deny of the Organization over an Allow of the Instance, also for a System Operator.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0022` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] ACCESS-TC-0144: A System Operator without a grant in an Organization or a Project manages its Groups, Roles, Statements and grants, and loses this at once with the Role.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0022` `@integration` `@high`
- [x] ACCESS-TC-0145: A Role with the code system-operator or administrator in an Organization gives no access that the Role of the Instance gives.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-AC-0022` `@integration` `@high`
- [x] ACCESS-TC-0146: A condition that asks for the Roles of a person sees only those of the access scope that owns the Statement: a Statement of the Instance that applies in an Organization sees no Role of the Organization, and the other way round, also with the same code.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0035` `@integration` `@high`
- [ ] ACCESS-TC-0147: A Role that an Object Deny of an Organization hides is missing from the items and the total there, and Roles of the Instance stay visible.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0033` `@AUTHORIZATION-AC-0002` `@integration` `@high`
- [ ] ACCESS-TC-0148: Signed in as Organization Administrator or Project Administrator, every operation in the own access scope answers as the installed rules say.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] ACCESS-TC-0149: An Organization Administrator gives ordinary access in the Organization, and is refused a Delegation Allow of their own making and leaving out a Deny that limits them.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] ACCESS-TC-0150: The ACL log entry of a request in an Organization keeps the Statements of the Instance and of the Organization that decided, also when they have the same code.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0012` `@integration` `@medium`

## Choosing Groups, Roles, Statements and people

- [x] ACCESS-TC-0231: [#807] Typing a search quickly in a picker sends one request, for the last text and its first page, also from a later page and when the picker chooses people.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@USER-UI-0001` `@browser` `@medium`

  ```gherkin
  Scenario Outline:
    Given the picker of <kind> is open on page 2 and its requests are counted from now on
    When the manager types "organization" without a pause between the letters
    Then exactly one request is sent, for "organization" and page 1
    And the picker shows the matches of "organization" on page 1

    Examples:
      | kind       |
      | Groups     |
      | Roles      |
      | Statements |
      | people     |
  ```

- [x] ACCESS-TC-0232: [#807] Clearing the search of a picker asks for the unfiltered first page at once, without the wait that follows typing.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0233: [#807] An answer or failure that belongs to an earlier search or page of a picker never replaces what the latest one shows.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@high`

  ```gherkin
  Scenario Outline:
    Given the Statement picker is open and the answer to <earlier> is held back
    When the manager <later> and that answer arrives
    And the held answer then arrives as <late answer>
    Then the entries, the page and the number of pages are still those of the later request
    And no error is shown

    Examples:
      | earlier                 | later             | late answer |
      | the search "org"        | searches "group"  | a success   |
      | the search "org"        | searches "group"  | a failure   |
      | the search "org"        | clears the search | a success   |
      | page 2 of the full list | searches "group"  | a success   |
      | page 2 of the full list | returns to page 1 | a success   |
  ```

- [x] ACCESS-TC-0234: [#807] Neither replacing a search of a picker with another text nor closing the picker while it searches shows or logs an error.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0235: [#807] Closing a picker right after typing sends no search afterwards.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@low`
- [x] ACCESS-TC-0236: [#807] From the first typed letter until the answer arrives, a picker shows that it is searching. It does not say that nothing was found and does not present the entries or number of pages of the earlier text as the result.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`

  ```gherkin
  Scenario Outline:
    Given the Statement picker shows <before>
    When the manager types "group" and the answer is held back
    Then the picker shows that it is searching
    And it does not say that no Statements were found
    And neither the earlier entries nor the earlier number of pages are presented as the result for "group"

    Examples:
      | before                                |
      | the first of 3 pages without a search |
      | "No statements found." for "zzz"      |
  ```

- [x] ACCESS-TC-0237: [#807] A failed search or page of a picker says so, not that nothing was found, and shows no page number. Try again repeats that search and page, and another search works without it.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0238: [#807] A failed search of a picker keeps the typed text and every choice, and Done still returns the choices.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@high`
- [x] ACCESS-TC-0239: [#807] The page number and the number of pages of a picker always belong together: opening page 2 of 3 slowly never reads "Page 2 of 1".\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0240: [#807] Previous on the first page and Next on the last page of a picker do nothing by pointer or keyboard and are announced as unavailable, and pressing Next quickly many times ends on the last page.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0241: [#807] A picker shows no page controls when everything fits on one page or nothing was found, and shows them again when a cleared search has several pages.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@low`
- [x] ACCESS-TC-0242: [#807] When the opened page of a picker no longer has entries because others were deleted meanwhile, the manager can still go back to an earlier page, also when only one page is left.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0243: [#807] A picker keeps its position and size, and its search field, Cancel and Done stay in place, from opening through loading, results, no results, a failure and a cleared search.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`

  ```gherkin
  Scenario Outline:
    Given a viewport of <size>
    And the position and size of the open Statement picker, its search field and its Done button are noted
    When it goes through loading, 10 Statements, 1 Statement, no Statements, a failure and a cleared search
    Then the noted positions and sizes are the same in every state

    Examples:
      | size       |
      | 1280 x 800 |
      | 390 x 844  |
  ```

- [x] ACCESS-TC-0244: [#807] In a small window a picker stays inside the window. Only its results scroll, and the title, search field, count, Cancel and Done stay completely visible, also with many choices.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@high`

  ```gherkin
  Scenario Outline:
    Given a viewport of <size> and the language <language>
    And <chosen> Statements with codes of 80 characters are chosen in the open picker
    When the manager scrolls the 10 results to the end
    Then the last result is completely visible
    And the title, search field, count, Cancel and Done are completely visible and can be pressed
    And nothing except the results has scrolled or can be scrolled

    Examples:
      | size       | language   | chosen |
      | 1280 x 600 | English    | 0      |
      | 1280 x 600 | English    | 40     |
      | 390 x 664  | Vietnamese | 40     |
      | 320 x 568  | Japanese   | 40     |
  ```

- [x] ACCESS-TC-0245: [#807] The whole code of a Statement can be read in the results and among the choices at 320 pixels. It breaks between its words, inside a word only when that word alone is wider than the line, and nothing scrolls sideways.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`

  ```gherkin
  Scenario Outline:
    Given a viewport 320 pixels wide
    When the Statement picker shows and has chosen the Statement <code>
    Then every character of the code is visible in both places
    And its lines break <where>

    Examples:
      | code                                                     | where               |
      | organization_administrator_access_statement_create_allow | after an underscore |
      | one word of 100 letters without a separator              | inside the word     |
  ```

- [ ] ACCESS-TC-0246: [#807] The Statement picker looks as approved while loading, with results, without results and after a failure, in both themes on desktop and mobile.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@visual` `@low`
- [x] ACCESS-TC-0247: [#807] While a picker searches, the focus stays in the search field and no typed letter is lost. After paging by keyboard the focus stays in the picker, also on the last page.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0248: [#807] A screen reader is told when a picker searches, when nothing was found and when a search failed.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@low`
- [x] ACCESS-TC-0249: Choices made in a picker on several pages and under several searches stay chosen, are counted once and are exactly what Done returns, also for entries that the current search does not show.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@USER-UI-0001` `@browser` `@high`

  ```gherkin
  Scenario:
    Given a Role with the Statement "ticket_read" and its Statement picker open
    When the manager chooses one Statement on page 1 and one on page 2
    And searches "group", chooses "group_read", unchecks it and chooses it again
    And searches a text that matches nothing
    Then "4 selected" is shown
    When the manager clears the search
    Then the chosen Statements of page 1 are shown as chosen
    When the manager presses Done
    Then the Role form lists exactly those 4 Statements
  ```

- [x] ACCESS-TC-0250: Done while a search of a picker is still waiting or loading returns every choice at once, and the late answer changes nothing in the form.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@high`
- [x] ACCESS-TC-0251: Cancel, Escape and the close button of a picker leave the assignments of the form as they were, and opening it again starts without a search on page 1.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0252: Where one person is chosen, choosing another on another page or under another search replaces the first, and the count stays at one.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0253: A picker never shows entries of another kind or of another access scope that was open before, also not while it loads: Statements after child Roles, and those of one Organization after those of another or of the Instance.\
      `@feature/access` `@feature/people` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@AUTHORIZATION-FR-0018` `@browser` `@high`
- [x] ACCESS-TC-0254: [#807] The search in People with access sends one request for quickly typed text, for its first page, and a late answer to an earlier text never replaces the result of the latest. Clearing it shows everybody at once.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0255: [#807] Until the answer to a new text arrives, People with access shows that it is searching and does not present the people or total of the earlier text as the result.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0256: [#807] The Ticket search of the playground sends one request for quickly typed text, a late answer to an earlier text never replaces the result of the latest, and a failed search can be repeated.\
      `@feature/access` `@feature/people` `@feature/tickets` `@AUTHORIZATION-UI-0003` `@browser` `@medium`
- [x] ACCESS-TC-0257: [#807] The Ticket search of the playground keeps its position and size while loading, with results, without results and after a failure, and only its results scroll in a small window.\
      `@feature/access` `@feature/people` `@feature/tickets` `@AUTHORIZATION-UI-0003` `@browser` `@low`
- [x] ACCESS-TC-0258: [#807] In a very low window, as on a phone held sideways or at a high zoom, every result of a picker can still be scrolled completely into view, and Cancel and Done can be pressed.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`

  ```gherkin
  Scenario Outline:
    Given a viewport of <size> with a <pointer> pointer
    And the Statement picker shows page 1 of 3 with 10 Statements
    When the manager scrolls to each result
    Then that result is completely visible and can be chosen
    And Cancel and Done are completely visible or can be scrolled to, and can be pressed

    Examples:
      | size      | pointer |
      | 844 x 390 | touch   |
      | 667 x 375 | touch   |
      | 640 x 360 | touch   |
      | 640 x 360 | mouse   |
      | 320 x 256 | mouse   |
  ```

- [x] ACCESS-TC-0259: [#807] When the results of a picker are scrolled, another page and another search still open at their first entry, and choosing an entry leaves the results where they are.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0260: [#807] Another page of a searched text and Try again after a failure are asked for at once, without the wait that follows typing.\
      `@feature/access` `@feature/people` `@AUTHORIZATION-UI-0002` `@browser` `@low`

## Screens for the access of an Organization

- [x] ACCESS-TC-0170: Every request of these pages names the selected Organization, whatever the page passes.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@AUTHORIZATION-FR-0018` `@unit` `@high`
- [x] ACCESS-TC-0171: People with access shows their Groups and Roles and leads to the page of a person, and a User who may find people adds another one.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@browser` `@high`
- [x] ACCESS-TC-0172: Saving the access of a person sends only what changed, after a confirmation that names what is lost, and a refusal keeps the entries.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@browser` `@high`
- [x] ACCESS-TC-0173: The own access and access in an archived Organization can be read and not edited.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@WORKSPACE-FR-0004` `@browser` `@high`
- [x] ACCESS-TC-0174: A person whose name the manager may not know is shown without it, and one who does not exist reads as not available.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0175: An access rule is added to the Organization, and a refused one keeps every entered value.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@AUTHORIZATION-BR-0030` `@browser` `@high`
- [x] ACCESS-TC-0176: The rules of an Organization do not offer the playground to a User who may not use it.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0163: The rules of an Organization offer the playground to a User who may use it.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@browser` `@low`
- [x] ACCESS-TC-0168: While a new access rule is being saved, changing a value neither hides the result of that save nor lets the rule be sent again.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0165: The form of a Group, Role or access rule that was open when its Organization was archived keeps every entered value when the save is refused, and says why.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@WORKSPACE-FR-0004` `@browser` `@medium`
- [x] ACCESS-TC-0166: The address for a new Group, Role or access rule of an archived Organization offers no way to add one.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@WORKSPACE-FR-0004` `@browser` `@low`
- [x] ACCESS-TC-0177: An Organization Administrator gives a new Role with a new rule to a person, who can then do exactly that in the Organization.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0006` `@e2e` `@high`

## Access of a Project

- [ ] ACCESS-TC-0261: A Project Administrator gives a new Role with a new rule to a person, who can then do exactly that in the Project and nothing more in its Organization.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@e2e` `@high`
- [ ] ACCESS-TC-0262: Every request of the access pages of a Project names that Project, and nothing of its Organization, the Instance or a sibling Project is shown there, also not while loading.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@browser` `@high`
- [ ] ACCESS-TC-0263: In an archived Project the access pages can be read and offer no action that changes access.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0034` `@browser` `@medium`
- [ ] ACCESS-TC-0264: The UI decisions of a Project contain only what its own Statements and those of the Instance that apply there give, and asking for an unknown Project and for one without any grant gets the same answer.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] ACCESS-TC-0265: A new Project shows its pages to its administrators at once, and none of them to an Organization Administrator who has nothing in it.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-FR-0021` `@integration` `@high`
- [ ] ACCESS-TC-0266: Running the migration again restores the managed Role of an active and of an archived Project, and keeps the grants, Groups, Roles and Statements that managers made or removed there.\
      `@feature/access` `@feature/installation` `@feature/organizations` `@AUTHORIZATION-FR-0019` `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [ ] ACCESS-TC-0267: The ACL log entry of a request about work of a Project names the Project, and its explanation describes the Ticket or comment of that Project only.\
      `@feature/access` `@feature/organizations` `@feature/tickets` `@AUTHORIZATION-FR-0012` `@integration` `@high`

## Setting up an access scope

- [x] ACCESS-TC-0151: A setup that names nobody, or somebody who is not ACTIVE, stores no access scope, Role, Statement or grant.\
      `@feature/access` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [ ] ACCESS-TC-0152: An Organization or a Project whose setup fails at any step does not exist afterwards, and no Role, Statement or grant of it does.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] ACCESS-TC-0153: Only the named people receive the administrator Role. An administrator of the Organization of a new Project, a member and a System Operator who are not named receive no grant.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] ACCESS-TC-0154: Setting up again restores the managed Role and its Statements, and changes no grant and nothing that managers made.\
      `@feature/access` `@AUTHORIZATION-FR-0019` `@integration` `@high`

## Choosing where a Statement applies

- [x] ACCESS-TC-0155: Each choice is stored and read back as chosen. In an Organization or a Project every choice except its own access scope is refused, also for a System Operator, and nothing is stored.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0020` `@integration` `@high`
- [x] ACCESS-TC-0156: The choice of a draft in the playground is the one that is tested and stored, and a named Organization is offered by name unless it is archived.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0020` `@AUTHORIZATION-UI-0003` `@browser` `@medium`
- [x] ACCESS-TC-0157: A Statement for an Organization that does not exist, or for a Project of another Organization, is refused and not stored.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0020` `@integration` `@medium`
- [x] ACCESS-TC-0158: In the playground, a draft with a choice and an input that names an Organization or a Project get the decision that the real request receives there.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0020` `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] ACCESS-TC-0159: A draft of Delegation scope is refused by the playground with a reason, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-FR-0020` `@integration` `@low`
- [x] ACCESS-TC-0167: Inputs about work or access are decided in the chosen Organization, and those about the Instance never name one.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-UI-0003` `@AUTHORIZATION-FR-0020` `@browser` `@medium`
- [ ] ACCESS-TC-0161: Access rules shows in words where each rule applies, for every possible choice and in every interface language.\
      `@feature/access` `@AUTHORIZATION-UI-0001` `@browser` `@medium`

## Statements

- [x] ACCESS-TC-0041: Creating stores the Statement, and the list shows it.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] ACCESS-TC-0042: [#630] [#635] A Statement that cannot be evaluated is refused with the reason, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-AC-0012` `@integration` `@high`
- [x] ACCESS-TC-0284: [#739] A Request condition that names a list which the action does not accept is refused with the name and its place in the condition, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] ACCESS-TC-0285: [#739] The same holds when only one of several covered actions does not accept the list.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@integration` `@high`
- [x] ACCESS-TC-0286: [#739] The same holds when the target names one single person, Group or Role, or matches their IDs by a pattern.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@integration` `@high`
- [x] ACCESS-TC-0287: [#739] The same holds however the condition gets to the list: in a part that is rarely reached, or through a constant.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@unit` `@high`
- [x] ACCESS-TC-0288: [#739] A condition that names a list on an action that takes no input, such as a deletion, is refused.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@integration` `@medium`
- [x] ACCESS-TC-0289: [#739] A condition that names an input which is no list of texts, such as a name, a password or custom fields, is refused.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-BR-0030` `@integration` `@high`
- [x] ACCESS-TC-0290: Every list of texts or IDs that an action accepts can be named in a condition for that action, and the rule then decides the real request.\
      `@feature/access` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-BR-0030` `@integration` `@high`
- [x] ACCESS-TC-0296: A condition can name a list of the action also when the target puts one person, Group or Role between `^` and `$`, or names several of them together, and the rule then refuses only the requests that it describes.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@AUTHORIZATION-BR-0009` `@integration` `@high`

  ```gherkin
  Scenario Outline:
    Given MINH is the ID of the person Minh and OTHER is the ID of a Group
    And a Deny for PATCH requests to <target> that asks whether "roleIds" contains the Role "Guarded"
    When somebody with this Deny and an Allow for the same requests renames the person Minh
    Then the request is accepted
    When they give Minh the Role "Guarded"
    Then the request is refused

    Examples:
      | target                             |
      | ^/api/v0/users/MINH$               |
      | /api/v0/(users\|groups)/MINH       |
      | /api/v0/(users/MINH\|groups/OTHER) |
  ```

- [x] ACCESS-TC-0297: [#739] A condition that names a list is refused when the target covers all people and also one single Role, or a Ticket, that does not accept the list.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@integration` `@medium`
- [x] ACCESS-TC-0299: A Deny that names a person among the administrators of a new Organization refuses only the requests that name this person.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-BR-0030` `@integration` `@medium`
- [x] ACCESS-TC-0291: [#739] A stored Statement with a misspelled list refuses the requests it covers, and the log names it.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@integration` `@high`
- [x] ACCESS-TC-0292: Every Statement that Taskmigo installs would also be accepted as a new Statement.\
      `@feature/access` `@AUTHORIZATION-BR-0030` `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [x] ACCESS-TC-0043: A code that exists is refused, also when two requests use it at once.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] ACCESS-TC-0044: Deleting removes the Statement and its assignments, not the Roles.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [x] ACCESS-TC-0045: A target that would take the matcher too long is refused.\
      `@feature/access` `@AUTHORIZATION-BR-0012` `@unit` `@high`
- [ ] ACCESS-TC-0046: The Access rules list shows its rules, and tells loading, empty, denied and failed apart.\
      `@feature/access` `@AUTHORIZATION-UI-0001` `@browser` `@low`

## Roles

- [x] ACCESS-TC-0047: Creating accepts child Roles and Statements, and refuses a code that exists.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] ACCESS-TC-0048: An unknown child Role or Statement changes nothing.\
      `@feature/access` `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [x] ACCESS-TC-0049: Saving replaces the profile and assignments, and a cycle changes nothing.\
      `@feature/access` `@AUTHORIZATION-AC-0017` `@integration` `@high`
- [ ] ACCESS-TC-0050: Two edits that are each valid but form a cycle together leave no cycle.\
      `@feature/access` `@AUTHORIZATION-FR-0016` `@integration` `@medium`
- [x] ACCESS-TC-0051: A change is audited once, and a save without a change is not.\
      `@feature/access` `@feature/audit` `@AUTHORIZATION-FR-0016` `@unit` `@medium`
- [x] ACCESS-TC-0052: Deleting removes only the Role and its links, and an installed Role is refused.\
      `@feature/access` `@AUTHORIZATION-AC-0018` `@integration` `@high`
- [x] ACCESS-TC-0053: [#690] Nobody changes what an installed Role allows: replacing its Statements, adding one from a draft or deleting one that it has is refused, also when a custom Role shares it, and nothing changes.\
      `@feature/access` `@AUTHORIZATION-AC-0018` `@AUTHORIZATION-FR-0009` `@AUTHORIZATION-FR-0011` `@integration` `@high`
- [x] ACCESS-TC-0054: A Role gives the access of all its descendants once, also with shared paths.\
      `@feature/access` `@AUTHORIZATION-BR-0023` `@integration` `@high`
- [x] ACCESS-TC-0055: The details show Statements with their effect, and an installed Role has no edit action.\
      `@feature/access` `@AUTHORIZATION-UI-0002` `@browser` `@medium`
- [x] ACCESS-TC-0226: A Role's page offers Delete for a Role that is not Built-in and none for a Built-in Role, also to a System Operator, and none to a User whom UI Statements do not let delete Roles.\
      `@feature/access` `@AUTHORIZATION-FR-0016` `@AUTHORIZATION-BR-0039` `@browser` `@high`
- [ ] ACCESS-TC-0227: Delete on a Role's page shows the confirmation of the Roles list, naming only that Role, and nothing is deleted before it is confirmed. After success the User is on the Roles list, is told the result and no longer finds the Role.\
      `@feature/access` `@AUTHORIZATION-UI-0002` `@AUTHORIZATION-AC-0018` `@e2e` `@medium`
- [x] ACCESS-TC-0228: A refused or failed deletion from a Role's page keeps the User on the page, names the Role with the reason and can be tried again, also when a Delegation rule refuses it.\
      `@feature/access` `@AUTHORIZATION-UI-0002` `@AUTHORIZATION-BR-0037` `@browser` `@high`
- [ ] ACCESS-TC-0229: Deleting from the page of an Organization's Group or Role deletes it in that Organization and returns to the list of the same Organization, not the Instance's or the default one.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@e2e` `@high`
- [x] ACCESS-TC-0230: The pages of an Organization's Groups and Roles offer no Delete for the managed Role, in an archived Organization, or to a User whom UI Statements do not let delete them there, whatever they may delete in the Instance.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0018` `@AUTHORIZATION-BR-0039` `@browser` `@high`

## Statement playground

- [x] ACCESS-TC-0056: The tested decision equals the decision of the real request once the draft is stored.\
      `@feature/access` `@AUTHORIZATION-AC-0013` `@integration` `@high`
- [x] ACCESS-TC-0057: The result names the deciding Statements and where each one comes from.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] ACCESS-TC-0058: A made-up User is decided like a stored User with the same Roles and Groups.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] ACCESS-TC-0059: A wrong input is reported on that input, and the others still run.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] ACCESS-TC-0293: [#739] An unknown Role or Group in the tested request gives the decision of the real request, and the rule is shown as failed, also for a made-up User.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@AUTHORIZATION-BR-0009` `@integration` `@medium`
- [x] ACCESS-TC-0294: [#739] A draft with a misspelled list is reported with its reason, and the current decision is still given.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@AUTHORIZATION-BR-0030` `@integration` `@medium`
- [x] ACCESS-TC-0295: [#739] Creating from a draft with a misspelled list stores nothing and changes no Role.\
      `@feature/access` `@AUTHORIZATION-FR-0011` `@AUTHORIZATION-BR-0030` `@integration` `@high`
- [x] ACCESS-TC-0060: The tested decision about giving the System Operator Role equals that of the real request, also for a made-up User.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] ACCESS-TC-0061: [#688] An address that the server refuses is no operation in the playground either.\
      `@feature/access` `@AUTHORIZATION-FR-0010` `@integration` `@low`
- [x] ACCESS-TC-0062: Creating from a draft adds to the Roles, and an unknown Role stores nothing.\
      `@feature/access` `@AUTHORIZATION-FR-0011` `@AUTHORIZATION-AC-0014` `@integration` `@high`
- [x] ACCESS-TC-0063: A refused creation keeps the entries, names a built-in Role as the reason, and another attempt creates the Statement.\
      `@feature/access` `@AUTHORIZATION-FR-0011` `@browser` `@medium`
- [ ] ACCESS-TC-0064: A code that is taken, also by somebody at the same moment, is reported as a problem of the code and never of a Role.\
      `@feature/access` `@AUTHORIZATION-FR-0011` `@browser` `@low`
- [x] ACCESS-TC-0065: The page compares each result with its expected decision and marks results that are out of date.\
      `@feature/access` `@AUTHORIZATION-UI-0003` `@browser` `@medium`
- [x] ACCESS-TC-0066: The dialog of a Statement shows the lists that the request sends.\
      `@feature/access` `@AUTHORIZATION-UI-0003` `@unit` `@medium`

## ACL log

- [x] ACCESS-TC-0067: A refused request has an entry with the deciding Deny and a masked input.\
      `@feature/access` `@AUTHORIZATION-AC-0015` `@integration` `@high`
- [x] ACCESS-TC-0068: A hidden and a missing resource are recorded differently, although the answer is the same.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@integration` `@medium`
- [x] ACCESS-TC-0069: The entry keeps the values from before the change.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@integration` `@medium`
- [ ] ACCESS-TC-0070: A request for headers only has an entry like the request for the content.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@integration` `@low`
- [x] ACCESS-TC-0071: One entry that cannot be written does not lose the others.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@unit` `@medium`
- [x] ACCESS-TC-0072: What the request sent and the Roles that decided are kept as they were for the decision.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@unit` `@medium`
- [ ] ACCESS-TC-0073: A full queue neither fails nor delays the request.\
      `@feature/access` `@AUTHORIZATION-FR-0012` `@unit` `@medium`
- [x] ACCESS-TC-0074: Entries are deleted after the retention period.\
      `@feature/access` `@AUTHORIZATION-FR-0014` `@integration` `@medium`
- [x] ACCESS-TC-0075: An erased User loses name and recorded values in the log.\
      `@feature/access` `@AUTHORIZATION-FR-0014` `@integration` `@high`
- [x] ACCESS-TC-0076: A Request ID leads to its entry with every source of the deciding Statement.\
      `@feature/access` `@AUTHORIZATION-AC-0016` `@integration` `@medium`
- [x] ACCESS-TC-0077: The list and the page of a request show the time in the account's time zone, with seconds and offset.\
      `@feature/access` `@feature/general` `@AUTHORIZATION-UI-0004` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] ACCESS-TC-0078: On a narrow screen, the list of requests shows the same time.\
      `@feature/access` `@feature/general` `@AUTHORIZATION-UI-0004` `@GENERAL-FR-0004` `@browser` `@low`
- [x] ACCESS-TC-0162: When a request gives access, the page shows that decision as a third step, and no such step otherwise.\
      `@feature/access` `@AUTHORIZATION-UI-0004` `@browser` `@medium`
- [x] ACCESS-TC-0079: The page shows the two decisions apart, with the reason for each Statement that did not take part.\
      `@feature/access` `@AUTHORIZATION-UI-0004` `@browser` `@medium`

## Request ID

- [x] ACCESS-TC-0080: Every answer carries an ID that the caller cannot choose.\
      `@feature/access` `@AUTHORIZATION-FR-0013` `@integration` `@medium`
- [x] ACCESS-TC-0081: An error on the screen ends with its Request ID.\
      `@feature/access` `@AUTHORIZATION-UI-0005` `@browser` `@medium`

## UI Statements

- [x] ACCESS-TC-0178: Without a UI Allow a part is not allowed, a matching UI Deny wins over every UI Allow, and a UI condition that fails hides only the parts that its Statement targets.\
      `@feature/access` `@AUTHORIZATION-BR-0039` `@unit` `@high`
- [x] ACCESS-TC-0300: [#739] A UI Statement whose condition asks for the Roles of an unknown Group or Role hides the parts it targets, whether it is an Allow or a Deny, and one of the Instance that applies everywhere knows those of the Organization in which the decision is made.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-BR-0009` `@AUTHORIZATION-FR-0021` `@integration` `@high`

  ```gherkin
  Scenario Outline:
    Given a User who may open Organization A
    And a UI Allow of the Instance that applies everywhere shows them "tickets.page"
    And a UI <effect> of the Instance for "tickets.detail.actions.edit" applies everywhere, with a condition that is true when <named> <brings> the System Operator Role
    When their UI decisions for Organization A are read
    Then "tickets.page" is allowed
    And "tickets.detail.actions.edit" is <decision>
    And the playground gives the same decision for that User and shows the Statement as <outcome>

    Examples:
      | effect | brings         | named                                       | decision    | outcome      |
      | Allow  | does not bring | a Role of Organization A with no other Role | allowed     | allowing     |
      | Deny   | brings         | a Role of Organization A with no other Role | allowed     | not matching |
      | Allow  | does not bring | a Role that was deleted                     | not allowed | failed       |
      | Deny   | brings         | a Role that was deleted                     | not allowed | failed       |
      | Allow  | does not bring | a Group that never existed                  | not allowed | failed       |
      | Deny   | brings         | a Group that never existed                  | not allowed | failed       |
      | Allow  | does not bring | a Role of Organization B                    | not allowed | failed       |
      | Deny   | brings         | a Role of Organization B                    | not allowed | failed       |
  ```

- [x] ACCESS-TC-0179: A `*` in the middle of a UI target stands for exactly one part and a `*` at the end for everything that follows, and Field keys that differ only in case stay apart.\
      `@feature/access` `@feature/ticket-fields` `@AUTHORIZATION-FR-0021` `@AUTHORIZATION-FR-0022` `@unit` `@high`
- [x] ACCESS-TC-0180: A UI Statement never changes the answer of an operation: with any UI Allow or UI Deny, also for `*` or with a failing condition, every call is allowed, refused and filtered as without it.\
      `@feature/access` `@feature/search` `@AUTHORIZATION-BR-0040` `@AUTHORIZATION-AC-0026` `@integration` `@high`

  ```gherkin
  Scenario:
    Given a User with a Request Allow for listing People and no Request Allow for creating one
    When they are given a UI Allow "*" and then a UI Deny "*"
    Then listing People is still allowed
    And creating a person is still refused and stores nothing
  ```

- [x] ACCESS-TC-0181: A UI Statement is stored only with a UI target that matches something, and an API target in UI scope or a UI target in another scope is refused and stores nothing.\
      `@feature/access` `@AUTHORIZATION-FR-0021` `@AUTHORIZATION-BR-0030` `@integration` `@medium`
- [x] ACCESS-TC-0182: Rule lists, Role details, the effective Statements of a User and the audit history show a UI Statement with its target beside API Statements, and filtering and sorting the rule list still work with both.\
      `@feature/access` `@feature/audit` `@feature/search` `@AUTHORIZATION-FR-0021` `@integration` `@medium`
- [x] ACCESS-TC-0183: The decisions for a UI draft in the playground equal what the screens receive once the draft is stored, also for a made-up User and in a chosen Organization.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0021` `@AUTHORIZATION-AC-0013` `@integration` `@medium`
- [x] ACCESS-TC-0184: A manager adds a UI rule in Organization access with a picked part or a typed pattern, and a refused one keeps every entered value.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0021` `@AUTHORIZATION-UI-0006` `@browser` `@medium`
- [x] ACCESS-TC-0185: A stored UI Statement whose target matches nothing anymore is marked in the list, shows or hides nothing and breaks no screen and no operation.\
      `@feature/access` `@AUTHORIZATION-FR-0021` `@integration` `@medium`
- [x] ACCESS-TC-0186: A Deny of a part's old name still hides it after one and after two renames, also when a wider Allow covers the new name, and an Allow of the old name shows nothing.\
      `@feature/access` `@AUTHORIZATION-FR-0021` `@unit` `@high`
- [x] ACCESS-TC-0187: The build refuses a part name that is invalid, declared twice with different content, or used again after it was retired, and a removed name that was not retired.\
      `@feature/access` `@AUTHORIZATION-FR-0021` `@unit` `@high`

## Delegation of UI access

- [x] ACCESS-TC-0188: A manager without a Delegation Allow is refused giving a UI Allow or Deny, and taking away a UI Deny that hides something from a holder, on every way of giving access, and nothing is stored.\
      `@feature/access` `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] ACCESS-TC-0189: Taking away a UI Deny of a part's old name counts as giving access when the User is allowed the new name.\
      `@feature/access` `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-FR-0021` `@unit` `@medium`

## Reading UI decisions

- [x] ACCESS-TC-0190: Two Users with the same operations see different actions on one page, and the one without the action gets the same answer from the operation.\
      `@feature/access` `@AUTHORIZATION-AC-0025` `@e2e` `@high`
- [x] ACCESS-TC-0191: The decisions of an Organization contain nothing that only a grant in the Instance, another Organization or a Project gives, unless a Statement of the Instance says that it applies there.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] ACCESS-TC-0192: Asking for the decisions of an unknown Organization and of an existing one in which the User has nothing gets the same answer.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0034` `@integration` `@medium`
- [x] ACCESS-TC-0193: Decisions name no custom Field of an Organization in which the User may read neither Tickets, Ticket Types nor Ticket Fields, also with a UI Allow that applies everywhere.\
      `@feature/access` `@feature/ticket-types` `@feature/ticket-fields` `@feature/tickets` `@feature/organizations` `@AUTHORIZATION-BR-0040` `@integration` `@high`
- [x] ACCESS-TC-0194: A revoked UI grant is gone when the User next opens another page, returns to the window or makes a change, also in a second tab, without a release or restart.\
      `@feature/access` `@AUTHORIZATION-FR-0021` `@e2e` `@high`
- [ ] ACCESS-TC-0225: A UI grant that is revoked through one server replica is no longer in the decisions that another replica answers, without a restart.\
      `@feature/access` `@AUTHORIZATION-FR-0021` `@integration` `@medium`
- [x] ACCESS-TC-0195: Returning to the window with unchanged access keeps a half-filled form, an open dialog, the selection and the typed filter, also while the decisions are read again.\
      `@feature/access` `@feature/search` `@AUTHORIZATION-FR-0021` `@AUTHORIZATION-UI-0007` `@browser` `@high`
- [x] ACCESS-TC-0196: After switching the Organization, nothing that only the previous one allows is shown, also while the new decisions are read and when the old answer arrives late.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@browser` `@high`
- [x] ACCESS-TC-0197: After sign-out and sign-in as another User in the same tab, nothing that only the first User may see is shown, also while the new decisions are read.\
      `@feature/access` `@AUTHORIZATION-BR-0039` `@browser` `@high`
- [x] ACCESS-TC-0198: A session that ended while decisions are read leads to sign-in, not to the message about missing access.\
      `@feature/access` `@AUTHORIZATION-UI-0007` `@browser` `@medium`
- [x] ACCESS-TC-0199: While decisions are read, a direct address to an allowed page shows loading and never the message about missing access, and no protected part appears early.\
      `@feature/access` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-UI-0007` `@browser` `@medium`
- [x] ACCESS-TC-0200: When decisions cannot be read, protected parts are absent, the overview, account settings, the Organization choice and sign-out still work, and trying again shows what is allowed.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-UI-0007` `@browser` `@high`
- [x] ACCESS-TC-0201: With a client and a server of different versions, a part that either does not know stays hidden, the other allowed parts work, and the offer to reload loses no entered value and does not reload by itself.\
      `@feature/access` `@AUTHORIZATION-BR-0039` `@browser` `@medium`
- [x] ACCESS-TC-0202: A page whose content the operation refuses shows the message about missing access and does not keep requesting the content or the decisions.\
      `@feature/access` `@AUTHORIZATION-UI-0007` `@browser` `@high`
- [x] ACCESS-TC-0221: A refused save keeps the entered values and says why although the decisions are read again after the refusal, when what the User may see did not change.\
      `@feature/access` `@AUTHORIZATION-UI-0007` `@AUTHORIZATION-FR-0021` `@browser` `@medium`

## Parts that are not shown

- [x] ACCESS-TC-0203: The address of every hidden page, including its detail, create and edit addresses and a record that does not exist, shows the same message about missing access and requests nothing about it.\
      `@feature/access` `@AUTHORIZATION-UI-0007` `@AUTHORIZATION-BR-0039` `@browser` `@high`
- [x] ACCESS-TC-0204: With only the pages allowed, no control that changes data is shown on any screen, and allowing one action shows exactly that one.\
      `@feature/access` `@AUTHORIZATION-BR-0039` `@AUTHORIZATION-FR-0022` `@browser` `@high`
- [x] ACCESS-TC-0205: A hidden navigation entry, section, field or action leaves no empty heading, group, column, selection box or tab and cannot be reached by keyboard, and an address that opens a hidden section shows nothing of it.\
      `@feature/access` `@AUTHORIZATION-UI-0007` `@browser` `@medium`
- [x] ACCESS-TC-0206: A UI Allow never shows what a product rule withholds, such as a change in an archived Organization, editing a Built-in Role or the own access, or another person's comment.\
      `@feature/access` `@feature/tickets` `@feature/organizations` `@AUTHORIZATION-BR-0040` `@browser` `@high`
- [x] ACCESS-TC-0207: Sign-in, sign-out, the overview, the own account settings and language and the choice of Organization stay usable with a UI Deny for `*`, and the overview offers only pages that are shown.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-BR-0039` `@browser` `@medium`
- [x] ACCESS-TC-0222: An open editor of a new comment or of an existing one closes when a UI Deny hides writing or editing comments, so the text can no longer be sent from the screen.\
      `@feature/access` `@feature/tickets` `@AUTHORIZATION-BR-0039` `@browser` `@medium`
- [ ] ACCESS-TC-0223: A dialog that a shown action or section opened, such as renaming an Organization, its history or the revisions of a comment, closes when that part becomes hidden.\
      `@feature/access` `@feature/tickets` `@feature/organizations` `@feature/audit` `@AUTHORIZATION-BR-0039` `@browser` `@low`

## Each screen and custom Field on its own

- [x] ACCESS-TC-0208: A UI Deny of one custom Field on one of creating, detail, editing, history, filtering or sorting hides it there only, and `tickets.*.custom-fields.<key>` hides it on all six and no other Field.\
      `@feature/access` `@feature/ticket-fields` `@feature/audit` `@feature/search` `@AUTHORIZATION-FR-0022` `@browser` `@high`
- [x] ACCESS-TC-0209: History of a Ticket shows neither the old nor the new value, nor the name, of a Field that is hidden in history.\
      `@feature/access` `@feature/ticket-fields` `@feature/tickets` `@feature/audit` `@AUTHORIZATION-FR-0022` `@browser` `@high`
- [x] ACCESS-TC-0210: Saving a Ticket while a Field is hidden on editing succeeds, sends nothing for it and keeps its value, also 0, No, several options and a date and time.\
      `@feature/access` `@feature/ticket-fields` `@feature/tickets` `@AUTHORIZATION-FR-0022` `@browser` `@high`
- [x] ACCESS-TC-0211: A Field that becomes hidden after a value was typed into it is not sent when the form is saved.\
      `@feature/access` `@feature/ticket-fields` `@AUTHORIZATION-FR-0022` `@AUTHORIZATION-BR-0039` `@browser` `@medium`
- [x] ACCESS-TC-0212: A required Field that is hidden where a Ticket is created keeps the form from being submitted and says why, and an optional hidden Field does not.\
      `@feature/access` `@feature/ticket-fields` `@feature/tickets` `@AUTHORIZATION-FR-0022` `@browser` `@medium`
- [x] ACCESS-TC-0213: A filter or sort on a hidden Field that comes from a link or an earlier visit is left out of the request, and the list is not read before the decisions are known.\
      `@feature/access` `@feature/ticket-fields` `@feature/search` `@AUTHORIZATION-FR-0022` `@AUTHORIZATION-BR-0039` `@browser` `@medium`
- [x] ACCESS-TC-0214: A newly registered Field is shown without a release to a User whose UI Allows cover it and stays hidden from others, and an archived Field still follows its rules on old Tickets.\
      `@feature/access` `@feature/ticket-fields` `@feature/tickets` `@AUTHORIZATION-FR-0022` `@integration` `@medium`
- [x] ACCESS-TC-0220: A UI Allow or Deny for an action or section of an Instance page changes nothing on the matching page of an Organization, and the other way round, also where both use the same form.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0022` `@browser` `@medium`

- [ ] ACCESS-TC-0224: A History event of a Ticket whose every change is of a hidden Field shows no empty list of changes and no count of zero.\
      `@feature/access` `@feature/ticket-fields` `@feature/tickets` `@feature/audit` `@AUTHORIZATION-FR-0022` `@AUTHORIZATION-UI-0007` `@browser` `@low`

## Installed UI access

- [x] ACCESS-TC-0215: System Operator is allowed every part in the Instance, in every Organization and in every Project.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0023` `@integration` `@high`
- [x] ACCESS-TC-0216: Administrator, Organization Administrator and Project Administrator are allowed no page, section or action whose operation their installed rules always refuse, and every other one of their access scope.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0023` `@integration` `@high`
- [x] ACCESS-TC-0217: A User with only Basic User is shown no protected part, also not the Groups page, and can still read the list of Groups.\
      `@feature/access` `@AUTHORIZATION-FR-0023` `@integration` `@high`
- [x] ACCESS-TC-0218: A new Role of a manager shows nothing, also with Request Allows, until it has UI Allows.\
      `@feature/access` `@AUTHORIZATION-FR-0023` `@integration` `@medium`
- [x] ACCESS-TC-0219: A new Organization shows its pages to its administrators at once, and running the migration again restores the installed UI Statements and changes none that managers made.\
      `@feature/access` `@feature/organizations` `@AUTHORIZATION-FR-0023` `@AUTHORIZATION-FR-0019` `@integration` `@medium`
