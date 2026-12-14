import { globalSingleton } from "@taskmigo/foundation/runtime";
import { HttpClient } from "#/transport/http/http-client.ts";

const HTTP_CLIENT = Symbol.for("taskmigo.kernel.http");

export const http = globalSingleton(HTTP_CLIENT, () => new HttpClient());
