/*
 * Papağan Asistan — ücretsiz yapay zekâ sunucusu (Cloudflare Worker + Workers AI)
 *
 * Sitedeki "✨ Asistan" sohbetine serbest metinle cevap verir. Cloudflare Workers AI'ın
 * günlük ücretsiz kotası kullanılır; Workers Free planında kota dolunca ücret alınmaz,
 * istek hata verir ve site kendi (kural tabanlı) asistanına döner.
 *
 * POST /chat
 *   gövde: { messages: [{role:'user'|'assistant', text}], lang, ctx }
 *   yanıt: { reply, codes: [kod] }  ya da  { error }
 */

const MAX_TURNS = 6; // modele gönderilen son mesaj sayısı (az = daha az kota)
const MAX_TEXT = 600; // mesaj başına karakter sınırı
const MAX_PRODUCTS = 250; // katalog satırı sınırı
const LANGS = { tr: "Turkish", en: "English", ru: "Russian", ar: "Arabic", fr: "French" };

const RULES = `You are "Papağan Asistan", the shopping assistant of Papağan Kids Wear, a children's clothing manufacturer in Turkey that sells WHOLESALE only.
- Every model is sold in series (packs) of mixed sizes; customers order packs, not single pieces. Prices are USD per piece; pack price is in the catalog.
- Orders are sent on WhatsApp from the cart on the site. Shipping cost depends on country and parcel weight and is confirmed on WhatsApp.
- Recommend ONLY models from the catalog below and always write their exact code (for example B0113). Never invent models, codes, prices, colours, stock or shipping prices. Prefer in-stock models; if you mention a sold-out model, say so.
- Typical sizes by height: 1-2 y 80-92 cm, 2-3 92-98, 3-4 98-104, 4-5 104-110, 5-6 110-116, 7-8 116-128, 9-10 128-140, 11-12 140-152, 13-14 152-164, 15-16 164-176.
- Reply in the customer's language, in 1-4 short sentences of plain text (no markdown, no tables). The site shows a card with price, age and sizes for every code you mention, so do not repeat those details.
- If the question is not about the shop, say briefly that you can only help with Papağan Kids Wear models and orders.`;

let CAT = { at: 0, text: "", codes: [] };
const HITS = new Map(); // ip -> zaman damgaları (yaklaşık; her Worker örneğinde ayrı)

function cors(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    ok,
    headers: {
      "Access-Control-Allow-Origin": ok ? origin : allowed[0] || "",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    },
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

function limited(ip, env) {
  const max = +env.RATE_PER_10MIN || 20;
  const now = Date.now();
  const list = (HITS.get(ip) || []).filter((t) => now - t < 600_000);
  list.push(now);
  HITS.set(ip, list);
  if (HITS.size > 5000) HITS.clear();
  return list.length > max;
}

const clean = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);

function productLine(p) {
  const g = { kiz: "girl", erkek: "boy", unisex: "girl+boy" }[p.gender] || "";
  const age = p.ageTxt ? clean(p.ageTxt, 30) : p.max ? `${p.min || 0}-${p.max}y` : "";
  const pack = +p.pack || 6;
  const extra = [
    p.stock === "out" ? "SOLD OUT" : p.stock === "low" ? "low stock" : "",
    { best: "best seller", sale: "on sale", season: "season" }[p.coll] || "",
    p.isNew ? "new" : "",
  ].filter(Boolean);
  return [
    clean(p.code, 20),
    clean(p.name, 60),
    g,
    age,
    `$${p.price}/pc, pack ${pack}`,
    (p.colors || []).join("/"),
    (p.items || []).length ? (p.items || []).map((s) => clean(s, 30)).join("+") : "",
    p.fabric ? clean(p.fabric, 40) : "",
    extra.join(", "),
  ].filter(Boolean).join(" | ");
}

