"use client";

import { FormSelectTrigger, SearchInput } from "@taskmigo/ui/Form";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { all } from "./directory-view.ts";

export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select items={options} value={value} onValueChange={(next) => onChange(typeof next === "string" ? next : all)}>
      <FormSelectTrigger aria-label={label} className="w-full sm:w-52">
        <SelectValue />
      </FormSelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} className="wrap-anywhere whitespace-normal">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function DirectorySearch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-full sm:max-w-md sm:flex-1">
      <SearchInput
        aria-label={label}
        placeholder={label}
        maxLength={255}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
