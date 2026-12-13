import { describe, expect, it, vi } from "vitest";
import { GET, POST } from "../../app/api/observer/route";
import { blank } from "./schema";
vi.hoisted(() => {
  for (const key of ["VERCEL","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN","KV_REST_API_URL","KV_REST_API_TOKEN"]) vi.stubEnv(key,undefined);
});
const url = "http://localhost/api/observer";
function post(action: string, data: object = {}, token = "") {
  return POST(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ action, ...data }),
    }),
  );
}
const get = (token: string) => GET(new Request(url, { headers: { Authorization: "Bearer " + token } }));
const create = async () => (await post("create", { state: blank() })).json();
async function read(token: string) {
  const res = await get(token);
  const stream = res.body!.getReader();
  const first = await stream.read();
  void stream.cancel();
  return JSON.parse(new TextDecoder().decode(first.value).slice(6));
}
describe("read-only observer sessions", () => {
  it("isolates rooms, consumes codes and rejects viewer writes and stale frames", async () => {
    const a = await create(),
      b = await create();
    const { reader } = await (await post("pair", { code: a.code })).json();
    const other = await (await post("pair", { code: b.code })).json();
    expect((await post("pair", { code: a.code })).status).toBe(403);
    expect((await get("")).status).toBe(403);
    expect((await post("end", {}, reader)).status).toBe(403);
    const data = { state: { ...blank(), seq: 2, fields: { name: "Rekha" } } };
    expect((await post("publish", data, reader)).status).toBe(403);
    expect((await post("publish", data, a.writer)).ok).toBe(true);
    await post("publish", { state: blank() }, a.writer);
    expect((await read(reader)).fields.name).toBe("Rekha");
    expect((await read(other.reader)).fields).toEqual({});
    await post("end", {}, a.writer);
    expect((await get(reader)).status).toBe(403);
    expect((await post("publish", data, a.writer)).status).toBe(403);
  });
  it("expires unused pairing codes", async () => {
    const { code } = await create();
    const time = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 181000);
    try {
      expect((await post("pair", { code })).status).toBe(403);
    } finally {
      time.mockRestore();
    }
  });
});
