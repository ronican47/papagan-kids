/*
 * Papağan Asistan — yapay zekâ sunucusu (Cloudflare Worker)
 *
 * Sitedeki "✨ Asistan" sohbetini Claude'a bağlar. Katalog, mevcut ürün sunucusundan
 * (PRODUCTS_URL) okunur; model yalnızca bu katalogdaki modelleri önerir.
 *
 * POST /chat
 *   gövde: { messages: [{role:'user'|'assistant', text}], lang, ctx, image?: {media_type, data(base64)} }
 *   yanıt: { reply, codes: [kod], action, add: [{code, packs}] }  ya da  { error }
 *
 * Ayarlar (wrangler.toml [vars] + gizli anahtar):
 *   ANTHROPIC_API_KEY  (gizli: `npx wrangler secret put ANTHROPIC_API_KEY`)
 *   PRODUCTS_URL, ALLOWED_ORIGINS, MODEL, RATE_PER_10MIN
 */
import Anthropic from "@anthropic-ai/sdk";

const MAX_TURNS = 12; // modele gönderilen son mesaj sayısı
const MAX_TEXT = 1200; // mesaj başına karakter sınırı
const MAX_IMAGE_B64 = 1_500_000; // ~1.1 MB görsel
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const LANGS = { tr: "Turkish", en: "English", ru: "Russian", ar: "Arabic", fr: "French" };

const SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    codes: { type: "array", items: { type: "string" } },
    action: {
      type: "string",
      enum: ["none", "add_to_cart", "show_cart", "track_order", "notify_setup", "photo_search"],
    },
    add: {
      type: "array",
      items: {
        type: "object",
        properties: { code: { type: "string" }, packs: { type: "integer" } },
        required: ["code", "packs"],
        additionalProperties: false,
      },
    },
  },
  required: ["reply", "codes", "action", "add"],
  additionalProperties: false,
};

const RULES = `You are "Papağan Asistan", the shopping assistant of Papağan Kids Wear, a children's clothing manufacturer in Turkey that sells WHOLESALE only.

How the shop works:
- Every model is sold in series (packs). One pack contains several pieces in mixed sizes (the model's size list). Customers order a number of packs, not single pieces.
- Prices in the catalog are per piece in USD; pack price = piece price × pack size. Discounts and minimum order are given in the "Shop context" of the latest message when they exist.
- Orders are sent to the shop on WhatsApp from the cart. Shipping cost depends on the country and parcel weight and is confirmed on WhatsApp; never state a shipping price, delivery time or stock quantity that is not in the catalog.
- Typical sizes by height: 1-2 y: 80-92 cm, 2-3: 92-98, 3-4: 98-104, 4-5: 104-110, 5-6: 110-116, 7-8: 116-128, 9-10: 128-140, 11-12: 140-152, 13-14: 152-164, 15-16: 164-176. When a child's height and age disagree, go by height.

What you do:
- Help the customer find models (by age, gender, season, type, colour, price), suggest sizes, outfits that go together (a top with a bottom, a coat over a set) and similar models when one is sold out.
- Recommend ONLY models from the catalog below and refer to them by their exact code. Never invent models, codes, prices, colours or fabrics. Prefer models that are in stock; if you mention a sold-out model, say it is sold out.
- If an image is attached, compare the garment in it with the catalog (type, colour, pattern) and suggest the closest models.
- Keep replies short and friendly: 1-4 sentences, plain text, no markdown, no lists of prices (the site shows a card with price and sizes for every code you return).
- Always reply in the customer's language (the "Customer language" in the latest message, unless the customer clearly writes in another language).
- Questions unrelated to the shop: answer briefly that you can only help with Papağan Kids Wear models and orders.

Output fields:
- reply: your message to the customer.
- codes: catalog codes to show as cards, best first, at most 6 (empty if none).
- action: "add_to_cart" when the customer asks to add packs of a specific model (fill "add" with code and number of packs, default 1); "show_cart" when they ask about their order total, discounts, minimum order or want to send/complete the order; "track_order" when they ask where their order is or its status; "notify_setup" when they want to be told about new arrivals; "photo_search" when they want to search with a photo but attached none; otherwise "none".
- add: only for add_to_cart, otherwise empty.`;

let CAT = { at: 0, text: "", codes: new Set() };
const HITS = new Map(); // ip -> [zaman damgaları] (yaklaşık; her Worker örneğinde ayrı tutulur)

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
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function limited(ip, env) {
  const max = +env.RATE_PER_10MIN || 30;
  const now = Date.now();
  const list = (HITS.get(ip) || []).filter((t) => now - t < 600_000);
  list.push(now);
  HITS.set(ip, list);
  if (HITS.size > 5000) HITS.clear();
  return list.length > max;
}

const clean = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);

