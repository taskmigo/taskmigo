"use client";

import { Combobox } from "@base-ui/react/combobox";
import { cn } from "cn";
import { Check, ChevronDown, Search } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useUiLabels } from "../../labels/UiLabels";

export interface SearchSelectOption {
  value: string;
  label: string;
}

/** Options that load late come after Base UI scrolled to the choice, so the choice itself does it when it appears. */
function scrollToChoice(indicator: HTMLElement | null) {
  const option = indicator?.closest("[role=option]");
  const list = option?.closest("[role=listbox]");

  if (option && list) {
    const { top, height } = option.getBoundingClientRect();
    list.scrollTop += top - list.getBoundingClientRect().top - (list.clientHeight - height) / 2;
  }
}

/** One choice from a list that is too long for `Select`. The options open below the field with a search box. */
export function SearchSelect<Option extends SearchSelectOption>({
  id,
  value,
  children,
  options,
  matches,
  searchLabel,
  notice,
  disabled = false,
  onOpenChange,
  onValueChange,
}: {
  id?: string;
  value: string | undefined;
  /** What the closed field shows. */
  children: ReactNode;
  options: readonly Option[];
  /** Whether the option fits what was typed, for a search that covers more than the label. */
  matches: (option: Option, search: string) => boolean;
  searchLabel: string;
  /** Stands in for the options while they load or cannot be loaded. */
  notice?: ReactNode;
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
  onValueChange: (value: string) => void;
}) {
  const labels = useUiLabels().multiSelect;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function changeOpen(next: boolean) {
    if (next !== open) {
      setOpen(next);
      if (!next) {
        setSearch("");
      }
      onOpenChange?.(next);
    }
  }

  return (
    <Combobox.Root
      items={options}
      // oxlint-disable-next-line unicorn/no-null -- Base UI reads null as "nothing selected".
      value={options.find((option) => option.value === value) ?? null}
      filter={matches}
      isItemEqualToValue={(option: Option, selected: Option) => option.value === selected.value}
      autoHighlight
      disabled={disabled}
      open={open}
      onOpenChange={changeOpen}
      inputValue={search}
      onInputValueChange={setSearch}
      onValueChange={(option: Option | null) => {
        if (option && option.value !== value) {
          onValueChange(option.value);
        }
      }}
    >
      <Combobox.Trigger
        {...(id !== undefined && { id })}
        // Base UI would choose an option unseen. The search box takes the focus in time to receive the key itself.
        onKeyDown={(event) => {
          if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventBaseUIHandler();
            flushSync(() => changeOpen(true));
            input.current?.focus();
          }
        }}
        className="flex min-h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-1.5 text-left text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 dark:bg-input/30 dark:hover:bg-input/50"
      >
        <span className="min-w-0 break-words">{children}</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner align="start" sideOffset={4} className="isolate z-50">
          <Combobox.Popup
            aria-label={searchLabel}
            className="flex max-h-[min(24rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) flex-col overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <div className="flex items-center gap-2 border-b px-3">
              <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <Combobox.Input
                ref={input}
                // While the options load nothing is highlighted, and Base UI would close the list and drop the search.
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.currentTarget.hasAttribute("aria-activedescendant")) {
                    event.preventBaseUIHandler();
                    event.preventDefault();
                  }
                }}
                aria-label={searchLabel}
                placeholder={searchLabel}
                className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground pointer-coarse:h-11"
              />
            </div>
            {notice ? (
              <div className="p-3 text-sm">{notice}</div>
            ) : (
              <Combobox.Empty className="px-3 py-2 text-sm text-muted-foreground empty:hidden">
                {labels.noMatches}
              </Combobox.Empty>
            )}
            <Combobox.List
              className={cn("min-h-0 overflow-y-auto overscroll-contain p-1 data-empty:p-0", notice && "hidden")}
            >
              {(option: Option) => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  className="flex min-h-9 cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:min-h-11"
                >
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  <Combobox.ItemIndicator {...(!search && { ref: scrollToChoice })}>
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
