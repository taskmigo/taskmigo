import { readRuntimeRevision } from "#/internal/server/development/runtime-revision.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  if (process.env.NODE_ENV !== "development") {
    return new Response(undefined, { status: 404 });
  }
  try {
    return new Response(await readRuntimeRevision(), {
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
    });
  } catch {
    return new Response(undefined, { status: 503 });
  }
}
