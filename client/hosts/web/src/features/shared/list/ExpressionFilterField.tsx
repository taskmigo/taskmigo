"use client";

import type { LanguageContext } from "@taskmigo/protocol";
import type { ExpressionFilterSlot } from "@taskmigo/ui/DataTable";
import { ExpressionEditor, ExpressionPreview } from "#/features/shared/language/ExpressionEditor.tsx";
import { LocalTimeFilter } from "./LocalTimeFilter";
import { useExpressionAnalysis } from "#/features/shared/language/use-expression-analysis.ts";

/** The expression mode of a DataTable filter: an analysed editor that reports its source and validity. */
export function expressionFilter(context: LanguageContext, placeholder: string): ExpressionFilterSlot {
  return {
    useEditor({ value, onChange, active }) {
      const editor = useExpressionAnalysis(context, value, active);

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
            <LocalTimeFilter
              fields={editor.fields}
              onInsert={(expression) => {
                const next = value.trim() ? "(" + value + ") && " + expression : expression;
                editor.changeSource(next, next.length);
                onChange(next);
              }}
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
