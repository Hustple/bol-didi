import { randomBytes, createHash } from "node:crypto";
import { snapshot } from "../../../lib/observer/schema";
import { rateLimited } from "../../../lib/server/ratelimit";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Only the worker knows the preimage of the read capability. No credentials in URLs.
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const life = 3600;
// Upstash's own variable names, or the ones Vercel sets when a Redis database
// from its Marketplace is connected to the project.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const memory = new Map<string, { value: string; until: number }>();
async function command(op: string, key: string, value = "", ttl = life): Promise<string | null> {
  key = "bol:show:" + key;
  if (url && token) {
    const args =
      op === "SET"
        ? [op, key, value, "EX", ttl, "NX"]
        : op === "UPDATE"
          ? ["SET", key, value, "KEEPTTL", "XX"]
          : [op, key];
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (!r.ok) throw Error();
    const data = await r.json();
    if (data.error) throw Error();
    return data.result;
  }
  if (process.env.VERCEL || url || token) throw Error();
  const now = Date.now();
  for (const [k, v] of memory) if (v.until <= now) memory.delete(k);
  const entry = memory.get(key);
  if (op === "SET" || op === "UPDATE") {
    if (op === "SET" ? !!entry : !entry) return null;
    if (!entry && memory.size >= 500) throw Error();
    memory.set(key, { value, until: entry?.until ?? now + ttl * 1000 });
    return "OK";
  }
  if (op === "GETDEL") memory.delete(key);
  return entry?.value ?? null;
}
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const denied = () => reply({ error: "Invalid or expired session" }, 403);
const bearer = (r: Request) => r.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
export async function POST(req: Request) {
  try {
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 128000
    )
      return denied();
    const { action, code, state } = await req.json();
    if (action === "create" || action === "pair") {
      const limit = rateLimited(req, "observer-" + action);
      if (limit) return limit;
      if (action === "create") {
        const writer = randomBytes(32).toString("hex"),
          reader = hash(writer),
          code = randomBytes(5).toString("hex").toUpperCase();
        const initial = snapshot.safeParse(state);
        if (!initial.success) return denied();
        if (
          !(await command("SET", hash(reader), JSON.stringify({ ...initial.data, received: Date.now() }))) ||
          !(await command("SET", "code:" + code, reader, 180))
        )
          throw Error();
        return reply({ writer, code });
      }
      if (typeof code !== "string" || !/^([0-9A-F]{10})$/.test(code)) return denied();
      const reader = await command("GETDEL", "code:" + code);
      return reader && (await command("GET", hash(reader))) ? reply({ reader }) : denied();
    }
    const writer = bearer(req);
    if (!writer) return denied();
    const key = hash(hash(writer));
    if (action === "end") {
      return (await command("GETDEL", key)) ? reply({}) : denied();
    }
    const next = snapshot.safeParse(state);
    if (action !== "publish" || !next.success) return denied();
    const old = await command("GET", key);
    if (!old) return denied();
    if (
      JSON.parse(old).seq < next.data.seq &&
      !(await command("UPDATE", key, JSON.stringify({ ...next.data, received: Date.now() })))
    )
      return denied();
    return reply({});
  } catch {
    return reply({ error: "Pairing unavailable" }, 503);
  }
}
export async function GET(req: Request) {
  const reader = bearer(req);
  if (!reader) return denied();
  const key = hash(reader);
  let first;
  try {
    first = await command("GET", key);
  } catch {
    return reply({}, 503);
  }
  if (!first) return denied();
  let closed = false;
  const stream = new ReadableStream({
    cancel() {
      closed = true;
    },
    async start(controller) {
      const enc = new TextEncoder(),
        until = Date.now() + 20000;
      let value: string | null = first,
        last = "";
      try {
        while (!closed && !req.signal.aborted) {
          if (!value) {
            controller.enqueue(enc.encode("data: null\n\n"));
            break;
          }
          const stale = Date.now() - JSON.parse(value).received > 25000;
          controller.enqueue(
            enc.encode(value === last ? (stale ? "data: false\n\n" : ": live\n\n") : "data: " + value + "\n\n"),
          );
          if (stale && value !== last) controller.enqueue(enc.encode("data: false\n\n"));
          if (Date.now() > until) break;
          last = value;
          await new Promise((r) => setTimeout(r, url ? 750 : 240));
          if (closed || req.signal.aborted) break;
          value = await command("GET", key);
        }
      } catch {
        /* viewer reconnects with the last full snapshot */
      } finally {
        if (!closed) controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
      "Content-Encoding": "identity",
    },
  });
}
