"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, X } from "lucide-react";
import { useRef } from "react";
import { useUiLabels } from "../../labels/UiLabels";

export interface MultiSelectOption {
  value: string;
  label: string;
}

/**
 * A searchable field that holds several distinct options, each shown as a removable chip.
 * It submits one form entry per selected value under `name`.
 */
export function MultiSelect({
  id,
  name,
  options,
  defaultValue = [],
  onValueChange,
  placeholder,
  required = false,
  disabled = false,
}: {
  id?: string;
  name?: string;
  options: readonly MultiSelectOption[];
  defaultValue?: readonly string[];
  onValueChange?: (values: string[]) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const labels = useUiLabels().multiSelect;
  const anchor = useRef<HTMLDivElement>(null);
  const initial = new Set(defaultValue);

  return (
    <Combobox.Root
      multiple
      items={options}
      defaultValue={options.filter((option) => initial.has(option.value))}
      isItemEqualToValue={(option: MultiSelectOption, selected: MultiSelectOption) => option.value === selected.value}
      required={required}
      disabled={disabled}
      onValueChange={(selected: MultiSelectOption[], details) => {
        // Escape closes the options; pressed again it must not drop every selection.
        if (details.reason === "escape-key") {
          details.cancel();

          return;
        }
        onValueChange?.(selected.map(({ value }) => value));
      }}
      {...(name !== undefined && { name })}
    >
      <Combobox.Chips
        ref={anchor}
        className="flex min-h-9 w-full min-w-0 items-center gap-1 rounded-md border border-input bg-transparent py-1 pr-1 pl-1.5 text-sm shadow-xs focus-within:border-transparent focus-within:ring-2 focus-within:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50 pointer-coarse:min-h-11 dark:bg-input/30"
      >
        <Combobox.Value>
          {(selected: MultiSelectOption[]) => (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
              {selected.map((option) => (
                <Combobox.Chip
                  key={option.value}
                  className="flex min-h-6 max-w-full min-w-0 items-center gap-0.5 rounded-sm bg-secondary pl-2 text-xs font-medium text-secondary-foreground outline-none data-highlighted:ring-2 data-highlighted:ring-ring pointer-coarse:min-h-8"
                >
                  <span className="min-w-0 truncate" title={option.label}>
                    {option.label}
                  </span>
                  <Combobox.ChipRemove
                    aria-label={labels.remove(option.label)}
                    className="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground pointer-coarse:size-8"
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </Combobox.ChipRemove>
                </Combobox.Chip>
              ))}
              <Combobox.Input
                {...(id !== undefined && { id })}
                {...(selected.length === 0 && placeholder !== undefined && { placeholder })}
                className="min-h-6 min-w-16 flex-1 bg-transparent px-1.5 outline-none placeholder:text-muted-foreground"
              />
            </div>
          )}
        </Combobox.Value>
        <Combobox.Trigger
          aria-label={labels.open}
          className="flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-9"
        >
          <ChevronDown aria-hidden="true" className="size-4" />
        </Combobox.Trigger>
      </Combobox.Chips>
      <Combobox.Portal>
        <Combobox.Positioner anchor={anchor} align="start" sideOffset={4} className="isolate z-50">
          <Combobox.Popup className="max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10">
            <Combobox.Empty className="px-3 py-2 text-sm text-muted-foreground empty:hidden">
              {labels.noMatches}
            </Combobox.Empty>
            <Combobox.List className="max-h-72 overflow-y-auto overscroll-contain p-1 data-empty:p-0">
              {(option: MultiSelectOption) => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  className="flex min-h-9 cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:min-h-11"
                >
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  <Combobox.ItemIndicator>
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
