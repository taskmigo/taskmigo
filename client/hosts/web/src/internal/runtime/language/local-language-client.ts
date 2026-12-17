import type { LSPClient } from "@codemirror/lsp-client";
import { languageMessage, type LanguageField } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import {
  type CompletionItem,
  type CompletionParams,
  type PublishDiagnosticsParams,
  type TextEdit,
} from "vscode-languageserver-protocol";
import { offsetAt, positionAt } from "#/internal/runtime/language/positions.ts";

type Diagnostics = {
  source: string;
  entries: { from: number; to: number; message: string; severity: "error" }[] | undefined;
};

const documentId = "taskmigo-query";

export class LocalLanguageClient {
  readonly #sdk: SdkClient["language"];
  readonly #id: { session: string };
  readonly #uri: string;
  readonly #client: LSPClient;
  readonly #onFailure: () => void;
  readonly #lifetime = new AbortController();
  #outgoing = Promise.resolve();
  #queued = 0;
  #closed = false;
  #closing = false;
  #started = false;
  #text: string | undefined;
  #version = 0;
  #schemaRevision: string | undefined;

  constructor(sdk: SdkClient["language"], id: { session: string }, client: LSPClient, onFailure: () => void) {
    this.#sdk = sdk;
    this.#id = id;
    this.#uri = "taskmigo://language/" + id.session;
    this.#client = client;
    this.#onFailure = onFailure;
  }

  static async open(
    sdk: SdkClient["language"],
    onDiagnostics: (diagnostics: Diagnostics) => void,
    onFailure: () => void,
  ) {
    const { LSPClient } = await import("@codemirror/lsp-client");
    // Import first so a failed module load cannot leave an allocated Kernel session.
    // react-doctor-disable-next-line react-doctor/server-sequential-independent-await
    const id = await sdk.openLocalSession();

    const client = new LSPClient({
      timeout: 3000,
      extensions: [{ clientCapabilities: { general: { positionEncodings: ["utf-16"] } } }],
      notificationHandlers: {
        "textDocument/publishDiagnostics": (_client, parameters: PublishDiagnosticsParams) => {
          connection.#publish(parameters, onDiagnostics);

          return true;
        },
        "taskmigo/syntaxUnavailable": (_client, parameters: Pick<PublishDiagnosticsParams, "uri" | "version">) => {
          connection.#publish(parameters, onDiagnostics);

          return true;
        },
      },
    });

    const connection = new LocalLanguageClient(sdk, id, client, onFailure);

    client.connect({
      send: (message) => connection.#send(message),
      subscribe: (listener) => void connection.#receive(listener),
      unsubscribe: () => connection.#lifetime.abort(),
    });

    try {
      await client.initializing;
      connection.#started = true;

      return connection;
    } catch (error) {
      connection.close();

      throw error;
    }
  }

  #send(message: string) {
    if (this.#closed || this.#lifetime.signal.aborted) {
      return;
    }
    if (this.#queued === 16) {
      this.#fail();

      return;
    }

    this.#queued++;

    this.#outgoing = this.#outgoing
      .then(async () => {
        if (!this.#lifetime.signal.aborted) {
          const parsed = languageMessage.parse(JSON.parse(message) as unknown);
          await this.#sdk.sendLocalMessage({ ...this.#id, message: parsed }, { signal: this.#lifetime.signal });
        }
      })
      .catch(() => this.#fail())
      .finally(() => this.#queued--);
  }

  async #receive(listener: (message: string) => void) {
    const { signal } = this.#lifetime;

    try {
      while (!signal.aborted) {
        // Kernel accepts only one pending receive per session; preserve message order.
        // react-doctor-disable-next-line react-doctor/async-await-in-loop
        const message = await this.#sdk.receiveLocalMessage(this.#id, { signal });
        if (message && !signal.aborted) {
          listener(JSON.stringify(message));
        }
      }
    } catch {
      this.#fail();
    }
  }

  #fail() {
    if (this.#closed || this.#lifetime.signal.aborted) {
      return;
    }

