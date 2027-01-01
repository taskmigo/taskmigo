Feature: UI access
  Requirements: docs/product/access.md.

  Rule: UI Statements

    @feature/access @AUTHORIZATION-BR-0039 @unit @high @automated
    Scenario: ACCESS-TC-0178: Without a UI Allow a part is not allowed, a matching UI Deny wins over every UI Allow, and a UI condition that fails hides only the parts that its Statement targets.

    @feature/access @feature/ticket-fields @AUTHORIZATION-FR-0021 @AUTHORIZATION-FR-0022 @unit @high @automated
    Scenario: ACCESS-TC-0179: A `*` in the middle of a UI target stands for exactly one part and a `*` at the end for everything that follows, and Field keys that differ only in case stay apart.

    @feature/access @feature/search @AUTHORIZATION-BR-0040 @AUTHORIZATION-AC-0026 @integration @high @automated
    Scenario: ACCESS-TC-0180: A UI Statement never changes the answer of an operation: with any UI Allow or UI Deny, also for `*` or with a failing condition, every call is allowed, refused and filtered as without it.
      Given a User with a Request Allow for listing People and no Request Allow for creating one
      When they are given a UI Allow "*" and then a UI Deny "*"
      Then listing People is still allowed
      And creating a person is still refused and stores nothing

    @feature/access @AUTHORIZATION-FR-0021 @AUTHORIZATION-BR-0030 @integration @medium @automated
    Scenario: ACCESS-TC-0181: A UI Statement is stored only with a UI target that matches something, and an API target in UI scope or a UI target in another scope is refused and stores nothing.

    @feature/access @feature/audit @feature/search @AUTHORIZATION-FR-0021 @integration @medium @automated
    Scenario: ACCESS-TC-0182: Rule lists, Role details, the effective Statements of a User and the audit history show a UI Statement with its target beside API Statements, and filtering and sorting the rule list still work with both.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0021 @AUTHORIZATION-AC-0013 @integration @medium @automated
    Scenario: ACCESS-TC-0183: The decisions for a UI draft in the playground equal what the screens receive once the draft is stored, also for a made-up User and in a chosen Organization.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0021 @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0184: A manager adds a UI rule in Organization access with a picked part or a typed pattern, and a refused one keeps every entered value.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0021 @AUTHORIZATION-UI-0006 @unit @high @automated
    Scenario: ACCESS-TC-0268: The parts that the server lists for an Organization, those of its work included, can all be picked as the target of a new UI rule.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0010 @AUTHORIZATION-FR-0021 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0269: The playground decides a part of work in the Organization of the draft, or in the default one when the draft names none, and a part of the Instance in the Instance.

    @feature/access @AUTHORIZATION-FR-0021 @integration @medium @automated
    Scenario: ACCESS-TC-0185: A stored UI Statement whose target matches nothing anymore is marked in the list, shows or hides nothing and breaks no screen and no operation.

    @feature/access @AUTHORIZATION-FR-0021 @unit @high @automated
    Scenario: ACCESS-TC-0186: A Deny of a part's old name still hides it after one and after two renames, also when a wider Allow covers the new name, and an Allow of the old name shows nothing.

    @feature/access @AUTHORIZATION-FR-0021 @unit @high @automated
    Scenario: ACCESS-TC-0187: The build refuses a part name that is invalid, declared twice with different content, or used again after it was retired, and a removed name that was not retired.

  Rule: Delegation of UI access

    @feature/access @AUTHORIZATION-BR-0036 @AUTHORIZATION-BR-0037 @integration @high @automated
    Scenario: ACCESS-TC-0188: A manager without a Delegation Allow is refused giving a UI Allow or Deny, and taking away a UI Deny that hides something from a holder, on every way of giving access, and nothing is stored.

    @feature/access @AUTHORIZATION-BR-0037 @AUTHORIZATION-FR-0021 @unit @medium @automated
    Scenario: ACCESS-TC-0189: Taking away a UI Deny of a part's old name counts as giving access when the User is allowed the new name.

  Rule: Reading UI decisions

    @feature/access @AUTHORIZATION-AC-0025 @e2e @high @automated
    Scenario: ACCESS-TC-0190: Two Users with the same operations see different actions on one page, and the one without the action gets the same answer from the operation.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0039 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0191: The decisions of an Organization contain nothing that only a grant in the Instance, another Organization or a Project gives, unless a Statement of the Instance says that it applies there.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0034 @integration @medium @automated
    Scenario: ACCESS-TC-0192: Asking for the decisions of an unknown Organization and of an existing one in which the User has nothing gets the same answer.

    @feature/access @feature/ticket-types @feature/ticket-fields @feature/tickets @feature/organizations @AUTHORIZATION-BR-0040 @integration @high @automated
    Scenario: ACCESS-TC-0193: Decisions name no custom Field of an Organization in which the User may read neither Tickets, Ticket Types nor Ticket Fields, also with a UI Allow that applies everywhere.

    @feature/access @AUTHORIZATION-FR-0021 @e2e @high @automated
    Scenario: ACCESS-TC-0194: A revoked UI grant is gone when the User next opens another page, returns to the window or makes a change, also in a second tab, without a release or restart.

    @feature/access @AUTHORIZATION-FR-0021 @integration @medium
    Scenario: ACCESS-TC-0225: A UI grant that is revoked through one server replica is no longer in the decisions that another replica answers, without a restart.

    @feature/access @feature/search @AUTHORIZATION-FR-0021 @AUTHORIZATION-UI-0007 @browser:fine @high @automated
    Scenario: ACCESS-TC-0195: Returning to the window with unchanged access keeps a half-filled form, an open dialog, the selection and the typed filter, also while the decisions are read again.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: ACCESS-TC-0196: After switching the Organization, nothing that only the previous one allows is shown, also while the new decisions are read and when the old answer arrives late.

    @feature/access @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: ACCESS-TC-0197: After sign-out and sign-in as another User in the same tab, nothing that only the first User may see is shown, also while the new decisions are read.

    @feature/access @AUTHORIZATION-UI-0007 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0198: A session that ended while decisions are read leads to sign-in, not to the message about missing access.

    @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0199: While decisions are read, a direct address to an allowed page shows loading and never the message about missing access, and no protected part appears early.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @high @automated
    Scenario: ACCESS-TC-0200: When decisions cannot be read, protected parts are absent, the overview, account settings, the Organization choice and sign-out still work, and trying again shows what is allowed.

    @feature/access @AUTHORIZATION-BR-0039 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0201: With a client and a server of different versions, a part that either does not know stays hidden, the other allowed parts work, and the offer to reload loses no entered value and does not reload by itself.

    @feature/access @AUTHORIZATION-UI-0007 @browser:fine @high @automated
    Scenario: ACCESS-TC-0202: A page whose content the operation refuses shows the message about missing access and does not keep requesting the content or the decisions.

    @feature/access @AUTHORIZATION-UI-0007 @AUTHORIZATION-FR-0021 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0221: A refused save keeps the entered values and says why although the decisions are read again after the refusal, when what the User may see did not change.

  Rule: Parts that are not shown

    @feature/access @AUTHORIZATION-UI-0007 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: ACCESS-TC-0203: The address of every hidden page, including its detail, create and edit addresses and a record that does not exist, shows the same message about missing access and requests nothing about it.

    @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-FR-0022 @browser:fine @high @automated
    Scenario: ACCESS-TC-0204: With only the pages allowed, no control that changes data is shown on any screen, and allowing one action shows exactly that one.

    @feature/access @AUTHORIZATION-UI-0007 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0205: A hidden navigation entry, section, field or action leaves no empty heading, group, column, selection box or tab and cannot be reached by keyboard, and an address that opens a hidden section shows nothing of it.

    @feature/access @feature/tickets @feature/organizations @AUTHORIZATION-BR-0040 @browser:fine @high @automated
    Scenario: ACCESS-TC-0206: A UI Allow never shows what a product rule withholds, such as a change in an archived Organization, editing a Built-in Role or the own access, or another person's comment.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0039 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0207: Sign-in, sign-out, the overview, the own account settings and language and the choice of Organization stay usable with a UI Deny for `*`, and the overview offers only pages that are shown.

    @feature/access @feature/tickets @AUTHORIZATION-BR-0039 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0222: An open editor of a new comment or of an existing one closes when a UI Deny hides writing or editing comments, so the text can no longer be sent from the screen.

    @feature/access @feature/tickets @feature/organizations @feature/audit @AUTHORIZATION-BR-0039 @browser:fine @low
    Scenario: ACCESS-TC-0223: A dialog that a shown action or section opened, such as renaming an Organization, its history or the revisions of a comment, closes when that part becomes hidden.

    @feature/access @feature/people @AUTHORIZATION-BR-0039 @AUTHORIZATION-FR-0022 @browser:touch @high @automated
    Scenario: UI-ACCESS-TC-0001: On a narrow screen with only the pages allowed, the compact rows of People, Groups and Roles show no checkbox, Delete or Add, and allowing one action shows exactly that one.

    @feature/access @AUTHORIZATION-UI-0007 @AUTHORIZATION-BR-0039 @browser:touch @medium @automated
    Scenario: UI-ACCESS-TC-0002: On a narrow screen, the navigation drawer offers only the pages that are shown to the User and no empty group, also after the decisions change while it is open.

  Rule: Each screen and custom Field on its own

    @feature/access @feature/ticket-fields @feature/audit @feature/search @AUTHORIZATION-FR-0022 @browser:fine @high @automated
    Scenario: ACCESS-TC-0208: A UI Deny of one custom Field on one of creating, detail, editing, history, filtering or sorting hides it there only, and `tickets.*.custom-fields.<key>` hides it on all six and no other Field.

    @feature/access @feature/ticket-fields @feature/tickets @feature/audit @AUTHORIZATION-FR-0022 @browser:fine @high @automated
    Scenario: ACCESS-TC-0209: History of a Ticket shows neither the old nor the new value, nor the name, of a Field that is hidden in history.

    @feature/access @feature/ticket-fields @feature/tickets @AUTHORIZATION-FR-0022 @browser:fine @high @automated
    Scenario: ACCESS-TC-0210: Saving a Ticket while a Field is hidden on editing succeeds, sends nothing for it and keeps its value, also 0, No, several options and a date and time.

    @feature/access @feature/ticket-fields @AUTHORIZATION-FR-0022 @AUTHORIZATION-BR-0039 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0211: A Field that becomes hidden after a value was typed into it is not sent when the form is saved.

    @feature/access @feature/ticket-fields @feature/tickets @AUTHORIZATION-FR-0022 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0212: A required Field that is hidden where a Ticket is created keeps the form from being submitted and says why, and an optional hidden Field does not.

    @feature/access @feature/ticket-fields @feature/search @AUTHORIZATION-FR-0022 @AUTHORIZATION-BR-0039 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0213: A filter or sort on a hidden Field that comes from a link or an earlier visit is left out of the request, and the list is not read before the decisions are known.

    @feature/access @feature/ticket-fields @feature/tickets @AUTHORIZATION-FR-0022 @integration @medium @automated
    Scenario: ACCESS-TC-0214: A newly registered Field is shown without a release to a User whose UI Allows cover it and stays hidden from others, and an archived Field still follows its rules on old Tickets.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0022 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0220: A UI Allow or Deny for an action or section of an Instance page changes nothing on the matching page of an Organization, and the other way round, also where both use the same form.

    @feature/access @feature/ticket-fields @feature/tickets @feature/audit @AUTHORIZATION-FR-0022 @AUTHORIZATION-UI-0007 @browser:fine @low
    Scenario: ACCESS-TC-0224: A History event of a Ticket whose every change is of a hidden Field shows no empty list of changes and no count of zero.

  Rule: Installed UI access

    @feature/access @feature/organizations @AUTHORIZATION-FR-0023 @integration @high @automated
    Scenario: ACCESS-TC-0215: System Operator is allowed every part in the Instance, in every Organization and in every Project.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0023 @integration @high @automated
    Scenario: ACCESS-TC-0216: Administrator, Organization Administrator and Project Administrator are allowed no page, section or action whose operation their installed rules always refuse, and every other one of their access scope.

    @feature/access @AUTHORIZATION-FR-0023 @integration @high @automated
    Scenario: ACCESS-TC-0217: A User with only Basic User is shown no protected part, also not the Groups page, and can still read the list of Groups.

    @feature/access @AUTHORIZATION-FR-0023 @integration @medium @automated
    Scenario: ACCESS-TC-0218: A new Role of a manager shows nothing, also with Request Allows, until it has UI Allows.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0023 @AUTHORIZATION-FR-0019 @integration @medium @automated
    Scenario: ACCESS-TC-0219: A new Organization shows its pages to its administrators at once, and running the migration again restores the installed UI Statements and changes none that managers made.
