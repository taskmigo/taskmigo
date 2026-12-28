# Access control

Requirements: [access.md](../../docs/product/access.md).

## Decision for one request

- [x] TKT-098: Without any matching Statement the request is denied.\
      `@AUTHORIZATION-BR-0014` `@unit` `@high`
- [x] TKT-099: A matching Deny wins over a matching Allow.\
      `@AUTHORIZATION-AC-0001` `@integration` `@high`
- [x] TKT-100: A Deny whose condition is false leaves the Allow in force.\
      `@AUTHORIZATION-BR-0014` `@integration` `@medium`
- [x] TKT-101: A condition that fails or gives something other than Yes or No denies the request.\
      `@AUTHORIZATION-AC-0003` `@unit` `@high`
- [x] TKT-102: [#630] A stored Statement that became invalid grants nothing, and the log names it.\
      `@AUTHORIZATION-BR-0030` `@unit` `@high`
- [x] TKT-103: A target matches the whole path without its query, and the exact method or every method.\
      `@AUTHORIZATION-BR-0012` `@unit` `@high`
- [x] TKT-104: [#688] Every operation refuses an address that is written differently, such as with an encoded letter, another version or an identifier in capitals.\
      `@AUTHORIZATION-BR-0012` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] TKT-105: [#688] A denied change that is sent to such an address stores nothing.\
      `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] TKT-106: The addresses that the product uses stay accepted, also with encoded text in the query.\
      `@AUTHORIZATION-BR-0012` `@integration` `@high`
- [x] TKT-107: [#688] A request for headers only is allowed and denied like the request for the content.\
      `@AUTHORIZATION-BR-0012` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] TKT-108: A request uses the Statements that are in force when it arrives, not those of an earlier request.\
      `@AUTHORIZATION-BR-0014` `@unit` `@high`

## Decision for a resource

- [x] TKT-109: A resource without a matching Object Allow is not visible.\
      `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [x] TKT-110: A resource hidden by an Object Deny is missing from the items and the total.\
      `@AUTHORIZATION-AC-0002` `@integration` `@high`
- [x] TKT-111: A condition on an unknown attribute fails closed.\
      `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [x] TKT-112: The client cannot supply or change its own authorization data.\
      `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [x] TKT-113: A Request condition can use only the approved operators.\
      `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] TKT-114: A resource condition can use only the approved operators.\
      `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] TKT-115: A resource condition that reads what the request sends or asks for Roles is refused when it is created.\
      `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] TKT-116: A filter with OR cannot reach records that access rules hide.\
      `@AUTHORIZATION-BR-0004` `@unit` `@high`
- [ ] TKT-117: Every operator on every attribute type that a new Statement may use also runs in the database.\
      `@AUTHORIZATION-BR-0030` `@integration` `@high`

## Installed Roles

- [x] TKT-118: Installing grants the installed Statements to System Operator and Administrator.\
      `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] TKT-119: An upgrade still replaces the name and the Statements of an installed Role.\
      `@AUTHORIZATION-FR-0009` `@unit` `@high`
- [ ] TKT-120: Signed in as Administrator, every operation answers as the installed rules say.\
      `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [ ] TKT-121: Signed in as Basic User, every operation is refused except listing Groups and the history of a Ticket they created.\
      `@AUTHORIZATION-FR-0009` `@USER-BR-0005` `@integration` `@high`
- [ ] TKT-122: An Administrator never finds the System User in People, by list, filter, address or total.\
      `@AUTHORIZATION-BR-0004` `@integration` `@high`
- [x] TKT-123: Administrator carries the Deny for the playground and the ACL log.\
      `@AUTHORIZATION-FR-0010` `@AUTHORIZATION-FR-0015` `@integration` `@high`

## Giving the System Operator Role

- [x] TKT-124: An Administrator, and a manager with a custom Role in the Global Group, cannot give it to a person, Group or Role, new or existing, directly or through what brings it, and nothing is stored.\
      `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-AC-0019` `@integration` `@high`
- [x] TKT-125: A System Operator gives it in all these ways, and the person who got it can give it on.\
      `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-AC-0019` `@integration` `@high`
- [x] TKT-126: Whoever has it only through a Group, a child Group or a parent Role can give it.\
      `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] TKT-127: A manager who lost it cannot give it with the sign-in they still have.\
      `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] TKT-128: A person, Group or Role that has it directly keeps it when an Administrator changes something else.\
      `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-AC-0019` `@integration` `@high`
- [x] TKT-129: The same holds for one that has it only through a Group or another Role.\
      `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] TKT-130: An Administrator can remove it, but not add it again.\
      `@AUTHORIZATION-FR-0017` `@integration` `@medium`
