"use client";

import { Button } from "@taskmigo/shadcn/button";
import { Label } from "@taskmigo/shadcn/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@taskmigo/shadcn/popover";
import { Check, ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { HexColorPicker } from "react-colorful";

import { DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "../colors/appearance-color";
import { appearanceColorToHex, changeAppearanceHex } from "../colors/appearance-color-conversion";
import { appearancePresets } from "../colors/color-picker-model";
import { FormButton, FormInput } from "./form-controls";

interface ColorPickerProperties {
  id: string;
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
  preview?: ReactNode;
}

/** Controlled draft color; selection never persists until the owning form submits. */
export function ColorPicker({ id, value, onChange, disabled = false, preview }: ColorPickerProperties) {
  const fieldId = useId();
  const valid = isAppearanceColor(value);
  const color = valid ? value : DEFAULT_APPEARANCE_COLOR;
  const hex = valid ? appearanceColorToHex(value) : undefined;
  const wideGamut = valid && hex === undefined;
  const preset = appearancePresets.find((item) => item.legacyColor === color || item.hex === hex);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <FormButton
            id={id}
            type="button"
            variant="outline"
            className="w-full justify-between"
            disabled={disabled}
            aria-invalid={!valid}
            data-color-value={value}
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="size-5 shrink-0 rounded-sm border" style={{ backgroundColor: color }} />
          <span className="truncate tabular-nums">
            {valid ? (hex?.toUpperCase() ?? "No HEX equivalent") : "Invalid color"}
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 max-w-[calc(100vw-2rem)] max-h-(--available-height) overflow-y-auto"
      >
        <PopoverTitle>Choose color</PopoverTitle>
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Preset colors</p>
          <div
            data-color-palette=""
            className="grid w-full grid-cols-[repeat(auto-fill,2.75rem)] justify-between gap-1 pointer-fine:grid-cols-[repeat(8,1.5rem)]"
          >
            {appearancePresets.map((item) => (
              <Button
                key={item.hex}
                type="button"
                variant="ghost"
                size="icon"
                className="relative size-11 border-0 p-0 pointer-fine:size-6"
                aria-label={item.label}
                title={item.label}
                aria-pressed={valid && preset === item}
                disabled={disabled}
                onClick={() => onChange(changeAppearanceHex(value, item.hex))}
              >
                <span
                  data-color-swatch=""
                  aria-hidden="true"
                  className="size-8 shrink-0 rounded-sm pointer-fine:size-6"
                  style={{ backgroundColor: item.hex }}
                />
                {valid && preset === item && (
                  <Check
                    aria-hidden="true"
                    data-color-selected=""
                    className="absolute size-3.5"
                    style={{ color: item.checkColor }}
                  />
                )}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Custom color</p>
          <div data-color-area="" className="color-picker-area" inert={disabled}>
            <HexColorPicker
              color={hex ?? preset?.hex ?? "#808080"}
              onChange={(next) => {
                if (!disabled) {
                  onChange(changeAppearanceHex(value, next));
                }
              }}
            />
          </div>
          {wideGamut && (
            <p className="text-xs text-muted-foreground">
              This color has no exact HEX equivalent. Choose a new color to replace it.
            </p>
          )}
          <div className="space-y-1">
            <Label htmlFor={fieldId + "-hex"}>HEX</Label>
            <FormInput
              id={fieldId + "-hex"}
              value={valid ? (hex?.toUpperCase() ?? "") : value}
              placeholder="#RRGGBB"
              maxLength={7}
              disabled={disabled}
              aria-invalid={!valid}
              aria-describedby={fieldId + "-hex-help"}
              spellCheck={false}
              onChange={(event) => onChange(changeAppearanceHex(value, event.target.value))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                }
              }}
            />
            <p
              id={fieldId + "-hex-help"}
              className={valid ? "text-xs text-muted-foreground" : "text-xs text-destructive"}
            >
              {valid ? "Enter a six-digit HEX color or choose a color above." : "Enter six HEX digits after #."}
            </p>
          </div>
        </div>
        {preview && (
          <div className="grid grid-cols-2 gap-2 border-t pt-3">
            <div data-color-preview="light" className="space-y-2 rounded-md border bg-background p-2 text-foreground">
              <p className="text-xs">Light mode</p>
              {preview}
            </div>
            <div data-color-preview="dark" className="space-y-2 rounded-md border bg-background p-2 text-foreground">
              <p className="text-xs">Dark mode</p>
              {preview}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
