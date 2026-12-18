"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import type { LanguageContext } from "@taskmigo/protocol";
import { ExpressionEditor, ExpressionPreview } from "#/features/shared/language/ExpressionEditor.tsx";
import { useExpressionAnalysis } from "#/features/shared/language/use-expression-analysis.ts";
import { useState, type FormEvent, type ReactNode } from "react";
import { DraftActions } from "./SearchPopover";

export type FilterMode = "basic" | "expression";

/** Basic / Expression frame. The caller owns the basic fields; the frame owns the expression editor. */
export function ExpressionFilter({
  context,
  mode,
  expression,
  basic,
  placeholder,
  formLabel,
  applying,
  onModeChange,
  onApply,
  onReset,
  onCancel,
}: {
  context: LanguageContext;
  mode: FilterMode;
  /** The currently applied expression, used to seed the editor. */
  expression: string;
  basic: ReactNode;
  placeholder: string;
  formLabel: string;
  applying: boolean;
  onModeChange: (mode: FilterMode) => void;
  onApply: (expression: string) => Promise<void>;
  onReset: () => void;
  onCancel: () => void;
}) {
  const editor = useExpressionAnalysis(context, expression, mode === "expression");
  const [failure, setFailure] = useState(false);
  const valid = mode === "basic" || editor.current?.valid === true;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || applying) {
      return;
    }

    setFailure(false);
    try {
      await onApply(editor.source);
    } catch {
      setFailure(true);
    }
  }

  return (
    <form aria-label={formLabel} className="space-y-3" onSubmit={(event) => void submit(event)}>
      <fieldset disabled={applying} className="min-w-0 space-y-3">
        <Tabs
          value={mode}
          onValueChange={(value) => {
            if (value === "basic" || value === "expression") {
              onModeChange(value);
            }
          }}
        >
          <TabsList appearance="segmented">
            <TabsTrigger className="flex-1" value="basic">
              Basic
            </TabsTrigger>
            <TabsTrigger className="flex-1" value="expression">
              Expression
            </TabsTrigger>
          </TabsList>
          <TabsContent value="basic" className="space-y-2.5 pt-2.5">
            {basic}
          </TabsContent>
          <TabsContent value="expression" className="space-y-2.5 pt-2.5">
            <ExpressionEditor model={editor} onChange={editor.changeSource} placeholder={placeholder} />
            <div className="min-w-0 border-t px-2">
              <ExpressionPreview model={editor} />
            </div>
          </TabsContent>
        </Tabs>
      </fieldset>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>Unable to apply filter</AlertTitle>
          <AlertDescription>
            Search could not be confirmed. Your applied search is unchanged. Try again.
          </AlertDescription>
        </Alert>
      )}
      <DraftActions
        applying={applying}
        valid={valid}
        label="Apply filters"
        cancel={onCancel}
        reset={() => {
          onReset();
          editor.changeSource("", 0);
          setFailure(false);
        }}
      />
    </form>
  );
}
