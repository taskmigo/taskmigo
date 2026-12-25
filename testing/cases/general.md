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
- [x] A chosen color stays with a slow first read and after the connection restarts. (GENERAL-AC-0005; feature; medium)
  - `account-theme-color.browser.test.tsx › a chosen color stays after the connection restarts`
  - `account-theme-color.browser.test.tsx › a slow first read of the account does not undo the color`
- [x] The color of the account applies on a device that shows another one. (GENERAL-AC-0005; feature; medium)
  - `account-theme-color.browser.test.tsx › the color of the account applies on another device`
- [x] The chosen color changes the whole page, not only the choice in the menu, and a refused one changes it back. (GENERAL-FR-0003; feature; medium)
  - `workspace-shell.browser.test.tsx › the page shows a chosen theme color at once, and the previous one after a refusal`
- [ ] A color chosen in one tab stays when another tab that is still open restarts its connection. (GENERAL-AC-0005; feature; low)
- [x] A color that could not be saved is explained in the open menu and not shown as chosen. (GENERAL-FR-0003; feature; medium)
  - `account-theme-color.browser.test.tsx › a color that could not be saved is explained and not kept`
- [x] A color that is refused after the menu closed is not shown as chosen. (GENERAL-FR-0003; feature; medium)
  - `account-theme-color.browser.test.tsx › a color that is refused after the menu closed is not kept`
- [x] A color that is refused after the menu closed is explained when the menu opens again. (GENERAL-FR-0003; feature; medium)
  - `account-theme-color.browser.test.tsx › a color that is refused after the menu closed is not kept, and explained when the menu opens again`
- [x] A color that is chosen without a connection is refused at once. (GENERAL-FR-0003; feature; medium)
  - `account-theme-color.browser.test.tsx › a color that is chosen without a connection is refused at once`
- [x] When the account stored a color but the answer was lost, the color of the account shows. (GENERAL-FR-0003; feature; medium)
  - `account-theme-color.browser.test.tsx › a color that the account stored stays when the answer is lost`
- [ ] When the answer to a stored color is lost while the first read of the account is still running, the color of the account shows. (GENERAL-FR-0003; feature; low)
- [x] After a refusal the color of the account shows, also when the browser showed another color before. (GENERAL-FR-0003; feature; medium)
  - `account-theme-color.browser.test.tsx › a refused color shows the color of the account, not the one that the browser showed before`
- [ ] When a second color is chosen before the first is refused, and both are refused, the color of the account shows. (GENERAL-FR-0003; feature; low)
- [x] When two choices overlap, the last one stays, whichever answer comes first. (GENERAL-FR-0003; feature; low)
  - `account-theme-color.browser.test.tsx › the last of two choices stays and nothing flashes back while they are saved`
- [x] A choice does not flash back while it is being saved. (GENERAL-FR-0003; feature; low)
  - `account-theme-color.browser.test.tsx › the last of two choices stays and nothing flashes back while they are saved`
- [x] Choosing a color with the keyboard keeps the focus on it, also while a slow answer is awaited. (GENERAL-FR-0003, WORKSPACE-UI-0002; feature; medium)
  - `account-theme-color.browser.test.tsx › choosing a color with the keyboard keeps the focus`

## Every screen

- [ ] Opening and leaving any screen in development logs no console error or warning. (none; feature; medium)
- [ ] The main journey works in the oldest supported browsers with the production build. (none; e2e; medium)
- [ ] The main screens pass the automated accessibility check as whole pages, in both themes. (none; feature; medium)
