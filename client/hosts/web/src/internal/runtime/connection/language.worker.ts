declare const process: { env: { NODE_ENV: string } };
import {
  BrowserMessageReader,
  BrowserMessageWriter,
  createConnection,
  DiagnosticSeverity,
  PositionEncodingKind,
  TextDocumentSyncKind,
} from "vscode-languageserver/browser";
import { checkSyntax } from "@taskmigo/language";
import type { LanguageField } from "@taskmigo/protocol";
import { createTrace, type RpcTrace, notification, isLanguageControl } from "@taskmigo/protocol/worker";
import { completeExpression } from "#/internal/runtime/language/complete-expression.ts";
import { offsetAt, positionAt } from "#/internal/runtime/language/positions.ts";

const scope = globalThis as unknown as {
  addEventListener(type: "message", callback: (event: MessageEvent<unknown>) => void): void;
};

const sessions = new Map<string, () => void>();

function open(port: MessagePort, uri: string, done: () => void, trace: RpcTrace) {
  if (process.env.NODE_ENV !== "production") {
    trace?.("open");
  }
  if (process.env.NODE_ENV !== "production" && trace) {
    port.addEventListener("message", ({ data }: MessageEvent<{ method?: string; id?: number }>) =>
      trace("receive", data?.method, data?.id),
    );
  }
  const writer = new BrowserMessageWriter(port);
  if (process.env.NODE_ENV !== "production" && trace) {
    const write = writer.write.bind(writer);

    writer.write = (message) => {
      const { method, id } = message as { method?: string; id?: number };
      trace(method ? "send" : "send.response", method, id, "error" in message ? "failure" : "ok");

      return write(message);
    };
  }
  const connection = createConnection(new BrowserMessageReader(port), writer);
  let document: { text: string; version: number; valid: boolean } | undefined;
  let fields: readonly LanguageField[] = [];

  function dispose() {
    if (process.env.NODE_ENV !== "production") {
      trace?.("close");
    }
    connection.dispose();
    port.close();
    done();
  }

  function update(text: string, version: number) {
    const diagnostics = checkSyntax(text);

    document = { text, version, valid: diagnostics?.length === 0 };
    if (!diagnostics) {
      void connection.sendNotification("taskmigo/syntaxUnavailable", { uri, version });

      return;
    }

    void connection.sendDiagnostics({
      uri,
      version,
      diagnostics: diagnostics.map(({ from, to, message }) => ({
        message,
        severity: DiagnosticSeverity.Error,
        range: { start: positionAt(text, from), end: positionAt(text, to) },
      })),
    });
  }

  // Acknowledge dispatch, not arrival at the port. The Kernel bounds the backlog until a handler starts.
  const consumed = () => {
    if (process.env.NODE_ENV !== "production") {
      trace?.("start");
    }
    port.postMessage(notification("language.consumed"));
  };

  connection.onInitialize(() => {
    consumed();

    return {
      capabilities: {
        positionEncoding: PositionEncodingKind.UTF16,
        textDocumentSync: { openClose: true, change: TextDocumentSyncKind.Full },
        completionProvider: { triggerCharacters: [".", "=", "!", "<", ">"] },
      },
    };
  });

  connection.onInitialized(consumed);

  connection.onDidOpenTextDocument(({ textDocument }) => {
    consumed();
    if (!document && textDocument.uri === uri) {
      update(textDocument.text, textDocument.version);
    }
  });

  connection.onDidChangeTextDocument(({ textDocument, contentChanges }) => {
    consumed();
    const [change] = contentChanges;
    if (
      document &&
      textDocument.uri === uri &&
      textDocument.version > document.version &&
      change &&
      contentChanges.length === 1 &&
      !("range" in change)
    ) {
      update(change.text, textDocument.version);
    }
  });

  connection.onDidCloseTextDocument(({ textDocument }) => {
    consumed();
    if (textDocument.uri === uri) {
      document = undefined;
      fields = [];
    }
  });

  connection.onDidChangeConfiguration(({ settings }: { settings: { fields?: readonly LanguageField[] } }) => {
    consumed();
    fields = settings.fields ?? [];
  });

  connection.onCompletion(({ textDocument, position }, token) => {
    consumed();
    if (textDocument.uri !== uri || !document || token.isCancellationRequested) {
      return [];
    }

    const cursor = offsetAt(document.text, position);

    return cursor === undefined ? [] : completeExpression(document.text, cursor, fields, document.valid);
  });

  connection.onShutdown(() => {
    consumed();
    document = undefined;
    fields = [];
  });

  connection.onExit(() => {
    consumed();
    dispose();
  });

  connection.listen();
  // JSON-RPC handles these control notifications internally, outside the registered language handlers.

  port.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    if (
      data &&
      typeof data === "object" &&
      "method" in data &&
      (data.method === "$/cancelRequest" || data.method === "$/setTrace")
    ) {
      consumed();
    }
  });

  port.start();
  if (process.env.NODE_ENV !== "production") {
    trace?.("ready");
  }
  port.postMessage(notification("language.ready"));

  return dispose;
}

scope.addEventListener("message", ({ data, ports }) => {
  if (isLanguageControl(data)) {
    const {
      method,
      params: { id },
    } = data;

    if (method === "language.dispose" && ports.length === 0) {
      sessions.get(id)?.();

      return;
    }
    const [port] = ports;
    if (method === "language.open" && port && ports.length === 1 && !sessions.has(id) && sessions.size < 16) {
      sessions.set(
        id,
        open(
          port,
          "taskmigo://language/" + id,
          () => sessions.delete(id),
          process.env.NODE_ENV === "production"
            ? undefined
            : createTrace(data.params.debug, "Language", data.params.connection ?? 0, id),
        ),
      );

      return;
    }
  }
  for (const port of ports) {
    port.close();
  }
});
