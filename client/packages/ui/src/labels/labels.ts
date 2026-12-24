/// Text that the shared components show themselves. Applications supply translations through
/// `UiLabelsProvider`; the English defaults keep every component usable on its own.
export interface UiLabels {
  close: string;
  /// What a copy button is doing or has done.
  copy: { copying: string; copied: string; failed: string };
  pagination: {
    label: string;
    previous: string;
    next: string;
    previousPage: string;
    nextPage: string;
    rowsPerPage: string;
  };
  dataTable: {
    noResults: string;
    unableToLoad: (subject: string | undefined) => string;
    tryAgain: string;
    loading: (subject: string | undefined) => string;
    showing: (first: number, last: number, total: number, subject: string | undefined) => string;
    filter: string;
    sort: string;
    columns: string;
    filterSubject: (subject: string) => string;
    sortSubject: (subject: string) => string;
    filterForm: (subject: string) => string;
    sortForm: (subject: string) => string;
    listControls: (subject: string) => string;
    closeFilter: string;
    closeSort: string;
    closeColumns: string;
    reset: string;
    cancel: string;
    apply: string;
    applying: string;
    applyFilters: string;
    applySorting: string;
    visibleColumns: string;
    alwaysVisible: (column: string) => string;
    visibleCount: (visible: number, total: number) => string;
    contains: string;
    basic: string;
    expression: string;
    filterFailedTitle: string;
    filterFailedDescription: string;
    sortUnavailableTitle: string;
    retryAnalysis: string;
    loadingSortFields: string;
    advancedSorting: string;
    sortHint: string;
    defaultOrder: string;
    sortField: (number: number) => string;
    selectField: string;
    sortDirection: (number: number, descending: boolean) => string;
    sortDirectionTitle: (descending: boolean) => string;
    removeSort: (number: number) => string;
    priority: (number: number) => string;
    moveUp: (number: number) => string;
    moveDown: (number: number) => string;
    fieldUnavailable: (field: string) => string;
    chooseSortable: string;
    addSort: string;
    sortFailedTitle: string;
    sortFailedDescription: string;
  };
  markdown: {
    placeholder: string;
    markdownPlaceholder: string;
    editorMode: string;
    visual: string;
    markdown: string;
    tableColumns: (count: number) => string;
    tableRows: (count: number) => string;
    characters: (count: number) => string;
    cannotConvert: string;
    selectionCommands: string;
    selectionFormatting: string;
    blockCommands: string;
    commandsTitle: string;
    searchCommands: string;
    searchPlaceholder: string;
    noMatchingCommands: string;
    noAvailableCommands: string;
    /// The accessible names of a read-only task list checkbox.
    taskCompleted: string;
    taskNotCompleted: string;
    copyCode: string;
    /// The name of a command; `fallback` is its English name.
    command: (id: string, fallback: string) => string;
  };
  colorPicker: {
    noHex: string;
    invalid: string;
    choose: string;
    presets: string;
    custom: string;
    wideGamut: string;
    hex: string;
    hexHelp: string;
    hexInvalid: string;
    lightMode: string;
    darkMode: string;
    /// The name of a preset color; `fallback` is its English name.
    presetName: (fallback: string) => string;
  };
  multiSelect: {
    open: string;
    noMatches: string;
    remove: (option: string) => string;
  };
  codeEditor: { loading: string };
  credentials: {
    username: string;
    usernamePlaceholder: string;
    password: string;
    passwordPlaceholder: string;
    signIn: string;
    failed: string;
  };
}

