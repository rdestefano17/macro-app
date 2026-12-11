const TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";
const json = (b, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const { WHOOP_CLIENT_ID: id, WHOOP_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) return json({ error: "Set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET in Netlify environment variables" }, 500);

  let b;
  try { b = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }

  const p = new URLSearchParams({ client_id: id, client_secret: secret });
  if (b.refresh_token) {
    p.set("grant_type", "refresh_token");
    p.set("refresh_token", b.refresh_token);
    p.set("scope", "offline");
  } else if (b.code && b.redirect_uri) {
    p.set("grant_type", "authorization_code");
    p.set("code", b.code);
    p.set("redirect_uri", b.redirect_uri);
  } else {
    return json({ error: "Send {code, redirect_uri} or {refresh_token}" }, 400);
  }

  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: p,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: d.error_description || d.error || "Token request failed" }, r.status);
  // WHOOP rotates BOTH tokens on every refresh - the browser must store the new pair.
  return json({ access_token: d.access_token, refresh_token: d.refresh_token, expires_in: d.expires_in });
};
