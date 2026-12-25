# General requirements

Requirements: [general.md](../../docs/product/general.md).

## Text

- [x] Client and server count characters by the same Unicode test file. (GENERAL-FR-0001; unit; high)
  - `text.test.ts › uses the Unicode 17.0.0 data`
  - `GraphemeCountTest.shouldAgreeWithUnicodeGraphemeBreakTest`
- [x] Ten emoji fit a limit of ten, and eleven do not. (GENERAL-AC-0001; unit; high)
  - `EavValueValidatorTest.shouldCountUserPerceivedCharactersAgainstStringLengthLimits`

## Language

- [x] A chosen language stays, also after a second choice and with a slow first read. (GENERAL-AC-0003; feature; high)
  - `account-language.browser.test.tsx › a chosen language stays, also when the user chooses again`
  - `account-language.browser.test.tsx › a slow first read of the account does not undo the choice`
- [x] The language of the account applies on another device. (GENERAL-FR-0002; feature; medium)
  - `account-language.browser.test.tsx › the language of the account applies on a device that shows another one`
- [ ] When the account stored a language but the answer was lost, the interface shows the language of the account. (GENERAL-FR-0002; feature; medium)
- [x] Provider, then browser, then English decide when no language is chosen. (GENERAL-AC-0002; unit; medium)
  - `locale.test.ts › falls back to the browser and then English when the provider language is unsupported`
- [x] Every language has every text with its placeholders. (GENERAL-FR-0002; unit; medium)
  - `i18n.catalogs.test.ts › ship every supported language`
  - `i18n.catalogs.test.ts › has no empty text and keeps every placeholder`
- [ ] Titles, names and option values stay as entered in every interface language. (GENERAL-AC-0004; feature; medium)
- [ ] Through the real cookie and server, a chosen language is still there on the next page and after a reload. (GENERAL-AC-0003; e2e; high)
- [ ] A long text in Vietnamese or Japanese does not break the layout of the main screens. (GENERAL-FR-0002; visual; low)

## Theme color

- [x] The account stores each offered color, and refuses others. (GENERAL-FR-0003; unit; medium)
  - `DefaultUserDisplayServiceTest.shouldStoreOfferedPreferences`
  - `DefaultUserDisplayServiceTest.shouldRejectUnsupportedValues`
- [ ] A chosen color stays with a slow first read and after the connection restarts. (GENERAL-AC-0005; feature; medium)
- [ ] The color of the account applies on a device that shows another one. (GENERAL-AC-0005; feature; medium)
- [ ] The chosen color changes the whole page, not only the choice in the menu, and a refused one changes it back. (GENERAL-FR-0003; feature; medium)
- [ ] A color chosen in one tab stays when another tab that is still open restarts its connection. (GENERAL-AC-0005; feature; low)
- [ ] A color that could not be saved is explained in the open menu and not shown as chosen. (GENERAL-FR-0003; feature; medium)
- [ ] A color that is refused after the menu closed is not shown as chosen. (GENERAL-FR-0003; feature; medium)
- [ ] A color that is refused after the menu closed is explained when the menu opens again. (GENERAL-FR-0003; feature; medium)
- [ ] A color that is chosen without a connection is refused at once. (GENERAL-FR-0003; feature; medium)
- [ ] When the account stored a color but the answer was lost, the color of the account shows. (GENERAL-FR-0003; feature; medium)
- [ ] When the answer to a stored color is lost while the first read of the account is still running, the color of the account shows. (GENERAL-FR-0003; feature; low)
- [ ] After a refusal the color of the account shows, also when the browser showed another color before. (GENERAL-FR-0003; feature; medium)
- [ ] When a second color is chosen before the first is refused, and both are refused, the color of the account shows. (GENERAL-FR-0003; feature; low)
- [ ] When two choices overlap, the last one stays, whichever answer comes first. (GENERAL-FR-0003; feature; low)
- [ ] A choice does not flash back while it is being saved. (GENERAL-FR-0003; feature; low)
- [ ] Choosing a color with the keyboard keeps the focus on it, also while a slow answer is awaited. (GENERAL-FR-0003, WORKSPACE-UI-0002; feature; medium)

## Time zone

- [x] Each time shows in the time zone of the account with its offset, and a lone date is the local day, whatever the device says. (GENERAL-FR-0004, GENERAL-AC-0006; feature; high)
  - `time-zone.browser.test.tsx › show in the account's time zone, whatever the device says`
- [x] The offset is the one of that moment, also at a daylight saving change and for offsets that are not whole hours. (GENERAL-FR-0004, GENERAL-AC-0006; unit; high)
  - `time-zone-rules.test.ts › the offset at %s is %i seconds`
  - `time-zone-rules.test.ts › a local time keeps the moment's own offset`
  - `time-zone-rules.test.ts › %i seconds reads %s`
  - `TimeZoneCatalogTest.shouldApplyChangeWhenItsSecondIsReached`
- [x] The rules include the changes of 2026. (GENERAL-AC-0009; unit; high)
  - `TimeZoneCatalogTest.shouldKnowCurrentOffsetWhenRulesChangedIn2026`
