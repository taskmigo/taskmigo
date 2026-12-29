// Neither package ships types. These describe only what the sign-in provider uses.

declare module "express" {
  import type { IncomingMessage, ServerResponse } from "node:http";

  interface Request extends IncomingMessage {
    query: Record<string, unknown>;
    body: Record<string, unknown>;
  }

  interface Response extends ServerResponse {
    json(body: object): this;
    redirect(status: number, url: string): void;
    send(body: string): this;
    set(name: string, value: string): this;
    status(code: number): this;
    type(value: string): this;
  }

  type Handler = (request: Request, response: Response, next: () => void) => unknown;

  interface Express {
    disable(setting: string): void;
    get(path: string, ...handlers: Handler[]): void;
    listen(port: number, hostname: string): void;
    post(path: string, ...handlers: Handler[]): void;
    use(handler: Handler): void;
    use(path: string, handler: Handler): void;
  }

  function express(): Express;
  namespace express {
    function urlencoded(options: { extended: boolean; limit: string }): Handler;
    function static(root: string, options: { fallthrough: boolean }): Handler;
  }

  export default express;
}

declare module "oidc-provider" {
  import type { IncomingMessage, ServerResponse } from "node:http";

  interface Interaction {
    uid: string;
    params: { client_id: string };
    prompt: { name: string; details: { missingOIDCScope?: string[]; missingOIDCClaims?: string[] } };
    session: { accountId: string };
  }

  interface Grant {
    addOIDCScope(scope: string): void;
    addOIDCClaims(claims: string[]): void;
    save(): Promise<string>;
  }

  interface Account {
    accountId: string;
    claims: () => Promise<{ sub: string } & Record<string, unknown>>;
  }

  interface Configuration extends Record<string, unknown> {
    features: {
      devInteractions: { enabled: boolean };
      introspection: { enabled: boolean };
      rpInitiatedLogout: { enabled: boolean; logoutSource: (context: { body: string }, form: string) => void };
    };
    findAccount: (context: unknown, id: string) => Promise<Account | undefined>;
  }

  export class Provider {
    constructor(issuer: string, configuration: Configuration);
    readonly Grant: new (owner: { accountId: string; clientId: string }) => Grant;
    callback(): (request: IncomingMessage, response: ServerResponse) => void;
    interactionDetails(request: IncomingMessage, response: ServerResponse): Promise<Interaction>;
    interactionFinished(
      request: IncomingMessage,
      response: ServerResponse,
      result: { login: { accountId: string } } | { consent: { grantId: string } },
      options: { mergeWithLastSubmission: boolean },
    ): Promise<void>;
  }
}