- [x] TKT-720: An Administrator still gives the Administrator Role, directly and through a Group or Role that brings it.\
      `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] TKT-132: A request whose lists are repeated, malformed or in another character set is refused, and nothing is stored.\
      `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] TKT-133: A failed search for the Roles refuses the request.\
      `@AUTHORIZATION-BR-0009` `@unit` `@high`
- [x] TKT-134: After a rule has read the request, the operation still gets all of it, also when it is very large.\
      `@AUTHORIZATION-FR-0017` `@unit` `@high`
- [x] TKT-135: A signed-in person without this access who sends thousands of made-up Groups is refused after a few queries.\
      `@AUTHORIZATION-FR-0017` `@AUTHORIZATION-BR-0009` `@integration` `@high`
- [x] TKT-136: A migration gives Basic User and Administrator the Denies of this rule.\
      `@AUTHORIZATION-FR-0017` `@integration` `@high`
- [x] TKT-137: A refused save of a Group or Role says that it is not allowed and keeps what was entered.\
      `@AUTHORIZATION-FR-0017` `@browser` `@medium`
- [x] TKT-138: A refused save of a person, and a refused creation of a person, Group or Role, does the same.\
      `@AUTHORIZATION-FR-0017` `@browser` `@medium`

## Giving no more access than delegated

- [x] TKT-721: An Administrator cannot give access to the ACL log, the playground, the effective Statements of a User or the comment retention, a Statement that applies outside the Instance, or a Delegation Allow of their own making. Each is refused on every way: creating a Statement, and giving it by Statement, Role, child Role, Group or child Group to a new or existing person, Group or Role. Nothing is stored.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0036` `@integration` `@high`
- [x] TKT-722: An Administrator cannot give a person more of a kept operation than they have: a permission to change the comment retention to one who may only read it, or an Allow without a condition to one whose Allow has a condition.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [ ] TKT-723: An Administrator cannot give a Group or a Role more of a kept operation than it has.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0038` `@integration` `@medium`
- [ ] TKT-724: A manager who may use the playground but has no Delegation Allow is refused creating a Statement from a draft, with and without Roles.\
      `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-FR-0011` `@integration` `@medium`
- [x] TKT-725: An Administrator cannot remove a Deny that keeps somebody from such access, while the Allow stays: by deleting the Statement, taking it from a Role, taking away the Role, child Role, Group or child Group that brings it, or deleting that Role or Group.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [ ] TKT-726: An Administrator cannot take away a Deny on the ACL log together with an Allow for only some of the operations that the Deny refuses, also when they added that Allow themselves before.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] TKT-727: An Administrator cannot take a Deny of the Instance that applies in every Organization from a person who has an Allow there.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] TKT-728: A Statement for all methods, or for a pattern of addresses that includes the ACL log, counts as access to the ACL log.\
      `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] TKT-729: A Deny keeps an operation away from a broad Allow only when it covers every method and its condition is always true.\
      `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-BR-0038` `@unit` `@high`
- [x] TKT-730: An Organization Administrator is refused giving a broad Allow with a Deny for the ACL log and the playground whose condition is not always true, or which covers only some of the addresses or methods. With a Deny that is certain for all of them, the change is saved.\
      `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] TKT-731: An Administrator cannot open the ACL log for somebody by giving, taking away or deleting the Role that a condition of their Allow or Deny names, directly or through a Group. A Role that no condition names can be given.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] TKT-732: The same holds when the condition writes the code of the Role with an escape such as \u002d, or compares the whole list of Roles.\
      `@AUTHORIZATION-BR-0037` `@unit` `@medium`