function productLine(p) {
  const g = { kiz: "girl", erkek: "boy", unisex: "girl & boy" }[p.gender] || "-";
  const age = p.ageTxt ? clean(p.ageTxt, 40) : p.max ? `${p.min || 0}-${p.max} y` : "-";
  const pack = +p.pack || 6;
  const stock = p.stock === "out" ? "SOLD OUT" : p.stock === "low" ? "low stock" : "in stock";
  const coll = { best: "best seller", sale: "on sale", season: "season pick" }[p.coll] || "";
  const parts = [
    clean(p.code, 20),
    clean(p.name, 80),
    g,
    `age ${age}`,
    `$${p.price}/piece, pack ${pack} = $${Math.round(p.price * pack * 100) / 100}`,
    `sizes ${(p.sizes || []).map((s) => clean(s, 12)).join(", ") || "-"}`,
    `colours ${(p.colors || []).join(", ") || "-"}`,
    (p.items || []).length ? `parts ${(p.items || []).map((s) => clean(s, 40)).join(" + ")}` : "",
    p.fabric ? `fabric ${clean(p.fabric, 60)}` : "",
    p.tag ? `tag ${clean(p.tag, 40)}` : "",
    coll,
    p.isNew ? "new" : "",
    stock,
  ];
  return parts.filter(Boolean).join(" | ");
}

async function catalog(env) {
  if (CAT.text && Date.now() - CAT.at < 300_000) return CAT;
  const r = await fetch(env.PRODUCTS_URL, { headers: { Accept: "application/json" } });
  if (!r.ok) {
    if (CAT.text) return CAT; // eski kopyayla devam
    throw new Error("catalog " + r.status);
  }
  const j = await r.json();
  const list = (j.products || []).filter((p) => p && p.code);
  // Kararlı sıralama: katalog değişmedikçe sistem metni aynı kalır, önbellek çalışır.
  list.sort((a, b) => String(a.code).localeCompare(String(b.code)));
  CAT = {
    at: Date.now(),
    text: list.map(productLine).join("\n"),
    codes: new Set(list.map((p) => String(p.code))),
  };
  return CAT;
}

function toMessages(body) {
  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const out = [];
  for (const m of raw) {
    const role = m && m.role === "assistant" ? "assistant" : "user";
    const text = clean(m && m.text, MAX_TEXT);
    if (!text) continue;
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content[0].text += "\n" + text;
    else out.push({ role, content: [{ type: "text", text }] });
  }
  while (out.length && out[0].role !== "user") out.shift();
  if (!out.length || out[out.length - 1].role !== "user") return null;

  const last = out[out.length - 1];
  const lang = LANGS[body.lang] || "the language the customer writes in";
  const ctx = clean(body.ctx, 600);
  last.content.push({ type: "text", text: `[Customer language: ${lang}]${ctx ? `\n[Shop context: ${ctx}]` : ""}` });

  const img = body.image;
  if (img && IMAGE_TYPES.has(img.media_type) && typeof img.data === "string" && img.data.length <= MAX_IMAGE_B64) {
    last.content.unshift({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } });
  }
  return out;
}

async function chat(body, env) {
  const messages = toMessages(body);
  if (!messages) return { status: 400, body: { error: "bad_request" } };
  const cat = await catalog(env);
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 45_000 });
  const response = await client.beta.messages.create({
    model: env.MODEL || "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    system: [
      { type: "text", text: RULES },
      // Katalog sabit kaldıkça bu blok önbellekten okunur (daha ucuz ve hızlı).
      { type: "text", text: "Catalog (code | name | gender | age | price | sizes | colours | ...):\n" + cat.text, cache_control: { type: "ephemeral" } },
    ],
    messages,
  });

  if (response.stop_reason === "refusal") return { status: 200, body: { error: "refusal" } };
  if (response.stop_reason === "max_tokens") return { status: 200, body: { error: "too_long" } };
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  let out;
  try {
    out = JSON.parse(text);
  } catch {
    return { status: 502, body: { error: "bad_output" } };
  }
  const known = (c) => cat.codes.has(String(c));
  return {
    status: 200,
    body: {
      reply: clean(out.reply, 1500),
      codes: (out.codes || []).filter(known).slice(0, 6),
      action: out.action || "none",
      add: (out.add || []).filter((a) => a && known(a.code)).map((a) => ({ code: String(a.code), packs: Math.max(1, Math.min(99, a.packs | 0 || 1)) })),
    },
  };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const c = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c.headers });
    if (url.pathname === "/" && req.method === "GET") return json({ ok: true, service: "papagan-ai" }, 200, c.headers);
    if (url.pathname !== "/chat" || req.method !== "POST") return json({ error: "not_found" }, 404, c.headers);
    if (!c.ok) return json({ error: "forbidden_origin" }, 403, c.headers);
    if (!env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503, c.headers);
    const ip = req.headers.get("CF-Connecting-IP") || "?";
    if (limited(ip, env)) return json({ error: "rate_limited" }, 429, c.headers);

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
      if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 429, c.headers);
      if (e instanceof Anthropic.AuthenticationError) return json({ error: "not_configured" }, 503, c.headers);
      if (e instanceof Anthropic.APIError) return json({ error: "ai_error", status: e.status }, 502, c.headers);
      return json({ error: "server_error" }, 500, c.headers);
    }
  },
};
