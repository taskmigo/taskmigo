import { useTranslations } from "next-intl";
import { useDialogs } from "@taskmigo/ui/Dialogs";

/** Asks before an unsent text is thrown away. */
export function useConfirmDiscard() {
  const t = useTranslations("tickets.discussions.discard");
  const { confirm } = useDialogs();

  return (title: string) =>
    confirm({ title, description: t("description"), confirmLabel: t("confirm"), cancelLabel: t("keep") });
}
