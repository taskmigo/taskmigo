export function safeMarkdownUrl(url: string) {
  const candidate = url.trim();
  if (!candidate || candidate.includes("\\") || candidate.startsWith("//") || /[\t\r\n]/.test(candidate)) {
    return "";
  }
  const colon = candidate.indexOf(":");
  const boundary = candidate.search(/[/?#]/);
  if (colon === -1 || (boundary !== -1 && boundary < colon)) {
    return candidate;
  }

  return ["http", "https", "mailto"].includes(candidate.slice(0, colon).toLowerCase()) ? candidate : "";
}