- [ ] TKT-733: An Administrator cannot open the ACL log for somebody whose condition names a Role or Group by its identity, by giving that Role or Group a Role or taking one from it, also when nobody has it.\
      `@AUTHORIZATION-AC-0023` `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] TKT-734: A manager without a Delegation Allow takes away or deletes a Role whose code is only a part of a name in a condition, such as operator in system-operator.\
      `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] TKT-735: A manager whose Role allows changing People, Groups, Roles and Statements but has no Delegation Allow is refused every way of giving access, and with a Delegation Allow the same changes are saved.\
      `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-AC-0023` `@integration` `@high`
- [x] TKT-736: The same manager without a Delegation Allow still changes names, saves the same lists again, takes Allows away, and creates a Group or Role without access.\
      `@AUTHORIZATION-BR-0037` `@AUTHORIZATION-AC-0023` `@integration` `@high`
- [ ] TKT-737: A manager without a Delegation Allow still creates a person without access.\
      `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [ ] TKT-738: Taking away a Role that brings both an Allow and the Deny for it needs no delegation when no other Allow for it remains.\
      `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] TKT-739: A Role that already gives more than an Administrator may give can still be renamed by them and receive an ordinary Statement.\
      `@AUTHORIZATION-BR-0037` `@integration` `@medium`
- [x] TKT-740: A Delegation Allow alone changes nothing: without the Request Allow, or without the Object Allow for the changed Role, the change is refused.\
      `@AUTHORIZATION-BR-0036` `@integration` `@high`
- [x] TKT-741: A matching Delegation Deny refuses a change, also of a System Operator.\
      `@AUTHORIZATION-BR-0036` `@integration` `@high`
- [x] TKT-742: A manager gives on a Delegation Allow that they have together with the Delegation Denies that limit them, and is refused when one of these Denies is left out or removed.\
      `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] TKT-743: A Delegation condition decides by each fact it can use: codes of the Roles given, codes of the Statements given, a Statement that applies elsewhere, more delegation than the User has, and access to a named operation.\
      `@AUTHORIZATION-BR-0038` `@unit` `@medium`
- [x] TKT-744: A Delegation condition that fails, gives something other than Yes or No, or needs Roles that cannot be read refuses the change, in an Allow and in a Deny.\
      `@AUTHORIZATION-BR-0038` `@unit` `@high`
- [x] TKT-745: A Statement of Delegation scope with a condition that cannot be evaluated is refused at creation with the reason.\
      `@AUTHORIZATION-BR-0030` `@AUTHORIZATION-BR-0038` `@integration` `@medium`
- [ ] TKT-746: A manager who lost their Delegation Allow cannot give access with the sign-in they still have.\
      `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-BR-0014` `@integration` `@high`
- [x] TKT-747: An administrator who gives a Role while its access changes waits for that change and is judged by its result. The same holds for its child Role and for a Group.\
      `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [ ] TKT-748: Every other change of access rules waits for one that is running in the same access scope: a Statement given to or taken from a Role, a changed Role or Group, a deletion, and a new or changed person.\
      `@AUTHORIZATION-BR-0037` `@integration` `@high`
- [x] TKT-749: A change that Delegation refuses is in the ACL log as refused, never as allowed, and has no audit event.\
      `@AUTHORIZATION-FR-0012` `@AUTHORIZATION-BR-0036` `@integration` `@medium`

## Access scopes

- [x] TKT-750: A Role of an Organization gives its access there, and nothing in the Instance, in another Organization or in a Project of that Organization, also when a Role with the same code exists there.\
      `@AUTHORIZATION-AC-0020` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] TKT-751: A Role of a Project gives nothing in its Organization or in another Project of it.\
      `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] TKT-752: An Administrator of the Instance without a grant in an Organization can neither read nor change its access rules, and an Organization Administrator none of a Project of the Organization.\
      `@AUTHORIZATION-BR-0033` `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-753: Two Statements with the same code but another decision in two access scopes each decide by their own content, also right after the other was used and after one was deleted.\
      `@AUTHORIZATION-BR-0031` `@integration` `@high`
