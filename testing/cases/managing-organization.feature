Feature: Managing Organization of an account
  Requirements: docs/product/people.md.

  Rule: Set, change and clear the managing Organization

    @feature/people @feature/organizations @USER-BR-0009 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0001: Every account, whether installed or newly registered, is managed by the Instance until somebody sets a managing Organization.

    @feature/people @feature/organizations @USER-BR-0009 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0002: Setting, changing and clearing the managing Organization keeps the account's ID, password, signed-in sessions, memberships, engagements, Groups and Roles, and adds no record or access anywhere.
      Given a signed-in person with a membership and a Role in Organization A
      When the managing Organization is set to B, changed to C and cleared
      Then the person is still signed in and can open exactly what they could before
      And their records, Groups and Roles are unchanged and none was added in B or C

    @feature/people @feature/organizations @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0003: The managing Organization can be changed from an archived Organization to an active one, or cleared.

    @feature/people @feature/organizations @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0004: A change that is based on an old value of the managing Organization is refused and changes nothing.
      Given an administrator read that Organization A manages an account and it was then changed to B
      When they set Organization C with A as the value they read
      Then the change is refused and B still manages the account

    @feature/people @feature/organizations @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0005: Setting the Organization that already manages the account changes nothing and records no audit event.

    @feature/people @feature/organizations @USER-FR-0014 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0006: Of two changes of one account that are made at once from the same value, one is applied and the other is refused.

    @feature/people @feature/organizations @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0007: An archived or unknown Organization cannot be set as the managing Organization.

    @feature/people @feature/organizations @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0008: An Organization that is archived while it is being set as managing Organization is either set before the archiving or refused.

  Rule: Accounts that cannot be given a managing Organization

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @high @automated
    Scenario Outline: MANAGING-ORGANIZATION-TC-0009: The managing Organization of a protected or inactive account cannot be set, changed or cleared by a direct request.
      Given <target>
      When an Administrator requests to set its managing Organization
      Then the request is refused and the account is unchanged

      Examples:
        | target            |
        | their own account |
        | the System User   |
        | a retained User   |
        | a tombstoned User |

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @high @automated
    Scenario Outline: MANAGING-ORGANIZATION-TC-0010: An account with Instance access beyond the Global baseline is refused by a direct request, also when the access comes only through a Group.
      Given an ACTIVE person who has <access> in the Instance
      When an Administrator requests to set, change or clear their managing Organization
      Then the request is refused and nothing changes

      Examples:
        | access                                    |
        | a Role assigned directly                  |
        | a Group other than Global that has a Role |
        | a Group whose child Group has a Role      |

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0011: A person whose only access beyond the Global baseline is in an Organization, a Project or an Instance Group that gives nothing more than Basic User can be given a managing Organization.

    @feature/people @feature/organizations @USER-FR-0014 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0012: A disabled or suspended account can be given, moved to another or cleared of a managing Organization.

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0013: Instance access that is given while the managing Organization is being set never leaves both in place through an unchecked change: the change is applied before the access or refused.

    @feature/people @feature/organizations @feature/access @USER-BR-0009 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0014: Instance access that is given after the managing Organization was set keeps the relationship.

  Rule: Who may change it

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0015: The installed Administrator and System Operator may set the managing Organization.

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @high @automated
    Scenario Outline: MANAGING-ORGANIZATION-TC-0016: No other grant opens setting the managing Organization by a direct request, and a refused request changes and records nothing.
      Given a caller with <grant>
      When they request to set the managing Organization of an eligible account
      Then the request is refused

      Examples:
        | grant                                                                 |
        | only Basic User                                                       |
        | Organization Administrator of the target Organization                 |
        | Organization Administrator of the current Organization                |
        | a custom Organization Role that allows everything in its Organization |
        | an Instance Role that allows only changing Users                      |

    @feature/people @feature/organizations @feature/access @USER-FR-0014 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0017: A Deny that matches setting the managing Organization, for the request or for the account, refuses it also for an Administrator and a System Operator.

  Rule: Retention and audit

    @feature/people @feature/organizations @USER-BR-0009 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0018: A disabled or retained account keeps its managing Organization.

    @feature/people @feature/organizations @USER-BR-0009 @USER-RETENTION-FR-0010 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0019: Tombstoning an account clears its managing Organization.

    @feature/people @feature/organizations @USER-BR-0009 @USER-RETENTION-FR-0010 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0020: An account that is deleted while its managing Organization is being set never ends up tombstoned with a managing Organization.

    @feature/people @feature/organizations @feature/audit @USER-FR-0014 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0021: Each set, change and clear records one audit event on the account with the actor and the old and new Organization, and a refused request records none.

    @feature/people @feature/organizations @feature/audit @USER-FR-0014 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0022: A change whose audit event cannot be recorded leaves the managing Organization as it was.

  Rule: Managed accounts in People of an Organization

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0023: People of an Organization lists each account that it manages once, in the items and in the total, whether it has no record, an ended record, a current record or only access there.
      Given Organization A manages accounts with each of these
      And a person with no record, access or managing relationship there
      When a manager of A lists its People
      Then each managed account is listed exactly once and the other person is not
      And the search finds a managed account without a record by a part of its username or name

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0024: A managed account that is suspended or disabled is listed and opens with its status and refuses every change of its records, and a retained or tombstoned one is neither listed, counted nor opened.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0025: After the managing Organization is changed from A to B, the next request no longer lists or opens the account in A and lists and opens it in B.
      Given an account without any record or access that Organization A manages
      When its managing Organization is changed to B
      Then A's next People list and total leave it out and its page in A reads as unknown
      And B's next People list has it and its page in B opens

    @feature/people @feature/organizations @feature/access @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0026: Without permission to view the people of the managing Organization, neither its People list, the account's page nor a direct request shows a managed account.
      Given an account that Organization A manages and that has nothing else in A
      When somebody without that permission in A, such as an administrator of another Organization or a member of A with Basic User only, asks for it
      Then they learn nothing that they would not learn about an unmanaged account

    @feature/people @feature/organizations @feature/access @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0027: A Deny that hides an account from a viewer of People also hides it when the Organization manages it, in the items, the total, the search and the account's page.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0028: A managed account is not listed, counted or opened in the parent or child of its managing Organization, in a Project's Members or in another Organization.

    @feature/people @feature/organizations @feature/access @USER-FR-0011 @integration @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0029: A viewer in one Organization learns nothing about a person's managing relationship with another one, from the list, the person's page, filtering, sorting or an expression.
      Given a person with a membership in Organization A whom Organization B manages
      When a manager of A lists, searches and opens them and tries to filter or sort by the managing Organization
      Then no answer names B or differs from that for a person managed by the Instance

    @feature/people @feature/organizations @feature/access @USER-FR-0011 @integration @medium
    Scenario: MANAGING-ORGANIZATION-TC-0046: A viewer who may list access sees the Groups and Roles that a suspended or disabled managed account has in the Organization, in the People list and on the account's page.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0030: People of an Organization and the page of a person show a managed account with its email addresses, its status unless it is ACTIVE and the label Managed account only without a current membership or engagement, and show none of these for an account that it does not manage.

    @feature/people @feature/organizations @USER-UI-0008 @browser:touch @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0031: On a narrow screen, People of an Organization shows the email addresses, status and Managed account label of a managed account as the table does, and tapping the name opens the account.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0032: An archived Organization lists and opens the accounts that it manages and offers no action on them.

  Rule: Managed by in Instance administration

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0033: A person's page shows Managed by with the managing Organization, marked when it is archived, or Instance administration, and shows the same after a reload.

    @feature/people @feature/organizations @USER-UI-0010 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0045: The details of a person name the Organization that manages the account and tell whether it is archived.

    @feature/people @feature/organizations @feature/access @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0034: Change at Managed by is offered only to somebody who may set it, never for the signed-in person, the System User or a retained person.

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0035: The Managed by dialog offers Instance administration and the Organizations that are not archived, says what the change does and does not affect and saves only after confirmation, and cancelling sends nothing.

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0043: Before confirming, the Managed by dialog does not claim that the previous Organization stops listing an account that it still lists for its records or access, and names no new list when Instance administration is chosen.

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0036: A change that is refused as out of date is explained, the dialog shows the current managing Organization and nothing is saved until the administrator confirms again.

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0037: A save of Managed by that fails or is refused for another reason claims no success, keeps the choice, says why and can be tried again, and a second press while saving sends nothing.

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0044: When the Organizations cannot be read, the Managed by dialog says so, and they can be read again without reloading the page.

    @feature/people @feature/organizations @USER-UI-0010 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0038: Managed by can be chosen, confirmed and cancelled with the keyboard alone, has no automated accessibility violation and returns focus to its control.

    @feature/people @feature/organizations @USER-UI-0010 @browser:touch @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0039: On a narrow screen, Managed by can be changed by tapping, and the choice, the summary and both confirmation buttons are reachable without scrolling sideways.

    @feature/people @feature/organizations @USER-UI-0001 @integration @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0040: Filtering Users by Managed by finds exactly the accounts of the chosen Organization in the items and the total, combined with the other filters.

    @feature/people @feature/organizations @USER-UI-0001 @browser:fine @medium @automated
    Scenario: MANAGING-ORGANIZATION-TC-0041: The Basic filter of the Users list can choose an Organization at Managed by, applies it and can be cleared.

  Rule: Journey

    @feature/people @feature/organizations @USER-FR-0014 @USER-AC-0023 @e2e @high @automated
    Scenario: MANAGING-ORGANIZATION-TC-0042: An administrator makes Organization A responsible for a person without a record, A's manager finds and opens them, and after a move to B only B's manager does, also after a reload.
