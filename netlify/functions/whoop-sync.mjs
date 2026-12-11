const API = "https://api.prod.whoop.com/developer/v2";
const json = (b, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const offMs = (o) => {
  const m = /^([+-])(\d\d):?(\d\d)$/.exec(o || "");
  return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]) * 6e4 : 0;
};
const day = (iso, o) => (iso ? new Date(Date.parse(iso) + offMs(o)).toISOString().slice(0, 10) : null);
const r1 = (n) => (typeof n === "number" ? Math.round(n * 10) / 10 : null);

export default async (req, context) => {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer .+/.test(auth)) return json({ error: "Missing Bearer token" }, 401);

  const get = async (path) => {
    const r = await fetch(`${API}${path}?limit=14`, { headers: { Authorization: auth } });
    if (!r.ok) throw Object.assign(new Error(`WHOOP ${path} returned ${r.status}`), { status: r.status });
    return (await r.json()).records || [];
  };

  try {
    const [rec, slp, cyc] = await Promise.all([get("/recovery"), get("/activity/sleep"), get("/cycle")]);
    const days = {};
    const D = (d) => (days[d] ??= { date: d });
    const cycDate = {};

    for (const c of cyc) {
      const d = day(c.start, c.timezone_offset);
      cycDate[c.id] = d;
      if (d && c.score && c.score_state === "SCORED") D(d).strain = r1(c.score.strain);
    }
    for (const r of rec) {
      const d = cycDate[r.cycle_id] || day(r.created_at, r.timezone_offset);
      if (!d || !r.score || r.score_state !== "SCORED") continue;
      Object.assign(D(d), {
        recovery: Math.round(r.score.recovery_score),
        hrv: r1(r.score.hrv_rmssd_milli),
        rhr: Math.round(r.score.resting_heart_rate),
      });
    }
    for (const s of slp) {
      if (s.nap || !s.score || s.score_state !== "SCORED") continue;
      const d = day(s.end, s.timezone_offset);
      if (!d || D(d).sleepHours !== undefined) continue; // keep the main (most recent) sleep per day
      const st = s.score.stage_summary || {};
      D(d).sleepHours = r1(((st.total_in_bed_time_milli || 0) - (st.total_awake_time_milli || 0)) / 3.6e6);
      D(d).sleepPerf = Math.round(s.score.sleep_performance_percentage ?? 0);
    }

    const out = Object.values(days).sort((a, b) => (a.date < b.date ? 1 : -1));
    return json({ days: out, fetched_at: new Date().toISOString() });
  } catch (e) {
    return json({ error: e.message }, e.status || 500);
  }
};