- [x] TKT-754: The code of a Group, Role or Statement can be used once in each access scope. A second one in the same access scope is refused, for a Role and a Statement also when two requests use it at once.\
      `@AUTHORIZATION-BR-0031` `@integration` `@medium`
- [x] TKT-755: Nothing of another access scope can be given: a Statement or child Role to a Role, a Role or child Group to a Group, a Role or Group to a person. Between the Instance and an Organization in both directions, between two Organizations, and between an Organization and its Project, it is refused like an unknown one, and nothing changes.\
      `@AUTHORIZATION-AC-0020` `@AUTHORIZATION-BR-0031` `@integration` `@high`
- [x] TKT-756: Reading, changing or deleting a Group, Role or Statement of another access scope by its identity answers as if it did not exist and changes nothing, also for somebody who may manage both access scopes.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-757: The list of Roles, with its filter and total, contains only what the selected access scope owns, in the Instance as well.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] TKT-758: The lists of Groups and Statements, with their filters and totals, contain only what the selected access scope owns, in the Instance as well.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-759: Replacing the Roles of a person in one Organization leaves their profile and their grants in the Instance and in every other access scope, and a change of the person in the Instance leaves those of the Organizations.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] TKT-760: The Groups of a person in an Organization or a Project are kept, replaced and ended like their Roles there.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-761: An Organization Administrator and a System Operator cannot change their own Roles in an Organization.\
      `@AUTHORIZATION-FR-0018` `@USER-BR-0004` `@integration` `@high`
- [x] TKT-762: A manager with a Role that people made, which allows changing grants and has no Deny for their own, cannot change their own Roles and Groups in an Organization or a Project either.\
      `@AUTHORIZATION-FR-0018` `@USER-BR-0004` `@integration` `@high`
- [x] TKT-763: Giving a Role in an Organization to a suspended or disabled person or to the System User is refused as for a person that does not exist, also for a System Operator.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] TKT-764: Reading the grants of a suspended or disabled person or of the System User in an Organization or a Project answers as for a person that does not exist.\
      `@AUTHORIZATION-FR-0018` `@integration` `@medium`
- [x] TKT-765: A deleted person receives no grant in an Organization.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [ ] TKT-766: A person who is deleted at the moment they receive a grant in an Organization or a Project has none afterwards.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-767: Deleting a person ends the Roles that they have in an Organization.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-768: In an Organization, an unknown reference, a cycle, a taken code and an invalid condition are refused as in the Instance, and nothing is stored.\
      `@AUTHORIZATION-FR-0018` `@integration` `@high`
- [x] TKT-769: Nobody changes or deletes the managed Role of an Organization or a Project or its Statements, also not its administrator or a System Operator.\
      `@AUTHORIZATION-FR-0018` `@AUTHORIZATION-FR-0016` `@integration` `@high`
- [x] TKT-770: The audit event of a change in an Organization or a Project names that access scope.\
      `@AUTHORIZATION-FR-0018` `@integration` `@medium`
- [ ] TKT-771: A failed audit undoes a change of the grants of a person in an Organization or a Project.\
      `@AUTHORIZATION-FR-0018` `@integration` `@medium`

## Selecting an access scope

