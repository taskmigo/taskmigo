Feature: Access diagnostics
  Requirements: docs/product/access.md.

  Rule: Statement playground

    @feature/access @AUTHORIZATION-AC-0013 @integration @high @automated
    Scenario: ACCESS-TC-0056: The tested decision equals the decision of the real request once the draft is stored.

    @feature/access @AUTHORIZATION-FR-0010 @integration @medium @automated
    Scenario: ACCESS-TC-0057: The result names the deciding Statements and where each one comes from.

    @feature/access @AUTHORIZATION-FR-0010 @integration @medium @automated
    Scenario: ACCESS-TC-0058: A made-up User is decided like a stored User with the same Roles and Groups.

    @feature/access @AUTHORIZATION-FR-0010 @integration @medium @automated
    Scenario: ACCESS-TC-0059: A wrong input is reported on that input, and the others still run.

    @feature/access @AUTHORIZATION-FR-0010 @integration @medium @automated
    Scenario: ACCESS-TC-0060: The tested decision about giving the System Operator Role equals that of the real request, also for a made-up User.

    @feature/access @AUTHORIZATION-FR-0010 @integration @low @automated
    Scenario: ACCESS-TC-0061: [#688] An address that the server refuses is no operation in the playground either.

    @feature/access @AUTHORIZATION-FR-0011 @AUTHORIZATION-AC-0014 @integration @high @automated
    Scenario: ACCESS-TC-0062: Creating from a draft adds to the Roles, and an unknown Role stores nothing.

    @feature/access @AUTHORIZATION-FR-0011 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0063: A refused creation keeps the entries, names a built-in Role as the reason, and another attempt creates the Statement.

    @feature/access @AUTHORIZATION-FR-0011 @browser:fine @low
    Scenario: ACCESS-TC-0064: A code that is taken, also by somebody at the same moment, is reported as a problem of the code and never of a Role.

    @feature/access @AUTHORIZATION-UI-0003 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0065: The page compares each result with its expected decision and marks results that are out of date.

    @feature/access @AUTHORIZATION-UI-0003 @unit @medium @automated
    Scenario: ACCESS-TC-0066: The dialog of a Statement shows the lists that the request sends.

    @feature/access @AUTHORIZATION-UI-0003 @browser:fine @medium @automated
    Scenario: ACCESS-DIAGNOSTICS-TC-0001: The result of an input lists the deciding Statements first and marked, each with effect, source and decision, and selecting one shows its description, condition, compared values and every Role and Group it comes from.

    @feature/access @AUTHORIZATION-UI-0003 @browser:touch @medium
    Scenario: ACCESS-DIAGNOSTICS-TC-0002: On a narrow screen, each Statement in the result of an input shows its effect, source and decision, with the deciding ones first and marked.

    @feature/access @AUTHORIZATION-UI-0003 @browser:touch @medium @automated
    Scenario: ACCESS-DIAGNOSTICS-TC-0003: On a narrow screen, tapping a Statement of the result opens its dialog, a long condition and every Role and Group can be scrolled into view, and closing it returns to that Statement.

    @feature/access @AUTHORIZATION-UI-0003 @browser:touch @medium @automated
    Scenario: ACCESS-DIAGNOSTICS-TC-0004: On a narrow screen, tapping another input shows its JSON and result, and its current decision, decision with the draft and match with the expected one can all be reached without the page scrolling sideways.

  Rule: ACL log

    @feature/access @AUTHORIZATION-AC-0015 @integration @high @automated
    Scenario: ACCESS-TC-0067: A refused request has an entry with the deciding Deny and a masked input.

    @feature/access @AUTHORIZATION-FR-0012 @integration @medium @automated
    Scenario: ACCESS-TC-0068: A hidden and a missing resource are recorded differently, although the answer is the same.

    @feature/access @AUTHORIZATION-FR-0012 @integration @medium @automated
    Scenario: ACCESS-TC-0069: The entry keeps the values from before the change.

    @feature/access @AUTHORIZATION-FR-0012 @integration @low
    Scenario: ACCESS-TC-0070: A request for headers only has an entry like the request for the content.

    @feature/access @AUTHORIZATION-FR-0012 @unit @medium @automated
    Scenario: ACCESS-TC-0071: One entry that cannot be written does not lose the others.

    @feature/access @AUTHORIZATION-FR-0012 @unit @medium @automated
    Scenario: ACCESS-TC-0072: What the request sent and the Roles that decided are kept as they were for the decision.

    @feature/access @AUTHORIZATION-FR-0012 @unit @medium
    Scenario: ACCESS-TC-0073: A full queue neither fails nor delays the request.

    @feature/access @AUTHORIZATION-FR-0014 @integration @medium @automated
    Scenario: ACCESS-TC-0074: Entries are deleted after the retention period.

    @feature/access @AUTHORIZATION-FR-0014 @integration @high @automated
    Scenario: ACCESS-TC-0075: An erased User loses name and recorded values in the log.

    @feature/access @AUTHORIZATION-AC-0016 @integration @medium @automated
    Scenario: ACCESS-TC-0076: A Request ID leads to its entry with every source of the deciding Statement.

    @feature/access @feature/general @AUTHORIZATION-UI-0004 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0077: The list and the page of a request show the time in the account's time zone, with seconds and offset.

    @feature/access @feature/general @AUTHORIZATION-UI-0004 @GENERAL-FR-0004 @browser:touch @low @automated
    Scenario: ACCESS-TC-0078: On a narrow screen, the list of requests shows the same time.

    @feature/access @AUTHORIZATION-UI-0004 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0162: When a request gives access, the page shows that decision as a third step, and no such step otherwise.

    @feature/access @AUTHORIZATION-UI-0004 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0079: The page shows the two decisions apart, with the reason for each Statement that did not take part.

    @feature/access @AUTHORIZATION-UI-0004 @browser:touch @medium @automated
    Scenario: ACCESS-DIAGNOSTICS-TC-0005: On a narrow screen, each request of the list shows its Request ID, User, action and result, and tapping the Request ID opens its page.

    @feature/access @AUTHORIZATION-UI-0004 @browser:touch @medium @automated
    Scenario: ACCESS-DIAGNOSTICS-TC-0006: On a narrow screen, every input tab of a request can be reached and opened by touch, and a header value of 500 characters without spaces is readable in full without the page scrolling sideways.

  Rule: Request ID

    @feature/access @AUTHORIZATION-FR-0013 @integration @medium @automated
    Scenario: ACCESS-TC-0080: Every answer carries an ID that the caller cannot choose.

    @feature/access @AUTHORIZATION-UI-0005 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0081: An error on the screen ends with its Request ID.
