import { timingSafeEqual } from "node:crypto";

const storeOrigin = Deno.env.get("CATALOGCRAFT_STORE_ORIGIN") ?? "";
const ownerKey = Deno.env.get("CATALOGCRAFT_OWNER_KEY") ?? "";
const url = Deno.env.get("SUPABASE_URL") ?? "";
const serverKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const bytes = new TextEncoder();

function ownerAuthorized(request: Request) {
  const supplied = bytes.encode(request.headers.get("Authorization") ?? "");
  const expected = bytes.encode("Bearer " + ownerKey);
  return ownerKey.length >= 32 && supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
    "Vary": "Origin",
  });
  const respond = (status: number, body?: unknown) =>
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
  if (!storeOrigin || !url || !serverKey) return respond(503);
  if (origin !== storeOrigin) return respond(403);
  headers.set("Access-Control-Allow-Origin", storeOrigin);
  headers.set("Access-Control-Allow-Headers", "authorization, content-type");
  headers.set("Access-Control-Allow-Methods", "POST, GET, PUT, OPTIONS");
  if (request.method === "OPTIONS") return respond(204);

  const dbHeaders = {
    apikey: serverKey,
    Authorization: "Bearer " + serverKey,
    "Content-Type": "application/json",
  };
  const table = url + "/rest/v1/catalogcraft_visits";

  if (new URL(request.url).pathname.endsWith("/catalog")) {
    const catalog = url + "/rest/v1/catalogcraft_catalog";
    if (request.method === "GET") {
      const result = await fetch(catalog + "?id=eq.1&select=snapshot,published_at", { headers: dbHeaders });
      if (!result.ok) return respond(502);
      const rows = await result.json();
      return respond(200, rows[0] ?? null);
    }
    if (request.method !== "PUT") return respond(405);
    if (!ownerAuthorized(request)) return respond(401);
    const reader = request.body?.getReader();
    if (!reader) return respond(400);
    const decoder = new TextDecoder();
    let raw = "", size = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > 5000000) { await reader.cancel(); return respond(413); }
      raw += decoder.decode(part.value, {stream:true});
    }
    raw += decoder.decode();
    let data;
    try { data = JSON.parse(raw); } catch { return respond(400); }
    if (!Array.isArray(data?.products) || data.products.length > 500 ||
        data.products.some(p => !p || typeof p.id !== "string" || !/^[a-z0-9-]{1,80}$/i.test(p.id) ||
          p.status !== "active" || !Number.isFinite(p.price) || !Number.isInteger(p.stock) || p.stock < 0 || typeof p.name !== "string") ||
        new Set(data.products.map(p => p.id)).size !== data.products.length ||
        !data.pages || typeof data.pages !== "object" || Array.isArray(data.pages)) return respond(400);
    const result = await fetch(catalog + "?on_conflict=id", {
      method:"POST", headers:{...dbHeaders,Prefer:"resolution=merge-duplicates,return=minimal"},
      body: JSON.stringify({id:1,snapshot:{products:data.products,pages:data.pages},published_at:new Date().toISOString()}),
    });
    return respond(result.ok ? 204 : 502);
  }

  if (request.method === "GET") {
    if (!ownerAuthorized(request)) return respond(401);
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const params = new URLSearchParams({
      select: "visited_at,page,ip,device",
      visited_at: "gte." + since,
      order: "visited_at.desc",
      limit: "100",
    });
    const result = await fetch(table + "?" + params, { headers: dbHeaders });
    return result.ok ? respond(200, await result.json()) : respond(502);
  }
  if (request.method !== "POST") return respond(405);

  const reader = request.body?.getReader();
  if (!reader) return respond(400);
  let raw = "";
  let size = 0;
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1024) {
      await reader.cancel();
      return respond(413);
    }
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();
  let body;
  try { body = JSON.parse(raw); } catch { return respond(400); }
  if (typeof body?.page !== "string" || !/^store(?:\/[a-z0-9-]{1,80})?$/i.test(body.page)) return respond(400);

  // Use the edge proxy's IP header. Never accept an IP from the event body.
  const candidate = request.headers.get("cf-connecting-ip") ?? "";
  const ip = /^[0-9a-f:.]{3,45}$/i.test(candidate) ? candidate : null;
  const ua = request.headers.get("User-Agent") ?? "";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS/iPadOS" :
    /Windows/i.test(ua) ? "Windows" : /Macintosh/i.test(ua) ? "macOS" :
    /Linux/i.test(ua) ? "Linux" : "Unknown OS";
  const browser = /Edg\//i.test(ua) ? "Edge" : /Firefox|FxiOS/i.test(ua) ? "Firefox" :
    /Chrome|CriOS/i.test(ua) ? "Chrome" : /Safari/i.test(ua) ? "Safari" : "Unknown browser";
  const form = /iPad|Tablet/i.test(ua) || (os === "Android" && !/Mobile/i.test(ua)) ? "Tablet" :
    /Mobile|iPhone/i.test(ua) ? "Phone" : "Desktop or unknown";
  const model = typeof body.model === "string" ? body.model.replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(0, 50).trim() : "";
  const device = [form, os, browser, model].filter(Boolean).join(" · ");
  const minute = Math.floor(Date.now() / 60_000);
  const eventKey = ip ? ip + "|" + body.page + "|" + minute : crypto.randomUUID();
  const result = await fetch(table + "?on_conflict=event_key", {
    method: "POST",
    headers: { ...dbHeaders, Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ page: body.page, ip, device, event_key: eventKey }),
  });
  return respond(result.ok ? 204 : 502);
});
