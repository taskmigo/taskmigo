"use client";

import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";

/** A text field with its label. */
export function TextField({
  id,
  label,
  required,
  value,
  onChange,
  type = "text",
  readOnly = false,
  disabled = false,
}: {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  onChange?: (value: string) => void;
  type?: string;
  readOnly?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <FormInput
        id={id}
        type={type}
        value={value}
        required={required}
        readOnly={readOnly}
        disabled={disabled}
        className={readOnly ? "bg-muted/50 text-muted-foreground" : undefined}
        autoComplete="off"
        onChange={(event) => onChange?.(event.target.value)}
      />
    </div>
  );
}
