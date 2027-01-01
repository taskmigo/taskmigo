Feature: Workspace shell
  Requirements: docs/product/workspace.md.

  Rule: Organization switcher

    @feature/organizations @WORKSPACE-FR-0006 @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0148: For a User without any Instance page who can open only one active Organization, also beside archived ones, there is no switcher, and it appears without a reload once there is a second active one.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0149: In an archived or unknown Organization the switcher leads back to the default one, even if that is the only choice.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0150: After switching, work of the previous Organization does not appear, also while loading and when an old answer arrives late.

    @feature/organizations @feature/tickets @WORKSPACE-UI-0010 @e2e @high @automated
    Scenario: WORKSPACE-TC-0151: After switching and going Back, the Ticket list and the Create ticket form show only what belongs to the Organization in the address.

    @feature/organizations @feature/tickets @feature/search @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0152: A filter, its counts and the page of the Ticket list do not carry over to another Organization.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0005 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0153: A change that was sent before switching is stored in the Organization in which it was entered, and its late answer does not move the user back.

    @feature/organizations @feature/tickets @WORKSPACE-UI-0010 @e2e @high @automated
    Scenario: WORKSPACE-TC-0154: The addresses of Ticket pages name their Organization by its key, also the default one, and links, breadcrumbs, creating a Ticket, Back and a reload stay in it.

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @WORKSPACE-UI-0010 @e2e @high @automated
    Scenario: WORKSPACE-TC-0155: Links, breadcrumbs, Back and a reload on Ticket type pages, and Ticket fields opened from Settings, stay in the Organization.

    @feature/organizations @feature/tickets @feature/ticket-types @feature/ticket-fields @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0156: A save on a Ticket type or Ticket field page stays in the Organization.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0005 @e2e @high @automated
    Scenario: WORKSPACE-TC-0157: A tab keeps reading its own Organization after another tab opened a different one.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0005 @e2e @high @automated
    Scenario: WORKSPACE-TC-0158: With two tabs open in different Organizations, a change saved in each is stored in its own.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0007 @e2e @high @automated
    Scenario: WORKSPACE-TC-0159: Switching with unsaved changes asks first, and Keep editing keeps the Organization and the entered values.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0160: The list shows active Organizations in their hierarchy with the selected one marked, a search finds them by name or key, and an archived one shows only when it is selected or found, marked Archived.

    @feature/organizations @feature/ticket-types @feature/ticket-fields @feature/tickets @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0161: An archived Organization says that it is read-only above its Tickets, Types and Fields, and no page offers to create, edit, comment, archive, retire or activate.

    @feature/organizations @WORKSPACE-FR-0004 @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0162: A form that was open when its Organization was archived keeps its input when the save is refused and says why.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0163: An address with an unknown Organization shows the message of a page that the User may not see, and no data of the default Organization.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0002 @browser:touch @high @automated
    Scenario: WORKSPACE-TC-0370: On a narrow screen, a tap on an Organization or a Project in the switcher of the navigation drawer opens its Tickets, and neither the switcher nor the drawer still covers them.

    @feature/organizations @WORKSPACE-UI-0010 @browser:touch @medium
    Scenario: WORKSPACE-TC-0373: With touch, every Organization and Project in the switcher is at least 44 pixels high and shows its whole name on a narrow screen, also on level five with the longest name.

    @feature/organizations @feature/tickets @WORKSPACE-FR-0005 @WORKSPACE-AC-0009 @e2e @high @automated
    Scenario: WORKSPACE-TC-0164: A Ticket created in a second Organization is found there after a reload and not in the default one.

  Rule: Instance Administration

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0002 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0215: An Instance administrator finds Instance Administration above the Organizations and set apart from them, and choosing it shows only the Instance pages, none of an Organization.

    @feature/organizations @feature/people @WORKSPACE-UI-0002 @WORKSPACE-UI-0005 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0216: With an Organization selected, the navigation and Settings offer no page of the Instance, such as Users, Global Groups, Global Roles or Organizations.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @WORKSPACE-UI-0002 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0217: A User who is shown only some Instance pages finds exactly those in Instance Administration, also when they may call the operations of the others.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0218: With only one Organization to open, an Instance administrator can still switch to Instance Administration and back.

    @feature/organizations @feature/access @WORKSPACE-UI-0010 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0219: An Administrator who can open no Organization reaches Instance Administration, and no Organization or its data is shown to them.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0220: While UI decisions are being read or cannot be read, no Instance page is offered, and a successful retry offers the permitted ones.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0221: Reload, a copied link, Back and Forward between Instance and Organization pages restore the scope of the address in the switcher, navigation, breadcrumb and data.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium
    Scenario: WORKSPACE-TC-0222: The switcher and breadcrumb tell Instance Administration from an Organization, also from one that is named Instance Administration.

    @feature/organizations @feature/access @feature/people @WORKSPACE-UI-0010 @AUTHORIZATION-UI-0006 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0223: After switching between the Groups, Roles or people of the Instance and of an Organization, no row, count, search or selection of the previous one appears, also while loading and when an old answer arrives late.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0224: A dialog that is open when Back or Forward changes between Instance and Organization never changes anything in the other scope.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0225: A change that was sent before switching between Instance and Organization is stored where it was entered, and its late answer does not move the User back.

    @feature/organizations @feature/people @WORKSPACE-UI-0010 @WORKSPACE-FR-0001 @e2e @high @automated
    Scenario: WORKSPACE-TC-0226: With one tab in Instance Administration and one in an Organization, a Group saved in each is stored in its own scope.

    @feature/organizations @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0227: Switching between Instance Administration and an Organization with unsaved changes asks first, and Keep editing keeps the scope and the entered values.

    @feature/organizations @feature/access @smoke @AUTHORIZATION-BR-0039 @AUTHORIZATION-BR-0040 @e2e @high @automated
    Scenario: WORKSPACE-TC-0228: When a User loses their access to the Instance while in Instance Administration, its pages close with the next reading and later changes are refused.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0229: From an archived or unknown Organization, Instance Administration can be entered, and its pages carry no read-only notice and offer their permitted actions.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0230: Manage organizations opens the Organizations page in Instance Administration, and is missing for a User to whom that page is not shown.

    @feature/organizations @feature/access @feature/people @AUTHORIZATION-FR-0018 @integration @high @automated
    Scenario: WORKSPACE-TC-0231: Changing or removing what a person has in an Organization leaves their account, its status and its access in the Instance and elsewhere unchanged.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0002 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0232: On a narrow screen, a tap on Instance Administration in the switcher of the navigation drawer opens it and closes the switcher and the drawer, and the drawer then names it as the current scope.

    @feature/organizations @WORKSPACE-UI-0010 @WORKSPACE-UI-0002 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0368: Instance Administration can be chosen with the keyboard alone and is then announced as the selected scope.

    @feature/organizations @WORKSPACE-UI-0002 @WORKSPACE-UI-0010 @visual @medium
    Scenario: WORKSPACE-TC-0233: The switcher with Instance Administration and the navigation of both scopes look as approved in both themes, on the compact rail and on a phone, without horizontal scrolling.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @AUTHORIZATION-UI-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0234: When the UI decisions of the selected Organization cannot be read, the permitted Instance pages stay available and no Organization page is offered.

    @feature/organizations @feature/access @AUTHORIZATION-BR-0039 @WORKSPACE-UI-0005 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0235: A User without any Instance page who opens the address of Instance settings or of another Instance page is refused there and is shown no settings or data of an Organization under that address.

    @feature/organizations @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0237: A User who is shown only one page of a scope, such as Roles of an Organization or Organizations of the Instance, finds a way to it on Overview and is not shown a blank page.

    @feature/organizations @WORKSPACE-UI-0010 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0238: When the list of Organizations cannot be read, a User who is shown Instance pages can still reach Instance Administration, and the navigation does not stay loading.

    @feature/organizations @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0239: After signing in, a User who is shown Instance pages and can open an Organization that shows them none of its pages is not told on Overview that no workspace resources are available.

    @feature/organizations @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0240: Every page that Overview offers, also the Users and Global groups of the Instance to a User whose Organization shows them none, has a title and a description in words in each language.

    @feature/organizations @feature/tickets @feature/people @WORKSPACE-UI-0003 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0241: A User who is shown Roles of a scope beside other pages, such as Tickets, but no people or Groups of it, finds a way to Roles on Overview.

  Rule: Shell and navigation

    @feature/general @WORKSPACE-UI-0002 @WORKSPACE-UI-0003 @WORKSPACE-UI-0005 @visual @medium @automated
    Scenario: WORKSPACE-TC-0045: Overview, Settings, navigation and account menu look as approved.

    @feature/general @WORKSPACE-UI-0002 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0046: A failed discovery says so and offers a retry.

    @feature/general @feature/access @WORKSPACE-UI-0002 @AUTHORIZATION-BR-0039 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0047: A User to whom no UI Allow shows a destination sees no link to it, also when they may call its operations, and its address shows no data.

    @feature/general @WORKSPACE-UI-0003 @browser:fine @medium
    Scenario: WORKSPACE-TC-0048: Overview and Settings tell a User without any access apart from a failed discovery.

    @feature/general @WORKSPACE-UI-0002 @browser:touch @high
    Scenario Outline: WORKSPACE-TC-0369: On a small screen, a long navigation drawer can be scrolled to its last destination and to the account menu.
      Given a User who is shown every page of an Organization and its settings
      When they open the navigation drawer with a tap on a screen of <size>
      Then every destination, Organization settings and the account menu can be brought completely into the window and tapped

      Examples:
        | size                            |
        | 360 × 640 pixels                |
        | 667 × 375 pixels, held sideways |

    @feature/general @WORKSPACE-UI-0002 @browser:touch @high @automated
    Scenario: WORKSPACE-TC-0371: On a narrow screen, the navigation drawer offers every destination that UI Statements show to the User, and a tap on one opens its page and closes the drawer.

    @feature/general @WORKSPACE-UI-0002 @browser:touch @medium @automated
    Scenario Outline: WORKSPACE-TC-0372: On a narrow screen, the navigation drawer can be closed by touch without choosing a destination.
      Given the navigation drawer is open over a page
      When the User taps <place>
      Then the drawer closes and the page stays the same and can be used
      And the focus is on the button that opens the navigation

      Examples:
        | place               |
        | Close in the drawer |
        | the page beside it  |

    @feature/general @WORKSPACE-UI-0002 @WORKSPACE-UI-0010 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0375: On a tablet, every destination, the switcher and the account menu of the compact rail has a target of at least 44 by 44 pixels and its name as the accessible name.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0049: My account opens over the page and gives focus back to the account menu when it closes.

    @feature/general @WORKSPACE-UI-0004 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0366: On a narrow screen, My account opened from the navigation drawer takes the place of the drawer, and closing it gives the focus back to the button that opens the navigation.

    @feature/general @WORKSPACE-UI-0004 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0377: On a phone held sideways, the Account dialog stays inside the window, and its first and last setting and Close can be scrolled to and tapped.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium
    Scenario: WORKSPACE-TC-0050: Text that is entered but not saved is still there after Account was opened and closed.

    @feature/general @WORKSPACE-UI-0004 @unit @medium @automated
    Scenario: WORKSPACE-TC-0051: Searching the time zones by city, region, current or old name, or offset finds the place.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0052: A time zone chosen in Account applies to every time at once and says saved, and the list loads again at each opening but not for a search.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0053: A list of time zones that cannot be loaded says so, offers a retry and leaves the time zone alone.

    @feature/general @WORKSPACE-UI-0004 @GENERAL-AC-0008 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0054: A time zone that could not be saved is explained, and the earlier one stays.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0055: The time shown beside the time zone stays the current time while Account is open.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0056: After a time zone was chosen with the keyboard, the focus is on the field again, also while it is saved.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0057: A long list is searched and chosen from with the keyboard, and leaving it or typing on the closed field changes nothing.

    @feature/general @WORKSPACE-UI-0004 @browser:touch @medium @automated
    Scenario: WORKSPACE-TC-0378: With touch on a narrow screen, a time zone can be searched for and chosen with taps, is saved once, and the list closes and shows the choice.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0058: What is typed on the closed field or right after opening a long list reaches the search, in every supported browser.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0059: Enter chooses the first match of a long list, also when the search was typed before the search box or the options were ready.

    @feature/general @WORKSPACE-UI-0004 @browser:fine @low @automated
    Scenario: WORKSPACE-TC-0060: A long list opens at the current choice.

    @feature/general @WORKSPACE-UI-0004 @unit @low @automated
    Scenario: WORKSPACE-TC-0061: A city is found when its name is typed with spaces or hyphens, such as port au prince.

    @feature/general @WORKSPACE-UI-0001 @WORKSPACE-UI-0004 @visual @low @automated
    Scenario: WORKSPACE-TC-0062: Home and Account look as approved.

    @feature/general @WORKSPACE-UI-0006 @unit @low @automated
    Scenario: WORKSPACE-TC-0063: Pages sit in one Content Card.

  Rule: Unsaved changes

    @feature/general @WORKSPACE-AC-0001 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0069: A link, Back, Forward and sign-out ask first, and Keep editing keeps every value.

    @feature/general @WORKSPACE-AC-0001 @WORKSPACE-UI-0007 @WORKSPACE-UI-0002 @browser:touch @high
    Scenario: WORKSPACE-TC-0376: On a narrow screen, a tap on a destination in the navigation drawer asks before unsaved changes are lost.
      Given a page with a changed value that is not saved
      When the User opens the navigation drawer, taps another destination and then taps Keep editing
      Then the page is the same and holds the changed value
      And neither the drawer nor the question covers it
      When they tap the destination in the drawer again and then Discard changes
      Then the page of the destination opens

    @feature/general @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0070: [#663] Pressing Back several times quickly keeps address and page together.

    @feature/general @feature/tickets @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0071: Creating and editing a Ticket ask only while a value differs.

    @feature/general @WORKSPACE-UI-0007 @browser:fine @medium @automated
    Scenario: WORKSPACE-TC-0072: The Set password dialog asks before its entry is lost.

    @feature/general @feature/ticket-types @feature/ticket-fields @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0073: Creating and editing a Type or a Field ask only while something is not saved, and not after a save.

    @feature/general @feature/ticket-fields @feature/tickets @feature/people @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: WORKSPACE-TC-0074: Leaving while a new person, Group, Ticket Field or Ticket is sent does not pull the user back or drop what they enter on the next page.

    @feature/general @feature/ticket-types @feature/people @WORKSPACE-UI-0007 @browser:fine @high
    Scenario: WORKSPACE-TC-0075: The forms for people and Templates and the playground ask before their entries are lost, and not after a save.
