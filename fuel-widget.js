// Fuel Home Screen widget for Scriptable (iPhone / iPad).
// In Fuel: Settings > Home Screen widget > turn on > Copy widget script.
// In Scriptable: tap +, paste, name it "Fuel". Then long-press the Home Screen,
// add a Scriptable widget (small or medium), tap it and choose the "Fuel" script.
const URL = "__URL__";
const C = { bg1: "#22303F", bg2: "#0B0F19", tx: "#F5F5F4", mu: "#9AA6B6", track: "#2B3645",
  p: "#F43F5E", c: "#F59E0B", f: "#3B82F6", g: "#34D399", y: "#FBBF24", r: "#EF6B6B", cream: "#EFE9DF" };
const col = (h, a) => new Color(h, a == null ? 1 : a);
const fmt = (n) => Math.round(n).toLocaleString("en-US");

async function load() {
  const fm = FileManager.local(), cache = fm.joinPath(fm.documentsDirectory(), "fuel-widget.json");
  try {
    const r = new Request(URL); r.timeoutInterval = 10;
    const d = await r.loadJSON();
    if (d && d.snap) { fm.writeString(cache, JSON.stringify(d)); return d; }
  } catch (e) {}
  return fm.fileExists(cache) ? JSON.parse(fm.readString(cache)) : null;
}
const dayIn = (tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const ago = (ms) => { if (!ms) return ""; const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; };
const recCol = (r) => (r >= 67 ? C.g : r < 34 ? C.r : C.y);

// Calorie ring drawn as an image (Scriptable has no arc primitive, so the arc is a polyline).
function ring(size, frac, color, over) {
  const S = 3, N = size * S, dc = new DrawContext();
  dc.size = new Size(N, N); dc.opaque = false; dc.respectScreenScale = false;
  const w = N * 0.11, R = N / 2 - w / 2 - 2, cx = N / 2, cy = N / 2;
  const arc = (a0, a1, c) => {
    const p = new Path(), steps = Math.max(2, Math.ceil((a1 - a0) / 2));
    const pt = (a) => new Point(cx + R * Math.cos((a - 90) * Math.PI / 180), cy + R * Math.sin((a - 90) * Math.PI / 180));
    p.move(pt(a0)); for (let i = 1; i <= steps; i++) p.addLine(pt(a0 + (a1 - a0) * i / steps));
    dc.addPath(p); dc.setStrokeColor(col(c)); dc.setLineWidth(w); dc.strokePath();
    for (const a of [a0, a1]) { const q = pt(a); dc.setFillColor(col(c)); dc.fillEllipse(new Rect(q.x - w / 2, q.y - w / 2, w, w)); }
  };
  arc(0, 359.9, C.track);
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0.005) arc(0, 360 * f, over ? C.r : color);
  return dc.getImage();
}
function bar(width, frac, color) {
  const S = 3, H = 6 * S, W = width * S, dc = new DrawContext();
  dc.size = new Size(W, H); dc.opaque = false; dc.respectScreenScale = false;
  const p1 = new Path(); p1.addRoundedRect(new Rect(0, 0, W, H), H / 2, H / 2); dc.addPath(p1); dc.setFillColor(col(C.track)); dc.fillPath();
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0.01) { const p2 = new Path(); p2.addRoundedRect(new Rect(0, 0, Math.max(H, W * f), H), H / 2, H / 2); dc.addPath(p2); dc.setFillColor(col(color)); dc.fillPath(); }
  return dc.getImage();
}
function txt(stack, s, size, color, weight) {
  const t = stack.addText(s); t.textColor = col(color || C.tx);
  t.font = weight === "b" ? Font.boldRoundedSystemFont(size) : weight === "m" ? Font.semiboldRoundedSystemFont(size) : Font.mediumSystemFont(size);
  t.lineLimit = 1; t.minimumScaleFactor = 0.6; return t;
}