- [x] UTC applies until a time zone is chosen. (GENERAL-FR-0004; unit; medium)
  - `DefaultUserTimeZoneServiceTest.shouldApplyUtcWhenNothingIsStored`
- [x] Each place is offered once under its current name, and technical names are neither offered nor accepted. (GENERAL-FR-0004, GENERAL-AC-0008; unit; medium)
  - `TimeZoneCatalogTest.shouldListEveryPlaceOnce`
  - `TimeZoneCatalogTest.shouldFindCurrentNameWhenFormerNameIsGiven`
  - `TimeZoneCatalogTest.shouldFindNothingWhenNameIsTechnical`
  - `DefaultUserTimeZoneServiceTest.shouldRejectUnsupportedTimeZone`
- [x] An old name is stored as the current one. (GENERAL-AC-0008; unit; medium)
  - `DefaultUserTimeZoneServiceTest.shouldStoreCurrentNameWhenTimeZoneIsChosen`
- [x] A chosen time zone is stored for that User alone, without a permission or an audit event. (GENERAL-FR-0004; integration; high)
  - `UserTimeZoneIntegrationTest.shouldKeepOwnTimeZoneWhenUserChoosesOne`
- [x] An unsupported name is refused as a bad request, not as a server error, and the time zone stays. (GENERAL-AC-0008; integration; medium)
  - `UserTimeZoneIntegrationTest.shouldKeepOwnTimeZoneWhenUserChoosesOne`
- [x] Any signed-in User gets the list to choose from, and nobody else does. (GENERAL-FR-0004; integration; medium)
  - `UserTimeZoneIntegrationTest.shouldListTimeZonesWhenUserHasNoPermission`
- [x] No time shows in another time zone while the one of the account loads. (GENERAL-FR-0004; feature; medium)
  - `time-zone.browser.test.tsx › wait for the time zone instead of showing another one`
- [x] When the time zone cannot be read, times show in UTC with a notice, a retry works, and nothing is saved. (GENERAL-FR-0004, WORKSPACE-UI-0009; feature; high)
  - `time-zone.browser.test.tsx › show in UTC with one notice when the time zone cannot be read`
- [x] A stored time zone that is no longer supported stays stored, and times show in UTC. (GENERAL-FR-0004; unit; medium)
  - `DefaultUserTimeZoneServiceTest.shouldApplyUtcWhenStoredTimeZoneIsNoLongerSupported`
- [x] The page says that the stored time zone is no longer supported. (GENERAL-FR-0004, WORKSPACE-UI-0009; feature; medium)
  - `time-zone.browser.test.tsx › show in UTC with a warning when the chosen time zone is no longer supported`
- [x] A stored time zone that was renamed later still applies and is reported under its current name. (GENERAL-FR-0004; unit; medium)
  - `DefaultUserTimeZoneServiceTest.shouldReportCurrentNameWhenStoredTimeZoneWasRenamed`
- [x] Changing the language and then the time zone keeps both on the page, however late the first answer comes. (GENERAL-FR-0002, GENERAL-FR-0004; feature; medium)
  - `time-zone.browser.test.tsx › a language and a time zone chosen right after each other are both kept`
- [x] Of two quick choices of a time zone, the last one stays, however late the first answer comes. (GENERAL-FR-0004; feature; medium)
  - `time-zone.browser.test.tsx › the last of two quick choices wins, however late the first answer comes`
- [x] Choosing the earlier time zone again while another one is being saved brings the earlier one back. (GENERAL-FR-0004; feature; medium)
  - `time-zone.browser.test.tsx › a choice can be taken back while it is being saved`
- [ ] The earlier time zone can also be chosen again after Account was closed and opened while the other one is being saved. (GENERAL-FR-0004, WORKSPACE-UI-0004; feature; low)
- [x] When the account stored a time zone but the answer was lost, it shows as saved. (GENERAL-FR-0004, WORKSPACE-UI-0004; feature; medium)
  - `time-zone.browser.test.tsx › a change whose answer was lost shows as saved when the account has it`
- [ ] A time zone that is chosen without a connection is refused at once. (GENERAL-FR-0004, WORKSPACE-UI-0004; feature; medium)
- [x] A language, a color and a time zone that are saved at the same moment are all stored. (GENERAL-FR-0002, GENERAL-FR-0003, GENERAL-FR-0004; integration; medium)
  - `UserTimeZoneIntegrationTest.shouldStoreEverySettingWhenSavedAtTheSameMoment`
- [x] In Vietnamese and Japanese, only the format of a time changes, not its day, hour or offset. (GENERAL-FR-0004; feature; low)
  - `time-zone.browser.test.tsx › follow the format of the language %s with the same time and offset`

## Every screen

- [ ] Opening and leaving any screen in development logs no console error or warning. (none; feature; medium)
- [ ] The main journey works in the oldest supported browsers with the production build. (none; e2e; medium)
- [ ] The main screens pass the automated accessibility check as whole pages, in both themes. (none; feature; medium)
