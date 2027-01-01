Feature: People, groups and retention
  Requirements: docs/product/people.md.

  Rule: Register a User

    @feature/people @USER-FR-0004 @integration @medium @automated
    Scenario: PEOPLE-TC-0001: Names are trimmed, emails lowercased and deduplicated, and the display name derived.

    @feature/people @USER-FR-0004 @integration @medium @automated
    Scenario: PEOPLE-TC-0002: The reserved username is refused.

    @feature/people @USER-AC-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0003: An unknown Role or Group creates no User.

    @feature/people @USER-FR-0004 @integration @medium
    Scenario: PEOPLE-TC-0004: Two registrations of one username or email at once create one User, and the other conflicts.

    @feature/people @USER-UI-0001 @e2e @medium @automated
    Scenario: PEOPLE-TC-0005: A username that exists keeps everything entered.

    @feature/people @USER-UI-0001 @browser:fine @medium
    Scenario: PEOPLE-TC-0006: The form keeps its Groups and Roles when saving fails.

    @feature/people @USER-UI-0001 @GROUP-UI-0002 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0007: A form that is submitted again while it is saving sends once.

    @feature/people @USER-UI-0001 @browser:fine @low @automated
    Scenario: PEOPLE-TC-0008: After a person is added, another click before the list opens sends nothing.

    @feature/people @USER-UI-0001 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0009: Groups and Roles cannot be changed on the screen while a new person is sent, so that it never shows other access than the person gets.

    @feature/people @USER-BR-0005 @USER-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0063: A new User belongs to Global once and inherits Basic User and nothing more, whether no Group, other Groups or Global itself was selected.

    @feature/people @feature/audit @USER-FR-0004 @USER-AC-0001 @integration @high
    Scenario: PEOPLE-TC-0064: A registration that cannot add Global membership is refused and leaves no User, assignment or audit entry.

    @feature/people @feature/audit @USER-FR-0004 @integration @medium @automated
    Scenario: PEOPLE-TC-0065: The audit entry of a registration lists the Global Group, also when it was not selected.

    @feature/people @USER-UI-0001 @USER-FR-0004 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0073: Add person shows Global as assigned, offers no button to remove it and sends no Group for it.

    @feature/people @USER-UI-0001 @USER-BR-0005 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0074: The Group picker of Add person shows Global as chosen and does not allow unchecking it.

    @feature/people @USER-UI-0001 @USER-BR-0005 @integration @high @automated
    Scenario: PEOPLE-TC-0077: The server answers the request by which Add person looks up the Groups everyone belongs to, and returns Global marked as such.

    @feature/people @feature/access @USER-BR-0005 @AUTHORIZATION-BR-0036 @integration @high @automated
    Scenario: PEOPLE-TC-0075: A manager who may register people and has no Delegation Allow can register a User without selecting access.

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

  Rule: Update a User

    @feature/people @feature/access @USER-AC-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0010: Profile, Roles and Groups change together.

    @feature/people @USER-AC-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0011: An email of another User changes nothing.

    @feature/people @USER-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0012: A retained or unknown User cannot be changed.

    @feature/people @USER-BR-0003 @USER-BR-0004 @integration @high
    Scenario: PEOPLE-TC-0013: Nobody can change their own profile or access, or delete themselves, by a direct request.

    @feature/people @USER-FR-0008 @unit @low @automated
    Scenario: PEOPLE-TC-0014: Saving without a change records nothing.

    @feature/people @USER-UI-0005 @browser:fine @high
    Scenario: PEOPLE-TC-0015: The confirmation lists each changed value, assignment and lost inherited entry.

    @feature/people @USER-AC-0011 @browser:fine @high
    Scenario: PEOPLE-TC-0016: A refused save keeps every entered value and says why.

    @feature/people @USER-UI-0005 @browser:fine @low @automated
    Scenario: PEOPLE-TC-0017: With nothing changed, or every change undone, Save changes returns to the details without a question.

    @feature/people @USER-UI-0005 @GROUP-UI-0002 @browser:fine @low @automated
    Scenario: PEOPLE-TC-0018: After a person, Group or Role is saved, another click on Save changes before the details open does nothing.

    @feature/people @USER-UI-0005 @e2e @medium @automated
    Scenario: PEOPLE-TC-0019: After saving, the details show the new values.

    @feature/people @USER-BR-0005 @USER-FR-0008 @GROUP-FR-0003 @integration @high @automated
    Scenario: PEOPLE-TC-0066: A direct change that leaves Global out of a User's Groups, with an empty or a replacing list, is refused also for a System Operator and changes nothing.

    @feature/people @USER-BR-0005 @USER-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0067: Replacing other Groups and Roles, including removing a direct Basic User Role, keeps Global and the inherited Basic User.

    @feature/people @feature/access @feature/organizations @USER-FR-0008 @AUTHORIZATION-FR-0018 @integration @medium
    Scenario: PEOPLE-TC-0068: Replacing a User's Groups in an Organization or a Project keeps their Global membership.

    @feature/people @USER-UI-0005 @GROUP-FR-0003 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0069: Editing a person offers no way to remove Global or its Basic User, and saving other changes to their Groups and Roles succeeds.

    @feature/people @GROUP-UI-0002 @browser:fine @medium
    Scenario: PEOPLE-TC-0076: A Group that has Global as a child Group offers to remove it on its edit page, without saying that everyone belongs to that Group.

  Rule: Password

    @feature/people @USER-FR-0009 @integration @high @automated
    Scenario: PEOPLE-TC-0020: A temporary password opens only the change form.

    @feature/people @USER-AC-0012 @integration @high @automated
    Scenario: PEOPLE-TC-0021: Setting a password ends earlier sessions and grants.

    @feature/people @USER-AC-0012 @integration @high @automated
    Scenario: PEOPLE-TC-0022: A refused change keeps the credential, for a weak password and for oneself.

    @feature/people @feature/audit @USER-AC-0012 @integration @high @automated
    Scenario: PEOPLE-TC-0023: No audit entry or log holds a password.

    @feature/people @USER-UI-0006 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0024: The dialog explains a failure, stays open and clears the passwords.

    @feature/people @USER-UI-0006 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0025: A mismatch and a weak password are explained, and nothing is sent.

    @feature/people @USER-UI-0006 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0026: After Cancel, the dialog opens again empty, with Temporary password checked.

    @feature/people @USER-UI-0006 @browser:fine @medium
    Scenario: PEOPLE-TC-0027: After a success, the dialog opens again empty, with Temporary password checked.

    @feature/people @USER-UI-0006 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0028: After a refusal, the choice for Temporary password stays as the manager left it.

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0232: [#737] An Administrator cannot set another person's password by a direct request.
      Given an Administrator without the System Operator Role
      And an ACTIVE <target> with <credential> and, where it can sign in, an open session
      When the Administrator asks whether they may set the password and then sends a new <kind> password
      Then both are refused for lack of permission
      And the person's password, required change and session stay as they were
      And no password change is recorded in the history

      Examples:
        | target          | credential           | kind      |
        | System Operator | a permanent password | permanent |
        | System Operator | a permanent password | temporary |
        | Administrator   | a temporary password | permanent |
        | Administrator   | a temporary password | temporary |
        | ordinary User   | no password          | temporary |
        | ordinary User   | no password          | permanent |

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario: PEOPLE-TC-0233: [#737] A custom Role with password Allows lets nobody but a System Operator set a password.
      Given a manager without the System Operator Role whose own Role allows the permission check, the change and the target records
      When they check and set the password of a System Operator, an Administrator and an ordinary User
      Then every request is refused for lack of permission
      And no credential changes

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0234: [#737] A System Operator sets passwords however they got the Role.
      Given a person who has the System Operator Role <source>
      When they set a temporary and then a permanent password for another System Operator, an Administrator and an ordinary User
      Then each change succeeds and only the latest password of each target works

      Examples:
        | source                           |
        | directly                         |
        | through a Group                  |
        | through a child Group of a Group |
        | through a parent Role            |

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0235: [#737] A System Operator whom a Deny covers cannot set the password.
      Given a System Operator with a <deny> that covers setting the password of one person
      When they check and set that person's password
      Then both are refused and the credential stays as it was

      Examples:
        | deny         |
        | Request Deny |
        | Object Deny  |

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario: PEOPLE-TC-0236: [#737] A System Operator cannot set the password of the System User or of a suspended or disabled person.

    @feature/people @feature/access @USER-FR-0009 @AUTHORIZATION-BR-0016 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0237: [#737] Who loses the System Operator Role cannot set a password with the sign-in they still have.
      Given a signed-in Administrator who also has the System Operator Role <source> and has just set a person's password
      When <loss> and the same sign-in then sets another password for that person
      Then it is refused and the earlier new password still works

      Examples:
        | source          | loss                                |
        | directly        | the Role is removed from them       |
        | through a Group | they are removed from the Group     |
        | through a Group | the Role is removed from the Group  |
        | through a Group | the Group is deleted                |

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0238: [#737] A password set while the System Operator Role is being taken away never takes effect after the removal.
      Given a System Operator who has the Role <source>
      And <loss> is under way and not yet completed
      When the System Operator sets a person's password and the removal completes first
      Then the password change is refused
      And the person's credential and sessions stay as they were

      Examples:
        | source          | loss                               |
        | directly        | the removal of the Role from them  |
        | through a Group | their removal from the Group       |
        | through a Group | the removal of the Role from Group |
        | through a Group | the deletion of the Group          |

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0242: [#737] A password never takes effect once the System Operator who sets it can no longer authenticate.
      Given a System Operator whose request to set a person's password has been accepted
      And <change> of the System Operator's own account is under way and not yet completed, with the Role still there
      When the password is about to be stored and that change completes first
      Then the password change is refused
      And the person's password, required change and sessions stay as they were
      And no password change of the person is recorded in the history

      Examples:
        | change                                     |
        | deletion with retention                    |
        | immediate deletion                         |
        | suspension                                 |
        | disabling                                  |
        | replacement by a new permanent password    |
        | replacement by a new temporary password    |
        | the marking that the password must change  |

    @feature/people @feature/access @USER-FR-0009 @USER-AC-0012 @integration @high @automated
    Scenario: PEOPLE-TC-0243: [#737] Of two System Operators who set each other's password at once, only one succeeds.
      Given two signed-in System Operators whose requests have both been accepted
      When each sets a new password for the other
      Then one change succeeds and the other is refused
      And the only password that changed is that of the System Operator who was refused

    @feature/people @feature/access @USER-FR-0009 @AUTHORIZATION-BR-0035 @integration @high @automated
    Scenario: PEOPLE-TC-0239: [#737] A Role with the code system-operator in an Organization or a Project lets nobody set a password.
      Given a manager whose own Role of the Instance allows the permission check, the change and the target records
      And who has a Role with the code system-operator in an Organization and in a Project but not in the Instance
      When they check and set a person's password
      Then both are refused and the credential stays as it was

    @feature/people @feature/access @USER-UI-0006 @e2e @medium @automated
    Scenario: PEOPLE-TC-0240: [#737] Set password is offered to a System Operator and not to an Administrator.
      Given an ordinary User, another Administrator and another System Operator
      When an Administrator and then a System Operator open the page of each of them
      Then the Administrator is offered no Set password on any of the pages
      And the System Operator is offered it on each and the password they set works

    @feature/people @feature/access @AUTHORIZATION-FR-0017 @AUTHORIZATION-BR-0037 @integration @medium @automated
    Scenario: PEOPLE-TC-0241: [#737] The password restriction does not stop an Administrator from managing other access.
      Given an Administrator without the System Operator Role
      When they give the Administrator Role to a person and to a Group, change that person's Groups and delete a Group that has no Role
      Then each change succeeds as it did before

  Rule: Delete and retain

    @feature/people @USER-RETENTION-FR-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0029: A positive period keeps the profile and ends all access at once.

    @feature/people @USER-RETENTION-AC-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0030: A period of zero erases the User at once.

    @feature/people @USER-RETENTION-FR-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0031: A second deletion fails and does not restart the period.

    @feature/people @USER-RETENTION-FR-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0032: The System User cannot be deleted.

    @feature/people @feature/audit @USER-RETENTION-FR-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0033: If the audit fails, the User keeps profile and session.

    @feature/people @USER-RETENTION-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0034: A sign-in that races the deletion leaves no usable session.

    @feature/people @USER-RETENTION-AC-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0035: Only expired Users are erased, by the period in force now.

    @feature/people @USER-RETENTION-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0036: Erasing a User also erases their account settings, and a late change does not bring them back.

    @feature/people @USER-BR-0001 @unit @medium @automated
    Scenario: PEOPLE-TC-0037: A retained User is read-only, and an erased one keeps the date of its retention.

    @feature/people @USER-RETENTION-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0038: Two workers erase a User once, and one failure does not stop the others.

    @feature/people @feature/tickets @feature/audit @USER-RETENTION-FR-0010 @integration @medium
    Scenario: PEOPLE-TC-0039: A Ticket and its history stay readable after their creator is erased.

    @feature/people @USER-BR-0005 @USER-RETENTION-FR-0002 @USER-RETENTION-AC-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0070: A User who belongs to Global can still be deleted, and the deletion ends the membership.

  Rule: Retention setting

    @feature/people @USER-RETENTION-FR-0011 @integration @medium @automated
    Scenario: PEOPLE-TC-0040: The default is 30 days, and an omitted value stays.

    @feature/people @USER-RETENTION-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0041: A negative, fractional or unknown setting is refused.

    @feature/people @USER-RETENTION-UI-0001 @browser:fine @low
    Scenario: PEOPLE-TC-0042: The Configuration page shows the period in force, and offers a retry when loading fails.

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

  Rule: Delete from a details page

    @feature/people @USER-UI-0003 @GROUP-UI-0002 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0085: A person's page offers Delete for an active, suspended or disabled person, and a Group's page offers it for a Group that is not Built-in.

    @feature/people @USER-BR-0003 @USER-RETENTION-FR-0002 @USER-UI-0003 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0086: A person's page offers no Delete for a retained person or the signed-in User, also to a System Operator and when UI Statements hide the username and status.

    @feature/people @GROUP-FR-0003 @GROUP-UI-0002 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0087: A Built-in Group's page offers no Delete, also to a System Operator.

    @feature/people @USER-UI-0001 @GROUP-UI-0001 @browser:fine @high @automated
    Scenario Outline: PEOPLE-TC-0088: Delete on a person's or Group's page first shows the confirmation of the list, naming only that item, and Cancel or Escape sends nothing and leaves the User on the page.
      Given a manager on the page of <item> "<name>"
      When they choose Delete
      Then the confirmation names "<name>" alone and says <consequence>
      When they choose Cancel or press Escape
      Then no deletion is requested and the page of "<name>" stays open

      Examples:
        | item    | name        | consequence                                                                                             |
        | a User  | Nguyễn Ánh  | access is lost immediately, there is no restore and identifying data is erased after the retention period |
        | a Group | Engineering | people stay but lose the Roles they only have through it, and it cannot be undone                       |

    @feature/people @USER-UI-0001 @GROUP-UI-0001 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0089: Confirming a deletion again while it is sent requests it once, only for the item of the page, and it cannot be cancelled meanwhile.

    @feature/people @USER-UI-0003 @USER-RETENTION-FR-0002 @e2e @medium
    Scenario: PEOPLE-TC-0090: After a person is deleted from their page, the User is on the People list, is told that the deletion succeeded and sees no error or unavailable message about the deleted person, both when they are retained and when they are erased at once.

    @feature/people @GROUP-UI-0001 @GROUP-AC-0002 @e2e @medium
    Scenario: PEOPLE-TC-0091: After a Group is deleted from its page, the User is on the Groups list, is told that the deletion succeeded, and the list no longer has the Group.

    @feature/people @USER-UI-0001 @GROUP-UI-0001 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0092: A deletion from a person's or Group's page that is refused, fails on the server or gets no answer keeps the User on the page, names the item with the reason, and can be tried again without reloading.

    @feature/people @USER-RETENTION-FR-0002 @GROUP-FR-0003 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0093: Deleting from a page that is out of date, because the person or Group was deleted in another tab meanwhile, reports that it was not deleted, with the reason, and never reports success.

    @feature/people @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0094: The delete confirmation and result on a person's page show no name, username or other value of the person that UI Statements hide there.

    @feature/people @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0095: A User whom UI Statements do not let delete people or Groups is offered no Delete on their pages, also when they may edit them.

    @feature/people @USER-UI-0007 @browser:fine @medium @automated
    Scenario Outline: PEOPLE-TC-0096: The result of a deletion from a person's, Group's or Role's page stays until the User closes it, also when the permission to delete was taken away or lost through the deletion itself.
      Given a manager on the page of <item>
      And <change>
      When they confirm Delete
      Then the result <result> stays shown until they close it
      And closing it <after>

      Examples:
        | item    | change                                                  | result                    | after                  |
        | a User  | their permission to delete people was just taken away   | with the reason it failed | keeps them on the page |
        | a Group | the Group is what gives them permission to delete Groups | of the success            | opens the Groups list  |

    @feature/people @USER-UI-0007 @USER-BR-0003 @e2e @high
    Scenario: PEOPLE-TC-0097: A System Operator who deletes the protected System User from their page is told why it was refused, stays on the page, and the System User stays.

  Rule: People list

    @feature/people @feature/search @USER-UI-0001 @e2e @medium @automated
    Scenario: PEOPLE-TC-0051: Filter, sorting and columns work, and columns are remembered.

    @feature/people @USER-UI-0001 @unit @high @automated
    Scenario: PEOPLE-TC-0052: Retained people and the signed-in person cannot be selected.

    @feature/people @USER-UI-0001 @browser:fine @high
    Scenario: PEOPLE-TC-0053: When some deletions fail, each failure is named, and only those people stay selected.

    @feature/people @USER-UI-0001 @browser:fine @high
    Scenario: PEOPLE-TC-0054: Changing the page clears the selection, so nobody out of sight is deleted.

    @feature/people @USER-UI-0001 @browser:fine @medium
    Scenario: PEOPLE-TC-0055: After the last people of the last page are deleted, the list offers a page that has people.

    @feature/people @USER-UI-0002 @visual @low @automated
    Scenario: PEOPLE-TC-0056: Selecting moves neither the table nor the pagination.

  Rule: Person details

    @feature/people @feature/general @USER-UI-0001 @USER-UI-0003 @GENERAL-FR-0004 @browser:fine @low @automated
    Scenario: PEOPLE-TC-0057: The retention time shows in the account's time zone with its offset, in the list and on the page.

    @feature/people @USER-UI-0003 @USER-AC-0008 @e2e @medium @automated
    Scenario: PEOPLE-TC-0058: The name opens the person, the checkbox does not, and an unknown person reads as unavailable.

    @feature/people @USER-AC-0010 @integration @medium @automated
    Scenario: PEOPLE-TC-0059: Assigned and inherited access are apart, and each inherited entry names every source.

    @feature/people @feature/access @USER-UI-0004 @integration @medium @automated
    Scenario: PEOPLE-TC-0060: Effective Statements are listed once with code and description.

    @feature/people @USER-AC-0009 @integration @high
    Scenario: PEOPLE-TC-0061: An Administrator sees no Effective Statements section and gets no Statement data by a direct request.

    @feature/people @USER-UI-0004 @browser:fine @medium
    Scenario: PEOPLE-TC-0062: After an edit, the same person opened again shows the new access, not the earlier one.

    @feature/people @USER-UI-0003 @USER-AC-0010 @e2e @medium
    Scenario: PEOPLE-TC-0072: A person registered without a selected Group shows Global as assigned and Basic User as inherited from Global.

  Rule: Memberships and engagements

    @feature/people @feature/access @feature/organizations @USER-BR-0006 @USER-AC-0014 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0098: Recording, changing, ending or removing a membership or an engagement leaves every request of the person allowed or refused as before, and changes no Group, Role or Statement of anybody.

    @feature/people @feature/organizations @USER-BR-0006 @USER-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0099: A person with a Contractor engagement and no membership is listed with that engagement and with Membership none, in one Organization while being an Employee in another.

    @feature/people @feature/organizations @USER-BR-0006 @USER-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0100: Nothing records a membership or an engagement by itself: not the other record, not a Group or Role there, not being named as administrator, not a record in a parent, child or sibling Organization, and not a Project.

    @feature/people @feature/organizations @USER-AC-0015 @USER-BR-0006 @integration @high @automated
    Scenario: PEOPLE-TC-0101: Ending the membership in one of two root Organizations leaves the other Current, and moving an Organization under another one changes no record.

    @feature/people @feature/organizations @USER-BR-0007 @unit @high @automated
    Scenario Outline: PEOPLE-TC-0102: A record is Upcoming, Current or Ended by the date in UTC, also on its first and last day and in a year with 29 February.
      Given a record that starts on <start> and ends on <end>
      When the time is <now>
      Then the record is <state>

      Examples:
        | start      | end        | now                       | state    |
        | 2028-02-29 | 2028-03-01 | 2028-02-28T23:59:59Z      | Upcoming |
        | 2028-02-29 | 2028-03-01 | 2028-02-29T00:00:00Z      | Current  |
        | 2028-02-29 | 2028-03-01 | 2028-03-01T23:59:59Z      | Current  |
        | 2028-02-29 | 2028-03-01 | 2028-03-02T00:00:00Z      | Ended    |
        | 2028-02-29 | 2028-02-29 | 2028-02-29T12:00:00Z      | Current  |
        | 2028-02-29 | no date    | 2040-01-01T00:00:00Z      | Current  |
        | 2028-02-29 | no date    | 2028-02-29T06:00:00+07:00 | Upcoming |

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0103: A record without a start date, with a date that does not exist, or with an end date before its start date is refused and stores nothing, when it is added and when it is changed; an end date equal to the start date is accepted.

    @feature/people @feature/organizations @USER-BR-0007 @USER-AC-0016 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0104: A record that shares a day with another membership, or with another engagement of the same type, is refused, and one that only touches it is accepted.
      Given a person whose only <existing> runs from <from> to <to>
      When a manager adds a <new> from <start> to <end>
      Then the request is <result>
      And a refused request leaves the records and the history as they were

      Examples:
        | existing   | from       | to         | new        | start      | end        | result   |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-06-30 | no date    | refused  |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-07-01 | no date    | accepted |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-01-01 | 2026-03-01 | refused  |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-01-01 | 2026-02-28 | accepted |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-04-01 | 2026-04-30 | refused  |
        | membership | 2026-03-01 | 2026-06-30 | membership | 2026-01-01 | no date    | refused  |
        | membership | 2026-03-01 | no date    | membership | 2030-01-01 | no date    | refused  |
        | Contractor | 2026-03-01 | no date    | Contractor | 2026-04-01 | no date    | refused  |
        | Contractor | 2026-03-01 | no date    | Employee   | 2026-04-01 | no date    | accepted |
        | Contractor | 2026-03-01 | no date    | membership | 2026-04-01 | no date    | accepted |

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0105: Changing the dates of a record so that it shares a day with another membership or engagement of its type is refused and leaves both unchanged; its own earlier dates never count against it.

    @feature/people @feature/organizations @USER-AC-0016 @USER-FR-0010 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0106: Two changes at once never leave memberships, or engagements of one type, that share a day.
      Given a person with <records> in an Organization
      When one manager sends a request to <first>
      And another manager sends a request to <second> at the same time
      Then no two of these records share a day
      And every request that was answered as successful is stored completely with one audit event
      And a refused request stored nothing

      Examples:
        | records                                              | first                           | second                                 |
        | no record                                            | add a membership from 1 March   | add a membership from 1 April          |
        | no record                                            | add a Guest from 1 March        | add a Guest from 1 April               |
        | a membership until 31 March                          | remove its end date             | add a membership from 1 April          |
        | memberships until 31 March and from 1 May to 30 June | end the first one on 30 April   | start the second one on 15 April       |

    @feature/people @feature/organizations @USER-AC-0016 @USER-BR-0007 @integration @medium @automated
    Scenario: PEOPLE-TC-0107: Two managers who add engagements of different types to one person at once both succeed.

    @feature/people @feature/organizations @feature/audit @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0108: A record is removed only while it is Upcoming: once its start date has come in UTC the removal is refused, also from a page that was opened before, and the record and its history stay.

    @feature/people @feature/organizations @USER-FR-0010 @USER-BR-0006 @integration @medium @automated
    Scenario: PEOPLE-TC-0109: An engagement keeps its type: a change that names another one is refused or without effect on it, and no type other than Employee, Contractor, Partner and Guest is accepted.

    @feature/people @feature/organizations @USER-AC-0017 @USER-BR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0110: Somebody who comes back gets a new record, and the Ended one keeps its identity and dates.

    @feature/people @feature/organizations @USER-AC-0017 @USER-BR-0006 @integration @high @automated
    Scenario: PEOPLE-TC-0111: Ending a membership leaves the person's Groups, Roles and engagements in the Organization, and they can still do what these allow.

    @feature/people @feature/access @feature/organizations @USER-FR-0010 @AUTHORIZATION-FR-0018 @integration @medium @automated
    Scenario: PEOPLE-TC-0112: A manager records, changes and ends their own membership and engagements, and still cannot change their own Groups and Roles.

    @feature/people @feature/organizations @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0113: Recording something about a suspended, disabled, retained or erased person or the System User is answered exactly as for a person that does not exist and stores nothing, also for a System Operator.

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0152: A request that moves the start of a started record after today, or that leaves an Ended record with no end date or with one from today on, is refused and changes nothing; other corrections of these dates are saved.

    @feature/people @feature/organizations @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0153: A change of a record that another manager changed since it was read is refused, and the other manager's dates stay.

  Rule: Permission for the people of an Organization

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @USER-FR-0012 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0114: Each permission allows only its own operations, by direct requests too.
      Given a User whose only Allows in an Organization are for <permission>
      When they send every request that lists, adds, changes, ends and removes memberships and engagements, finds a person by username, lists and changes access there, and creates and changes a User
      Then only the requests for <permission> succeed
      And the refused ones store nothing

      Examples:
        | permission                 |
        | memberships                |
        | engagements                |
        | the access of people there |
        | finding by username        |
        | People of the Instance     |

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0115: An engagement cannot be read, changed or removed through the operations for memberships, nor a membership through those for engagements.

    @feature/people @feature/organizations @feature/access @USER-AC-0015 @USER-FR-0010 @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0116: A record of another Organization or of another person, named by its identity, reads as one that does not exist and is not changed or removed, also for a manager of both Organizations.

    @feature/people @feature/access @feature/organizations @AUTHORIZATION-BR-0034 @USER-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0117: Without a named Organization, or with an unknown one, a Project or one in which the manager has nothing, every request about memberships and engagements is refused like missing permission and never falls back to another Organization.

    @feature/people @feature/access @feature/organizations @USER-AC-0015 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0118: A manager of a parent Organization without a grant in its child can neither see nor change the records of the child, and the other way round.

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0119: In an archived Organization the records can be read, and adding, changing, ending and removing one is refused, also for a System Operator; after restoring they work again.

    @feature/people @feature/organizations @feature/access @USER-FR-0010 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0120: A change of a record that arrives while its Organization is being archived is refused and stores nothing, and one that is being saved is kept completely.

    @feature/people @feature/audit @feature/organizations @feature/access @USER-FR-0010 @AUDIT-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0121: Adding, changing, ending and removing a record each leave one audit event that names the Organization, the person, what changed and who did it; a refused or unchanged request leaves none.

    @feature/people @feature/audit @feature/organizations @feature/access @USER-FR-0010 @AUDIT-AC-0001 @integration @high @automated
    Scenario: PEOPLE-TC-0122: When the audit fails, no membership or engagement is added, changed or removed.

  Rule: Deleting a person with records

    @feature/people @feature/organizations @USER-AC-0019 @USER-BR-0007 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0123: Deleting a person ends every Current record that day, removes every Upcoming one and leaves Ended ones unchanged, in every Organization.
      Given a retention period of <days> days
      And a person with memberships and engagements in two active Organizations and an archived one
      And in each of them one record is Ended, one Current without an end date, one Current that ends next month and one Upcoming
      When the person is deleted
      Then each Current record has today in UTC as its end date
      And each Upcoming record is gone
      And each Ended record has its earlier dates

      Examples:
        | days |
        | 30   |
        | 0    |

    @feature/people @feature/organizations @USER-BR-0007 @USER-RETENTION-FR-0002 @integration @high @automated
    Scenario: PEOPLE-TC-0124: When the deletion of a person fails, all their records stay as they were, together with their access.

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high @automated
    Scenario: PEOPLE-TC-0125: A record that is added or changed while the person is being deleted leaves them without a Current or Upcoming record that lasts beyond that day.

    @feature/people @feature/audit @feature/organizations @USER-BR-0007 @USER-RETENTION-FR-0010 @AUDIT-FR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0126: Erasing a retained person later keeps their Ended records with the stable identity, does not move their end dates, and leaves no username or name in the records or their history.

  Rule: List of the people of an Organization

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0127: For a viewer with every permission there, the list has each ACTIVE person once who has a membership or an engagement of any date, or a Group or a Role there, and nobody else, in the pages and in the total.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0128: Suspended, disabled and retained people are missing from the items and the total, also while records of theirs are stored.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0129: A viewer who may not list access there gets no Groups or Roles of anybody, and neither the list, its total, its search nor a direct request tells that somebody has only those.

    @feature/people @feature/organizations @USER-FR-0011 @USER-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0130: The records, Groups and Roles that a person has in another Organization, a child or the Instance appear neither in the list nor on the person's page, and change neither state nor total.

    @feature/people @feature/organizations @USER-FR-0011 @integration @medium @automated
    Scenario: PEOPLE-TC-0131: The search finds people by a part of their username or name, finds wildcard characters such as % and _ as text, and counts only what it found.

    @feature/people @feature/organizations @USER-FR-0011 @integration @medium @automated
    Scenario: PEOPLE-TC-0132: A person's page has every membership and engagement, newest first, also when there are more than one page of a list holds.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario Outline: PEOPLE-TC-0133: The list shows Member, Upcoming, Former member or none, and only the types of engagement that are Current.
      Given a person whose only membership is <membership>
      And whose engagements are <engagements>
      When a manager opens People of the Organization
      Then Membership shows <shown>
      And Engagement shows <types>

      Examples:
        | membership | engagements                              | shown         | types                 |
        | Current    | a Current Employee                       | Member        | Employee              |
        | Upcoming   | an Upcoming Employee                     | Upcoming      | no type               |
        | Ended      | an Ended Employee and a Current Partner  | Former member | Partner               |
        | none       | a Current Contractor and a Current Guest | none          | Contractor and Guest  |

    @feature/people @feature/access @feature/organizations @USER-UI-0008 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0134: Memberships, engagements, Groups and Roles are shown only to a viewer to whom UI Statements show them, in the list and on the person's page, and the actions only to one who may use them.

    @feature/people @feature/organizations @USER-UI-0008 @USER-FR-0011 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0135: After switching the Organization, the list and an open person's page never show records of the earlier one, also when its answer arrives late.

    @feature/people @feature/access @feature/organizations @USER-UI-0008 @AUTHORIZATION-UI-0006 @WORKSPACE-UI-0002 @visual @low @automated
    Scenario: PEOPLE-TC-0136: The People entry, the list and a person's page look as approved on desktop and mobile, in both themes.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0154: The page of somebody who has nothing in the Organization opens for a manager who may list People or find them by username, and is answered to any other viewer like that of an unknown person.

    @feature/people @feature/organizations @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0159: Somebody whose only Groups and Roles are in a Project is not among the people of its Organization, and is not counted there.

  Rule: Members of a Project

    @feature/people @feature/organizations @USER-BR-0006 @USER-FR-0010 @USER-FR-0011 @integration @high
    Scenario: PEOPLE-TC-0160: A membership in a Project and one in its Organization are recorded, listed, changed and ended independently for the same person and days, and the identity of one answers like an unknown one under the other.

    @feature/people @feature/organizations @USER-BR-0007 @USER-FR-0010 @integration @high
    Scenario: PEOPLE-TC-0161: Of two requests at once that add overlapping memberships of one person in one Project, one succeeds.

    @feature/people @feature/organizations @USER-FR-0010 @WORKSPACE-FR-0002 @integration @high
    Scenario: PEOPLE-TC-0162: A change of a membership that is being saved while its Project is archived is stored completely or refused, and nothing is stored after the archiving was confirmed.

    @feature/people @feature/organizations @feature/audit @USER-BR-0007 @USER-FR-0010 @integration @high
    Scenario: PEOPLE-TC-0163: Deleting a person ends their Current and removes their Upcoming memberships in active and archived Projects, and each is audited with its Project.

    @feature/people @feature/organizations @USER-FR-0011 @integration @medium
    Scenario: PEOPLE-TC-0164: Somebody who has nothing in the Project opens for a manager who may list People, also without permission to find people by username, and reads as unknown to a viewer who may do neither.

    @feature/people @feature/organizations @USER-FR-0010 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0165: Ending the membership of somebody who has, or may have, Groups or Roles in the Project says that they keep that access until it is removed.

    @feature/people @feature/organizations @USER-FR-0010 @USER-FR-0011 @USER-FR-0012 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0166: The Members page of a Project finds and adds a person, and a membership is added, changed, ended and removed in dialogs that keep the entered values and say why when refused; an archived Project offers none of it.

    @feature/people @feature/organizations @USER-FR-0011 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0167: The Members page of a Project does not claim to show people who have access in the Project but no membership.

  Rule: Representation of Organizations in a Project

    @feature/people @feature/organizations @feature/access @USER-BR-0008 @USER-AC-0020 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: PEOPLE-TC-0168: Recording, changing, ending or removing a representation leaves every request of the person allowed or refused as before, in the Project and in the represented Organization, and changes no membership, engagement, Group, Role or Statement.

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0020 @USER-FR-0011 @integration @high @automated
    Scenario: PEOPLE-TC-0169: A contractor without a membership in any Organization represents two Organizations in a Project on the same days.
      Given a Project in which "north" and "west" take part
      And a person with a Contractor engagement and no membership in "north" and nothing in "west"
      When a manager of the Project adds them as a member who represents "north" and "west" from today
      Then both representations are Current
      And the person has no membership in "north" or "west"
      And the person is not among the people of "west"

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0020 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0170: Nothing makes a member of a Project represent an Organization that nobody recorded.
      Given a member of a Project of "north" and "west" without a representation
      When <event>
      Then the member represents no Organization

      Examples:
        | event                                                                |
        | the person becomes a member and an Employee of "north"               |
        | the person gets a Role in "north" and in the Project                 |
        | "south" joins the Project                                            |
        | the membership in the Project ends and a new one is added            |

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0020 @integration @high @automated
    Scenario: PEOPLE-TC-0171: An Employee of the Organization that created the Project who is recorded as representing only another participating Organization is shown with that one alone.

    @feature/people @feature/organizations @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0172: A representation is accepted only when all of its days lie in one membership of the person in the Project.
      Given a person whose memberships in the Project run from 2026-03-01 to 2026-06-30 and from 2026-07-01 without an end date
      When a manager adds a representation from <start> to <end>
      Then the request is <result>
      And a refused request leaves the representations and the history as they were

      Examples:
        | start      | end        | result   |
        | 2026-03-01 | 2026-06-30 | accepted |
        | 2026-07-01 | no date    | accepted |
        | 2026-02-28 | 2026-06-30 | refused  |
        | 2026-06-30 | 2026-07-01 | refused  |
        | 2026-03-01 | no date    | refused  |

    @feature/people @feature/organizations @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0173: Adding a representation for a person who is not a member of the Project is refused and creates no membership, also when they are a member of the Organization or of another Project.

    @feature/people @feature/organizations @USER-BR-0008 @USER-BR-0007 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0174: Two representations of one Organization never share a day, while those of different Organizations may.
      Given a member of the Project since 2026-03-01 who represents "west" from 2026-04-01 to 2026-04-30
      When a manager adds a representation of <organization> from <start> to <end>
      Then the request is <result>

      Examples:
        | organization | start      | end        | result   |
        | "west"       | 2026-04-30 | 2026-05-31 | refused  |
        | "west"       | 2026-03-01 | no date    | refused  |
        | "west"       | 2026-05-01 | no date    | accepted |
        | "north"      | 2026-04-01 | 2026-04-30 | accepted |

    @feature/people @feature/organizations @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0175: Changing the dates of a representation so that a day lies outside its membership or is shared with another representation of the same Organization is refused and changes nothing.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @USER-BR-0008 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0176: A representation can be added only for an Organization that takes part in the Project and is not archived.
      Given a member of a Project of "north"
      When a manager adds a representation of an Organization that <state>
      Then the request is <result>
      And a refused request stores nothing

      Examples:
        | state                                       | result   |
        | owns the Project                            | accepted |
        | contributes to the Project                  | accepted |
        | contributes to the Project and is archived  | refused  |
        | has an open invitation to the Project       | refused  |
        | took part in the Project and left           | refused  |
        | is the parent of "north"                    | refused  |
        | never took part in the Project              | refused  |

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0177: A manager of the members of a Project cannot tell from a refused representation whether an Organization that never took part in the Project exists.

    @feature/people @feature/organizations @USER-FR-0013 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0178: For an Organization that left or is archived, a representation can lose days and gain none.
      Given today is 2026-06-15
      And a member of the Project since 2026-01-01 represents "west" from 2026-03-01 to <end>
      And "west" <state>
      When a manager changes the representation to run from <new start> to <new end>
      Then the request is <result>

      Examples:
        | end        | state                          | new start  | new end    | result  |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-03-01 | 2026-06-05 | saved   |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-03-02 | 2026-06-10 | saved   |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-03-01 | 2026-06-11 | refused |
        | 2026-06-10 | left the Project on 2026-06-10 | 2026-02-28 | 2026-06-01 | refused |
        | 2026-06-30 | is archived                    | 2026-03-01 | 2026-06-20 | saved   |
        | 2026-06-30 | is archived                    | 2026-03-01 | 2026-07-01 | refused |
        | 2026-06-30 | is archived                    | 2026-03-01 | no date    | refused |

    @feature/people @feature/organizations @USER-FR-0013 @WORKSPACE-BR-0005 @integration @medium @automated
    Scenario: PEOPLE-TC-0179: Archiving a participating Organization beside an active owner leaves its representations unchanged, and after it is restored representations of it can be added again.

    @feature/people @feature/organizations @USER-BR-0007 @USER-BR-0008 @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0180: A representation that has started cannot be removed or moved to start after today, an Ended one cannot become Current again, and an Upcoming one can be removed.

    @feature/people @feature/organizations @USER-FR-0013 @integration @medium @automated
    Scenario: PEOPLE-TC-0181: A representation keeps its Organization: a change that names another one is refused or without effect on it.

    @feature/people @feature/organizations @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0182: A change of a representation that was changed since it was read is refused and keeps the newer dates, also when a change of the membership or the participation shortened it.

    @feature/people @feature/organizations @USER-FR-0013 @WORKSPACE-BR-0005 @integration @high @automated
    Scenario: PEOPLE-TC-0183: In an archived Project and in one whose owners are all archived, representations can be read, and adding, changing, ending and removing one is refused, also for a System Operator.

    @feature/people @feature/organizations @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0184: Adding a representation for a suspended, disabled, retained or erased person or the System User is answered as for a person that does not exist and stores nothing.

    @feature/people @feature/organizations @USER-BR-0008 @WORKSPACE-BR-0005 @integration @medium @automated
    Scenario: PEOPLE-TC-0185: The representations of a member are the same under every participating Organization in the address, and those in another Project of the same Organizations are not shown.

  Rule: Representation follows membership, participation and deletion

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0021 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0186: When the days of a membership change, its representations keep only the days that are left.
      Given today is 2026-06-15
      And a member of the Project from 2026-03-01 without an end date
      And the member represents "west" from <start> to <end>
      When a manager changes the membership to run from <member from> to <member until>
      Then the representation is <representation>

      Examples:
        | start      | end        | member from | member until | representation                |
        | 2026-03-01 | no date    | 2026-03-01  | 2026-06-15   | from 2026-03-01 to 2026-06-15 |
        | 2026-03-01 | 2026-12-31 | 2026-03-01  | 2026-08-31   | from 2026-03-01 to 2026-08-31 |
        | 2026-03-01 | 2026-04-30 | 2026-04-01  | no date      | from 2026-04-01 to 2026-04-30 |
        | 2026-03-01 | 2026-04-30 | 2026-03-01  | 2026-06-15   | from 2026-03-01 to 2026-04-30 |
        | 2026-03-01 | 2026-04-30 | 2026-02-01  | no date      | from 2026-03-01 to 2026-04-30 |
        | 2026-07-01 | no date    | 2026-03-01  | 2026-07-01   | from 2026-07-01 to 2026-07-01 |
        | 2026-07-01 | no date    | 2026-03-01  | 2026-06-30   | removed                       |

    @feature/people @feature/organizations @USER-BR-0008 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0187: A change of a membership that would leave a started representation without a day is refused, and the membership and every representation stay as they were.
      Given today is 2026-06-15
      And a member of the Project from 2026-03-01 without an end date
      And the member represents "north" from 2026-03-01 without an end date
      And the member represents "west" from <start> to <end>
      When a manager changes the membership to run from <member from> to <member until>
      Then the request is refused
      And the membership, both representations and the history are as before

      Examples:
        | start      | end        | member from | member until |
        | 2026-03-01 | 2026-04-30 | 2026-05-01  | no date      |
        | 2026-06-15 | no date    | 2026-03-01  | 2026-06-14   |

    @feature/people @feature/organizations @USER-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0188: Removing an Upcoming membership removes its representations and leaves those of the person's other memberships in the Project.

    @feature/people @feature/organizations @USER-BR-0008 @USER-AC-0022 @WORKSPACE-FR-0007 @WORKSPACE-BR-0005 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0189: When an Organization stops taking part, only its own representations end, and memberships and access stay.
      Given members of <project> with an Ended, a Current and an Upcoming representation of "west" and a Current one of "north"
      When <end of participation>
      Then the Current representation of "west" ends today in UTC and the Upcoming one is gone
      And the Ended one of "west" and the Current one of "north" are unchanged
      And every membership, Role and grant in the Project is unchanged

      Examples:
        | project                | end of participation                        |
        | an active Project      | the contributor "west" leaves               |
        | an active Project      | the owner "north" removes "west"            |
        | an active Project      | "west", an owner beside "north", leaves     |
        | an archived Project    | the contributor "west" leaves               |

    @feature/people @feature/organizations @USER-BR-0008 @WORKSPACE-FR-0007 @integration @medium @automated
    Scenario: PEOPLE-TC-0190: An owner that becomes a contributor, or a contributor that becomes an owner, keeps its representations.

    @feature/people @feature/organizations @USER-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0191: An Organization that takes part again restores no representation: those that ended keep their end date and the removed ones stay gone.

    @feature/people @feature/organizations @USER-BR-0008 @USER-BR-0007 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0192: Deleting a person ends their Current representations that day, removes the Upcoming ones and keeps the Ended ones, in active and archived Projects.
      Given a retention period of <days> days
      And a person with an Ended, a Current and an Upcoming representation in an active and in an archived Project
      When the person is deleted
      Then each Current representation has today in UTC as its end date
      And each Upcoming representation is gone
      And each Ended representation has its earlier dates

      Examples:
        | days |
        | 30   |
        | 0    |

    @feature/people @feature/organizations @USER-FR-0013 @USER-BR-0008 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0193: Two changes at the same moment, on any servers, never leave a representation that breaks a rule.
      Given a member of a Project of "north" and "west" without a representation of "west"
      When one manager adds a representation of "west" from today without an end date
      And at the same moment <other change>
      Then no two representations of "west" by the member share a day
      And every representation lies within a membership of the member
      And no representation of an Organization that left, or of a deleted person, lasts beyond today
      And every request that was answered as successful is stored completely with its history
      And a refused request stored nothing

      Examples:
        | other change                                                  |
        | another manager adds the same representation                   |
        | another manager ends the membership today                      |
        | "west" leaves the Project                                     |
        | the person is deleted                                         |

    @feature/people @feature/organizations @USER-FR-0013 @WORKSPACE-FR-0002 @WORKSPACE-FR-0004 @integration @high @automated
    Scenario: PEOPLE-TC-0194: A representation that is added while its Project or its Organization is being archived is stored completely before the archiving or refused, and nothing is stored after the archiving was confirmed.

  Rule: Permission and history of representations

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0195: Each permission for the members of a Project allows only its own operations, by direct requests too.
      Given a User whose only Allow in a Project is to <permission>
      When they send every request that reads members, changes memberships and adds, changes, ends and removes representations
      Then only the requests to <permission> succeed
      And the refused ones store nothing

      Examples:
        | permission             |
        | view the members       |
        | change memberships     |
        | change representations |

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @USER-BR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0196: A manager who may change memberships but not representations can end a membership, and its representations end with it.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: PEOPLE-TC-0197: A Project Administrator can record representations in their Project and in no other, and an administrator or a member of a participating Organization without a grant in the Project can neither read nor change them.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @integration @high @automated
    Scenario: PEOPLE-TC-0198: A representation of another person or another Project, named by its identity, reads as one that does not exist and is not changed or removed, also for a manager of both Projects.

    @feature/people @feature/organizations @feature/access @USER-FR-0013 @WORKSPACE-FR-0007 @integration @high @automated
    Scenario: PEOPLE-TC-0199: Whoever may view the members of a Project gets the names and keys of the Organizations that take part or are named in a representation, also of those that they cannot open and that left, and of no other, such as an invited one; whoever may not view the members gets none of them.

    @feature/people @feature/organizations @feature/audit @USER-FR-0013 @AUDIT-FR-0004 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0200: Every representation that is added, changed or removed leaves one audit event of the person that names the Project, the Organization, what changed and who did it.
      Given two members of a Project with a Current and an Upcoming representation of "west"
      When a manager <change>
      Then the history of each affected person has one event for each representation that changed or was removed
      And each event names the Project, "west" and the manager
      And a representation that stayed the same has no new event

      Examples:
        | change                                   |
        | changes the dates of one representation  |
        | removes one Upcoming representation      |
        | ends one membership today                |
        | ends the participation of "west"         |
        | deletes one of the two people            |

    @feature/people @feature/organizations @feature/audit @USER-FR-0013 @AUDIT-AC-0001 @integration @high @automated
    Scenario Outline: PEOPLE-TC-0201: When the audit of a representation fails, the change that caused it is not stored either.
      Given a member with a Current representation of "west" and an audit that fails for representations
      When a manager <change>
      Then the request fails
      And the membership, the representation, the participation of "west" and the person are as before

      Examples:
        | change                           |
        | ends the representation          |
        | ends the membership              |
        | ends the participation of "west" |
        | deletes the person               |

  Rule: Representation on the page of a member

    @feature/people @feature/organizations @USER-UI-0009 @USER-FR-0013 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0202: A manager adds a representation, changes its dates, ends it and removes an Upcoming one in dialogs, and a refused one keeps the dialog open with every entered value and the reason; after a correction it is saved once.

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario Outline: PEOPLE-TC-0203: A refused representation says which rule it breaks.
      Given a manager entered a representation of "west" for a member
      When saving is refused because <cause>
      Then the dialog names that cause and no other
      And it keeps the Organization and the dates

      Examples:
        | cause                                                  |
        | a day lies outside the membership                      |
        | it shares a day with another representation of "west"   |
        | "west" left the Project meanwhile                      |
        | somebody else changed the representation meanwhile     |

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0204: Add representation offers exactly the Organizations that take part in the Project and are not archived, also those that the manager cannot open, and starts with today in UTC in every time zone of account and browser.

    @feature/people @feature/organizations @USER-UI-0009 @USER-BR-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0205: The Representation card lists Organization, dates and state with the newest start first, and says that a member without any representation takes part independently, which it does not say while loading or after a failure.

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0206: Somebody without a membership in the Project is told to add one first, and after it is added on the page a representation can be added without a reload.

    @feature/people @feature/organizations @USER-UI-0009 @USER-AC-0021 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0207: The dialog that ends a membership says that the representation ends with it only for somebody who has one, and after it is confirmed the card shows the new end date without a reload.

    @feature/people @feature/organizations @feature/access @USER-UI-0009 @USER-UI-0008 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0208: Each representation action is offered only to a manager who may use it, no action is offered in an archived Project, and a viewer who may view the members sees the representations without actions.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0008 @integration @medium @automated
    Scenario: PEOPLE-TC-0209: The list of the members of a Project gives for each member the Organizations that they represent today in UTC, and neither one whose representation ended yesterday nor one whose representation starts tomorrow.

    @feature/people @feature/organizations @USER-UI-0008 @USER-UI-0009 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0214: The Members page names every Organization that a member represents today beside that member, and none beside a member who represents nobody.

    @feature/people @feature/organizations @USER-UI-0009 @USER-BR-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0210: When saving a representation gets no answer, the dialog does not report success, and trying again or pressing Save twice never leaves it twice.

    @feature/people @feature/organizations @USER-UI-0009 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0211: The dialogs of a representation can be used by keyboard alone and return the focus when they close.

    @feature/people @feature/organizations @USER-UI-0009 @USER-UI-0008 @visual @low @automated
    Scenario: PEOPLE-TC-0212: The Members page and the page of a member with several representations look as approved on desktop and mobile, in both themes, with the longest Organization names.

    @feature/people @feature/organizations @feature/access @USER-AC-0020 @USER-AC-0022 @USER-UI-0009 @e2e @high @automated
    Scenario: PEOPLE-TC-0213: A manager adds a person without any Organization as a member who represents two Organizations, the person can still not open either Organization, and after the contributing one is removed from the Project the member stays, its representation ends that day and it is no longer offered.

  Rule: Add a person to an Organization

    @feature/people @feature/organizations @USER-FR-0012 @USER-AC-0018 @integration @high @automated
    Scenario: PEOPLE-TC-0137: The exact username of an ACTIVE person whom the access rules let the manager see finds that person alone; a part of a username, a name, an email address or a wildcard finds nobody.

    @feature/people @feature/organizations @USER-FR-0012 @USER-AC-0018 @integration @high @automated
    Scenario: PEOPLE-TC-0138: An unknown username and that of a suspended, disabled, retained, erased, hidden or protected account get the same status, code, text and headers apart from the Request ID.

    @feature/people @feature/organizations @feature/audit @USER-FR-0012 @USER-AC-0018 @integration @medium @automated
    Scenario: PEOPLE-TC-0139: Finding a person by username stores no record, grant, account or audit event about them, and sends no message.

    @feature/people @feature/organizations @USER-UI-0008 @USER-AC-0018 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0140: Add person offers the list of People to a manager who may list them and the username field to one who may not, and either way opens the page of the chosen person in the same Organization.

    @feature/people @feature/organizations @USER-UI-0008 @USER-FR-0012 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0141: A username that is not found keeps what was entered and says so without a reason, and a failed request is told apart from it and can be tried again.

    @feature/people @feature/organizations @USER-AC-0014 @USER-AC-0017 @USER-AC-0018 @e2e @high @automated
    Scenario: PEOPLE-TC-0142: An Organization manager who may not list People adds a person by username, records a Contractor engagement and later a membership, ends the membership and records a new one, and all of it is still there after a reload.

  Rule: Page of a person in an Organization

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0143: A refused record, such as one that overlaps, keeps the dialog open with every entered value and the reason; after a correction it is saved once.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0144: When saving a record gets no answer, the dialog does not report success, and trying again never leaves the record twice.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0145: Pressing Save twice quickly in a dialog of a record sends one request.

    @feature/people @feature/organizations @USER-UI-0008 @USER-AC-0017 @browser:fine @high @automated
    Scenario: PEOPLE-TC-0146: Ending the membership of somebody who has Groups or Roles there says before it is confirmed that they keep that access, and the person's page still says so afterwards.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @high @automated
    Scenario Outline: PEOPLE-TC-0147: The cards show the dates that were chosen and the state by the date in UTC, whatever the time zone of the account and of the browser.
      Given an account and a browser in the time zone <zone>
      And the time is <now>
      When a manager records a membership from <start>
      Then the request contains <start>
      And the card shows <start> as its start date and the state <state>

      Examples:
        | zone                | now                  | start      | state    |
        | Asia/Ho_Chi_Minh    | 2026-12-30T23:30:00Z | 2026-12-30 | Current  |
        | Asia/Ho_Chi_Minh    | 2026-12-30T23:30:00Z | 2026-12-31 | Upcoming |
        | America/Los_Angeles | 2026-12-31T02:00:00Z | 2026-12-31 | Current  |
        | America/Los_Angeles | 2026-12-31T02:00:00Z | 2027-01-01 | Upcoming |

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0148: Remove is offered only for an Upcoming record, and when the record has started meanwhile the refusal is explained and the record stays shown.

    @feature/people @feature/organizations @USER-UI-0008 @WORKSPACE-FR-0004 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0149: In an archived Organization the list and the cards are shown without any action, and a dialog that was open when it was archived keeps its values and says why the save is refused.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0150: Loading, no record, refused and failed are told apart in each card, and one failing card leaves the others usable.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0151: The dialogs of a record can be used by keyboard alone and return the focus when they close.

    @feature/people @feature/organizations @USER-UI-0008 @USER-BR-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0155: A change of dates that is refused because the record has started or has Ended says so, and does not blame an overlap or another manager.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0156: When reading the records again fails after they were shown, the person's page has one Membership card and one Engagements card.

    @feature/people @feature/organizations @USER-UI-0008 @WORKSPACE-UI-0007 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0157: Reading the records again after they failed to load keeps the Groups and Roles that were added or removed on the page but not saved yet.

    @feature/people @feature/organizations @USER-UI-0008 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0158: A viewer who may see the people but not their access is told that reading the records failed and can try again, and is not told that the person is unavailable.

  Rule: Consolidated People of an Organization and its descendants

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-FR-0008 @WORKSPACE-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0215: The people of an Organization directory come from the Organization alone until those below are included, and then from every level below, never from a parent, a sibling or an unrelated root.
      Given an Organization with four levels below it, one of them archived, with Projects that some of them own or only contribute to
      And people with a membership, only an engagement or only a membership in such a Project, and others only in the parent, a sibling and an unrelated root
      When a User who may read all of these opens the directory without and then with the Organizations below
      Then without them only people of the Organization and of its Projects are listed
      And with them also those of all four levels and their Projects, and nobody from elsewhere

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @WORKSPACE-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0216: The directory lists a person with several relationships once, with each relationship that the User may see and its source, and the total and pages count the person once.
      Given a person with a membership of two sources, two engagement types of a third, a membership of a Project in which two sources take part and representations of one of them
      When a User who may read all of these pages through the directory with two people per page
      Then the person is on exactly one page and counted once
      And each membership, each engagement type and the Project with its participating and represented sources is listed

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0217: A person is Direct exactly when they have a current membership or engagement of the Organization itself, so a member of only its own Project and a person known only from below are Indirect.

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0218: Only relationships that are current by the date in UTC make somebody listed or are shown: one that starts or ends today counts, one that ended yesterday or starts tomorrow does not, also for Project memberships and representations.
      Given people whose only relationship or representation starts today, ends today, ended yesterday or starts tomorrow
      When the directory is read while the account's time zone has another date than UTC
      Then only what starts or ends today in UTC, or spans it, is listed and counted

    @feature/people @feature/organizations @feature/access @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0219: Suspended, disabled, retained and erased people and the System User are in no directory and no total, and somebody who has only Groups or Roles is not listed.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @USER-BR-0006 @WORKSPACE-AC-0014 @integration @high @automated
    Scenario: PEOPLE-TC-0220: Reading, searching and filtering a directory records no membership, engagement, representation, Role, Group or grant, and lets neither the reader nor the listed people open anything that was refused before.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0221: Permission in a parent alone gives no relationship, name or count of an Organization below it or of its Projects, also by direct requests with every search, filter and page.
      Given a User who may read the directory and the people of a parent and has no grant below it
      When they include the Organizations below, search for a person of a child, narrow to the child and page past the end
      Then only the parent's own people are returned and counted
      And asking for the child as a source is answered like asking for an unknown Organization

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0222: A refused source in the middle of a hierarchy is left out without a trace, the permitted sources below it still count, and nobody shows a relationship of it.
      Given A with B below it and C below B, and a User who may read the people of A and C but not of B
      And a person who is in A, B and C and another who is only in B
      When the User opens the directory of A with the Organizations below
      Then the first person is listed with A and C only, and the second is neither listed, counted nor found
      And B is not named, offered as a source or given as the parent of C

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0015 @integration @high @automated
    Scenario: PEOPLE-TC-0223: Members of a Project appear only to a User who may list Projects in a participating source and view the members of that Project, and either permission alone shows none of them.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @integration @high @automated
    Scenario: PEOPLE-TC-0224: A directory names no Organization that the User cannot read, not as a participant of a member's Project and not as one that the member represents.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @AUTHORIZATION-BR-0034 @integration @high @automated
    Scenario: PEOPLE-TC-0225: A Deny on a source, a Project or a person, also one of the Instance that applies there and also for a System Operator, removes what it covers before merging, counting and paging.
      Given a User who is allowed to read every source
      When a matching Deny covers the people of one child, the members of one Project or one person in one source
      Then items, relationships, Direct or Indirect, total and pages are those of what remains
      And every page before the last one is full

    @feature/people @feature/organizations @feature/access @feature/search @WORKSPACE-FR-0008 @WORKSPACE-BR-0006 @integration @medium @automated
    Scenario: PEOPLE-TC-0226: People are searched by name and username and ordered by name across all sources, wildcard characters are found as text, and pages hold every match once, also with equal names.

    @feature/people @feature/organizations @feature/access @feature/search @WORKSPACE-FR-0008 @integration @medium @automated
    Scenario: PEOPLE-TC-0227: Narrowing to a source or to a kind of relationship keeps the people who have such a relationship, still shows all of theirs, and counts only those people.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-AC-0016 @integration @high @automated
    Scenario: PEOPLE-TC-0228: After an Organization moves, the next directory of the old parent no longer shows what came through it and that of the new parent does, with every record unchanged.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @integration @medium
    Scenario: PEOPLE-TC-0229: A move that happens while a directory is being read gives items and a total that both belong to the hierarchy before it or both to the one after it.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @WORKSPACE-FR-0008 @integration @high @automated
    Scenario: PEOPLE-TC-0230: An ended membership or participation, a deleted or suspended person and a revoked permission are gone from the next request of every directory, and another User's earlier result is never returned.

    @feature/people @feature/organizations @feature/access @WORKSPACE-BR-0006 @e2e @medium
    Scenario: PEOPLE-TC-0231: A record or permission that is changed through one server is followed by the next directory read from another server.