export const englishLabels: UiLabels = {
  close: "Close",
  copy: { copying: "Copying…", copied: "Copied", failed: "Copy failed" },
  pagination: {
    label: "pagination",
    previous: "Previous",
    next: "Next",
    previousPage: "Go to previous page",
    nextPage: "Go to next page",
    rowsPerPage: "Rows per page",
  },
  dataTable: {
    noResults: "No results.",
    unableToLoad: (subject) => "Unable to load " + (subject ?? "resource"),
    tryAgain: "Try again",
    loading: (subject) => (subject ? "Loading " + subject + "…" : "Loading…"),
    showing: (first, last, total, subject) => `Showing ${first}–${last} of ${total}${subject ? " " + subject : ""}`,
    filter: "Filter",
    sort: "Sort",
    columns: "Columns",
    filterSubject: (subject) => "Filter " + subject,
    sortSubject: (subject) => "Sort " + subject,
    filterForm: (subject) => subject + " filters",
    sortForm: (subject) => subject + " sorting",
    listControls: (subject) => subject + " list controls",
    closeFilter: "Close filter",
    closeSort: "Close sort",
    closeColumns: "Close columns",
    reset: "Reset",
    cancel: "Cancel",
    apply: "Apply",
    applying: "Applying…",
    applyFilters: "Apply filters",
    applySorting: "Apply sorting",
    visibleColumns: "Visible columns",
    alwaysVisible: (column) => column + " (always visible)",
    visibleCount: (visible, total) => `${visible} of ${total} visible`,
    contains: "Contains…",
    basic: "Basic",
    expression: "Expression",
    filterFailedTitle: "Unable to apply filter",
    filterFailedDescription: "Search could not be confirmed. Your applied search is unchanged. Try again.",
    sortUnavailableTitle: "Sort fields unavailable",
    retryAnalysis: "Retry analysis",
    loadingSortFields: "Loading sort fields…",
    advancedSorting: "Advanced sorting",
    sortHint: "Sort by field in order of priority.",
    defaultOrder: "Default order.",
    sortField: (number) => "Sort field " + number,
    selectField: "Select field",
    sortDirection: (number, descending) =>
      "Sort direction " + number + ": " + (descending ? "Descending" : "Ascending"),
    sortDirectionTitle: (descending) =>
      descending ? "Descending — switch to ascending" : "Ascending — switch to descending",
    removeSort: (number) => "Remove sort " + number,
    priority: (number) => "Priority " + number,
    moveUp: (number) => "Move sort " + number + " up",
    moveDown: (number) => "Move sort " + number + " down",
    fieldUnavailable: (field) => "Selected sort field is unavailable: " + field,
    chooseSortable: "Choose a sortable field.",
    addSort: "Add sort",
    sortFailedTitle: "Unable to apply sorting",
    sortFailedDescription: "Your applied sorting is unchanged. Try again.",
  },
  markdown: {
    placeholder: "Write something, or type / for commands...",
    markdownPlaceholder: "Write in Markdown...",
    editorMode: "Editor mode",
    visual: "Visual",
    markdown: "Markdown",
    tableColumns: (count) => count + (count === 1 ? " column" : " columns"),
    tableRows: (count) => count + (count === 1 ? " row" : " rows"),
    characters: (count) => count + " characters",
    cannotConvert: "This Markdown cannot be converted without changing its source. Continue in Markdown mode.",
    selectionCommands: "Markdown selection commands",
    selectionFormatting: "Selection formatting",
    blockCommands: "Block commands",
    commandsTitle: "Markdown commands",
    searchCommands: "Search Markdown commands",
    searchPlaceholder: "Search commands",
    noMatchingCommands: "No matching commands.",
    noAvailableCommands: "Place the cursor in a block to see available commands.",
    taskCompleted: "Completed",
    taskNotCompleted: "Not completed",
    copyCode: "Copy code",
    command: (_id, fallback) => fallback,
  },
  colorPicker: {
    noHex: "No HEX equivalent",
    invalid: "Invalid color",
    choose: "Choose color",
    presets: "Preset colors",
    custom: "Custom color",
    wideGamut: "This color has no exact HEX equivalent. Choose a new color to replace it.",
    hex: "HEX",
    hexHelp: "Enter a six-digit HEX color or choose a color above.",
    hexInvalid: "Enter six HEX digits after #.",
    lightMode: "Light mode",
    darkMode: "Dark mode",
    presetName: (fallback) => fallback,
  },
  multiSelect: {
    open: "Show options",
    noMatches: "No matching options.",
    remove: (option) => "Remove " + option,
  },
  codeEditor: { loading: "Loading editor…" },
  credentials: {
    username: "Username",
    usernamePlaceholder: "Your username",
    password: "Password",
    passwordPlaceholder: "Your password",
    signIn: "Sign in",
    failed: "Unable to sign in. Check your username and password and try again.",
  },
};
