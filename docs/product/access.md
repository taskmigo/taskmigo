---
type: Product Specification
title: "Access control"
description: "Effective permissions, role hierarchy and access management."
tags:
  - authorization
  - permissions
---

# Access control

## Overview

Authorized managers configure Statements and Roles. A Statement is a stable uniquely coded rule with optional description, Allow or Deny effect, action target and nonblank condition. Roles group grants and may inherit child Roles; Groups contribute effective subjects. Access depends on effective rules, not the name of a Role.

## Actors and Permissions

Authorized managers create and manage Statements and Roles and replace a Role's direct Statements. Every actor is subject to effective permission decisions; no Role name bypasses a deny.

## Business Model

A Statement describes a unique code, effect, scope, action target and condition. A Role has stable identity, unique code, display name, optional description, direct Statements and optional child Roles. A User receives access through Roles and Groups, and existing direct grants remain effective; the effective grant set includes reachable assignments without counting duplicates as additional privileges.

The Instance, every Organization and every Project is an **access scope**. An access scope owns its own Groups, Roles, Statements and grants. User accounts are shared by all of them. Everything in this document that does not name an access scope is about the Instance, which is also where every operation without a selected scope is decided. "Scope" alone, as in Request scope and Object scope, is the kind of a Statement and never an access scope.

## Business Rules

### Effective permissions

