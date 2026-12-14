// Worker'ı ağsız dener: ürün sunucusu ve Anthropic API sahte (mock) yanıtlarla taklit edilir.
import assert from "node:assert/strict";
import worker from "../src/index.js";

const ORIGIN = "https://site.example";
const env = { ANTHROPIC_API_KEY: "test-key", PRODUCTS_URL: "https://products.example/api/products", ALLOWED_ORIGINS: ORIGIN, MODEL: "claude-opus-5-5", RATE_PER_10MIN: "5" };
const PRODUCTS = [
  { code: "K1", name: "Kışlık polar kız takım", gender: "kiz", min: 2, max: 6, price: 10, pack: 6, sizes: ["2-3", "3-4"], colors: ["Pembe"], items: ["Sweat", "Pantolon"] },
  { code: "E2", name: "Erkek şort takım", gender: "erkek", min: 2, max: 8, price: 8.5, pack: 5, stock: "out" },
];
let sent = null, reply = null;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (url.startsWith(env.PRODUCTS_URL)) return new Response(JSON.stringify({ products: PRODUCTS }), { headers: { "content-type": "application/json" } });
  if (url.includes("/v1/messages")) {
    const headers = new Headers(init.headers);
    sent = { url, headers, body: JSON.parse(init.body) };
    return new Response(JSON.stringify(reply), { headers: { "content-type": "application/json", "request-id": "req_test" } });
  }
  throw new Error("unexpected fetch " + url);
};
const msg = (text, extra) => ({
  id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn", stop_details: null,
  content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text }], usage: { input_tokens: 10, output_tokens: 10 }, ...extra,
});
const call = (body, origin = ORIGIN, ip = "1.1.1.1") =>
  worker.fetch(new Request("https://ai.example/chat", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify(body) }), env);

// 1) normal sohbet
reply = msg(JSON.stringify({ reply: "K1 kışlık takımımız 3 yaşa uygun.", codes: ["K1", "ZZZ"], action: "none", add: [] }));
let r = await call({ lang: "tr", ctx: "cart: 0 packs", messages: [{ role: "assistant", text: "Merhaba!" }, { role: "user", text: "3 yaş kız kışlık" }] });
let j = await r.json();
assert.equal(r.status, 200); assert.equal(r.headers.get("access-control-allow-origin"), ORIGIN);
assert.deepEqual(j, { reply: "K1 kışlık takımımız 3 yaşa uygun.", codes: ["K1"], action: "none", add: [] }, "bilinmeyen kod süzülmeli");
assert.equal(sent.body.model, "claude-opus-5-5");
assert.equal(sent.body.fallbacks, "default");
assert.match(sent.headers.get("anthropic-beta"), /server-side-fallback-2026-07-01/);
assert.equal(sent.headers.get("authorization"), "Bearer test-key");
assert.equal(sent.body.output_config.effort, "low");
assert.equal(sent.body.output_config.format.type, "json_schema");
assert.equal(sent.body.system[1].cache_control.type, "ephemeral");
assert.match(sent.body.system[1].text, /K1 \| Kışlık polar kız takım \| girl \| age 2-6 y \| \$10\/piece, pack 6 = \$60/);
assert.match(sent.body.system[1].text, /E2 .*SOLD OUT/);
assert.equal(sent.body.messages.length, 1, "baştaki asistan mesajı atılmalı");
assert.equal(sent.body.messages[0].role, "user");
assert.match(sent.body.messages[0].content.at(-1).text, /Customer language: Turkish[\s\S]*Shop context: cart: 0 packs/);
assert.equal(sent.body.thinking, undefined);

// 2) sepete ekleme + görsel
reply = msg(JSON.stringify({ reply: "Eklendi", codes: [], action: "add_to_cart", add: [{ code: "K1", packs: 300 }, { code: "NOPE", packs: 1 }] }));
j = await (await call({ lang: "en", messages: [{ role: "user", text: "add 3 packs K1" }], image: { media_type: "image/jpeg", data: "AAAA" } })).json();
assert.deepEqual(j.add, [{ code: "K1", packs: 99 }]);
assert.equal(sent.body.messages[0].content[0].type, "image");

// 3) ret (refusal) ve bozuk çıktı
reply = msg("", { stop_reason: "refusal", content: [] });
j = await (await call({ messages: [{ role: "user", text: "x" }] })).json();
assert.deepEqual(j, { error: "refusal" });
reply = msg("not json");
r = await call({ messages: [{ role: "user", text: "x" }] }, ORIGIN, "2.2.2.2");
assert.equal(r.status, 502);

// 4) izin verilmeyen site, eksik anahtar, hız sınırı, CORS ön isteği
assert.equal((await call({ messages: [{ role: "user", text: "x" }] }, "https://evil.example")).status, 403);
assert.equal((await worker.fetch(new Request("https://ai.example/chat", { method: "OPTIONS", headers: { Origin: ORIGIN } }), env)).status, 204);
assert.equal((await worker.fetch(new Request("https://ai.example/chat", { method: "POST", headers: { Origin: ORIGIN }, body: "{}" }), { ...env, ANTHROPIC_API_KEY: "" })).status, 503);
reply = msg(JSON.stringify({ reply: "ok", codes: [], action: "none", add: [] }));
let codes = [];
for (let i = 0; i < 6; i++) codes.push((await call({ messages: [{ role: "user", text: "x" }] }, ORIGIN, "9.9.9.9")).status);
assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
assert.equal((await call({ messages: [] }, ORIGIN, "3.3.3.3")).status, 400);
console.log("Tüm worker testleri geçti");
