"use client";

import { Label } from "@taskmigo/shadcn/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@taskmigo/shadcn/popover";
import { Check, ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { HexColorPicker } from "react-colorful";

import { DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "../../colors/appearance-color";
import { appearanceColorToHex, changeAppearanceHex } from "../../colors/appearance-color-conversion";
import { appearancePresets } from "./color-picker-model";
import { Button } from "../button";
import { useUiLabels } from "../../labels/UiLabels";
import { FormInput } from "../../forms/FormInput";

interface ColorPickerProperties {
  id: string;
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
  preview?: ReactNode;
}

/** Controlled draft color; selection never persists until the owning form submits. */
export function ColorPicker({ id, value, onChange, disabled = false, preview }: ColorPickerProperties) {
  const labels = useUiLabels().colorPicker;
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
          <Button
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
          <span className="truncate tabular-nums">{valid ? (hex?.toUpperCase() ?? labels.noHex) : labels.invalid}</span>
        </span>
        <ChevronDown aria-hidden="true" className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-(--available-height) w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <PopoverTitle>{labels.choose}</PopoverTitle>
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">{labels.presets}</p>
          <div
            data-color-palette=""
            className="grid w-full grid-cols-[repeat(8,1.5rem)] justify-between gap-1 pointer-coarse:grid-cols-[repeat(auto-fill,2.75rem)]"
          >
            {appearancePresets.map((item) => (
              <Button
                key={item.hex}
                type="button"
                variant="ghost"
                size="xs"
                iconOnly
                className="relative border-0 p-0"
                aria-label={labels.presetName(item.label)}
                title={labels.presetName(item.label)}
                aria-pressed={valid && preset === item}
                disabled={disabled}
                onClick={() => onChange(changeAppearanceHex(value, item.hex))}
              >
                <span
                  data-color-swatch=""
                  aria-hidden="true"
                  className="size-full shrink-0 rounded-sm"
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
          <p className="text-xs font-medium text-muted-foreground">{labels.custom}</p>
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
          {wideGamut && <p className="text-xs text-muted-foreground">{labels.wideGamut}</p>}
          <div className="space-y-1">
            <Label htmlFor={fieldId + "-hex"}>{labels.hex}</Label>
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
              {valid ? labels.hexHelp : labels.hexInvalid}
            </p>
          </div>
        </div>
        {preview && (
          <div className="grid grid-cols-2 gap-2 border-t pt-3">
            <div data-color-preview="light" className="space-y-2 rounded-md border bg-background p-2 text-foreground">
              <p className="text-xs">{labels.lightMode}</p>
              {preview}
            </div>
            <div data-color-preview="dark" className="space-y-2 rounded-md border bg-background p-2 text-foreground">
              <p className="text-xs">{labels.darkMode}</p>
              {preview}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
