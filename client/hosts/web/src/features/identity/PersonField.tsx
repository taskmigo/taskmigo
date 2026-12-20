"use client";

import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";

/** A labelled text field shared by the Add person and Edit person forms. */
export function PersonField({
  name,
  label,
  required,
  value,
  onChange,
  type = "text",
  readOnly = false,
  disabled = false,
}: {
  name: string;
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
      <Label htmlFor={"person-" + name}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <FormInput
        id={"person-" + name}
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
