import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";

// Read-only feed for the Home Screen widget. Needs the private key the app made when the widget was turned on.
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export default async (req) => {
  if (req.method !== "GET") return json({ error: "GET only" }, 405);
  const k = new URL(req.url).searchParams.get("k") || "";
  const st = (await getStore("fuel").get("state", { type: "json" })) || {};
  if (!st.widgetKey || k.length < 24 || !same(k, st.widgetKey)) return json({ error: "Not found" }, 404);
  return json({ snap: st.snap || null, updated: st.snapAt || null });
};