- [x] TKT-772: An unknown Organization, a Project of another Organization, a Project without its Organization, a malformed identity and an Organization without access for the person get the same status, code and text, for reads and changes. Nothing changes, and nothing of the Instance is in the answer.\
      `@AUTHORIZATION-AC-0021` `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] TKT-773: A System Operator gets that refusal too for an access scope that does not exist or does not match.\
      `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] TKT-774: A selection that is empty, given twice or contradicts itself is refused and never read as the Instance.\
      `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] TKT-775: Every operation that supports no selection refuses a request with one, such as a change of a person or of a Ticket, also for a System Operator, and does not answer from the Instance.\
      `@AUTHORIZATION-BR-0034` `@integration` `@high`
- [x] TKT-776: The access rules and grants of an archived Project can be read, and every change is refused, also for its administrator and a System Operator. After it is restored, they can be changed again.\
      `@AUTHORIZATION-BR-0034` `@integration` `@medium`

## Deciding in an access scope

- [x] TKT-777: A Statement of the Instance counts exactly where it says: the Instance, one named Organization, one named Project, every Organization, every Project, or everywhere. Each is tried in the Instance, the named and another Organization, and a Project of each, as Allow and as Deny, and in Request and Object scope.\
      `@AUTHORIZATION-BR-0032` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [ ] TKT-778: A Delegation Statement of the Instance counts exactly where it says, as Allow and as Deny.\
      `@AUTHORIZATION-BR-0032` `@AUTHORIZATION-BR-0036` `@integration` `@medium`
- [x] TKT-779: A Statement created without a choice counts only in the access scope that owns it.\
      `@AUTHORIZATION-FR-0020` `@AUTHORIZATION-BR-0032` `@integration` `@high`
- [x] TKT-780: A Statement that applies to every Organization gives nothing to a person who does not have it.\
      `@AUTHORIZATION-BR-0032` `@integration` `@high`
- [x] TKT-781: In an Organization, a Deny of the Instance that applies there wins over an Allow of the Organization, and a Deny of the Organization over an Allow of the Instance, also for a System Operator.\
      `@AUTHORIZATION-AC-0022` `@AUTHORIZATION-BR-0033` `@integration` `@high`
- [x] TKT-782: A System Operator without a grant in an Organization or a Project manages its Groups, Roles, Statements and grants, and loses this at once with the Role.\
      `@AUTHORIZATION-AC-0022` `@integration` `@high`
- [x] TKT-783: A Role with the code system-operator or administrator in an Organization gives no access that the Role of the Instance gives.\
      `@AUTHORIZATION-AC-0022` `@integration` `@high`
- [x] TKT-784: A condition that asks for the Roles of a person sees only those of the access scope that owns the Statement: a Statement of the Instance that applies in an Organization sees no Role of the Organization, and the other way round, also with the same code.\
      `@AUTHORIZATION-BR-0035` `@integration` `@high`
- [ ] TKT-785: A Role that an Object Deny of an Organization hides is missing from the items and the total there, and Roles of the Instance stay visible.\
      `@AUTHORIZATION-BR-0033` `@AUTHORIZATION-AC-0002` `@integration` `@high`
- [ ] TKT-786: Signed in as Organization Administrator or Project Administrator, every operation in the own access scope answers as the installed rules say.\
      `@AUTHORIZATION-FR-0018` `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] TKT-787: An Organization Administrator gives ordinary access in the Organization, and is refused a Delegation Allow of their own making and leaving out a Deny that limits them.\
      `@AUTHORIZATION-BR-0036` `@AUTHORIZATION-BR-0038` `@integration` `@high`
- [x] TKT-788: The ACL log entry of a request in an Organization keeps the Statements of the Instance and of the Organization that decided, also when they have the same code.\
      `@AUTHORIZATION-FR-0012` `@integration` `@medium`

## Setting up an access scope

- [x] TKT-789: A setup that names nobody, or somebody who is not ACTIVE, stores no access scope, Role, Statement or grant.\
      `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [ ] TKT-790: An Organization or a Project whose setup fails at any step does not exist afterwards, and no Role, Statement or grant of it does.\
      `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] TKT-791: Only the named people receive the administrator Role. An administrator of the Organization of a new Project, a member and a System Operator who are not named receive no grant.\
      `@AUTHORIZATION-FR-0019` `@integration` `@high`
- [x] TKT-792: Setting up again restores the managed Role and its Statements, and changes no grant and nothing that managers made.\
      `@AUTHORIZATION-FR-0019` `@integration` `@high`