async function build() {
  const w = new ListWidget(), fam = config.widgetFamily || "medium";
  const g0 = new LinearGradient(); g0.colors = [col(C.bg1), col(C.bg2)]; g0.locations = [0, 1]; w.backgroundGradient = g0;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
  const d = await load();
  if (!d || !d.snap) {
    w.setPadding(14, 14, 14, 14);
    txt(w, "Fuel", 15, C.tx, "b"); w.addSpacer(6);
    txt(w, "Open Fuel once with the widget turned on, then check back.", 12, C.mu).lineLimit = 4;
    return w;
  }
  const s = d.snap, td = dayIn(s.tz), g = s.target || s.goals;
  const t = s.todayDate === td ? s.today : { cal: 0, p: 0, c: 0, f: 0, meals: 0 };
  const left = g.cal - t.cal, over = left < 0, wh = s.whoop || {}, rec = wh.date === td ? wh.recovery : null;
  const macros = [["P", "Protein", g.p - t.p, t.p / g.p, C.p], ["C", "Carbs", g.c - t.c, t.c / g.c, C.c], ["F", "Fat", g.f - t.f, t.f / g.f, C.f]];

  if (fam === "small") {
    w.setPadding(12, 12, 12, 12);
    const top = w.addStack(); top.centerAlignContent();
    txt(top, "FUEL", 11, C.mu, "m"); top.addSpacer();
    if (rec != null) { const dot = top.addText("●"); dot.font = Font.systemFont(9); dot.textColor = col(recCol(rec)); top.addSpacer(3); txt(top, rec + "%", 12, C.tx, "m"); }
    w.addSpacer(4);
    const mid = w.addStack(); mid.addSpacer();
    const img = mid.addImage(ring(74, t.cal / g.cal, C.cream, over)); img.imageSize = new Size(74, 74);
    mid.addSpacer(); w.addSpacer(2);
    const lab = w.addStack(); lab.addSpacer(); txt(lab, over ? fmt(-left) + " over" : fmt(left) + " left", 15, over ? C.r : C.tx, "b"); lab.addSpacer();
    w.addSpacer(4);
    const row = w.addStack(); row.centerAlignContent();
    macros.forEach(([k, , l, , c], i) => { if (i) row.addSpacer(); txt(row, k + " ", 10, c, "b"); txt(row, Math.max(0, Math.round(l)) + "g", 11, C.tx, "m"); });
    return w;
  }

  w.setPadding(14, 16, 14, 16);
  const main = w.addStack(); main.centerAlignContent();
  const left_ = main.addStack(); left_.layoutVertically(); left_.centerAlignContent();
  const ri = left_.addImage(ring(96, t.cal / g.cal, C.cream, over)); ri.imageSize = new Size(96, 96);
  main.addSpacer(16);
  const right = main.addStack(); right.layoutVertically();
  const head = right.addStack(); head.centerAlignContent();
  txt(head, over ? fmt(-left) + " kcal over" : fmt(left) + " kcal left", 17, over ? C.r : C.tx, "b"); head.addSpacer(); txt(head, ago(d.updated), 9, C.mu);
  right.addSpacer(2);
  const sub = right.addStack(); sub.centerAlignContent();
  txt(sub, fmt(t.cal) + " of " + fmt(g.cal), 11, C.mu); sub.addSpacer();
  if (rec != null) { const dot = sub.addText("●"); dot.font = Font.systemFont(9); dot.textColor = col(recCol(rec)); sub.addSpacer(3); txt(sub, "Recovery " + rec + "%", 11, C.tx, "m"); }
  else txt(sub, "Recovery not synced", 11, C.mu);
  right.addSpacer(6);
  macros.forEach(([, name, l, frac, c], i) => {
    if (i) right.addSpacer(5);
    const r = right.addStack(); r.centerAlignContent();
    txt(r, name, 11, C.mu, "m"); r.addSpacer();
    txt(r, l >= 0 ? Math.round(l) + "g left" : Math.round(-l) + "g over", 11, l >= 0 ? C.tx : C.r, "m");
    right.addSpacer(3);
    const bi = right.addImage(bar(170, frac, c)); bi.imageSize = new Size(170, 6);
  });
  return w;
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentMedium();
Script.complete();
