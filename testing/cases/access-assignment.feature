Feature: Assigning access
  Requirements: docs/product/access.md.

  Rule: Choosing Groups, Roles, Statements and people

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @USER-UI-0001 @browser:fine @medium @automated
    Scenario Outline: ACCESS-TC-0231: [#807] Typing a search quickly in a picker sends one request, for the last text and its first page, also from a later page and when the picker chooses people.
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

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0232: [#807] Clearing the search of a picker asks for the unfiltered first page at once, without the wait that follows typing.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @high @automated
    Scenario Outline: ACCESS-TC-0233: [#807] An answer or failure that belongs to an earlier search or page of a picker never replaces what the latest one shows.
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

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0234: [#807] Neither replacing a search of a picker with another text nor closing the picker while it searches shows or logs an error.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @low @automated
    Scenario: ACCESS-TC-0235: [#807] Closing a picker right after typing sends no search afterwards.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario Outline: ACCESS-TC-0236: [#807] From the first typed letter until the answer arrives, a picker shows that it is searching. It does not say that nothing was found and does not present the entries or number of pages of the earlier text as the result.
      Given the Statement picker shows <before>
      When the manager types "group" and the answer is held back
      Then the picker shows that it is searching
      And it does not say that no Statements were found
      And neither the earlier entries nor the earlier number of pages are presented as the result for "group"

      Examples:
        | before                                |
        | the first of 3 pages without a search |
        | "No statements found." for "zzz"      |

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0237: [#807] A failed search or page of a picker says so, not that nothing was found, and shows no page number. Try again repeats that search and page, and another search works without it.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @high @automated
    Scenario: ACCESS-TC-0238: [#807] A failed search of a picker keeps the typed text and every choice, and Done still returns the choices.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0239: [#807] The page number and the number of pages of a picker always belong together: opening page 2 of 3 slowly never reads "Page 2 of 1".

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0240: [#807] Previous on the first page and Next on the last page of a picker do nothing by pointer or keyboard and are announced as unavailable, and pressing Next quickly many times ends on the last page.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @low @automated
    Scenario: ACCESS-TC-0241: [#807] A picker shows no page controls when everything fits on one page or nothing was found, and shows them again when a cleared search has several pages.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0242: [#807] When the opened page of a picker no longer has entries because others were deleted meanwhile, the manager can still go back to an earlier page, also when only one page is left.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0243: [#807] On a wide screen, a picker keeps its position and size, and its search field, Cancel and Done stay in place, from opening through loading, results, no results, a failure and a cleared search.
      Given a viewport of 1280 x 800
      And the position and size of the open Statement picker, its search field and its Done button are noted
      When it goes through loading, 10 Statements, 1 Statement, no Statements, a failure and a cleared search
      Then the noted positions and sizes are the same in every state

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:touch @medium @automated
    Scenario: ACCESS-ASSIGNMENT-TC-0001: [#807] On a narrow screen, a picker keeps its position and size, and its search field, Cancel and Done stay in place, from opening through loading, results, no results, a failure and a cleared search.
      Given a viewport of 390 x 844
      And the position and size of the open Statement picker, its search field and its Done button are noted
      When it goes through loading, 10 Statements, 1 Statement, no Statements, a failure and a cleared search
      Then the noted positions and sizes are the same in every state

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @high @automated
    Scenario Outline: ACCESS-TC-0244: [#807] In a wide, low window a picker stays inside the window. Only its results scroll, and the title, search field, count, Cancel and Done stay completely visible, also with many choices.
      Given a viewport of 1280 x 600
      And <chosen> Statements with codes of 80 characters are chosen in the open picker
      When the manager scrolls the 10 results to the end
      Then the last result is completely visible
      And the title, search field, count, Cancel and Done are completely visible and can be pressed
      And nothing except the results has scrolled or can be scrolled

      Examples:
        | chosen |
        | 0      |
        | 40     |

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:touch @high @automated
    Scenario Outline: ACCESS-ASSIGNMENT-TC-0002: [#807] On a narrow screen a picker stays inside the window. Only its results scroll, and the title, search field, count, Cancel and Done stay completely visible, also with many choices.
      Given a viewport of <size> and the language <language>
      And 40 Statements with codes of 80 characters are chosen in the open picker
      When the manager scrolls the 10 results to the end
      Then the last result is completely visible
      And the title, search field, count, Cancel and Done are completely visible and can be pressed
      And nothing except the results has scrolled or can be scrolled

      Examples:
        | size      | language   |
        | 390 x 664 | Vietnamese |
        | 320 x 568 | Japanese   |

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:touch @medium @automated
    Scenario Outline: ACCESS-TC-0245: [#807] The whole code of a Statement can be read in the results and among the choices at 320 pixels. It breaks between its words, inside a word only when that word alone is wider than the line, and nothing scrolls sideways.
      Given a viewport 320 pixels wide
      When the Statement picker shows and has chosen the Statement <code>
      Then every character of the code is visible in both places
      And its lines break <where>

      Examples:
        | code                                                     | where               |
        | organization_administrator_access_statement_create_allow | after an underscore |
        | one word of 100 letters without a separator              | inside the word     |

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @visual @low
    Scenario: ACCESS-TC-0246: [#807] The Statement picker looks as approved while loading, with results, without results and after a failure, in both themes on desktop and mobile.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0247: [#807] While a picker searches, the focus stays in the search field and no typed letter is lost. After paging by keyboard the focus stays in the picker, also on the last page.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @low @automated
    Scenario: ACCESS-TC-0248: [#807] A screen reader is told when a picker searches, when nothing was found and when a search failed.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @USER-UI-0001 @browser:fine @high @automated
    Scenario: ACCESS-TC-0249: Choices made in a picker on several pages and under several searches stay chosen, are counted once and are exactly what Done returns, also for entries that the current search does not show.
      Given a Role with the Statement "ticket_read" and its Statement picker open
      When the manager chooses one Statement on page 1 and one on page 2
      And searches "group", chooses "group_read", unchecks it and chooses it again
      And searches a text that matches nothing
      Then "4 selected" is shown
      When the manager clears the search
      Then the chosen Statements of page 1 are shown as chosen
      When the manager presses Done
      Then the Role form lists exactly those 4 Statements

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @high @automated
    Scenario: ACCESS-TC-0250: Done while a search of a picker is still waiting or loading returns every choice at once, and the late answer changes nothing in the form.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0251: Cancel, Escape and the close button of a picker leave the assignments of the form as they were, and opening it again starts without a search on page 1.

    @feature/access @feature/people @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0252: Where one person is chosen, choosing another on another page or under another search replaces the first, and the count stays at one.

    @feature/access @feature/people @feature/organizations @AUTHORIZATION-UI-0006 @AUTHORIZATION-FR-0018 @browser:fine @high @automated
    Scenario: ACCESS-TC-0253: A picker never shows entries of another kind or of another access scope that was open before, also not while it loads: Statements after child Roles, and those of one Organization after those of another or of the Instance.

    @feature/access @feature/people @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0254: [#807] The search in People with access sends one request for quickly typed text, for its first page, and a late answer to an earlier text never replaces the result of the latest. Clearing it shows everybody at once.

    @feature/access @feature/people @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0255: [#807] Until the answer to a new text arrives, People with access shows that it is searching and does not present the people or total of the earlier text as the result.

    @feature/access @feature/people @feature/tickets @AUTHORIZATION-UI-0003 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0256: [#807] The Ticket search of the playground sends one request for quickly typed text, a late answer to an earlier text never replaces the result of the latest, and a failed search can be repeated.

    @feature/access @feature/people @feature/tickets @AUTHORIZATION-UI-0003 @browser:fine @low @automated
    Scenario: ACCESS-TC-0257: [#807] In a wide, low window, the Ticket search of the playground keeps its position and size while loading, with results, without results and after a failure, and only its results scroll.

    @feature/access @feature/people @feature/tickets @AUTHORIZATION-UI-0003 @browser:touch @low @automated
    Scenario: ACCESS-ASSIGNMENT-TC-0003: [#807] On a narrow screen, the Ticket search of the playground keeps its position and size while loading, with results, without results and after a failure, and only its results scroll.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:touch @medium @automated
    Scenario Outline: ACCESS-TC-0258: [#807] On a phone held sideways, every result of a picker can still be scrolled completely into view, and Cancel and Done can be pressed.
      Given a viewport of <size> with a touch pointer
      And the Statement picker shows page 1 of 3 with 10 Statements
      When the manager scrolls to each result
      Then that result is completely visible and can be chosen
      And Cancel and Done are completely visible or can be scrolled to, and can be pressed

      Examples:
        | size      |
        | 844 x 390 |
        | 667 x 375 |
        | 640 x 360 |

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario Outline: ACCESS-ASSIGNMENT-TC-0004: [#807] In a very low window with a mouse, as at a high zoom, every result of a picker can still be scrolled completely into view, and Cancel and Done can be pressed.
      Given a viewport of <size> with a mouse pointer
      And the Statement picker shows page 1 of 3 with 10 Statements
      When the manager scrolls to each result
      Then that result is completely visible and can be chosen
      And Cancel and Done are completely visible or can be scrolled to, and can be pressed

      Examples:
        | size      |
        | 640 x 360 |
        | 320 x 256 |

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0259: [#807] When the results of a picker are scrolled, another page and another search still open at their first entry, and choosing an entry leaves the results where they are.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:fine @low @automated
    Scenario: ACCESS-TC-0260: [#807] Another page of a searched text and Try again after a failure are asked for at once, without the wait that follows typing.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @USER-UI-0001 @browser:touch @high @automated
    Scenario: ACCESS-ASSIGNMENT-TC-0005: On a narrow screen, the entries tapped in a picker on two pages and under a search are exactly what Done returns to the form.
      Given a viewport of 390 x 844 and the Statement picker of a Role open with 12 Statements on 2 pages
      When the manager taps one Statement on page 1, one on page 2, and one found by a search
      And taps a fourth Statement twice and then Done
      Then the picker closes and the Role form lists exactly the first three Statements

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:touch @medium @automated
    Scenario: ACCESS-ASSIGNMENT-TC-0006: On a narrow screen, Cancel and the close button of a picker leave the assignments of the form as they were.

    @feature/access @feature/people @AUTHORIZATION-UI-0002 @browser:touch @medium
    Scenario: ACCESS-ASSIGNMENT-TC-0007: With touch, every entry, page control, Cancel, Done and the close button of a picker is a target of at least 44 x 44 pixels.

  Rule: Screens for the access of an Organization

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @AUTHORIZATION-FR-0018 @unit @high @automated
    Scenario: ACCESS-TC-0170: Every request of these pages names the selected Organization, whatever the page passes.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:fine @high @automated
    Scenario: ACCESS-TC-0171: People with access shows their Groups and Roles and leads to the page of a person, and a User who may find people adds another one.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:fine @high @automated
    Scenario: ACCESS-TC-0172: Saving the access of a person sends only what changed, after a confirmation that names what is lost, and a refusal keeps the entries.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @WORKSPACE-FR-0004 @browser:fine @high @automated
    Scenario: ACCESS-TC-0173: The own access and access in an archived Organization can be read and not edited.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0174: A person whose name the manager may not know is shown without it, and one who does not exist reads as not available.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @AUTHORIZATION-BR-0030 @browser:fine @high @automated
    Scenario: ACCESS-TC-0175: An access rule is added to the Organization, and a refused one keeps every entered value.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0176: The rules of an Organization do not offer the playground to a User who may not use it.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:fine @low @automated
    Scenario: ACCESS-TC-0163: The rules of an Organization offer the playground to a User who may use it.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0168: While a new access rule is being saved, changing a value neither hides the result of that save nor lets the rule be sent again.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @WORKSPACE-FR-0004 @browser:fine @medium @automated
    Scenario: ACCESS-TC-0165: The form of a Group, Role or access rule that was open when its Organization was archived keeps every entered value when the save is refused, and says why.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @WORKSPACE-FR-0004 @browser:fine @low @automated
    Scenario: ACCESS-TC-0166: The address for a new Group, Role or access rule of an archived Organization offers no way to add one.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @e2e @high @automated
    Scenario: ACCESS-TC-0177: An Organization Administrator gives a new Role with a new rule to a person, who can then do exactly that in the Organization.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @browser:touch @medium @automated
    Scenario: ACCESS-ASSIGNMENT-TC-0008: On a narrow screen, a Role with a long name is removed from a person and brought back with Undo by tapping, and both controls are inside the window.

    @feature/access @feature/organizations @AUTHORIZATION-UI-0006 @AUTHORIZATION-FR-0021 @browser:touch @medium @automated
    Scenario: ACCESS-ASSIGNMENT-TC-0009: On a narrow screen, a manager adds a UI rule by tapping its effect, scope and part, the chosen values are the ones sent, and the page never scrolls sideways.

  Rule: Access of a Project

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @e2e @high
    Scenario: ACCESS-TC-0261: A Project Administrator gives a new Role with a new rule to a person, who can then do exactly that in the Project and nothing more in its Organization.

    @feature/access @feature/organizations @AUTHORIZATION-FR-0018 @browser:fine @high
    Scenario: ACCESS-TC-0262: Every request of the access pages of a Project names that Project, and nothing of its Organization, the Instance or a sibling Project is shown there, also not while loading.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0034 @browser:fine @medium
    Scenario: ACCESS-TC-0263: In an archived Project the access pages can be read and offer no action that changes access.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0039 @AUTHORIZATION-BR-0033 @integration @high @automated
    Scenario: ACCESS-TC-0264: The UI decisions of a Project contain only what its own Statements and those of the Instance that apply there give, and asking for an unknown Project and for one without any grant gets the same answer.

    @feature/access @feature/organizations @AUTHORIZATION-BR-0039 @AUTHORIZATION-FR-0021 @integration @high @automated
    Scenario: ACCESS-TC-0265: A new Project shows its pages to its administrators at once, and none of them to an Organization Administrator who has nothing in it.

    @feature/access @feature/installation @feature/organizations @AUTHORIZATION-FR-0019 @AUTHORIZATION-BR-0034 @integration @high
    Scenario: ACCESS-TC-0266: Running the migration again restores the managed Role of an active and of an archived Project, and keeps the grants, Groups, Roles and Statements that managers made or removed there.

    @feature/access @feature/organizations @feature/tickets @AUTHORIZATION-FR-0012 @integration @high @automated
    Scenario: ACCESS-TC-0267: The ACL log entry of a request about work of a Project names the Project, and its explanation describes the Ticket or comment of that Project only.
