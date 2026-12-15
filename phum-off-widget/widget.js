// Poom's days off, read from the family roster page's public data.
const URL = "https://poom-roster-default-rtdb.asia-southeast1.firebasedatabase.app/rosters/poom-2z9gasrwuw.json";
const SITE = "https://phum-shift.netlify.app/";
const TZ = "Asia/Bangkok", LOC = "th-TH";

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const MINT = "#7DF5D5", NAVY = "#1A1460", RED = "#C8243A";
const S = system({ ground: P("#2B1FA8", "#1D1570"), well: P("#211885", "#150F55"), ink: "#FFFFFF", gray: "#FFFFFFB3", accent: MINT, muted: P("#FFFFFF94", "#FFFFFF82") });
const { t, second, hero, pair, chip, round, well, root: base } = S;

// The roster: day number -> "D" | "N" | "L". Days with no code are free.
const code = (days, d) => days[d] || "O";
const isShift = c => c === "D" || c === "N";
const kindOf = (days, d) => { const c = code(days, d); if (isShift(c)) return c; return code(days, d - 1) === "N" ? "eve" : c === "L" ? "leave" : "free"; };
const cycleOf = (d, cs) => { const p = partsOf(d), start = p.n >= cs ? dayAt(p.year, p.month, cs) : dayAt(p.year, p.month - 1, cs), s = partsOf(start); return { start, end: dayAt(s.year, s.month + 1, cs - 1) }; };
const plan = (st, now) => {
  const days = {}; for (const k of Object.keys(st.days || {})) days[dayOf(k)] = st.days[k];
  const keys = Object.keys(days).map(Number).sort((a, b) => a - b), today = dayOf(now, TZ);
  if (!keys.length) return { today, list: [], next: null, known: false, kindToday: null };
  const end = cycleOf(keys[keys.length - 1], st.cs || 26).end, list = [];
  for (let d = today; d <= end && list.length < 40; d++) { const k = kindOf(days, d); if (!isShift(k)) list.push({ d, k, left: d - today }); }
  const next = list.find(x => x.k !== "eve") || null;
  return { today, list, next, known: today <= end, kindToday: today <= end ? kindOf(days, today) : null, days };
};
const KIND = { free: "ว่างทั้งวัน", leave: "ลา ว่างทั้งวัน", eve: "ว่างตอนเย็น", D: "ทำงานกะเช้า 07-19", N: "ทำงานกะดึก 19-07" };
const ICON = { free: "sun", leave: "sun", eve: "moon" };
const left = x => (x.left === 0 ? "วันนี้" : x.left === 1 ? "พรุ่งนี้" : "อีก " + x.left + " วัน");
const dm = d => sayDay(d, LOC, { day: "numeric", month: "short" });
const wk = d => sayDay(d, LOC, { weekday: "long" });
const wkS = d => sayDay(d, LOC, { weekday: "short", day: "numeric", month: "short" });

// The motif: a calendar leaf, red band over a mint page.
const leaf = (head, o, ...page) => VStack({ spacing: 0, background: MINT, cornerRadius: 16, ...o }, t(head, 15, "bold", { height: 30, maxWidth: "infinity", background: RED, minScale: 0.8 }), VStack({ spacing: 2, ...FULL }, page));
const onLeaf = { color: NAVY };
const days = (x, o) => leaf(wkS(x.d), o, t(KIND[x.k], 15, "regular", { color: NAVY + "CC", height: 20, minScale: 0.9 }), t(left(x), 28, "bold", { ...onLeaf, contentTransition: "numericText", minScale: 0.8, height: 40 }));
const stamp = (text, font, o) => chip(text, font, { color: "#FFFFFF", background: well, padding: 0, ...o });
const mark = x => Icon(ICON[x.k], { font: 17, style: "fill", color: x.k === "eve" ? "#FFFFFFB3" : MINT, label: KIND[x.k] });

