"use client";

import type { LanguageContext } from "@taskmigo/protocol";
import type { ExpressionFilterSlot } from "@taskmigo/ui/DataTable";
import { offeredCompletions } from "#/features/shared/list/offered-completions.ts";
import { ExpressionEditor, ExpressionPreview } from "#/features/shared/language/ExpressionEditor.tsx";
import { useExpressionAnalysis } from "#/features/shared/language/use-expression-analysis.ts";

const useNothingHidden = () => () => false;

/** The expression mode of a DataTable filter: an analysed editor that reports its source and validity. */
export function expressionFilter(
  context: LanguageContext,
  placeholder: string,
  /** A hook that tells which fields this screen must not offer. It must stay the same for the table's lifetime. */
  useHidden: () => (field: string) => boolean = useNothingHidden,
): ExpressionFilterSlot {
  return {
    useEditor({ value, onChange, active }) {
      const analysis = useExpressionAnalysis(context, value, active);
      const hidden = useHidden();

      const editor = {
        ...analysis,
        complete: async (...call: Parameters<typeof analysis.complete>) =>
          offeredCompletions(await analysis.complete(...call), analysis.fields, hidden),
      };

      return {
        valid: editor.current?.valid === true,
        reset: () => editor.changeSource("", 0),
        node: (
          <>
            <ExpressionEditor
              model={editor}
              onChange={(source, caret) => {
                editor.changeSource(source, caret);
                onChange(source);
              }}
              placeholder={placeholder}
            />
            <div className="min-w-0 border-t px-2">
              <ExpressionPreview model={editor} />
            </div>
          </>
        ),
      };
    },
  };
}
