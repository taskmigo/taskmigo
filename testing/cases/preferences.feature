Feature: Personal preferences
  Requirements: docs/product/workspace.md.

  Rule: Time zone suggestion

    @feature/general @WORKSPACE-UI-0009 @GENERAL-AC-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0064: The device's time zone is offered under its current name, and either answer is saved and ends the question.

    @feature/general @WORKSPACE-UI-0009 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0065: Choosing UTC in Account also ends the question, and ends the warning about a time zone that is no longer supported.

    @feature/general @WORKSPACE-UI-0009 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0066: A device in UTC or with a technical name gets no question.

    @feature/general @WORKSPACE-UI-0009 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0067: An answer that could not be saved keeps the question and says so.

    @feature/general @WORKSPACE-UI-0009 @visual @medium
    Scenario: WORKSPACE-TC-0068: The question shows above the content of workspace pages, looks as approved, and goes away once answered.

  Rule: Appearance

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0078: [#637] On a wide screen, either appearance control changes Light to Dark and Dark to Light together across the workspace, including the Statement playground's table and editors, sidebar, content cards and open account popup, without flicker or inconsistent intermediate colors.

    @feature/general @WORKSPACE-UI-0002 @browser:touch @medium
    Scenario: PREFERENCES-TC-0001: [#637] On a narrow screen, choosing Light or Dark in the account menu changes the whole workspace together, including the Statement playground's table and editors, the content cards, the open navigation drawer and the open account popup, without flicker or inconsistent intermediate colors.

    @feature/general @WORKSPACE-UI-0002 @browser:touch @medium
    Scenario: PREFERENCES-TC-0002: With touch, each choice of Appearance and Theme color in the account menu has a target of at least 44 by 44 pixels, so that a tap does not choose its neighbor.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0079: Rapid repeated header toggles and direct account-menu choices, including switching from one control to the other before the preceding change finishes, follow the last choice in both the menu and the whole page.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium
    Scenario: WORKSPACE-TC-0080: An appearance change does not discard a theme-color choice that is still being applied, and a theme-color update does not discard an appearance choice.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0081: The latest appearance remains selected and applies on the first visible page after reload or workspace re-entry; restoring it does not cause a flash or an unnecessary transition.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0082: System appearance follows the device's light or dark setting, including changes while the workspace is open, while explicit Light or Dark overrides it.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0083: With reduced motion, changing appearance through either control changes the visible interface immediately and coherently, and browsers without an appearance animation still switch coherently.

    @feature/general @WORKSPACE-UI-0002 @WORKSPACE-UI-0007 @browser:fine @high
    Scenario: WORKSPACE-TC-0084: Changing appearance repeatedly leaves unsaved playground editor contents, selection, and typed input intact.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium
    Scenario: WORKSPACE-TC-0085: During appearance switching the page layout and focus remain stable apart from ordinary interaction with the chosen control, and menus and other controls keep responding.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @low
    Scenario: WORKSPACE-TC-0086: Choosing the already-selected appearance leaves it unchanged without an unnecessary flash, animation, or disruption to the page.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @e2e @medium
    Scenario: WORKSPACE-TC-0087: A click, key press or typed text during an appearance or theme color change, also while it is being prepared, takes effect once, on the control the user aimed at.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium
    Scenario: WORKSPACE-TC-0088: After an appearance or theme color change ends, is replaced by another one or cannot animate, hover effects, menus, loading indicators and other motion on the page work as before it, and nothing stays frozen or hidden.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @e2e @medium
    Scenario: WORKSPACE-TC-0089: A change made just before leaving for another page or hiding the tab ends with the last choice everywhere, on a page that can be used.

    @feature/general @WORKSPACE-UI-0002 @e2e @low
    Scenario: WORKSPACE-TC-0090: On a verified 60 Hz display, the crossfade in both directions, with either appearance control, misses at most 1% of frames over all repeated runs, with 95% of frame intervals at most 18 ms and 99% at most 20 ms, on the Statement playground and on workspace pages full of long content.

    @feature/general @WORKSPACE-UI-0002 @e2e @low
    Scenario: WORKSPACE-TC-0091: On a verified 120 Hz display, the same crossfades miss at most 1% of frames, with 95% of frame intervals at most 9 ms and 99% at most 10 ms.

    @feature/general @WORKSPACE-UI-0002 @e2e @medium
    Scenario: WORKSPACE-TC-0092: An appearance change, in either direction and with either control, never holds the page still for more than 50 ms, on the Statement playground and on workspace pages full of long content.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0093: Midway through an appearance or theme color crossfade, every part of the page shows a color between its old and its new one, without a bright flash and without jumping to the new page at once.

    @feature/general @WORKSPACE-UI-0002 @GENERAL-FR-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0094: While an appearance or theme color change fades, elements take their new colors at once, and their own color transitions work again afterwards.

  Rule: Saved order of discussions and comments

    @feature/tickets @feature/general @none @e2e @medium
    Scenario: WORKSPACE-TC-0095: Account saves each order, which applies after a reload and on another device, and the next User of the browser gets their own.

    @feature/tickets @feature/general @WORKSPACE-UI-0004 @browser:fine @medium
    Scenario: WORKSPACE-TC-0096: A saved order applies at once to an open page without a temporary order, and a failed save keeps the earlier one and says so.

    @feature/tickets @feature/general @none @e2e @medium
    Scenario: WORKSPACE-TC-0097: A System Operator changes the comment retention in Settings, and it is still there after a restart.
