import { useTranslations } from "next-intl";
import { SdkRequestError } from "./sdk-result.ts";

/**
 * Presents a failed request in the viewer's language; any other error keeps its own message.
 * A caller may pass its own message. The Request ID follows the message, so that the viewer
 * can send it to an administrator, who finds the reason in the ACL log.
 */
export function useErrorText() {
  const t = useTranslations("errors");

  return (error: unknown, message?: string): string | undefined => {
    if (error instanceof SdkRequestError) {
      const text = message ?? ([403, 404].includes(error.status) ? t("forbidden") : t("unavailable"));

      return error.requestId ? t("withRequestId", { message: text, requestId: error.requestId }) : text;
    }

    return message ?? (error instanceof Error ? error.message : undefined);
  };
}
