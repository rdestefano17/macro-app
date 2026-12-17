import webpush from "web-push";
import { getStore } from "@netlify/blobs";

export const config = { schedule: "*/15 * * * *" };

const rec = (r) => (r >= 67 ? "green" : r < 34 ? "red" : "yellow");
const msgAm = (s, td) => {
  const w = s.whoop || {}, g = s.goals;
  return w.date === td && w.recovery != null
    ? [`Recovery ${w.recovery}% (${rec(w.recovery)})`, `${w.hrv ? "HRV " + w.hrv + " ms · " : ""}${w.sleepHours ? "Sleep " + w.sleepHours + "h · " : ""}Target today: ${Math.round(g.cal)} kcal, ${g.p}g protein.`]
    : ["Good morning", `Open Fuel to sync today's recovery. Target: ${Math.round(g.cal)} kcal, ${g.p}g protein.`];
};
const msgPm = (s, td) => {
  const t = s.todayDate === td ? s.today : { cal: 0, p: 0, meals: 0 }, g = s.goals, r = g.cal - t.cal;
  return ["Nutrition check-in", !t.meals ? "Nothing logged today. Tap to log your meals." : r >= 0 ? `${Math.round(r)} kcal left · ${Math.round(Math.max(0, g.p - t.p))}g protein to go.` : `Over target by ${Math.round(-r)} kcal today.`];
};

export default async () => {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT } = process.env;
  if (!pub || !priv) return;
  webpush.setVapidDetails(VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  const store = getStore("fuel");
  const st = await store.get("state", { type: "json" });
  if (!st?.sub || !st.snap) return;
  const s = st.snap;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: s.tz || "UTC", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const td = `${p.year}-${p.month}-${p.day}`, mi = +p.hour * 60 + +p.minute;
  const hm = (v) => { const a = (v || "").split(":"); return +a[0] * 60 + +a[1]; };
  const jobs = [];
  if (s.am && mi >= hm(s.am) && mi < hm(s.am) + 180 && st.sentAm !== td) jobs.push(["am", msgAm(s, td)]);
  if (s.pm && mi >= hm(s.pm) && mi < hm(s.pm) + 180 && st.sentPm !== td) jobs.push(["pm", msgPm(s, td)]);
  for (const [k, [title, body]] of jobs) {
    try {
      await webpush.sendNotification(st.sub, JSON.stringify({ title, body, tag: k }));
      st[k === "am" ? "sentAm" : "sentPm"] = td;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { delete st.sub; await store.setJSON("state", st); return; } // keep widget data
    }
  }
  if (jobs.length) await store.setJSON("state", st);
};
