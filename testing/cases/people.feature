Feature: Users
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

    @feature/people @USER-UI-0005 @USER-AC-0011 @browser:touch @high
    Scenario Outline: PEOPLE-TC-0244: On a phone, upright or held sideways, every change in the confirmation of an edited person can be read and both of its buttons pressed.
      Given a viewport of <size>
      And a manager changed the name of a person, removed 8 Groups and Roles with names of 100 characters and added 8 others
      When they tap Save changes and scroll the confirmation to its end
      Then every changed value, assignment and lost inherited entry could be read whole, without hover
      And Keep editing and Confirm and save can be scrolled completely into view and tapped
      And the page does not scroll sideways

      Examples:
        | size      |
        | 320 x 568 |
        | 667 x 375 |

    @feature/people @USER-UI-0005 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0245: While a person is edited, an inherited entry is struck through only once every assignment that leads to it is removed, and Undo of one of them restores it.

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

    @feature/people @USER-UI-0006 @browser:touch @medium @automated
    Scenario: PEOPLE-TC-0246: On a phone whose screen keyboard leaves little room, a password can still be set, and a failure be read, in the Set password dialog.
      Given a viewport of 390 x 360 and the open Set password dialog
      When the System Operator enters a password and its confirmation, unchecks Temporary password by tapping its label and saves, and the server refuses
      Then the reason can be scrolled completely into view
      And both fields, the warning about sessions, Cancel and Set password can each be scrolled completely into view and tapped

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

    @feature/people @USER-UI-0001 @USER-UI-0007 @GROUP-UI-0001 @browser:touch @high
    Scenario Outline: PEOPLE-TC-0249: On a phone, upright or held sideways, the dialog that deletes people or Groups never hides whom it is about, what is lost or its buttons.
      Given a viewport of <size>
      And 20 selected <items> with names of 100 characters
      When the manager taps Delete and <step>
      Then the title, <text> and every name can be scrolled completely into view
      And <buttons> can be scrolled completely into view and tapped

      Examples:
        | size      | items  | step                           | text                     | buttons           |
        | 320 x 568 | people | reads the confirmation         | what the deletion means  | Cancel and Delete |
        | 667 x 375 | people | reads the confirmation         | what the deletion means  | Cancel and Delete |
        | 667 x 375 | people | confirms and every one fails   | the reason of each       | Close             |
        | 667 x 375 | Groups | reads the confirmation         | what the deletion means  | Cancel and Delete |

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

    @feature/people @USER-UI-0001 @USER-UI-0002 @USER-AC-0008 @browser:touch @high
    Scenario: PEOPLE-TC-0250: With touch, a tap anywhere within the 44 x 44 pixels of a checkbox in the People list selects that person alone and opens no page, and Delete then names exactly the selected people.

    @feature/people @USER-UI-0001 @GROUP-UI-0001 @browser:touch @medium
    Scenario: PEOPLE-TC-0251: On a narrow screen, the People and Groups lists also offer to select the whole page with one tap, without people or Groups that cannot be selected.

    @feature/people @feature/general @USER-UI-0001 @GENERAL-FR-0004 @browser:touch @medium
    Scenario: PEOPLE-TC-0252: On a narrow screen, a person's row shows every column that the viewer chose.
      Given a viewport 390 pixels wide and a retained person with a username and an email address
      When the viewer shows the columns Username, Email, Status and Retained at
      Then the row of the person shows the name and all four values, each told apart from the others
      And the retention time shows in the time zone of the account with its offset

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

    @feature/people @USER-UI-0003 @browser:touch @medium
    Scenario: PEOPLE-TC-0253: On a narrow screen with touch, the whole name of each Group and Role of a person and of the source of an inherited one can be read without hover, and two that differ only at the end of a long name can be told apart.

    @feature/people @USER-UI-0003 @browser:fine @medium @automated
    Scenario: PEOPLE-TC-0254: Searching, narrowing to Groups or Roles and hiding the inherited part of a person's access show exactly the matching entries, together and alone, and never list an inherited entry as assigned.

    @feature/people @feature/access @USER-UI-0004 @browser:touch @low @automated
    Scenario: PEOPLE-TC-0255: On a narrow screen, each Effective Statement shows its whole code and description, and nothing scrolls sideways.
