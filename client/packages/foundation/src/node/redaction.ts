import rules from "./redaction-rules.json" with { type: "json" };

// Masks sensitive data before it is stored or sent. The server's `Redaction` applies the same rule file,
// `redaction-rules.json`, and both run the cases in `testing/redaction/cases.json`.

interface NameRule {
  suffixes: string[];
  exact: string[];
}

interface TextRule {
  pattern: string;
  replacement: string;
}

const maximumDepth = 32;
const lowerCase = (names: string[]) => new Set(names.map((name) => name.toLowerCase()));
const safeHeaders = lowerCase(rules.headers.safe);
const urlHeaders = lowerCase(rules.headers.urls);
const safeCookieAttributes = lowerCase(rules.cookies.safeAttributes);
const safeParameters = lowerCase(rules.parameters.safe);
const keptKinds = new Set(rules.values.keep);
const measuredKinds = new Set(rules.values.length);

function compile(patterns: TextRule[]) {
  return patterns.map(({ pattern, replacement }) => ({ pattern: new RegExp(pattern, "gu"), replacement }));
}

const textRules = compile(rules.text);
const telemetryRules = compile(rules.telemetry.text);

function mask(type: string) {
  return `[masked:${type}]`;
}

/** An error must never let the original through. */
function guarded<T>(redact: () => T) {
  try {
    return redact();
  } catch {
    return mask("error");
  }
}

/** `passwordHash`, `password-hash` and `user.password_hash` all name the same kind of data. */
function normalized(name: string) {
  return name
    .replaceAll(/([a-z0-9])([A-Z])/gu, "$1_$2")
    .replaceAll(/[^A-Za-z0-9]+/gu, "_")
    .toLowerCase();
}

function matches(name: string, { suffixes, exact }: NameRule) {
  return exact.includes(name) || suffixes.some((suffix) => name === suffix || name.endsWith(`_${suffix}`));
}

/** The type of data a header, cookie, parameter or field of this name always holds, or nothing. */
export function sensitiveType(name: string) {
  return rules.names.find((rule) => matches(normalized(name), rule))?.type;
}

function scan(text: string, patterns: typeof textRules) {
  let result = text;
  for (const { pattern, replacement } of patterns) {
    result = result.replaceAll(pattern, replacement);
  }

  return result;
}

/** Masks whatever looks like a credential or an email address inside free text. */
export function redactText(text: string) {
  return guarded(() => scan(text, textRules));
}

/** Text that leaves for telemetry also loses URL queries, which carry OAuth codes and state. */
export function redactTelemetryText(text: string) {
  return guarded(() => scan(scan(text, telemetryRules), textRules));
}

function isTelemetryPayload(name: string) {
  return matches(normalized(name), rules.telemetry.names);
}

function redactMember(name: string | undefined, value: unknown, telemetry: boolean, depth: number): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  const type = name === undefined ? undefined : sensitiveType(name);
  if (type !== undefined) {
    return mask(type);
  }
  if (telemetry && name !== undefined && isTelemetryPayload(name)) {
    return mask("payload");
  }
  if (typeof value === "string") {
    return telemetry ? redactTelemetryText(value) : redactText(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value !== "object" || depth === maximumDepth) {
    return mask("undeclared");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactMember(undefined, item, telemetry, depth + 1));
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, redactMember(key, item, telemetry, depth + 1)]),
  );
}

/** Masks a named value whose name or content is sensitive, at any depth. */
export function redactField(name: string, value: unknown) {
  return guarded(() => redactMember(name, value, false, 0));
}

/** Like {@link redactField}, for telemetry: request bodies, SQL and other payloads are masked as well. */
export function redactTelemetryField(name: string, value: unknown) {
  return guarded(() => redactMember(name, value, true, 0));
}

/** Masks a value by its declared kind. A kind nobody declared is masked completely. */
export function redactValue(kind: string, value: unknown) {
  return guarded(() => {
    if (value === null || value === undefined || keptKinds.has(kind)) {
      return value;
    }

    return measuredKinds.has(kind) ? mask(`${kind}:${[...String(value)].length}`) : mask("undeclared");
  });
}

function redactParameter(parameter: string) {
  if (parameter === "") {
    return parameter;
  }
  const separator = parameter.indexOf("=");
  if (separator === -1) {
    return mask("undeclared");
  }
  const name = parameter.slice(0, separator);
  const value = parameter.slice(separator + 1);

  return `${redactText(name)}=${redactParameterValue(name, value)}`;
}

function redactParameterValue(name: string, value: string) {
  const type = sensitiveType(name);
  if (type !== undefined) {
    return mask(type);
  }
  if (!safeParameters.has(name.toLowerCase())) {
    return mask("undeclared");
  }
  const decoded = decodeURIComponent(value.replaceAll("+", " "));

  return redactText(decoded) === decoded ? value : mask("text");
}

/** Keeps the address and the parameter names, and masks every parameter value that is not declared safe. */
export function redactUrl(url: string) {
  return guarded(() => {
    const address = url.split("#", 1).join("");
    const query = address.indexOf("?");
    if (query === -1) {
      return redactText(address);
    }
    const parameters = address.slice(query + 1).split("&");
    const redacted = parameters.map((parameter) => redactParameter(parameter)).join("&");

    return `${redactText(address.slice(0, query))}?${redacted}`;
  });
}

/** Keeps the cookie name, which says who set it, and never its value. */
function redactCookie(cookie: string) {
  const separator = cookie.indexOf("=");

  return separator === -1 ? mask("cookie") : `${cookie.slice(0, separator)}=${mask("cookie")}`;
}

function redactCookieAttribute(attribute: string) {
  const [name = ""] = attribute.split("=", 1);

  return safeCookieAttributes.has(name.trim().toLowerCase()) ? attribute : ` ${mask("undeclared")}`;
}

/** Keeps declared headers and masks every other value. Cookies keep their names. */
export function redactHeader(name: string, value: string) {
  return guarded(() => {
    const header = name.toLowerCase();
    if (header === "cookie") {
      return value
        .split(";")
        .map((cookie) => redactCookie(cookie))
        .join(";");
    }
    if (header === "set-cookie") {
      return value
        .split(";")
        .map((part, index) => (index === 0 ? redactCookie(part) : redactCookieAttribute(part)))
        .join(";");
    }
    if (urlHeaders.has(header)) {
      return redactUrl(value);
    }

    return safeHeaders.has(header) ? redactText(value) : mask(sensitiveType(header) ?? "undeclared");
  });
}

/** Whether telemetry drops the whole attribute instead of masking it. */
export function isRemovedFromTelemetry(attribute: string) {
  return rules.telemetry.removedAttributes.includes(attribute);
}
