import type { EmailServer, EmailServerInput, EmailTest, EmailTransport } from "@taskmigo/protocol";

/** What the mail server form holds. Inputs hold text, so the port is text until it is saved. */
export type EmailValues = {
  host: string;
  port: string;
  transport: EmailTransport;
  username: string;
  password: string;
  senderName: string;
  senderEmail: string;
  replyToEmail: string;
};

export const defaultPorts = { STARTTLS: "587", TLS: "465" } as const satisfies Record<EmailTransport, string>;

export function valuesOf(server: EmailServer): EmailValues {
  return {
    host: server.host ?? "",
    port: server.port ? String(server.port) : defaultPorts.STARTTLS,
    transport: server.transport ?? "STARTTLS",
    username: server.username ?? "",
    password: "",
    senderName: server.senderName ?? "",
    senderEmail: server.senderEmail ?? "",
    replyToEmail: server.replyToEmail ?? "",
  };
}

/** The port that a new transport suggests, unless the port was typed by hand. */
export function portAfterTransport(port: string, edited: boolean, next: EmailTransport): string {
  const suggested: readonly string[] = Object.values(defaultPorts);

  return !edited && suggested.includes(port) ? defaultPorts[next] : port;
}

/** Whether the stored password does not belong to what the form now holds, so that it must be entered again. */
export function changesPasswordOwner(server: EmailServer, values: EmailValues): boolean {
  return (
    server.passwordSet &&
    (values.host.trim() !== (server.host ?? "") ||
      values.port.trim() !== String(server.port ?? "") ||
      values.transport !== server.transport ||
      values.username !== (server.username ?? ""))
  );
}

export function needsPassword(server: EmailServer, values: EmailValues): boolean {
  return values.username !== "" && (!server.passwordSet || changesPasswordOwner(server, values));
}

export function isPort(text: string): boolean {
  const value = Number(text);

  return /^\d+$/.test(text.trim()) && value >= 1 && value <= 65_535;
}

export type EmailProblem =
  | "host"
  | "port"
  | "username"
  | "password"
  | "noActiveKey"
  | "senderName"
  | "senderEmail"
  | "address";

/** What the screen knows beyond the values of the form. */
type FormContext = { replacing: boolean; activeKey: boolean };

const separators = [" ", ",", ";", "<", ">"] as const;

/** Whether the text can be one address. The server decides; this only names the field that is wrong. */
export function isAddress(text: string): boolean {
  const address = text.trim();
  const [local, domain, ...rest] = address.split("@");

  return !!local && !!domain && rest.length === 0 && !separators.some((separator) => address.includes(separator));
}

function hostProblem(host: string): EmailProblem | undefined {
  return host.trim() && !host.trim().includes(" ") ? undefined : "host";
}

function passwordProblem(server: EmailServer, values: EmailValues, context: FormContext): EmailProblem | undefined {
  const needed = needsPassword(server, values) || (context.replacing && values.username !== "");

  if (!needed || values.password !== "") {
    return undefined;
  }

  return context.activeKey ? "password" : "noActiveKey";
}

function senderProblem(address: string): EmailProblem | undefined {
  if (!address.trim()) {
    return "senderEmail";
  }

  return isAddress(address) ? undefined : "address";
}

/** Every value that keeps the form from being saved, by field and in the order of the fields. */
export function problemsOf(server: EmailServer, values: EmailValues, context: FormContext) {
  const found: [keyof EmailValues, EmailProblem | undefined][] = [
    ["host", hostProblem(values.host)],
    ["port", isPort(values.port) ? undefined : "port"],
    ["username", values.password !== "" && values.username === "" ? "username" : undefined],
    ["password", passwordProblem(server, values, context)],
    ["senderName", values.senderName.trim() ? undefined : "senderName"],
    ["senderEmail", senderProblem(values.senderEmail)],
    ["replyToEmail", values.replyToEmail.trim() && !isAddress(values.replyToEmail) ? "address" : undefined],
  ];

  return new Map(found.flatMap(([field, problem]) => (problem ? [[field, problem] as const] : [])));
}

export function inputOf(version: number, values: EmailValues): EmailServerInput {
  return {
    version,
    host: values.host.trim(),
    port: Number(values.port),
    transport: values.transport,
    senderName: values.senderName,
    senderEmail: values.senderEmail.trim(),
    ...(values.replyToEmail.trim() && { replyToEmail: values.replyToEmail.trim() }),
    ...(values.username && { username: values.username }),
    ...(values.password && { password: values.password }),
  };
}

const waiting: ReadonlySet<EmailTest["state"]> = new Set(["QUEUED", "SENDING"]);

/** How often the page reads the last test again: often while it moves, slowly while it waits, never when it ended. */
export function refreshInterval(test: EmailTest | null | undefined): number | false {
  if (!test) {
    return false;
  }

  if (waiting.has(test.state)) {
    return 2000;
  }

  return test.state === "RETRYING" ? 30_000 : false;
}

/** Whether a test waits longer than it should, which points to the Worker or RabbitMQ. */
export function isStalled(test: EmailTest, now: number): boolean {
  if (test.state === "QUEUED") {
    return now - Date.parse(test.requestedAt) >= 30_000;
  }

  return test.state === "RETRYING" && !!test.nextAttemptAt && now > Date.parse(test.nextAttemptAt);
}

export const reasonKeys = [
  "connection_failed",
  "temporary_server_error",
  "tls_unavailable",
  "certificate_invalid",
  "authentication_failed",
  "sender_refused",
  "recipient_refused",
  "server_refused",
  "message_rejected",
  "secret_unreadable",
  "invalid_recipient",
  "processing_error",
  "send_interrupted",
  "not_configured",
  "key_unavailable",
  "configuration_changed",
  "superseded",
  "requester_not_allowed",
  "account_erased",
] as const;

export type ReasonKey = (typeof reasonKeys)[number];

export function reasonKey(reason: string | null | undefined): ReasonKey | undefined {
  return reasonKeys.find((key) => key === reason);
}
