"use client";

import { isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import { Button } from "@taskmigo/ui/Button";
import { ColorPicker } from "@taskmigo/ui/ColorPicker";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import type { FieldOf } from "../form-fields.ts";
import type { AppearanceValue } from "../form-values.ts";
import {
  AppearanceBadge,
  AppearanceGlyph,
  appearanceIcons,
  defaultAppearance,
  isAppearanceIcon,
  type AppearanceIcon,
} from "./AppearanceBadge.tsx";

function IconOption({ icon, label }: { icon: AppearanceIcon; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AppearanceGlyph icon={icon} />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Chooses the color and icon of a record, and shows how it will look. */
export function AppearanceField({
  id,
  field,
  title,
  value,
  disabled,
  onChange,
}: {
  id: string;
  field: FieldOf<"appearance">;
  /** The name of the record. */
  title: string;
  value: AppearanceValue;
  disabled: boolean;
  onChange: (value: AppearanceValue) => void;
}) {
  const { color, icon } = value;
  const iconText = (name: AppearanceIcon) => field.icons[name] ?? name;
  const badge = <AppearanceBadge name={title} color={color} icon={icon} />;

  return (
    <div className="space-y-4">
      <div className="min-w-0 space-y-2">
        <Label htmlFor={id + "-color"}>{field.label}</Label>
        <ColorPicker
          id={id + "-color"}
          value={color}
          disabled={disabled}
          preview={badge}
          onChange={(next) => onChange({ ...value, color: next })}
        />
        {!isAppearanceColor(color) && <p className="text-xs text-destructive">{field.invalid}</p>}
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={id + "-icon"}>{field.iconLabel}</Label>
        <Select
          items={appearanceIcons.map((name) => ({ value: name, label: iconText(name) }))}
          value={icon}
          disabled={disabled}
          onValueChange={(next) => {
            if (isAppearanceIcon(next)) {
              onChange({ ...value, icon: next });
            }
          }}
        >
          <FormSelectTrigger id={id + "-icon"}>
            <SelectValue>
              <IconOption icon={icon} label={iconText(icon)} />
            </SelectValue>
          </FormSelectTrigger>
          <SelectContent>
            {appearanceIcons.map((name) => (
              <SelectItem key={name} value={name}>
                <IconOption icon={name} label={iconText(name)} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t pt-4">
        <span className="flex min-w-0 items-center gap-3 text-sm text-muted-foreground">
          {field.preview}
          {badge}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || (color === defaultAppearance.color && icon === defaultAppearance.icon)}
          onClick={() => onChange({ ...defaultAppearance })}
        >
          {field.reset}
        </Button>
      </div>
    </div>
  );
}
