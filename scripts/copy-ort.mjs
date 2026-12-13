// Copies the speech runtime's WebAssembly files into public/ort/, so on-phone
// listening (lib/voice/whisper.ts) loads them from us and works offline.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { existsSync } from "node:fs";

// npm hoists it to the top; an older install nests it under transformers.
const dist = ["node_modules/onnxruntime-web/dist", "node_modules/@huggingface/transformers/node_modules/onnxruntime-web/dist"]
  .map((d) => join(process.cwd(), d))
  .find((d) => existsSync(d));
if (!dist) throw new Error("onnxruntime-web not found: run npm install");
const out = join(process.cwd(), "public", "ort");
mkdirSync(out, { recursive: true });
for (const f of readdirSync(dist)) {
  if (/^ort-wasm-simd-threaded.*\.(wasm|mjs)$/.test(f)) cpSync(join(dist, f), join(out, f));
}