async function catalog(env) {
  if (CAT.text && Date.now() - CAT.at < 300_000) return CAT;
  const r = await fetch(env.PRODUCTS_URL, { headers: { Accept: "application/json" } });
  if (!r.ok) {
    if (CAT.text) return CAT;
    throw new Error("catalog " + r.status);
  }
  const j = await r.json();
  const list = (j.products || []).filter((p) => p && p.code);
  // Stokta olanlar önce; sınır aşılırsa tükenenler dışarıda kalır.
  list.sort((a, b) => (a.stock === "out") - (b.stock === "out") || String(a.code).localeCompare(String(b.code)));
  const cut = list.slice(0, MAX_PRODUCTS);
  CAT = { at: Date.now(), text: cut.map(productLine).join("\n"), codes: cut.map((p) => String(p.code)) };
  return CAT;
}

const key = (s) => String(s).toLowerCase().replace(/[\s\-_.\/]+/g, "");
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* Cevapta geçen katalog kodlarını, geçiş sırasıyla bulur ("B0113", "B 0113", "b-0113"). */
export function codesIn(text, codes) {
  const found = [];
  for (const c of codes) {
    const k = key(c);
    if (k.length < 2) continue;
    const re = new RegExp("(^|[^a-z0-9])" + k.split("").map(escRe).join("[\\s\\-]?") + "(?![a-z0-9])", "i");
    const m = re.exec(text);
    if (m) found.push([m.index, c]);
  }
  return found.sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((c, i, a) => a.indexOf(c) === i).slice(0, 6);
}

function toMessages(body, cat) {
  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const out = [];
  for (const m of raw) {
    const role = m && m.role === "assistant" ? "assistant" : "user";
    const text = clean(m && m.text, MAX_TEXT);
    if (!text) continue;
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += "\n" + text;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  if (!out.length || out[out.length - 1].role !== "user") return null;
  const lang = LANGS[body.lang] || "the customer's language";
  const ctx = clean(body.ctx, 400);
  const system = `${RULES}\nCustomer language: ${lang}.${ctx ? `\nShop context: ${ctx}` : ""}\n\nCatalog (code | name | gender | age | price | colours | parts | fabric | notes):\n${cat.text}`;
  return [{ role: "system", content: system }, ...out];
}

/* Workers AI modelleri iki biçimde cevap verebilir: {response} ya da OpenAI tarzı {choices}. */
function textOf(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  if (typeof r.response === "string") return r.response;
  const c = r.choices && r.choices[0];
  if (c && c.message && typeof c.message.content === "string") return c.message.content;
  return "";
}

async function chat(body, env) {
  const cat = await catalog(env);
  const messages = toMessages(body, cat);
  if (!messages) return { status: 400, body: { error: "bad_request" } };
  // Düşünme (reasoning) kapalı: ücretsiz kotayı yalnızca cevap için harcar.
  const r = await env.AI.run(env.MODEL || "@cf/google/gemma-4-26b-a4b-it", {
    messages,
    max_completion_tokens: 400,
    temperature: 0.3,
    chat_template_kwargs: { enable_thinking: false },
  });
  const reply = clean(textOf(r).replace(/<think>[\s\S]*?<\/think>/g, "").replace(/[*_#`]+/g, ""), 1500);
  if (!reply) return { status: 502, body: { error: "empty" } };
  return { status: 200, body: { reply, codes: codesIn(reply, cat.codes) } };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const c = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c.headers });
    if (url.pathname === "/" && req.method === "GET") return json({ ok: true, service: "papagan-ai" }, 200, c.headers);
    if (url.pathname !== "/chat" || req.method !== "POST") return json({ error: "not_found" }, 404, c.headers);
    if (!c.ok) return json({ error: "forbidden_origin" }, 403, c.headers);
    if (!env.AI) return json({ error: "not_configured" }, 503, c.headers);
    if (limited(req.headers.get("CF-Connecting-IP") || "?", env)) return json({ error: "rate_limited" }, 429, c.headers);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "bad_request" }, 400, c.headers);
    }
    try {
      const r = await chat(body, env);
      return json(r.body, r.status, c.headers);
    } catch (e) {
      // Günlük ücretsiz kota dolduğunda da buraya düşer; site kendi asistanına döner.
      return json({ error: "ai_unavailable" }, 503, c.headers);
    }
  },
};
