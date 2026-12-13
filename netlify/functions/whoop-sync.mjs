const API = "https://api.prod.whoop.com/developer/v2";
const json = (b, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const offMs = (o) => {
  const m = /^([+-])(\d\d):?(\d\d)$/.exec(o || "");
  return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]) * 6e4 : 0;
};
const day = (iso, o) => (iso ? new Date(Date.parse(iso) + offMs(o)).toISOString().slice(0, 10) : null);
const r1 = (n) => (typeof n === "number" ? Math.round(n * 10) / 10 : null);
const hrs = (ms) => r1((ms || 0) / 3.6e6);
const kcal = (kj) => (typeof kj === "number" ? Math.round(kj / 4.184) : null);

export default async (req, context) => {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer .+/.test(auth)) return json({ error: "Missing Bearer token" }, 401);
  const get = async (path, n) => {
    const r = await fetch(`${API}${path}?limit=${n}`, { headers: { Authorization: auth } });
    if (!r.ok) throw Object.assign(new Error(`WHOOP ${path} returned ${r.status}`), { status: r.status });
    return (await r.json()).records || [];
  };
  try {
    const [rec, slp, cyc, wk] = await Promise.all([
      get("/recovery", 14), get("/activity/sleep", 14), get("/cycle", 14),
      get("/activity/workout", 20).catch(() => []),
    ]);
    const days = {};
    const D = (d) => (days[d] ??= { date: d });
    const cycDate = {};

    for (const c of cyc) {
      const d = day(c.start, c.timezone_offset);
      cycDate[c.id] = d;
      if (d && c.score && c.score_state === "SCORED") Object.assign(D(d), { strain: r1(c.score.strain), kcal: kcal(c.score.kilojoule) });
    }
    for (const r of rec) {
      const d = cycDate[r.cycle_id] || day(r.created_at, r.timezone_offset);
      if (!d || !r.score || r.score_state !== "SCORED") continue;
      Object.assign(D(d), {
        recovery: Math.round(r.score.recovery_score), hrv: r1(r.score.hrv_rmssd_milli),
        rhr: Math.round(r.score.resting_heart_rate), skinTemp: r1(r.score.skin_temp_celsius), spo2: r1(r.score.spo2_percentage),
      });
    }
    for (const s of slp) {
      if (s.nap || !s.score || s.score_state !== "SCORED") continue;
      const d = day(s.end, s.timezone_offset);
      if (!d || D(d).sleepHours !== undefined) continue;
      const st = s.score.stage_summary || {}, sn = s.score.sleep_needed || {};
      Object.assign(D(d), {
        sleepHours: hrs((st.total_in_bed_time_milli || 0) - (st.total_awake_time_milli || 0)),
        sleepPerf: Math.round(s.score.sleep_performance_percentage ?? 0),
        remH: hrs(st.total_rem_sleep_time_milli), deepH: hrs(st.total_slow_wave_sleep_time_milli),
        sleepEff: r1(s.score.sleep_efficiency_percentage), respRate: r1(s.score.respiratory_rate),
        sleepNeededH: hrs((sn.baseline_milli || 0) + (sn.need_from_sleep_debt_milli || 0) + (sn.need_from_recent_strain_milli || 0) + (sn.need_from_recent_nap_milli || 0)),
        sleepDebtH: hrs(sn.need_from_sleep_debt_milli),
      });
    }
    for (const w of wk) {
      const d = day(w.start, w.timezone_offset);
      if (!d || !w.score || w.score_state !== "SCORED") continue;
      (D(d).workouts ??= []).push({
        sport: w.sport_name || "Workout", strain: r1(w.score.strain),
        mins: Math.round((Date.parse(w.end) - Date.parse(w.start)) / 6e4),
        avgHr: w.score.average_heart_rate ?? null, maxHr: w.score.max_heart_rate ?? null, kcal: kcal(w.score.kilojoule),
      });
    }
    const out = Object.values(days).sort((a, b) => (a.date < b.date ? 1 : -1));
    return json({ days: out, fetched_at: new Date().toISOString() });
  } catch (e) {
    return json({ error: e.message }, e.status || 500);
  }
};