    this.close();
    if (this.#started) {
      this.#onFailure();
    }
  }

  #publish(
    report: Pick<PublishDiagnosticsParams, "uri" | "version"> & Partial<Pick<PublishDiagnosticsParams, "diagnostics">>,
    notify: (diagnostics: Diagnostics) => void,
  ) {
    const source = this.#text;
    if (report.uri !== this.#uri || report.version !== this.#version || source === undefined || this.#closed) {
      return;
    }

    const entries = report.diagnostics?.flatMap(({ range, message }) => {
      const from = offsetAt(source, range.start);
      const to = offsetAt(source, range.end);

      return from !== undefined && to !== undefined && from <= to
        ? [{ from, to, message: typeof message === "string" ? message : message.value, severity: "error" as const }]
        : [];
    });

    notify({ source, entries });
  }

  update(source: string, schema?: { revision: string; fields: readonly LanguageField[] }) {
    if (this.#closed || this.#closing) {
      return;
    }
    if (this.#schemaRevision !== schema?.revision) {
      this.#schemaRevision = schema?.revision;
      this.#client.notification("workspace/didChangeConfiguration", { settings: { fields: schema?.fields ?? [] } });
    }
    if (this.#text === source) {
      return;
    }

    const previous = this.#text;
    this.#text = source;
    const textDocument = { uri: this.#uri, version: ++this.#version };
    if (previous === undefined) {
      this.#client.notification("textDocument/didOpen", {
        textDocument: { ...textDocument, languageId: documentId, text: source },
      });
    } else {
      this.#client.notification("textDocument/didChange", { textDocument, contentChanges: [{ text: source }] });
    }
  }

  async complete(source: string, cursor: number, signal: AbortSignal) {
    if (
      this.#closed ||
      this.#closing ||
      this.#text !== source ||
      this.#schemaRevision === undefined ||
      signal.aborted
    ) {
      return [];
    }

    const { version, revision } = { version: this.#version, revision: this.#schemaRevision };
    const parameters: CompletionParams = { textDocument: { uri: this.#uri }, position: positionAt(source, cursor) };
    const cancel = () => this.#client.cancelRequest(parameters);

    signal.addEventListener("abort", cancel, { once: true });
    try {
      const items = await this.#client.request<CompletionParams, CompletionItem[]>(
        "textDocument/completion",
        parameters,
      );

      if (this.#closed || signal.aborted || version !== this.#version || revision !== this.#schemaRevision) {
        return [];
      }

      return items.flatMap(({ label, detail, textEdit }) => {
        if (!textEdit || !("range" in textEdit)) {
          return [];
        }

        const { range, newText }: TextEdit = textEdit;
        const start = offsetAt(source, range.start);
        const end = offsetAt(source, range.end);

        return start !== undefined && end !== undefined && start <= cursor && cursor <= end
          ? [{ label, detail: detail ?? "", insertText: newText, start, end }]
          : [];
      });
    } catch {
      if (!signal.aborted) {
        this.#fail();
      }

      return [];
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }

  async shutdown() {
    if (this.#closed || this.#closing) {
      return;
    }
    this.#closing = true;

    try {
      this.#client.didClose(this.#uri);
      // LSP defines absent parameters for shutdown and exit, but CodeMirror requires the argument.
      // eslint-disable-next-line unicorn/no-useless-undefined
      await this.#client.request("shutdown", undefined);
      // eslint-disable-next-line unicorn/no-useless-undefined
      this.#client.notification("exit", undefined);
      // The LSP client enqueues notifications after its initialization promise.
      await Promise.resolve();
      await this.#outgoing;
    } catch {
      // Dispose through Kernel if a failed session cannot close gracefully.
    } finally {
      this.close();
    }
  }

  close() {
    if (this.#closed) {
      return;
    }
    this.#closed = true;
    this.#client.disconnect();
    void this.#sdk.disposeLocalSession(this.#id).catch(() => {});
  }
}
