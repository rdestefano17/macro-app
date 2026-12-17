import { getStore } from "@netlify/blobs";
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req, context) => {
  if (req.method === "GET") return json({ publicKey: process.env.VAPID_PUBLIC_KEY || null });
  if (req.method !== "POST") return json({ error: "GET or POST only" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const store = getStore("fuel");
  const st = (await store.get("state", { type: "json" })) || {};
  // Turning notifications off removes only the push subscription, so the widget keeps working.
  if (b.unsubscribe) delete st.sub;
  if (b.sub) st.sub = b.sub;
  if ("widgetKey" in b) {
    if (typeof b.widgetKey === "string" && /^[0-9a-f]{24,128}$/.test(b.widgetKey)) st.widgetKey = b.widgetKey;
    else delete st.widgetKey;
  }
  if (b.snap) { st.snap = b.snap; st.snapAt = Date.now(); }
  if (!st.sub && !st.widgetKey) { await store.delete("state"); return json({ ok: true }); }
  await store.setJSON("state", st);
  return json({ ok: true });
};
