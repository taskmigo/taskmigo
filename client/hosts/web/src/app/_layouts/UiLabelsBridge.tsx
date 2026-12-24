"use client";

import { UiLabelsProvider, type UiLabels } from "@taskmigo/ui/Labels";
import { useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";

type UiTranslator = ReturnType<typeof useTranslations<"ui">>;

/** Preset color names are stored in English ("Light gray"); the messages key them in camel case. */
function presetKey(name: string) {
  return name.toLowerCase().replaceAll(/\s+(\w)/g, (_match, letter: string) => letter.toUpperCase());
}

function createLabels(t: UiTranslator): UiLabels {
  return {
    close: t("close"),
    copy: { copying: t("copy.copying"), copied: t("copy.copied"), failed: t("copy.failed") },
    pagination: {
      label: t("pagination.label"),
      previous: t("pagination.previous"),
      next: t("pagination.next"),
      previousPage: t("pagination.previousPage"),
      nextPage: t("pagination.nextPage"),
      rowsPerPage: t("pagination.rowsPerPage"),
    },
    dataTable: {
      noResults: t("dataTable.noResults"),
      unableToLoad: (subject) => t("dataTable.unableToLoad", { subject: subject ?? t("dataTable.resource") }),
      tryAgain: t("dataTable.tryAgain"),
      loading: (subject) => (subject ? t("dataTable.loadingSubject", { subject }) : t("dataTable.loading")),
      showing: (first, last, total, subject) =>
        subject
          ? t("dataTable.showingSubject", { first, last, total, subject })
          : t("dataTable.showing", { first, last, total }),
      filter: t("dataTable.filter"),
      sort: t("dataTable.sort"),
      columns: t("dataTable.columns"),
      filterSubject: (subject) => t("dataTable.filterSubject", { subject }),
      sortSubject: (subject) => t("dataTable.sortSubject", { subject }),
      filterForm: (subject) => t("dataTable.filterForm", { subject }),
      sortForm: (subject) => t("dataTable.sortForm", { subject }),
      listControls: (subject) => t("dataTable.listControls", { subject }),
      closeFilter: t("dataTable.closeFilter"),
      closeSort: t("dataTable.closeSort"),
      closeColumns: t("dataTable.closeColumns"),
      reset: t("dataTable.reset"),
      cancel: t("dataTable.cancel"),
      apply: t("dataTable.apply"),
      applying: t("dataTable.applying"),
      applyFilters: t("dataTable.applyFilters"),
      applySorting: t("dataTable.applySorting"),
      visibleColumns: t("dataTable.visibleColumns"),
      alwaysVisible: (column) => t("dataTable.alwaysVisible", { column }),
      visibleCount: (visible, total) => t("dataTable.visibleCount", { visible, total }),
      contains: t("dataTable.contains"),
      basic: t("dataTable.basic"),
      expression: t("dataTable.expression"),
      filterFailedTitle: t("dataTable.filterFailedTitle"),
      filterFailedDescription: t("dataTable.filterFailedDescription"),
      sortUnavailableTitle: t("dataTable.sortUnavailableTitle"),
      retryAnalysis: t("dataTable.retryAnalysis"),
      loadingSortFields: t("dataTable.loadingSortFields"),
      advancedSorting: t("dataTable.advancedSorting"),
      sortHint: t("dataTable.sortHint"),
      defaultOrder: t("dataTable.defaultOrder"),
      sortField: (number) => t("dataTable.sortField", { number }),
      selectField: t("dataTable.selectField"),
      sortDirection: (number, descending) =>
        t(descending ? "dataTable.sortDirectionDescending" : "dataTable.sortDirectionAscending", { number }),
      sortDirectionTitle: (descending) =>
        t(descending ? "dataTable.directionTitleDescending" : "dataTable.directionTitleAscending"),
      removeSort: (number) => t("dataTable.removeSort", { number }),
      priority: (number) => t("dataTable.priority", { number }),
      moveUp: (number) => t("dataTable.moveUp", { number }),
      moveDown: (number) => t("dataTable.moveDown", { number }),
      fieldUnavailable: (field) => t("dataTable.fieldUnavailable", { field }),
      chooseSortable: t("dataTable.chooseSortable"),
      addSort: t("dataTable.addSort"),
      sortFailedTitle: t("dataTable.sortFailedTitle"),
      sortFailedDescription: t("dataTable.sortFailedDescription"),
    },
    markdown: {
      placeholder: t("markdown.placeholder"),
      markdownPlaceholder: t("markdown.markdownPlaceholder"),
      editorMode: t("markdown.editorMode"),
      visual: t("markdown.visual"),
      markdown: t("markdown.markdown"),
      tableColumns: (count) => t("markdown.tableColumns", { count }),
      tableRows: (count) => t("markdown.tableRows", { count }),
      characters: (count) => t("markdown.characters", { count }),
      cannotConvert: t("markdown.cannotConvert"),
      selectionCommands: t("markdown.selectionCommands"),
      selectionFormatting: t("markdown.selectionFormatting"),
      blockCommands: t("markdown.blockCommands"),
      commandsTitle: t("markdown.commandsTitle"),
      searchCommands: t("markdown.searchCommands"),
      searchPlaceholder: t("markdown.searchPlaceholder"),
      noMatchingCommands: t("markdown.noMatchingCommands"),
      noAvailableCommands: t("markdown.noAvailableCommands"),
      taskCompleted: t("markdown.taskCompleted"),
      taskNotCompleted: t("markdown.taskNotCompleted"),
      copyCode: t("markdown.copyCode"),
      command: (id, fallback) => {
        const key = `markdown.commands.${id}` as never;

        return t.has(key) ? t(key) : fallback;
      },
    },
    colorPicker: {
      noHex: t("colorPicker.noHex"),
      invalid: t("colorPicker.invalid"),
      choose: t("colorPicker.choose"),
      presets: t("colorPicker.presets"),
      custom: t("colorPicker.custom"),
      wideGamut: t("colorPicker.wideGamut"),
      hex: t("colorPicker.hex"),
      hexHelp: t("colorPicker.hexHelp"),
      hexInvalid: t("colorPicker.hexInvalid"),
      lightMode: t("colorPicker.lightMode"),
      darkMode: t("colorPicker.darkMode"),
      presetName: (fallback) => {
        const key = `colorPicker.presetNames.${presetKey(fallback)}` as never;

        return t.has(key) ? t(key) : fallback;
      },
    },
    multiSelect: {
      open: t("multiSelect.open"),
      noMatches: t("multiSelect.noMatches"),
      remove: (option) => t("multiSelect.remove", { option }),
    },
    codeEditor: { loading: t("codeEditor.loading") },
    credentials: {
      username: t("credentials.username"),
      usernamePlaceholder: t("credentials.usernamePlaceholder"),
      password: t("credentials.password"),
      passwordPlaceholder: t("credentials.passwordPlaceholder"),
      signIn: t("credentials.signIn"),
      failed: t("credentials.failed"),
    },
  };
}

/** Gives the shared components the viewer's language. */
export function UiLabelsBridge({ children }: { children: ReactNode }) {
  const t = useTranslations("ui");
  const labels = useMemo(() => createLabels(t), [t]);

  return <UiLabelsProvider labels={labels}>{children}</UiLabelsProvider>;
}
