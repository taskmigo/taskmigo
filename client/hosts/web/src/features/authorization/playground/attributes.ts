import type {
  EnumOption,
  LocalizedLabels,
  PlaygroundAttribute,
  RegisteredField,
  TemplateVersion,
} from "@taskmigo/protocol";

/** One completion of an editor. The caret goes to the end of the inserted text unless `caret` says otherwise. */
export interface Suggestion {
  label: string;
  detail: string;
  insertText: string;
  start: number;
  end: number;
  section?: string;
  caret?: number;
}

/** A Ticket Template version by the name an input uses for it, such as `incident@3`. */
export interface NamedTemplate {
  name: string;
  fields: TemplateVersion["fields"];
}

export interface AttributeCatalog {
  /** The label of a custom Field and the type of the attribute. */
  describe(attribute: PlaygroundAttribute): string;
  /** The values an attribute can have when they are a fixed set, else none. */
  values(attribute: PlaygroundAttribute): { value: string; label: string }[];
  /** Whether the attribute holds a list of options. Unknown without a Template. */
  multiple(attribute: PlaygroundAttribute): boolean | undefined;
  /** Whether a Ticket of the chosen Template can have the attribute; always true without a Template. */
  available(attribute: PlaygroundAttribute): boolean;
  /** Whether the attribute is a Field of the chosen Template. */
  templated(attribute: PlaygroundAttribute): boolean;
}

/** Combines what the server says about attributes with the registered Ticket Fields and a chosen Template version. */
export function attributeCatalog({
  fields,
  template,
  text,
  typeName,
  requiredName,
}: {
  fields: readonly RegisteredField[];
  template?: NamedTemplate | undefined;
  /** Resolves a label in the viewer's language. */
  text: (labels: LocalizedLabels) => string;
  typeName: (type: PlaygroundAttribute["valueType"]) => string;
  requiredName: string;
}): AttributeCatalog {
  const registered = new Map(fields.map((field) => [field.key, field]));
  const chosen = new Map(template?.fields.map((field) => [field.key, field]));

  const named = (options: readonly EnumOption[]) =>
    options.map(({ key, labels }) => ({ value: key, label: text(labels) }));

  return {
    describe({ path, valueType }) {
      const field = chosen.get(path) ?? registered.get(path);

      return [field && text(field.labels), typeName(valueType), chosen.get(path)?.required && requiredName]
        .filter(Boolean)
        .join(" · ");
    },
    values({ path, values }) {
      return values.length > 0
        ? values.map((value) => ({ value, label: "" }))
        : named(chosen.get(path)?.constraints?.options ?? registered.get(path)?.publishedOptions ?? []);
    },
    multiple({ path }) {
      const field = chosen.get(path);

      return field && field.constraints?.multiple === true;
    },
    available({ path }) {
      return !template || !registered.has(path) || chosen.has(path);
    },
    templated({ path }) {
      return chosen.has(path);
    },
  };
}

/** What an identifier attribute points to, so that people can pick it by name. */
export function referencedKind({ path, valueType }: PlaygroundAttribute): "user" | "ticketType" | undefined {
  if (valueType !== "UUID") {
    return undefined;
  }

  if (path.endsWith("By")) {
    return "user";
  }

  return path === "ticketTypeId" ? "ticketType" : undefined;
}
