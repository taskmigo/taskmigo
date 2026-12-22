// Matches the last segment of a key, so `rpc.session` or `authorization.decision` stay readable evidence.
const sensitiveKey =
  /(?:^|[._-])(?:proxy-)?(?:authorization|(?:set-)?cookies?|credentials?|api[_-]?key|jwt|bearer|code[_-]?verifier|payload|body|content|params|parameters|sql)$|(?:token|secret|password|passwd)$|^(?:code|state)$/i;
const sensitiveValue = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g,
  /\b(password|passwd|secret|token|code|state|session)=([^&\s"']+)/gi,
];

export const redacted = "[redacted]";
const maxStringLength = 2048;

export function sanitizeUrl(value) {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return String(value).split(/[?#]/)[0];
  }
}

export function redactString(value) {
  let text = String(value);
  text = text.replace(sensitiveValue[0], redacted).replace(sensitiveValue[1], redacted);
  text = text.replace(sensitiveValue[2], (_match, key) => `${key}=${redacted}`);
  if (/^https?:\/\//.test(text)) text = sanitizeUrl(text);
  return text.length > maxStringLength ? `${text.slice(0, maxStringLength)}…[truncated]` : text;
}

/** Redacts before export: sensitive keys lose their value, free text loses credential-like fragments. */
export function redact(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 6) return redacted;
  if (typeof value === "string") return redactString(value);
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => redact(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, sensitiveKey.test(key) ? redacted : redact(item, depth + 1)]),
  );
}

/** Scrubs free text only. For data whose keys were already filtered before export. */
export function redactStrings(value) {
  if (typeof value === "string") return redactString(value);
  if (Array.isArray(value)) return value.map(redactStrings);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactStrings(item)]));
}

/** A stable short identifier of an error so repeated failures group together. */
export function errorFingerprint(message) {
  const normalized = redactString(message ?? "")
    .split("\n")[0]
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/\b(?:0x)?[0-9a-f]{8,}\b/gi, "#")
    .replace(/\d+/g, "#")
    .trim()
    .slice(0, 200);
  let hash = 5381;
  for (const character of normalized) hash = ((hash << 5) + hash + character.codePointAt(0)) >>> 0;
  return { fingerprint: hash.toString(16).padStart(8, "0"), message: normalized };
}