## Choosing where a Statement applies

- [x] TKT-793: Each choice is stored and read back as chosen. In an Organization or a Project every choice except its own access scope is refused, also for a System Operator, and nothing is stored.\
      `@AUTHORIZATION-FR-0020` `@integration` `@high`
- [ ] TKT-794: The choice made when a draft is stored from the playground is the one that is sent, for each choice offered, and it stays after a refused save.\
      `@AUTHORIZATION-FR-0020` `@browser` `@medium`
- [x] TKT-795: A Statement for an Organization that does not exist, or for a Project of another Organization, is refused and not stored.\
      `@AUTHORIZATION-FR-0020` `@integration` `@medium`
- [x] TKT-796: In the playground, a draft with a choice and an input that names an Organization or a Project get the decision that the real request receives there.\
      `@AUTHORIZATION-FR-0020` `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] TKT-797: A draft of Delegation scope is refused by the playground with a reason, and nothing is stored.\
      `@AUTHORIZATION-FR-0020` `@integration` `@low`
- [ ] TKT-798: Storing a draft starts with This Instance, offers the four choices, sends the chosen one, and keeps the choice when it is refused.\
      `@AUTHORIZATION-UI-0003` `@browser` `@medium`
- [ ] TKT-799: Access rules shows in words where each rule applies, for every possible choice and in every interface language.\
      `@AUTHORIZATION-UI-0001` `@browser` `@medium`

## Statements

- [x] TKT-139: Creating stores the Statement, and the list shows it.\
      `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] TKT-140: [#630] [#635] A Statement that cannot be evaluated is refused with the reason, and nothing is stored.\
      `@AUTHORIZATION-AC-0012` `@integration` `@high`
- [x] TKT-141: A code that exists is refused, also when two requests use it at once.\
      `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] TKT-142: Deleting removes the Statement and its assignments, not the Roles.\
      `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [x] TKT-143: A target that would take the matcher too long is refused.\
      `@AUTHORIZATION-BR-0012` `@unit` `@high`
- [ ] TKT-144: The Access rules list shows its rules, and tells loading, empty, denied and failed apart.\
      `@AUTHORIZATION-UI-0001` `@browser` `@low`

## Roles

- [x] TKT-145: Creating accepts child Roles and Statements, and refuses a code that exists.\
      `@AUTHORIZATION-FR-0009` `@integration` `@medium`
- [x] TKT-146: An unknown child Role or Statement changes nothing.\
      `@AUTHORIZATION-FR-0009` `@integration` `@high`
- [x] TKT-147: Saving replaces the profile and assignments, and a cycle changes nothing.\
      `@AUTHORIZATION-AC-0017` `@integration` `@high`
- [ ] TKT-148: Two edits that are each valid but form a cycle together leave no cycle.\
      `@AUTHORIZATION-FR-0016` `@integration` `@medium`
- [x] TKT-149: A change is audited once, and a save without a change is not.\
      `@AUTHORIZATION-FR-0016` `@unit` `@medium`
- [x] TKT-150: Deleting removes only the Role and its links, and an installed Role is refused.\
      `@AUTHORIZATION-AC-0018` `@integration` `@high`
- [x] TKT-151: [#690] Nobody changes what an installed Role allows: replacing its Statements, adding one from a draft or deleting one that it has is refused, also when a custom Role shares it, and nothing changes.\
      `@AUTHORIZATION-AC-0018` `@AUTHORIZATION-FR-0009` `@AUTHORIZATION-FR-0011` `@integration` `@high`
- [x] TKT-152: A Role gives the access of all its descendants once, also with shared paths.\
      `@AUTHORIZATION-BR-0023` `@integration` `@high`
- [x] TKT-153: The details show Statements with their effect, and an installed Role has no edit action.\
      `@AUTHORIZATION-UI-0002` `@browser` `@medium`

## Statement playground

- [x] TKT-154: The tested decision equals the decision of the real request once the draft is stored.\
      `@AUTHORIZATION-AC-0013` `@integration` `@high`
- [x] TKT-155: The result names the deciding Statements and where each one comes from.\
      `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] TKT-156: A made-up User is decided like a stored User with the same Roles and Groups.\
      `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] TKT-157: A wrong input is reported on that input, and the others still run.\
      `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] TKT-158: The tested decision about giving the System Operator Role equals that of the real request, also for a made-up User.\
      `@AUTHORIZATION-FR-0010` `@integration` `@medium`
- [x] TKT-159: [#688] An address that the server refuses is no operation in the playground either.\
      `@AUTHORIZATION-FR-0010` `@integration` `@low`
- [x] TKT-160: Creating from a draft adds to the Roles, and an unknown Role stores nothing.\
      `@AUTHORIZATION-FR-0011` `@AUTHORIZATION-AC-0014` `@integration` `@high`
- [x] TKT-161: A refused creation keeps the entries, names a built-in Role as the reason, and another attempt creates the Statement.\
      `@AUTHORIZATION-FR-0011` `@browser` `@medium`
- [ ] TKT-162: A code that is taken, also by somebody at the same moment, is reported as a problem of the code and never of a Role.\
      `@AUTHORIZATION-FR-0011` `@browser` `@low`
- [x] TKT-163: The page compares each result with its expected decision and marks results that are out of date.\
      `@AUTHORIZATION-UI-0003` `@browser` `@medium`
- [x] TKT-164: The dialog of a Statement shows the lists that the request sends.\
      `@AUTHORIZATION-UI-0003` `@unit` `@medium`

## ACL log

- [x] TKT-165: A refused request has an entry with the deciding Deny and a masked input.\
      `@AUTHORIZATION-AC-0015` `@integration` `@high`
- [x] TKT-166: A hidden and a missing resource are recorded differently, although the answer is the same.\
      `@AUTHORIZATION-FR-0012` `@integration` `@medium`
- [x] TKT-167: The entry keeps the values from before the change.\
      `@AUTHORIZATION-FR-0012` `@integration` `@medium`
- [ ] TKT-168: A request for headers only has an entry like the request for the content.\
      `@AUTHORIZATION-FR-0012` `@integration` `@low`
- [x] TKT-169: One entry that cannot be written does not lose the others.\
      `@AUTHORIZATION-FR-0012` `@unit` `@medium`
- [x] TKT-170: What the request sent and the Roles that decided are kept as they were for the decision.\
      `@AUTHORIZATION-FR-0012` `@unit` `@medium`
- [ ] TKT-171: A full queue neither fails nor delays the request.\
      `@AUTHORIZATION-FR-0012` `@unit` `@medium`
- [x] TKT-172: Entries are deleted after the retention period.\
      `@AUTHORIZATION-FR-0014` `@integration` `@medium`
- [x] TKT-173: An erased User loses name and recorded values in the log.\
      `@AUTHORIZATION-FR-0014` `@integration` `@high`
- [x] TKT-174: A Request ID leads to its entry with every source of the deciding Statement.\
      `@AUTHORIZATION-AC-0016` `@integration` `@medium`
- [x] TKT-175: The list and the page of a request show the time in the account's time zone, with seconds and offset.\
      `@AUTHORIZATION-UI-0004` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TKT-176: On a narrow screen, the list of requests shows the same time.\
      `@AUTHORIZATION-UI-0004` `@GENERAL-FR-0004` `@browser` `@low`
- [x] TKT-800: When a request gives access, the page shows that decision as a third step, and no such step otherwise.\
      `@AUTHORIZATION-UI-0004` `@browser` `@medium`
- [x] TKT-177: The page shows the two decisions apart, with the reason for each Statement that did not take part.\
      `@AUTHORIZATION-UI-0004` `@browser` `@medium`

## Request ID

- [x] TKT-178: Every answer carries an ID that the caller cannot choose.\
      `@AUTHORIZATION-FR-0013` `@integration` `@medium`
- [x] TKT-179: An error on the screen ends with its Request ID.\
      `@AUTHORIZATION-UI-0005` `@browser` `@medium`
