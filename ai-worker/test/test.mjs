// Worker'ı ağsız dener: ürün sunucusu ve Workers AI sahte (mock) yanıtlarla taklit edilir.
import assert from "node:assert/strict";
import worker, { codesIn } from "../src/index.js";

const ORIGIN = "https://site.example";
let calls = [], answer = null;
const env = {
  PRODUCTS_URL: "https://products.example/api/products", ALLOWED_ORIGINS: ORIGIN, MODEL: "@cf/google/gemma-4-26b-a4b-it", RATE_PER_10MIN: "5",
  AI: { run: async (model, input) => { calls.push({ model, input }); if (answer instanceof Error) throw answer; return answer; } },
};
const PRODUCTS = [
  { code: "B0113", name: "Kışlık polar kız takım", gender: "kiz", min: 2, max: 6, price: 10, pack: 6, colors: ["Pembe"], items: ["Sweat", "Pantolon"] },
  { code: "E2", name: "Erkek şort takım", gender: "erkek", min: 2, max: 8, price: 8.5, pack: 5, stock: "out" },
];
globalThis.fetch = async (u) => new Response(JSON.stringify({ products: PRODUCTS }), { headers: { "content-type": "application/json" } });
const call = (body, origin = ORIGIN, ip = "1.1.1.1") =>
  worker.fetch(new Request("https://ai.example/chat", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify(body) }), env);

// kod bulma
assert.deepEqual(codesIn("E2 tükendi, yerine **b 0113** alın. B0113 iyi.", ["B0113", "E2", "X9"]), ["E2", "B0113"]);
assert.deepEqual(codesIn("E20 ve AE2 değil", ["E2"]), []);

// 1) OpenAI tarzı cevap
answer = { choices: [{ message: { role: "assistant", content: "3 yaş kız için **B0113** kışlık takımımızı öneririm." } }] };
let r = await call({ lang: "tr", ctx: "cart: 0 packs", messages: [{ role: "assistant", text: "Merhaba!" }, { role: "user", text: "3 yaş kız kışlık" }] });
let j = await r.json();
assert.equal(r.status, 200); assert.equal(r.headers.get("access-control-allow-origin"), ORIGIN);
assert.deepEqual(j, { reply: "3 yaş kız için B0113 kışlık takımımızı öneririm.", codes: ["B0113"] });
const inp = calls[0].input;
assert.equal(calls[0].model, "@cf/google/gemma-4-26b-a4b-it");
assert.equal(inp.chat_template_kwargs.enable_thinking, false);
assert.equal(inp.messages[0].role, "system");
assert.match(inp.messages[0].content, /Customer language: Turkish/);
assert.match(inp.messages[0].content, /B0113 \| Kışlık polar kız takım \| girl \| 2-6y \| \$10\/pc, pack 6/);
assert.match(inp.messages[0].content, /E2 .*SOLD OUT/);
assert.deepEqual(inp.messages.slice(1).map((m) => m.role), ["user"], "baştaki asistan mesajı atılmalı");

// 2) eski tarz {response} ve <think> temizliği
answer = { response: "<think>hmm</think>Try E2." };
j = await (await call({ lang: "en", messages: [{ role: "user", text: "boys" }] })).json();
assert.deepEqual(j, { reply: "Try E2.", codes: ["E2"] });

// 3) kota doldu / model hatası -> 503, boş cevap -> 502
answer = new Error("4006: you have used up your daily free allocation");
assert.equal((await call({ messages: [{ role: "user", text: "x" }] })).status, 503);
answer = { response: "" };
assert.equal((await call({ messages: [{ role: "user", text: "x" }] }, ORIGIN, "2.2.2.2")).status, 502);

// 4) izin verilmeyen site, AI bağlı değil, hız sınırı, CORS ön isteği, boş mesaj
assert.equal((await call({ messages: [{ role: "user", text: "x" }] }, "https://evil.example")).status, 403);
assert.equal((await worker.fetch(new Request("https://ai.example/chat", { method: "OPTIONS", headers: { Origin: ORIGIN } }), env)).status, 204);
assert.equal((await worker.fetch(new Request("https://ai.example/chat", { method: "POST", headers: { Origin: ORIGIN }, body: "{}" }), { ...env, AI: undefined })).status, 503);
answer = { response: "ok" };
const st = [];
for (let i = 0; i < 6; i++) st.push((await call({ messages: [{ role: "user", text: "x" }] }, ORIGIN, "9.9.9.9")).status);
assert.deepEqual(st, [200, 200, 200, 200, 200, 429]);
assert.equal((await call({ messages: [] }, ORIGIN, "3.3.3.3")).status, 400);
console.log("Tüm worker testleri geçti");
