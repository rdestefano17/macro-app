import { getStore } from "@netlify/blobs";
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req, context) => {
  if (req.method === "GET") return json({ publicKey: process.env.VAPID_PUBLIC_KEY || null });
  if (req.method !== "POST") return json({ error: "GET or POST only" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const store = getStore("fuel");
  if (b.unsubscribe) { await store.delete("state"); return json({ ok: true }); }
  const st = (await store.get("state", { type: "json" })) || {};
  if (b.sub) st.sub = b.sub;
  if (b.snap) st.snap = b.snap;
  await store.setJSON("state", st);
  return json({ ok: true });
};