- **AUTHORIZATION-BR-0023, AUTHORIZATION-BR-0024, AUTHORIZATION-BR-0025, AUTHORIZATION-BR-0026, AUTHORIZATION-BR-0027, AUTHORIZATION-BR-0028, AUTHORIZATION-BR-0029, AUTHORIZATION-FR-0007, AUTHORIZATION-FR-0008, AUTHORIZATION-BR-0021, AUTHORIZATION-BR-0022, AUTHORIZATION-BR-0012:** Direct and inherited Role/Group grants contribute to effective Statements. Role child links refer to existing Roles and cannot form cycles. Managed rules retain stable identity by code; runtime creation requires unique code. Rules target an action in Request scope (whether the action is permitted) or Object scope (which resources are permitted). A stored invalid policy must never grant access. Action targeting matches the complete action path without query parameters and the exact method or the explicit all-methods wildcard; a malformed or unsupported target grants nothing. An action has one address: without encoded characters, with the version as a plain number and with identifiers exactly as the product returns them. A request with any other spelling of the path is refused before any rule is evaluated, so no spelling avoids a Deny. A request that asks only for the headers of an answer (HEAD) is decided like the GET request it stands for (AUTHORIZATION-BR-0012).
- **AUTHORIZATION-BR-0014, AUTHORIZATION-BR-0015, AUTHORIZATION-BR-0016, AUTHORIZATION-BR-0018, AUTHORIZATION-BR-0019, AUTHORIZATION-BR-0020, AUTHORIZATION-BR-0017, AUTHORIZATION-BR-0011, AUTHORIZATION-BR-0013:** Deny by default. At least one matching effective Allow must be true; any matching Deny overrides all Allows. Invalid conditions, missing identity information and evaluation failure deny rather than grant. Use current effective rules on each new operation, consistently for its action and resource checks. An action allowance does not grant access to every resource.
- **AUTHORIZATION-BR-0004, AUTHORIZATION-BR-0005, AUTHORIZATION-BR-0006, AUTHORIZATION-BR-0007, AUTHORIZATION-BR-0008, AUTHORIZATION-FR-0006:** A resource is visible/mutable only if at least one matching Object Allow permits it and no matching Deny excludes it. Unknown attributes, unsupported operators and invalid comparisons fail closed. Filters, sorting and pagination cannot bypass visibility. Unauthorized records do not contribute to totals or targeted mutations. Neither Administrator nor System Operator has implicit unguarded access.
- **AUTHORIZATION-BR-0009, AUTHORIZATION-BR-0010, AUTHORIZATION-BR-0001, AUTHORIZATION-BR-0002, AUTHORIZATION-BR-0003:** Request rules may consider permitted user identity, action context, the lists that the request sends and the effective Roles of Users, Groups and Roles; Object rules may consider user identity, action context and supported resource attributes. A rule that needs a list or Roles which cannot be read refuses the request. Do not expose credentials, secrets or private system state as rule inputs. Conditions must use allowed features and produce valid decisions. Expression syntax belongs to the engineering integration contract.
- **AUTHORIZATION-BR-0030:** Creating a Statement succeeds only if its target and condition can be evaluated for every action it covers. Otherwise reject it, explain what is wrong and where in the condition when known, and store nothing. A Statement that became invalid after it was stored still grants nothing, and operators can identify it from the denial. See [#630](https://github.com/taskmigo/taskmigo/issues/630).

### Access scopes

- **AUTHORIZATION-BR-0031:** A Group, Role, Statement or grant belongs to exactly one access scope for its whole life. Codes are unique inside an access scope, and two access scopes may use the same code for different things. A Role holds Statements and child Roles, a Group holds Roles and child Groups, and a User receives Roles and Groups, only from one access scope at a time; a reference to another access scope is refused like a reference to something that does not exist. The same person may have grants in any number of access scopes.
- **AUTHORIZATION-BR-0032:** A Statement applies to the access scope that owns it. Only a Statement of the Instance can apply elsewhere, and only when it says so: to one named access scope, to every Organization, to every Project, or everywhere. That says where the rule counts, never whom it is given to. A Statement of an Organization or a Project applies nowhere else.
- **AUTHORIZATION-BR-0033:** An operation is decided in one access scope. The Statements of the Instance that apply there and those of the access scope itself count together, under the rules above: deny by default, and any matching Deny wins, wherever it comes from. Nothing is inherited from a parent Organization, from the Organization of a Project, from membership, employment or representation.
- **AUTHORIZATION-BR-0034:** An operation names its access scope, or its access is decided in the Instance. Work, which is Tickets, Ticket Fields, Ticket Types and what belongs to them, is always decided in the Organization or Project that owns it. Without a selection that is the default Organization ([WORKSPACE-FR-0001](workspace.md#workspace-fr-0001--select-and-validate-a-work-scope)). A Role or grant of the Instance therefore gives access to work only through a Statement that applies to Organizations, to Projects or everywhere. Managing the Organizations themselves is decided in the Instance. The product checks that the named Organization or Project exists and that the Organization takes part in the Project before it decides. A selection that is unknown, malformed, incomplete or mismatched, or that the operation does not support, is refused exactly like missing permission, so the answer never tells whether an access scope exists. It never falls back to the Instance or to another access scope. Nobody changes the access rules of an archived Organization or Project, but they can be read; deleting a User still ends their grants there, and a migration still restores what is managed.
- **AUTHORIZATION-BR-0035:** A condition that asks for the Roles of a User, a Group or a Role sees the Roles of the access scope that owns the Statement. A Role with the same code in another access scope never counts, and a User, Group or Role without a Role in that access scope has none.

### Delegation

Being allowed to call an operation that changes access is not the right to give any access with it.

- **AUTHORIZATION-BR-0036:** A Statement of **Delegation scope** says which changes of access a User may make. A change that gives a Statement of any effect, or gives access in another way, needs a matching Delegation Allow and no matching Delegation Deny, in addition to its Request and Object Statements; without them it is refused and nothing of it is stored. This holds for every way of giving access: creating a Statement or choosing where it applies, giving a Statement, Role or Group, and adding a child Role or child Group. The one exception is the Basic User that every User has through the Global Group ([USER-BR-0005](people.md#global-membership)).
- **AUTHORIZATION-BR-0037:** What a change gives is judged by its result. The effective Statements of the changed Role, Group or User are compared before and after. For a User the result alone decides: when a removal leaves them with access that a Deny refused before, in any access scope, the change gives that access. A Role or a Group does not know what else its holders have, so taking a Deny from it always counts as giving the access that the Deny refused, also when an Allow goes with it. A Role or a Group that nobody has gives nothing when it loses everything. A condition may ask for Roles; when a change gives or takes a Role that such a condition may mean, the change counts as giving what the Statement allows or as taking away what it denies. For a User, only the Statements they have themselves count: what somebody else may do to them because of their Roles is not compared. A condition may name a Role or a Group by its identity, so this also holds for one that nobody has. A Statement is judged when it is created, also while nobody has it. A change that only takes access away, or changes only names, needs no delegation.
- **AUTHORIZATION-BR-0038:** A Delegation condition can use the codes of the Roles and Statements that a change gives, whether a given Statement applies outside its own access scope, whether the change passes on more delegation than the User has, and whether it gives access to a named operation in the access scope of the change. A change gives access to an operation also when the User could use a part of it before, such as only reading, or only under a condition. A User passes on more delegation than they have when they give a Delegation Allow that they do not have themselves, or leave out a Delegation Deny that limits them. A condition that cannot be evaluated refuses the change.

### Screen visibility

What a User sees is decided by Statements of **UI scope**, separately from what the User may do.

- **AUTHORIZATION-BR-0039:** A page, navigation entry, section, field or action of the workspace that is protected is shown only when an effective UI Statement allows it and none denies it. Deny by default. Deny wins, and a condition that cannot be evaluated denies, as for every other Statement. Until the decisions of a User in an access scope have been read, and when they cannot be read at all, protected parts stay hidden. While they are read again, and when that fails, the last ones read for that User and access scope stay in force, so what a User is typing is not lost; a change applies with the next successful reading, and a part that it hides closes. Applicability, Role and Group grants and Delegation work as for other Statements. Asking for the decisions of an Organization that the User cannot open ([WORKSPACE-FR-0005](workspace.md#workspace-fr-0005--work-directly-in-an-organization)) is refused like asking for an unknown one. Sign-in, sign-out, the overview, the User's own account settings and language, and the choice of Organization are not protected.
- **AUTHORIZATION-BR-0040:** Showing something never gives permission for it. A UI Allow does not let a User call an operation or read data that was refused before, and hiding something does not protect its data: the operations and their results are still decided by Request, Object and Delegation Statements.

### Installed access defaults

The default managed roles of the Instance are Basic User, System Operator and Administrator. Every Organization has the managed Role Organization Administrator, and every Project the managed Role Project Administrator. These are ordinary policy-controlled Roles, not bypass identities. The Global Group has Basic User and every User belongs to it ([USER-BR-0005](people.md#global-membership)); the protected System User has System Operator; admin has Administrator. Basic User lets a Ticket's creator request that Ticket's history in every Organization and Project ([AUDIT-FR-0012](audit.md#audit-fr-0012--browse-ticket-audit-history)). Basic User and Administrator also have the Denies that keep the System Operator Role to System Operators ([AUTHORIZATION-FR-0017](#authorization-fr-0017--give-the-system-operator-role)). Basic User also has the Deny that keeps setting passwords to System Operators, and the Deny that keeps the mail server and test email to System Operators ([EMAIL-BR-0001](email.md#email-br-0001--only-system-operators-manage-email)). Basic User also lets a person list Groups, and of them see only the Global Group, so that **Add user** can show it ([USER-BR-0005](people.md#global-membership)); a manager with a wider grant still sees what that grant permits. Basic User has no other Statements; the Administrator role has a Deny so that it sees history only for Tickets it created. Its description is not evidence of any other allowed operation. See [User registration](people.md#user-fr-0004--register-a-user) for initial membership.

System Operator and Administrator have broad action grants and read visibility through their configured rules, subject to explicit denies, target-specific mutation rules and business invariants. The installed Administrator rule excludes System User from the People collection; System Operator can see that account. Both roles also hide the signed-in User from the People collection. Only System Operator may read another person's effective Statements ([USER-UI-0004](people.md#user-ui-0004--effective-statements)), use the Statement playground ([AUTHORIZATION-UI-0003](#authorization-ui-0003--statement-playground)) or read the ACL log ([AUTHORIZATION-UI-0004](#authorization-ui-0004--acl-log)), which reveal the Statements of any User; the installed Administrator rules deny all three. System Operator may update Tickets in every Organization. Both may change or delete Groups and Roles that are not installed under the installed rules, but neither may delete the protected System User or repeat retained-user deletion. Other object mutations require their applicable allow rules; do not infer blanket permission from a role name.

Setting another User's password is kept for System Operators ([USER-FR-0009](people.md#user-fr-0009--set-a-persons-password)). The installed System Operator receives explicit password-setting Request and Object grants and permission-check Request access. Basic User, which every User has, denies the change and the permission check to everyone who does not have the System Operator Role, directly or inherited, so no other grant opens them. The same decision governs both action visibility and mutation. Self, protected System User and inactive targets remain ineligible regardless of grants. See [People](people.md).

System Operator and Administrator receive explicit Request and Object grants for setting the [managing Organization](people.md#user-fr-0014--set-the-managing-organization-of-an-account) of an account, with their own Denies for the signed-in User, the protected System User and retained Users. It is an operation of the Instance, so no access given in an Organization or a Project opens it.

The [mail server](email.md) and test email are kept for System Operators. The installed System Operator receives explicit Request and Object grants for them. Basic User denies them to everyone who does not have the System Operator Role, and Administrator has a Deny of its own, so that no other grant opens them.

System Operator has its Request and Object Allows in every access scope, and it may make every change of access. In an Organization or a Project its Object Allow covers every action. An applicable Deny still wins, also over a System Operator.

Administrator works in the Instance only and has no access to an Organization or a Project without a grant there. It may give access in the Instance, except: the System Operator Role; a Statement that applies outside the Instance; more delegation than it has; and permission to call the operations that are kept for System Operators, which are the ACL log, the Statement playground, the effective Statements of a User, the comment retention setting and the mail server. These are all of its limits on giving access. It may not set the password of another User ([USER-FR-0009](people.md#user-fr-0009--set-a-persons-password)). Basic User gives nothing.

Organization Administrator and Project Administrator may use every operation inside their own access scope, with the same Object Allows that Administrator has in the Instance, except for the ACL log, the Statement playground and the history of Tickets that somebody else created ([AUDIT-FR-0012](audit.md#audit-fr-0012--browse-ticket-audit-history)). They give access there under the same limits. They have nothing in another access scope: an Organization Administrator has no access to a Project of the Organization. Installation gives the admin account the Organization Administrator Role of the default Organization ([AUTHORIZATION-FR-0019](#authorization-fr-0019--set-up-an-access-scope)).

A Role that a manager creates gives no access unless it has a Delegation Allow.

Every migration sets these installed Roles and the Global Group back to their definition. They are therefore marked **Built-in** and are neither editable nor deletable ([AUTHORIZATION-FR-0016](#authorization-fr-0016--view-change-and-delete-a-role), [GROUP-FR-0003](people.md#group-fr-0003--view-change-and-delete-a-group)); access that differs from them belongs in a Role of its own.

Changing, deleting and restoring a [comment](tickets.md#ticket-fr-0013--edit-a-comment) are separate actions. The author may use them on their own comment when the request is allowed; anyone else also needs an object Allow for that comment. No installed Role has such an Allow, and Administrator has a Deny on the [comment retention setting](tickets.md#ticket-fr-0015--keep-deleted-comments-only-for-the-retention-time).

## Functional Requirements

### AUTHORIZATION-FR-0009 — Manage Statements and Roles

**AUTHORIZATION-FR-0001, AUTHORIZATION-FR-0002, AUTHORIZATION-FR-0003, AUTHORIZATION-FR-0004, AUTHORIZATION-FR-0005:** Authorized managers create, list and delete Statements; create and list Roles with child relationships; replace a Role's direct Statements. A new Role requires a unique code and nonblank display name. Unknown child references and duplicate codes prevent creation; unknown Statement references leave the previous assignment set intact. Empty replacement removes direct grants without changing inheritance or other relationships. Deleting a Statement removes its assignments, not its associated Roles or Users. The Statements of an installed Role are fixed: replacing them, adding one or deleting a Statement that such a Role has is refused and changes nothing. Reject unauthorized mutations, cycles and invalid targets/conditions (AUTHORIZATION-BR-0030). See [search](search.md). See [AUTHORIZATION-FR-0016](#authorization-fr-0016--view-change-and-delete-a-role) for changing and deleting a Role.

### AUTHORIZATION-FR-0010 — Test a draft Statement

An authorized manager tests a draft Statement without storing it or changing anyone's access. A draft has an effect, scope, action target and condition, and optionally the Roles that would receive it; without Roles it applies to every tested User. A test runs one or more inputs. Each input names a User or describes a made-up one, an action, what the request sends when a condition reads it and, when resources matter, the attributes of one resource, which does not have to exist. An input about the user interface names a part of the workspace in place of the action ([AUTHORIZATION-FR-0021](#authorization-fr-0021--decide-what-a-user-sees)).

For each input, the result is the decision under the current effective Statements and the decision with the draft added. Both equal the decision that the same request would receive. The result lists every Statement that covers the action, whether it allows, denies, does not match or fails, which of them decided, and every Role and Group through which the User receives it. An input without a resource is judged on the action only, and the result says so. A User, action or attribute that does not exist, or a value that does not fit its attribute, is reported on that input and does not stop the other inputs. An invalid draft is reported with its reason, and the current decision is still given.

A made-up User has a username and any number of Roles and Groups, named by code. It receives Statements from them as a stored User with the same Roles and Groups would. A Role or Group that does not exist is reported on the input.

Nothing about a test is retained, including a made-up User.

### AUTHORIZATION-FR-0011 — Create a Statement from a draft

An authorized manager stores a draft under a unique code and adds it to the chosen Roles in one step. Existing direct Statements of those Roles stay. If the draft is invalid (AUTHORIZATION-BR-0030), the code is taken, a Role does not exist or a chosen Role is installed, nothing is stored or assigned.

### AUTHORIZATION-FR-0012 — Record why a request was allowed or not

The ACL log keeps one entry for every request that access rules decided, whether it was allowed or not. It exists for investigation and never changes a decision, delays the response or makes a request fail. Requests that end before the rules are consulted, such as those of a visitor who is not signed in, have no entry.

An entry contains the time, the User as they were then, the action, the access scope in which it was decided, the result and the Statements that decided it. A request that named an access scope which is refused has no entry, because no rule was asked. It keeps every effective Statement except those of UI scope, which decide no request, with its content at that time, what it said, and every Role and Group through which the User received it. When the request concerned one resource, the entry keeps the resource attributes that a Statement compared, with their values from before the request changed them. A resource that does not exist and one that is hidden from the User are recorded differently, although the User gets the same answer. For a collection, the entry names the Statements that filtered it.

The input is kept with sensitive data masked by the [shared rules](../architecture/redaction.md): full address, request and response headers, cookie names without values, and the request body with its free text hidden.

### AUTHORIZATION-FR-0013 — Identify every request

Every response of the API carries a Request ID that is unique across restarts and servers, also when the request failed. The caller cannot choose it. The same ID names the ACL log entry, the cause of an audited change and the server's own log lines, so a User can send it to an administrator to find what happened.

### AUTHORIZATION-FR-0014 — Limit what the ACL log keeps

Entries are deleted after 30 days, or after another period set by the operator of the installation. When a User is erased for good ([USER-RETENTION-FR-0010](people.md#business-rules)), the log keeps their stable identity but loses their username, their name and the attribute values recorded about them.

### AUTHORIZATION-FR-0015 — Read the ACL log

An authorized manager lists the entries, the newest first, and filters and sorts them by Request ID, User, action, result and time. A request ID leads to exactly one entry.

For one entry, the manager sees who sent the request, its masked input and every effective Statement, split into those that took part and those that did not. Those that took part are grouped by the decision they belong to: first whether the User may call the API, then what data the request may reach. Each decision has its own result and its own deciding Statements. The second is about one resource, or about which records a collection shows; it says so when it was not reached, does not apply or found no resource. A Statement that took part allowed, denied, did not match or failed; for a collection it shows or hides the records that match its condition. One that did not take part has a reason: it covers another action or method, the request was already refused, there was no resource to judge, or the request gave no access. When a request gives access, a third decision lists the Delegation Statements in the same way; it is the last one, so it allows or refuses the request. When no Statement refused the request, the decision that refused it says that no Allow matched. A stored entry shows Statements as they were then, also when they were changed or deleted later.

Reading the log is itself a request, so it has entries too.

### AUTHORIZATION-FR-0016 — View, change and delete a Role

An authorized manager views one Role with its child Roles and Statements, changes its display name, description, child Roles and Statements, and deletes it. Viewing a Role shows the code, description and effect of its Statements, never the effective access of a person.

**Business rules (AUTHORIZATION-FR-0016):** The code is the Role's identity and does not change. A supplied child Role or Statement list replaces the direct assignments; omitted parts stay as they are, and an empty description clears it. All changes and their audit succeed or fail together; an unknown reference or a cycle leaves the Role unchanged. Deleting a Role removes it from every person, Group and parent Role at once and cannot be undone; its child Roles and Statements stay. A Role that Taskmigo installs can be viewed and assigned, but nobody changes it, its child Roles or its Statements, or deletes it, on any route. A Role that the manager may not see reads the same as one that does not exist.

### AUTHORIZATION-FR-0017 — Give the System Operator Role

Only a User who has the System Operator Role gives it to someone else.

**Business rules (AUTHORIZATION-FR-0017):** Installed Statements decide this, like every other access. The User has the Role when it is among their effective Roles, whether it is assigned directly or comes through a Group or a parent Role. Giving it means assigning it, or a Role or Group that brings it, to a person, a Group or a Role that does not have it yet, also while that person, Group or Role is created. Anyone else is refused before anything of that change is stored. Other permissions still apply, so having the Role does not allow a change that a Statement refuses. A person, Group or Role that already has the Role keeps it when something else is changed, and this requirement does not limit removing it. A migration is not limited by it.

### AUTHORIZATION-FR-0018 — Manage access in an access scope

An authorized manager lists, reads, creates, changes and deletes the Groups and Roles of an access scope and lists, creates and deletes its Statements. In an Organization or a Project the manager also reads and replaces the Roles and Groups that a User has there; an omitted list stays as it is. The User keeps their profile and their grants in every other access scope.

The manager also lists the Users who have something in an Organization or a Project, each with the Groups and Roles that were assigned to them directly, and searches them by username and name. The list names only ACTIVE Users.

An Organization has screens for this ([AUTHORIZATION-UI-0006](#authorization-ui-0006--access-of-an-organization)). A Project has no such screens yet ([#703](https://github.com/taskmigo/taskmigo/issues/703)); its access is managed through the API. Finding a person who has nothing in the Organization yet needs permission to list [People](people.md). Without that permission, the manager can name the person by their exact username ([USER-FR-0012](people.md#user-fr-0012--find-a-person-by-username)).

**Business rules (AUTHORIZATION-FR-0018):** The rules for Groups, Roles and Statements of the Instance hold in every access scope. A list never shows something of another access scope, and something of another access scope reads the same as something that does not exist. Only an ACTIVE User other than the protected System User receives grants in an Organization or a Project; every other identity reads as a User that does not exist. Nobody changes their own grants, whatever their Roles allow; such a change reads as one for a User that does not exist. An access scope may lose its last administrator; a System Operator can then name another one. A replacement of a User's grants needs a named Organization or Project; in the Instance, grants belong to [changing a User](people.md#user-fr-0008--update-a-user). The change and its audit succeed or fail together, and the audit names the access scope. That holds for a created and a deleted Statement and for the Statements of a Role too; a deleted Statement leaves its Roles without an event for each Role. Deleting a User ends their grants in every access scope.

### AUTHORIZATION-FR-0019 — Set up an access scope

An access scope exists with its managed Role and at least one administrator, or not at all.

**Business rules (AUTHORIZATION-FR-0019):** Setting up an Organization or a Project names at least one ACTIVE User, who receives its administrator Role by an ordinary grant. Nobody else receives anything: not its creator unless they are named, not the administrators of the Organization of a Project, not a member. Without an ACTIVE administrator the setup fails as a whole. Setting it up again changes no grant and restores only the managed Role and its Statements; Groups, Roles, Statements and grants that managers made stay. Installation sets up the default Organization with the admin account. Later migrations do not repeat that grant after a manager removed it.

### AUTHORIZATION-FR-0020 — Choose where a Statement applies

An authorized manager of the Instance chooses where a new Statement applies: in the Instance, in one named Organization or Project, in every Organization, in every Project, or everywhere. Without a choice it applies in the access scope that owns it. A condition can name a custom Ticket Field only when the Statement applies to one named Organization, because every Organization has its own Fields. In an Organization or a Project no other choice is possible, and the attempt is refused. The [playground](#authorization-fr-0010--test-a-draft-statement) tests a draft with its choice, and an input may name the Organization or Project in which it is decided; the Roles and Groups of a made-up User are then those of that access scope. The playground does not judge delegation: a draft of Delegation scope cannot be tested, and an allowed input can still be refused for what it gives. The screen offers every choice except one named Project, which is chosen through the API.

### AUTHORIZATION-FR-0021 — Decide what a User sees

A manager gives a UI Statement an effect, a target and a condition, and creates, tests and grants it like other Statements. Every protected part of the workspace has a stable name of parts joined by dots. A target is one name, or a name in which `*` stands for one part in the middle, or for everything that follows at the end. A target that matches nothing cannot be stored. A stored Statement whose target no longer matches anything is marked in the list and has no effect. The condition may use the identity of the User and Roles; it has no information about an operation or a record. A change of Statements or grants takes effect on the screens of signed-in Users without a new release: at the latest when they open another page, return to the window or make another change. A part that is renamed stays denied for Users whom a Deny of its old name covered, and an Allow of the old name does not carry over. A name is never used again for something else.

### AUTHORIZATION-FR-0022 — Decide every screen on its own

The same information on two screens is decided separately. In particular every custom Ticket Field is decided by its key on each screen that uses it: creating a Ticket, its detail, editing it, its history, filtering and sorting. A new Field needs no release. Screens name the Fields of an Organization only to Users who may read its Tickets, Ticket Types or Ticket Fields. A target that names a Field needs that Field in at least one access scope where the Statement applies. A Field that is hidden where a Ticket is edited keeps its value. A filter or sort that uses a Field hidden there is not applied, and the list says so. When a required Field without a value is hidden on the form that creates or edits a Ticket, the form says why and cannot be submitted.

### AUTHORIZATION-FR-0023 — Give the installed Roles their screens

System Operator sees everything. Administrator, Organization Administrator and Project Administrator see everything that they may also use, and nothing that is kept from them, such as the ACL log and the Statement playground. Basic User sees no screen of its own: a person with no other Role keeps the workspace and Overview, without any page to manage. A Role that a manager creates shows nothing until it has UI Allows of its own.

## User Experience

### AUTHORIZATION-UI-0001 — Access rules

Settings lists Rule (code), Description, Effect, Scope, Target and Applies to, with readable labels rather than color-only meanings. The target is the action, or for a UI Statement the name of the part. A UI target that matches nothing is marked **Matches nothing** ([AUTHORIZATION-FR-0021](#authorization-fr-0021--decide-what-a-user-sees)). The page of the Instance is read-only; rules are created in the playground, and other ways to create one and the delete confirmation are tracked in [#449](https://github.com/taskmigo/taskmigo/issues/449).

### AUTHORIZATION-UI-0002 — Roles

Global roles in Instance administration, and Roles in an Organization, list Name, Code and Description. The list, its deletion, the details, **Add role** and **Edit** work as for Groups ([GROUP-UI-0001](people.md#group-ui-0001--groups), [GROUP-UI-0002](people.md#group-ui-0002--group-details-creation-and-editing)), with the breadcrumb **{scope} / {Global roles or Roles} / {display name}**. **Access** lists the child Roles and the Statements of the Role. A Statement shows its code, description and effect; its condition and target are not shown. Confirming a deletion says that people and Groups lose the access that these Roles give them.

### AUTHORIZATION-UI-0003 — Statement playground

Settings opens the playground from Access rules. The page has a draft with the choice where it applies, a list of named inputs beside the JSON of the selected one, and the result of the selected input. The input list shows the current decision, the decision with the draft, and whether it matches the expected decision when one is set. One action runs every input. Decisions read "Allowed" and "Not allowed", never raw condition values.

A draft of UI scope has a target in place of the action, typed or picked like in **Add access rule**, and its inputs name the user and a part of the workspace.

JSON input and the draft condition offer suggestions while typing: Users by name, a made-up User with Role and Group codes, actions the draft covers, resource attributes, the custom Fields of a chosen Ticket Template version including archived ones, and the Options of a Field by label. The chosen Template only guides suggestions and checks; it is not part of the decision. Errors appear at their position. An input may be duplicated or filled from an existing Ticket.

The draft applies at first to the default Organization only. The other choices are every other active Organization that the manager can open, This Instance, Every Organization, Every Project and Everywhere. With one Organization chosen, inputs about its work or access are decided there and the page says so; suggestions then use its Fields, Ticket Types, Roles and Groups. With another choice, work is decided in the default Organization and everything else in the Instance.

The result lists Statements with effect, source and decision, the deciding ones first and marked. Selecting a Statement opens a dialog with its description, condition, the value that each reference in the condition had in that run, and every Role and Group it comes from. Storing the draft asks for its code and its description. Drafts and inputs are lost when the manager leaves the page. See [#633](https://github.com/taskmigo/taskmigo/issues/633).

### AUTHORIZATION-UI-0004 — ACL log

Settings lists requests with Request ID, User, action, result and time, in the layout of [People](people.md). A Request ID opens a page of its own, titled with the ID, which can be copied. The page shows the User, the input in tabs and the Statements in two tabs with their counts. Those that took part are in two numbered steps, the API call and the data, each with its result; the deciding Statements of a step come first and are marked. A request that gives access has a third step for it. For a collection, the second step shows the conditions beside the Statements. Selecting a Statement opens the same dialog as in the playground. Times are in the [time zone of the account](general.md#general-fr-0004--show-times-in-the-accounts-time-zone), with seconds and their offset.

### AUTHORIZATION-UI-0005 — Request ID in errors

A message about a failed request ends with its Request ID, whatever the cause. It never gives the reason for a refusal; an administrator finds that in the ACL log.

### AUTHORIZATION-UI-0006 — Access of an Organization

The pages about the access of the selected Organization are People, Groups and Roles in the navigation and Access rules in Organization settings under **Access in {name}**. Each appears only when UI Statements show it to the User there ([AUTHORIZATION-BR-0039](#screen-visibility)). They name the Organization in their address like the pages for work ([WORKSPACE-UI-0010](workspace.md#workspace-ui-0010--switch-the-organization)) and never show anything of the Instance or another Organization.

- **People** also shows memberships and engagements ([USER-UI-0008](people.md#user-ui-0008--people-of-an-organization)). A person opens their direct and inherited Groups and Roles; changes are confirmed like those of a person in [People](people.md). Nobody can edit their own access. **Add person** is described there.
- **Groups** and **Roles** of the Organization work like the Global groups and [Global roles](#authorization-ui-0002--roles) of the Instance. The managed Role is marked **Built-in**.
- **Organization access rules** lists the Statements of the Organization. **Add access rule** asks for a code, a description, the effect, the scope, the target and the condition. For the UI scope, the target is a typed name or pattern, or a part picked by its label or name. Its administrators cannot use the playground, so the server checks the rule when it is added and the form keeps every entered value when it is refused.

In an archived Organization all of this can be read, and no action that changes it is offered.

Settings: [Desktop](../design/screens/organization-settings/desktop-light.webp), [mobile](../design/screens/organization-settings/mobile-light.webp). People: [Desktop](../design/screens/organization-people/desktop-light.webp), [mobile](../design/screens/organization-people/mobile-light.webp). One person: [Desktop](../design/screens/organization-person-access/desktop-light.webp), [mobile](../design/screens/organization-person-access/mobile-light.webp). Roles: [Desktop](../design/screens/organization-roles/desktop-light.webp), [mobile](../design/screens/organization-roles/mobile-light.webp). Add access rule: [Desktop](../design/screens/organization-rule-create/desktop-light.webp), [mobile](../design/screens/organization-rule-create/mobile-light.webp).

### AUTHORIZATION-UI-0007 — Parts that are not shown

A hidden navigation entry, section, field or action leaves no empty place, cannot be focused and has no keyboard shortcut. Opening the address of a hidden page shows that the User has no access to it, the same for every such page, and reveals nothing about it. A page that is shown but whose content is refused says the same in place of the content. While the decisions are read, the page shows its loading state. When they cannot be read, protected parts stay hidden and the User can try again.

Use [shared design](../../DESIGN.md). Navigation visibility is not a permission grant.

## Acceptance Criteria

AUTHORIZATION-AC-0004, AUTHORIZATION-AC-0005, AUTHORIZATION-AC-0006, AUTHORIZATION-AC-0007, AUTHORIZATION-AC-0008, AUTHORIZATION-AC-0009, AUTHORIZATION-AC-0010, AUTHORIZATION-AC-0011: Verify default-deny, deny precedence, invalid rules, direct/inherited access, cycles, scope restrictions, authorized membership/counts, and fresh effective grants. [Entity Audit](audit.md) is separate from the ACL log.

### AUTHORIZATION-AC-0025 — Two Users see different screens

**Given** two Users may call the same operations and only one has a UI Deny on an action,

**When** both open the same page,

**Then** only the other one sees the action, and both receive the same answer from the operation itself.

### AUTHORIZATION-AC-0026 — Visibility gives no permission

**Given** a User has a UI Allow on an action and no Request Allow for its operation,

**When** the User uses the action or calls the operation directly,

**Then** it is refused and nothing is changed.

### AUTHORIZATION-AC-0001 — Deny overrides inherited Allow

**Given** an actor has an effective Allow through an inherited Role and an effective matching Deny,

**When** the actor requests the protected action,

**Then** access is denied regardless of which Role or Group contributed the Allow.

### AUTHORIZATION-AC-0002 — Exclude a denied resource from permitted results

**Given** an actor is allowed to list a collection and one matching resource has an applicable Object Deny,

**When** the actor filters and pages the collection,

**Then** the denied resource is absent from both items and totals, even if another rule allows it.

### AUTHORIZATION-AC-0003 — Reject invalid policy evaluation

**Given** a matching policy cannot be evaluated under its applicable scope,

**When** an actor requests the protected operation,

**Then** the system fails closed rather than treating the invalid policy as permission.

### AUTHORIZATION-AC-0012 — Reject a Statement that cannot be evaluated

**Given** an authorized manager creates a Statement whose condition contains an error,

**When** they submit it,

**Then** creation fails with the reason and position of the error, no Statement is stored, and existing access is unchanged.

### AUTHORIZATION-AC-0013 — Predict the decision of a real request

**Given** a stored Ticket, a User and a draft that is assigned to one of the User's Roles,

**When** a manager tests the draft with the attributes of that Ticket, and the draft is then stored and assigned,

**Then** the tested decision with the draft equals the access the User really receives, and testing alone changed nobody's access.

### AUTHORIZATION-AC-0014 — Create from the playground without partial changes

**Given** a draft and two chosen Roles,

**When** a manager creates the Statement,

**Then** both Roles have it in addition to their earlier Statements; and if one Role does not exist, no Statement is stored and no Role changes.

### AUTHORIZATION-AC-0015 — Find out why a request was refused

**Given** a User whose request is refused by a Deny,

**When** the response arrives,

**Then** it carries a Request ID whose log entry names that Deny as the deciding Statement and shows the request without any credential.

### AUTHORIZATION-AC-0016 — Investigate from a Request ID

**Given** a User who sends the Request ID of a refused request to a manager,

**When** the manager opens that request in the ACL log,

**Then** they see the deciding Statement, its condition with the values it compared, and every Role and Group it comes from; and a User without access to the log cannot open it.

### AUTHORIZATION-AC-0017 — Save a Role's changes

**Given** a Role with one child Role and one Statement, **when** a manager changes its name and replaces both, **then** the details show exactly the new values under the same code, and one audit event records what changed. **Given** the same edit with a child that already contains this Role, **when** it is saved, **then** nothing changes.

### AUTHORIZATION-AC-0018 — Delete a Role

**Given** a Role that is assigned to a person, **when** a manager deletes it, **then** the Role is gone and the person no longer has its access, while its child Roles and Statements still exist. **Given** an installed Role, **when** a manager requests its change or deletion, replaces its Statements, adds one from a draft or deletes a Statement that it has, **then** it is refused and nothing changes.

### AUTHORIZATION-AC-0019 — Give the System Operator Role

**Given** an Administrator who does not have the System Operator Role, **when** they add it to a person, directly or through a Group or a Role that brings it, **then** the change is refused and nothing is stored. **Given** a System Operator, **when** they do the same for another person, **then** that person has the Role. **Given** a person who already has the Role, **when** the Administrator changes their name and gives them another Role, **then** both are saved and the System Operator Role stays.

### AUTHORIZATION-AC-0020 — Keep access scopes apart

**Given** an Organization and the Instance that each have a Role with the code reviewer, **when** a person receives the one of the Organization, **then** they may do there what it allows, and nothing more than before in the Instance, in another Organization or in a Project of that Organization. **Given** a Role of one access scope, **when** a manager gives it to a Group, makes it a child Role or adds a Statement of another access scope to it, **then** the change is refused like one with an unknown Role or Statement, and nothing changes.

### AUTHORIZATION-AC-0021 — Refuse a selection that is not valid

**Given** a signed-in person, **when** they name an Organization that does not exist, a Project of another Organization, a Project without its Organization, a malformed identity or an existing Organization in which they have no access, **then** every answer is the same refusal, nothing changes, and no answer comes from the Instance.

### AUTHORIZATION-AC-0022 — Decide with the rules of the Instance and of the scope

**Given** a System Operator without any grant in an Organization, **when** they manage its Roles, **then** it is allowed by an installed Statement. **Given** a Deny of the Instance that applies to every Organization, or a Deny of that Organization, **when** it covers the operation and the System Operator has it, **then** they are refused. **Given** a Role with the code system-operator in an Organization, **when** a person has it, **then** they get no access that the Role of the Instance gives.

### AUTHORIZATION-AC-0023 — Give no more than delegated

**Given** an Administrator, **when** they try to give access to the ACL log, a Statement that applies outside the Instance, a Delegation Allow of their own making or the System Operator Role, to anyone, directly or through a Statement, Role, child Role, Group, child Group or the removal of a Deny, **then** the change is refused and nothing is stored. **Given** a manager whose own Role allows changing Roles but has no Delegation Allow, **when** they change the name of a Role, **then** it is saved, and **when** they add a Statement to it, **then** it is refused.

### AUTHORIZATION-AC-0024 — Set up the default Organization

**Given** a new installation, **when** it is finished, **then** the default Organization has the managed Role Organization Administrator, only the admin account has it, and a repeated migration changes nothing. **Given** a manager added a Role and removed the grant of the admin account, **when** the migration runs again, **then** both stay as the manager left them.
