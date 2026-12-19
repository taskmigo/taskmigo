import { useTranslations } from "next-intl";
import { SdkRequestError } from "./sdk-result.ts";

/** Presents a failed request in the viewer's language; any other error keeps its own message. */
export function useErrorText() {
  const t = useTranslations("errors");

  return (error: Error | null | undefined): string | undefined => {
    if (error instanceof SdkRequestError) {
      return error.status === 403 ? t("forbidden") : t("unavailable");
    }

    return error?.message;
  };
}
