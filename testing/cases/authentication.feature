Feature: Authentication
  Requirements: docs/product/workspace.md.

  Rule: Sign in

    @feature/authentication @smoke @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0001: Valid credentials sign in and lead to the page that was asked for.

    @feature/authentication @AUTHENTICATION-UI-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0002: A failed sign-in says nothing about the account and can be repeated.

    @feature/authentication @AUTHENTICATION-UI-0001 @browser:touch @low @automated
    Scenario: AUTHENTICATION-TC-0001: With touch on a narrow screen, the username, the password and Sign in are each at least 48 pixels high.

    @feature/authentication @AUTHENTICATION-AC-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0003: Retained and erased Users cannot sign in.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0004: A return address on another site is ignored.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0362: [#863] However a return address is written, sign-in never leads away from the application.
      Given any text as the return address
      When it is read at the start of sign-in, and what was kept is read again at the end
      Then the kept address and the page that sign-in leads to are both on the application origin
      And neither can be read as the address of another site
      And reading the return address raises no error

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0363: [#863] A return address that hides another site behind dot segments does not lead there.
      Given the application is at "https://app.example.test"
      When a person completes sign-in with the return address "<address>"
      Then they are on a page of "https://app.example.test"
      And the address remembered for the sign-in does not start with two slashes

      Examples:
        | address                                   |
        | /.//evil.example/path                     |
        | /%2e%2e//evil.example                     |
        | /.//app.example.test/.//evil.example      |
        | /.\\\\app.example.test/.\\\\evil.example      |

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario Outline: WORKSPACE-TC-0364: [#863] A return address that names no page does not make sign-in fail.
      Given the application is at "https://app.example.test"
      When a person completes sign-in with the return address "<address>"
      Then they are signed in on a page of "https://app.example.test"

      Examples:
        | address                      |
        | /.//                         |
        | /.//[                        |
        | /.//app.example.test/.//     |

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @medium @automated
    Scenario Outline: WORKSPACE-TC-0365: A page of the application with two slashes after its start is returned to as asked.
      When a person completes sign-in with the return address "<address>"
      Then they are on "<address>" of the application

      Examples:
        | address                              |
        | /overview?from=//evil.example        |
        | /overview#//evil.example             |
        | /org/acme//tickets                   |

    @feature/authentication @smoke @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0005: Without a session, no workspace HTML is sent, also without JavaScript.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0102: An expired or revoked login gets a redirect to sign-in and no workspace HTML.

    @feature/authentication @AUTHENTICATION-FR-0001 @integration @medium
    Scenario: WORKSPACE-TC-0006: A new installation's admin account cannot sign in until a System Operator sets its password.

  Rule: Stay signed in

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0007: [#594] Many requests at the moment of renewal cause one renewal, on any server.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0008: [#563] A login that can no longer be renewed answers 401, also when the error comes from another module copy.

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0009: A provider or Redis that is away for a short time does not end the login.

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0010: A restart or a lost server fails no request and signs nobody out.

    @feature/authentication @AUTHENTICATION-FR-0003 @integration @high
    Scenario: WORKSPACE-TC-0011: A session without activity ends after 30 minutes, and activity extends it.

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @medium
    Scenario: WORKSPACE-TC-0012: An open page that nobody uses leads to sign-in once the login has ended, and back to the same page.

  Rule: Sign out and revoke

    @feature/authentication @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0013: Sign-out in one tab ends the login in every tab.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0101: Sign-out while the login is being renewed is final: the late answer does not bring the login back.

    @feature/authentication @AUTHENTICATION-AC-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0014: Deleting a User ends their sessions on every server.

    @feature/authentication @smoke @AUTHENTICATION-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0015: A request from another site cannot change anything.

    @feature/authentication @AUTHENTICATION-FR-0001 @unit @high @automated
    Scenario: WORKSPACE-TC-0016: The next User of the browser sees none of the earlier User's data.

  Rule: Change a temporary password

    @feature/authentication @AUTHENTICATION-AC-0009 @integration @high @automated
    Scenario: WORKSPACE-TC-0017: The form opens only after the temporary password, and a later reset by a manager ends it.

    @feature/authentication @AUTHENTICATION-FR-0006 @unit @medium @automated
    Scenario: WORKSPACE-TC-0018: A short, blank or oversized password is refused.

    @feature/authentication @AUTHENTICATION-UI-0002 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0019: The browser asks before an entered new password is lost.

    @feature/authentication @AUTHENTICATION-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0020: A refused change clears the fields and names no cause that reveals the account.

    @feature/authentication @AUTHENTICATION-AC-0009 @e2e @high @automated
    Scenario: WORKSPACE-TC-0021: A mismatch keeps the requirement.

  Rule: Connecting

    @feature/authentication @WORKSPACE-UI-0008 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0076: The page is covered until it is ready, and a failure offers a retry and sign-out.

    @feature/authentication @WORKSPACE-UI-0008 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0077: A Worker that dies reports it and can be replaced.
