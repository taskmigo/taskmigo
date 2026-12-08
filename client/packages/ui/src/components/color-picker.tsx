"use client";

import { Button } from "@taskmigo/shadcn/button";
import { Label } from "@taskmigo/shadcn/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@taskmigo/shadcn/popover";
import { Check, ChevronDown } from "lucide-react";
import { useId, type CSSProperties, type ReactNode } from "react";

import { DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "../colors/appearance-color";
import {
  appearanceChannels,
  appearanceComponents,
  appearancePresets,
  changeAppearanceChannel,
} from "../colors/color-picker-model";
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
  const components = appearanceComponents(color);
  const preset = appearancePresets.find((item) => item.color === color);
  const channelStyle: CSSProperties & { "--picker-color": string } = { "--picker-color": color };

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
          <span className="truncate">{valid ? (preset?.label ?? "Custom color") : "Invalid color"}</span>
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
            className="grid grid-cols-[repeat(auto-fill,2.75rem)] gap-1 pointer-fine:max-w-55 pointer-fine:grid-cols-[repeat(auto-fill,1.5rem)]"
          >
            {appearancePresets.map((item) => (
              <Button
                key={item.color}
                type="button"
                variant="ghost"
                size="icon"
                className="relative size-11 border-0 p-0 pointer-fine:size-6"
                aria-label={item.label}
                title={item.label}
                aria-pressed={valid && value === item.color}
                disabled={disabled}
                onClick={() => onChange(item.color)}
              >
                <span
                  data-color-swatch=""
                  aria-hidden="true"
                  className="size-8 shrink-0 rounded-sm pointer-fine:size-6"
                  style={{ backgroundColor: item.color }}
                />
                {valid && value === item.color && (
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
          {appearanceChannels.map((channel, index) => (
            <div key={channel.label} className="grid grid-cols-[5rem_1fr] items-center gap-2">
              <Label htmlFor={fieldId + channel.label}>{channel.label}</Label>
              <input
                id={fieldId + channel.label}
                type="range"
                min={channel.min}
                max={channel.max}
                step={channel.step}
                value={components[index]}
                disabled={disabled}
                data-color-channel={channel.label}
                style={channelStyle}
                className="color-picker-range h-11 w-full focus-visible:outline-2 focus-visible:outline-ring lg:h-8 lg:pointer-coarse:h-11"
                onChange={(event) => onChange(changeAppearanceChannel(color, index, event.target.valueAsNumber))}
              />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <Label htmlFor={fieldId}>Color (OKLCH)</Label>
          <FormInput
            id={fieldId}
            value={value}
            maxLength={35}
            disabled={disabled}
            aria-invalid={!valid}
            aria-describedby={fieldId + "-help"}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
              }
            }}
          />
          <p id={fieldId + "-help"} className={valid ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
            {valid ? "Advanced: opaque OKLCH." : "Enter an opaque OKLCH color with valid L, C and H values."}
          </p>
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
