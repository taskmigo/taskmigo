import { QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { useState, type ReactNode } from "react";
import { createAppQueryClient } from "#/internal/runtime/query/query-client.ts";
import { IntlTestProvider } from "./IntlTestProvider.tsx";

/// Renders a feature as the workspace does, against the SDK methods that a test fakes.
export function FeatureTestProvider({ sdk, children }: { sdk: object; children: ReactNode }) {
  const [queryClient] = useState(() => createAppQueryClient());

  return (
    <IntlTestProvider>
      <QueryClientProvider client={queryClient}>
        <SDKProvider sdk={sdk as never}>
          <DialogScope>{children}</DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>
  );
}