widget = {
  layout: 2,
  initialState: { days: {}, cs: 26, at: 0 },
  refreshMinutes: 60,
  async load(ctx) {
    const r = await fetch(URL);
    if (!r.ok) throw new Error("HTTP " + r.status + " for roster: " + (await r.text()).slice(0, 200));
    const j = await r.json();
    if (!j || typeof j !== "object") throw new Error("roster: empty reply");
    const from = dayOf(ctx.now, TZ) - 1, keep = {};
    for (const [k, v] of Object.entries(j.days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && (v === "D" || v === "N" || v === "L") && dayOf(k) >= from) keep[k] = v;
    ctx.state.days = keep; ctx.state.cs = +j.cycleStartDay >= 1 && +j.cycleStartDay <= 28 ? +j.cycleStartDay : 26; ctx.state.at = ctx.now;
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  lockScreen: {
    circular: ctx => { const p = plan(ctx.state, ctx.now), x = p.next; return VStack({ spacing: 0 }, Icon("calendar", { font: 17, label: "วันหยุด" }), Text(x ? (x.left === 0 ? "วันนี้" : x.left + " วัน") : "-", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const p = plan(ctx.state, ctx.now), x = p.next; return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(x ? "หยุด" + left(x) : "ยังไม่มีวันหยุด", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      Text(x ? wkS(x.d) : "รอรอบถัดไป", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const x = plan(ctx.state, ctx.now).next; return Text(x ? "หยุด" + (x.left === 0 ? "วันนี้" : " " + left(x)) : "ยังไม่มีวันหยุด"); },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, xl = f === "extraLarge";
    const p = plan(ctx.state, ctx.now), next = p.next, list = p.list;
    const root = { ...base, spacing: 0, align: "leading", padding: 0 };
    const stale = ctx.state.at && ctx.now - ctx.state.at > 2 * 60 * 60000;
    const refresh = round("arrow-clockwise", "โหลดตารางใหม่", "refresh", {}, { frameAlign: "trailing" });
    const dates = (title, font, rows, withRefresh) => {
      const l = List({ id: "off", spacing: 0 }, Header({ height: 32, padding: { leading: f === "medium" ? 0 : 4, trailing: withRefresh ? 32 : 0 } }, t(title, font, "semibold", { ...LEFT, minScale: 0.8 })), rows);
      return withRefresh ? ZStack({ align: "topTrailing", ...FULL }, l, refresh) : l;
    };
    const empty = (o = {}) => VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "topLeading", padding: 4, ...o },
      Icon("calendar", { font: 28, style: "duotone", color: "#FFFFFF", fill: MINT, label: "ปฏิทิน" }),
      t(Object.keys(ctx.state.days || {}).length ? "ยังไม่มีวันหยุด" : "รอโหลดตาราง", 17, "semibold"),
      second("ในตารางรอบนี้", 15));
    if (f === "small") {
      if (!list.length) return VStack(root, empty());
      return VStack(root, dates("วันหยุด", 15, list.map(x => days(x, { height: H - 64 }))));
    }
    if (f === "medium") {
      if (!next) return HStack({ ...root, spacing: 14 }, empty(), refresh);
      const rest = list.filter(x => x !== next);
      return HStack({ ...root, spacing: 14, align: "top" }, Link(SITE, days(next, { width: 130 })),
        rest.length ? dates("ถัดไป", 15, rest.map(x => HStack({ spacing: 8, height: (H - 68) / 2, frameAlign: "center" },
          pair(wkS(x.d), left(x), 13), mark(x))), false) : VStack({ ...FULL }, refresh, Spacer()));
    }
    // Large and extraLarge: the next full day off leads, every free day after it is a row.
    const top = 108, sw = W - 32, cell = Math.floor((sw - 6 * 8) / 7), strip = xl ? 24 + 36 * 2 + 16 + 16 : 0;
    const room = H - 32 - top - strip - 36, rh = room / Math.max(1, Math.min(7, Math.floor(room / 36)));
    const row = x => Link(SITE, HStack({ spacing: 12, height: rh, frameAlign: "center", padding: { trailing: 4 } },
      stamp(dm(x.d), 15, { width: 76, height: Math.min(30, Math.floor(rh) - 9) }), t(wk(x.d), 15, "semibold", LEFT), mark(x), t(left(x), 15, "semibold", { width: 74, textAlign: "trailing", frameAlign: "trailing" })));
    const todayLine = p.kindToday ? "วันนี้" + KIND[p.kindToday] : "วันนี้ยังไม่มีในตาราง";
    const head = next
      ? HStack({ spacing: 16, height: top, frameAlign: "top" }, Link(SITE, leaf(sayDay(next.d, LOC, { month: "short" }), { width: 96, height: 96 }, t(partsOf(next.d).n, 34, "bold", onLeaf), t(sayDay(next.d, LOC, { weekday: "short" }), 15, "regular", { color: NAVY + "CC" }))),
        VStack({ align: "leading", spacing: 6, ...LEFT }, hero("หยุดเต็มวันครั้งถัดไป", left(next)), second(todayLine), stale ? Text({ date: ctx.state.at, style: "relative", font: 13, color: "#FFFFFF94" }) : null))
      : HStack({ height: top }, empty({ maxHeight: top }));
    // extraLarge: the next 14 days as tiles, free ones bright.
    const tiles = () => {
      const tile = d => { const k = kindOf(p.days || {}, d), off = !isShift(k), full = off && k !== "eve";
        return t(partsOf(d).n, 15, off ? "bold" : "regular", { width: cell, height: 36, textAlign: "center", color: full ? NAVY : off ? "#FFFFFF" : "#FFFFFFB3", background: full ? MINT : off ? "clear" : { color: "#FFFFFF", opacity: 0.12 }, cornerRadius: 10, border: off && !full ? { color: MINT, width: 2 } : undefined }); };
      const wkRow = s => HStack({ spacing: 8 }, Array.from({ length: 7 }, (_, i) => tile(s + i)));
      return VStack({ align: "leading", spacing: 8, height: strip }, t("14 วันข้างหน้า · กรอบ = ว่างตอนเย็น", 15, "regular", { height: 24, color: "#FFFFFFB3", minScale: 0.8 }), wkRow(p.today), wkRow(p.today + 7));
    };
    return VStack(root, head, xl && p.days ? tiles() : xl ? Spacer({ minLength: strip }) : null,
      list.length ? dates("วันว่างทั้งหมด", 17, list.map(row), true) : ZStack({ align: "topTrailing", ...FULL }, VStack({ ...FULL }), refresh));
  },
};
