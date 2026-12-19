import { getRequestConfig } from "next-intl/server";

import { resolveRequestLocale } from "./preference.ts";

export default getRequestConfig(async () => {
  const locale = await resolveRequestLocale();

  const catalog = (await import(`../../../../messages/${locale}.json`)) as { default: Record<string, unknown> };

  return { locale, messages: catalog.default };
});
