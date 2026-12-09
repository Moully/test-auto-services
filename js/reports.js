/* Тайлан: орлого, зардал, ашиг, оны төсөөлөл, 3/5 жилийн дундаж — Power BI маягийн самбар.
 *
 * Өгөгдөл хоёр эх сурвалжаас нийлнэ:
 *   1) Бодит өгөгдөл — дууссан захиалга (орлого), агуулахын орлого авалт (бараа худалдан авалт), бүртгэсэн зардал.
 *   2) Жишээ түүх (демо) — өмнөх 5 жилийн сар бүрийн тоо. Салбар, ажилтан, үйлчилгээний тохиргооноос тогтмол
 *      (seed) байдлаар үүсгэнэ, хадгалахгүй. Хуудсан дээр "жишээ" гэж тэмдэглэгдэж, асаах/унтраах боломжтой.
 */
(function () {
  const { esc, $, on, modal, closeModal, toast, formData } = UI;
  const S = Store;

  // ---------- өнгө (dataviz reference palette, light) ----------
  const C = { blue: '#257de0', orange: '#f47230', aqua: '#00b894', yellow: '#f2a600', magenta: '#ee7fac', green: '#008a17', violet: '#6a4ce2', red: '#ec4647', grid: '#e7e7e7', axis: '#c2c2c2', ink: '#191919', ink2: '#666666', blueLight: '#b6d5f8' };
  const MONTHS = ['1-р', '2-р', '3-р', '4-р', '5-р', '6-р', '7-р', '8-р', '9-р', '10-р', '11-р', '12-р'];

  // Зардлын ангилал
  const EXP = [
    { id: 'stock', name: 'Бараа, сэлбэг худалдан авалт' },
    { id: 'maintenance', name: 'Тоног төхөөрөмжийн засвар үйлчилгээ' },
    { id: 'salaries', name: 'Цалин' },
    { id: 'rent', name: 'Түрээс' },
    { id: 'utilities', name: 'Ашиглалт (цахилгаан, дулаан, ус)' },
    { id: 'other', name: 'Бусад' },
  ];

  // ---------- мөнгөн дүнг товч бичих ----------
  function short(n) {
    const a = Math.abs(n), sign = n < 0 ? '−' : '';
    if (a >= 1e9) return sign + (a / 1e9).toFixed(2).replace(/\.?0+$/, '') + ' тэрбум₮';
    if (a >= 1e6) return sign + (a / 1e6).toFixed(1).replace(/\.0$/, '') + ' сая₮';
    if (a >= 1e3) return sign + Math.round(a / 1e3) + ' мян₮';
    return sign + Math.round(a) + '₮';
  }
  const axisFmt = (n) => (Math.abs(n) >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'тэрб' : Math.abs(n) >= 1e6 ? Math.round(n / 1e6) + 'сая' : Math.round(n / 1e3) + 'мян');
  const pct = (x) => (x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(1) + '%');
  const ym = (y, m) => `${y}-${String(m).padStart(2, '0')}`;

  // ---------- тогтмол санамсаргүй тоо (seed) ----------
  function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }

  // ---------- баяр, амралтын өдрүүд ----------
  // Тогтмол огноотой нийтийн амралт + Цагаан сар (сарны тооллоор жил бүр өөр). Хэрэглэгч өөрөө нэмж болно (t.holidays).
  const FIXED_HOLIDAYS = [
    ['01-01', 'Шинэ жил'], ['03-08', 'Эмэгтэйчүүдийн өдөр'], ['06-01', 'Эх үрсийн баяр'],
    ['07-11', 'Наадам'], ['07-12', 'Наадам'], ['07-13', 'Наадам'], ['07-14', 'Наадам'], ['07-15', 'Наадам'],
    ['11-26', 'Тунхагласны өдөр'], ['12-29', 'Тусгаар тогтнолоо сэргээсний өдөр'],
  ];
  // Цагаан сарын шинийн нэгэн (3 өдөр амарна). Өөр онуудыг "Баяр нэмэх"-ээр оруулна.
  const TSAGAAN_SAR = { 2021: '2021-02-12', 2022: '2022-02-02', 2023: '2023-02-21', 2024: '2024-02-10', 2025: '2025-03-01', 2026: '2026-02-18' };
  const addDaysStr = (d, n) => S.addDays(d, n);
  const holCache = {};
  /** { 'YYYY-MM-DD': [{ name, kind: 'public'|'lunar'|'eve'|'custom', id? }] } тухайн онд */
  function holidays(t, year) {
    const key = t.id + year + JSON.stringify(t.holidays || []);
    if (holCache[key]) return holCache[key];
    const map = {};
    const add = (date, h) => { if (date.slice(0, 4) === String(year)) (map[date] = map[date] || []).push(h); };
    FIXED_HOLIDAYS.forEach(([md, name]) => add(`${year}-${md}`, { name, kind: 'public' }));
    [year, year + 1].forEach((y) => {
      const ts = TSAGAAN_SAR[y];
      if (!ts) return;
      add(addDaysStr(ts, -1), { name: 'Битүүн (Цагаан сарын өмнөх өдөр)', kind: 'eve' });
      for (let i = 0; i < 3; i++) add(addDaysStr(ts, i), { name: 'Цагаан сар', kind: 'lunar' });
    });
    (t.holidays || []).forEach((h) => { for (let i = 0; i < (Number(h.days) || 1); i++) add(addDaysStr(h.date, i), { name: h.name, kind: 'custom', id: h.id }); });
    holCache[key] = map;
    return map;
  }
  const holidaysOn = (t, date) => holidays(t, Number(date.slice(0, 4)))[date] || [];
  /** Жишээ түүхэнд баярын нөлөө: амралтын өдөр бараг хаалттай, Цагаан сарын өмнөх 7 хоног машинаа бэлтгэх гэж ачаалал ихтэй */
  function holidayFactor(t, date) {
    const hs = holidaysOn(t, date);
    if (hs.some((h) => h.kind === 'lunar')) return 0.03;
    if (hs.some((h) => h.kind === 'public' || h.kind === 'custom')) return 0.15;
    if (hs.some((h) => h.kind === 'eve')) return 0.5;
    const ts = TSAGAAN_SAR[Number(date.slice(0, 4))];
    if (ts && date < ts && date >= addDaysStr(ts, -8)) return 1.3;
    return 1;
  }

  // ---------- жишээ түүх: салбар бүрийн ӨДӨР бүрийн тоо ----------
  // Улирал: 4–5 (зуны дугуй), 10–11 (өвлийн бэлтгэл) өндөр. Цагаан сар, Наадмын уналт баярын өдрүүдээс өөрөө гарна.
  const SEASON = [0.86, 0.92, 0.95, 1.1, 1.08, 0.98, 0.97, 0.96, 1.06, 1.25, 1.2, 1.0];
  const WEEKDAY = [0.55, 1.05, 1.05, 1.05, 1.05, 1.05, 0.92]; // Ня, Да … Бя
  const CAT_WEIGHT = (cat, m) => {
    if (/Тогтмол/.test(cat)) return 0.38;
    if (/Өвлийн/.test(cat)) return [10, 11, 12, 1].includes(m) ? 0.22 : 0.04;
    if (/Тоормос/.test(cat)) return 0.15;
    if (/Дугуй/.test(cat)) return [4, 5, 10, 11].includes(m) ? 0.24 : 0.08;
    if (/Оношилгоо/.test(cat)) return 0.1;
    if (/Агааржуулалт/.test(cat)) return [6, 7, 8].includes(m) ? 0.12 : 0.02;
    return 0.05;
  };
  function branchProfile(b, i) {
    // Салбарын хэмжээ боксын тоогоор; гурав дахь салбар 2023 оны 3-р сард нээгдсэн гэж үзнэ
    const base = 6.5e6 * b.slots.length;
    return { base, opened: ym(new Date().getFullYear() - 3, 3) && i === 2 ? ym(new Date().getFullYear() - 3, 3) : null, rent: [4.5e6, 3e6, 2.5e6][i] || 2.5e6 };
  }
  const blank = () => ({ revenue: 0, jobs: 0, byCat: {}, stock: 0, maintenance: 0, salaries: 0, rent: 0, utilities: 0, other: 0 });
  const dstr = (y, m, d) => `${ym(y, m)}-${String(d).padStart(2, '0')}`;
  const histCache = {};
  /** branchId → { 'YYYY-MM-DD': record } — өмнөх сар хүртэл (энэ сар бодит өгөгдлөөр) */
  function history(t) {
    const now = new Date();
    const key = t.id + '|' + S.today().slice(0, 7) + '|' + t.branches.map((b) => b.id + b.slots.length).join(',') + '|' + (t.staff || []).length + '|' + JSON.stringify(t.holidays || []);
    if (histCache[key]) return histCache[key];
    const out = {};
    const firstYear = now.getFullYear() - 5;
    const lastMonth = ym(now.getFullYear(), now.getMonth());
    t.branches.forEach((b, bi) => {
      const p = branchProfile(b, bi);
      const r = rng(t.id + b.id);
      const staffN = Math.max(2, (t.staff || []).filter((s) => s.branchId === b.id).length);
      const cats = Array.from(new Set(S.branchServiceIds(b).map((id) => (S.svc(t, id) || {}).category).filter(Boolean)));
      const days = out[b.id] = {};
      for (let y = firstYear; y <= now.getFullYear(); y++) {
        for (let m = 1; m <= 12; m++) {
          const k = ym(y, m);
          if (k > lastMonth) break;
          if (p.opened && k < p.opened) continue;
          const yrs = y - firstYear + (m - 1) / 12;
          let ramp = 1;
          if (p.opened) { const mo = (y - Number(p.opened.slice(0, 4))) * 12 + m - Number(p.opened.slice(5)); ramp = Math.min(1, 0.35 + mo * 0.06); }
          const dim = daysIn(y, m);
          const monthBase = p.base * Math.pow(1.11, yrs) * SEASON[m - 1] * (0.94 + r() * 0.12) * ramp * dim / 30.4;
          const w = cats.map((c) => CAT_WEIGHT(c, m) * (0.85 + r() * 0.3));
          const ws = w.reduce((a, x) => a + x, 0) || 1;
          const ticket = 150000 * Math.pow(1.06, yrs);
          // ердийн 7 хоногийн жингээр нормчилно → баяртай сард нийт орлого бодитоор буурна
          let norm = 0; const wd = [];
          for (let d = 1; d <= dim; d++) { const dow = new Date(y, m - 1, d).getDay(); norm += WEEKDAY[dow]; wd.push(dow); }
          let monthRev = 0;
          const mondays = wd.map((dow, i) => (dow === 1 ? i + 1 : 0)).filter(Boolean);
          for (let d = 1; d <= dim; d++) {
            const date = dstr(y, m, d);
            const rev = monthBase * WEEKDAY[wd[d - 1]] * holidayFactor(t, date) * (0.8 + r() * 0.4) / norm;
            const rec = days[date] = blank();
            rec.revenue = rev; rec.jobs = rev / ticket; monthRev += rev;
            cats.forEach((c, ci) => { rec.byCat[c] = rev * w[ci] / ws; });
          }
          // зардал: түрээс 1-нд, цалин 10, 25-нд, ашиглалт 15-нд, бараа даваа гараг бүр, засвар 12-нд (+ заримдаа том засвар)
          days[dstr(y, m, 1)].rent += p.rent * Math.pow(1.05, Math.floor(yrs));
          const sal = staffN * 1.6e6 * Math.pow(1.08, Math.floor(yrs));
          days[dstr(y, m, 10)].salaries += sal / 2; days[dstr(y, m, 25)].salaries += sal / 2;
          days[dstr(y, m, 15)].utilities += 0.9e6 * ([11, 12, 1, 2, 3].includes(m) ? 1.8 : 1) * (0.9 + r() * 0.2) * (b.slots.length / 4);
          days[dstr(y, m, 20)].other += 0.3e6 * (0.5 + r());
          const stock = monthRev * (0.29 + r() * 0.05);
          mondays.forEach((d) => { days[dstr(y, m, d)].stock += stock / mondays.length; });
          days[dstr(y, m, 12)].maintenance += monthRev * (0.018 + r() * 0.012);
          if (r() < 0.12) days[dstr(y, m, 1 + Math.floor(r() * dim))].maintenance += 1.5e6 + r() * 2.5e6;
        }
      }
    });
    histCache[key] = out;
    return out;
  }

  // ---------- бодит өгөгдлийг өдрөөр ----------
  function actuals(t) {
    const out = {}; // branchId → { 'YYYY-MM-DD': record }
    const rec = (bid, date) => { out[bid] = out[bid] || {}; return out[bid][date] = out[bid][date] || blank(); };
    t.bookings.filter((k) => k.status === 'completed').forEach((k) => {
      const r = rec(k.branchId, k.date);
      r.revenue += k.price; r.jobs++;
      k.serviceIds.forEach((sid) => { const sv = S.svc(t, sid); if (sv) r.byCat[sv.category] = (r.byCat[sv.category] || 0) + sv.price; });
    });
    t.movements.filter((mv) => mv.type === 'receive' && mv.delta > 0).forEach((mv) => {
      const it = S.item(t, mv.itemId);
      rec(mv.branchId, S.toDateStr(new Date(mv.at))).stock += mv.delta * ((it && it.cost) || 0);
    });
    (t.expenses || []).forEach((x) => { rec(x.branchId || '_all', x.date)[x.category] += Number(x.amount) || 0; });
    return out;
  }

  // ---------- тогтмол (давтагдах) зардал ----------
  // Дүрэм: { id, name, category, branchId, amount (сарын), start 'YYYY-MM-DD', end?, season?: { from: 'MM-DD', to: 'MM-DD' } }
  // Улирлын зардал (ж: халаалт 10-01 → 05-15) зөвхөн тэр хугацаанд, эхэлсэн/дууссан сард өдрөөр хувааж тооцно.
  const SEASON_PRESETS = { heating: { from: '10-01', to: '05-15', label: 'Халаалтын улирал (10-р сарын 1 – 5-р сарын 15)' } };
  function daysIn(y, m) { return new Date(y, m, 0).getDate(); }
  function inSeason(season, mmdd) {
    if (!season) return true;
    return season.from <= season.to ? (mmdd >= season.from && mmdd <= season.to) : (mmdd >= season.from || mmdd <= season.to);
  }
  /** Тухайн сард төлөх дүн (идэвхтэй өдрийн тоогоор хувааж) ба эхний идэвхтэй өдөр */
  function recurringMonth(rule, y, m) {
    const dim = daysIn(y, m);
    let active = 0, first = null;
    for (let d = 1; d <= dim; d++) {
      const date = dstr(y, m, d);
      if (date < rule.start) continue;
      if (rule.end && date > rule.end) continue;
      if (!inSeason(rule.season, date.slice(5))) continue;
      active++; if (!first) first = date;
    }
    return { amount: active ? (Number(rule.amount) || 0) * active / dim : 0, first };
  }
  const recurringAmount = (rule, y, m) => recurringMonth(rule, y, m).amount;
  /** Сарын дүнг тухайн сарын эхний идэвхтэй өдөрт бичнэ: branchId → { date: record } */
  function recurringAgg(t) {
    const out = {};
    const now = new Date();
    const lastK = ym(now.getFullYear(), now.getMonth() + 1);
    (t.recurring || []).forEach((rule) => {
      if (!rule.start) return;
      let y = Number(rule.start.slice(0, 4)), m = Number(rule.start.slice(5, 7));
      for (let guard = 0; guard < 240 && ym(y, m) <= lastK; guard++) {
        const { amount, first } = recurringMonth(rule, y, m);
        if (amount) {
          const bid = rule.branchId || '_all';
          out[bid] = out[bid] || {};
          const r = out[bid][first] = out[bid][first] || blank();
          r[rule.category] += amount;
        }
        m++; if (m > 12) { m = 1; y++; }
      }
    });
    return out;
  }

  /** Сонгосон салбар(ууд)-ын ӨДӨР бүрийн нийлбэр: { 'YYYY-MM-DD': record } */
  function daily(t, branchId, withHistory) {
    const sources = [actuals(t)];
    const hist = withHistory ? history(t) : null;
    // тогтмол зардал: жишээ түүхтэй сард давхар тоолохгүй (түүхэнд түрээс, халаалт аль хэдийн орсон)
    const rec = recurringAgg(t);
    if (hist) {
      const histMonths = {};
      Object.entries(hist).forEach(([bid, days]) => Object.keys(days).forEach((d) => { (histMonths[bid] = histMonths[bid] || {})[d.slice(0, 7)] = true; }));
      Object.keys(rec).forEach((bid) => Object.keys(rec[bid]).forEach((d) => {
        const k = d.slice(0, 7);
        const has = bid === '_all' ? t.branches.some((b) => histMonths[b.id] && histMonths[b.id][k]) : histMonths[bid] && histMonths[bid][k];
        if (has) delete rec[bid][d];
      }));
    }
    sources.push(rec);
    if (hist) sources.push(hist);
    const res = {};
    const ids = branchId ? [branchId] : t.branches.map((b) => b.id).concat('_all');
    sources.forEach((src) => ids.forEach((bid) => Object.entries(src[bid] || {}).forEach(([d, r]) => {
      const o = res[d] = res[d] || blank();
      ['revenue', 'jobs', 'stock', 'maintenance', 'salaries', 'rent', 'utilities', 'other'].forEach((f) => { o[f] += r[f] || 0; });
      Object.entries(r.byCat).forEach(([c, v]) => { o.byCat[c] = (o.byCat[c] || 0) + v; });
    })));
    Object.values(res).forEach((o) => { o.expenses = EXP.reduce((a, e) => a + o[e.id], 0); o.profit = o.revenue - o.expenses; });
    return res;
  }
  /** Сараар: { 'YYYY-MM': record } */
  function monthly(t, branchId, withHistory) {
    const res = {};
    Object.entries(daily(t, branchId, withHistory)).forEach(([d, r]) => {
      const o = res[d.slice(0, 7)] = res[d.slice(0, 7)] || Object.assign(blank(), { expenses: 0, profit: 0 });
      ['revenue', 'jobs', 'stock', 'maintenance', 'salaries', 'rent', 'utilities', 'other', 'expenses', 'profit'].forEach((f) => { o[f] += r[f]; });
      Object.entries(r.byCat).forEach(([c, v]) => { o.byCat[c] = (o.byCat[c] || 0) + v; });
    });
    Object.values(res).forEach((o) => { o.jobs = Math.round(o.jobs); });
    return res;
  }
  const empty = () => ({ revenue: 0, jobs: 0, byCat: {}, stock: 0, maintenance: 0, salaries: 0, rent: 0, utilities: 0, other: 0, expenses: 0, profit: 0 });
  function sumMonths(mon, y, fromM, toM) {
    const o = empty();
    for (let m = fromM; m <= toM; m++) {
      const r = mon[ym(y, m)]; if (!r) continue;
      Object.keys(o).forEach((f) => { if (f !== 'byCat') o[f] += r[f]; });
      Object.entries(r.byCat).forEach(([c, v]) => { o.byCat[c] = (o.byCat[c] || 0) + v; });
    }
    return o;
  }

  /** Тухайн оны бүтэн жилийн төсөөлөл: дууссан сарууд бодитоор + үлдсэн сарууд = өнгөрсөн оны мөн сар × өсөлтийн харьцаа */
  function projectYear(mon, y, lastFullMonth) {
    const ytd = sumMonths(mon, y, 1, lastFullMonth);
    const lyYtd = sumMonths(mon, y - 1, 1, lastFullMonth);
    const g = { revenue: lyYtd.revenue ? ytd.revenue / lyYtd.revenue : 1, expenses: lyYtd.expenses ? ytd.expenses / lyYtd.expenses : 1 };
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const act = mon[ym(y, m)] || empty();
      if (m <= lastFullMonth) { months.push({ m, actual: true, revenue: act.revenue, expenses: act.expenses }); continue; }
      const ly = mon[ym(y - 1, m)] || empty();
      months.push({ m, actual: false, partial: act.revenue, revenue: Math.max(act.revenue, ly.revenue * g.revenue), expenses: Math.max(act.expenses, ly.expenses * g.expenses) });
    }
    const revenue = months.reduce((a, x) => a + x.revenue, 0);
    const expenses = months.reduce((a, x) => a + x.expenses, 0);
    return { months, revenue, expenses, profit: revenue - expenses, growth: g.revenue - 1 };
  }

  // ---------- графикийн туслах (SVG) ----------
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  const tipAttr = (html) => `data-tip="${esc(html)}"`;
  const roundTop = (x, y, w, h, r) => {
    if (h <= 0) return '';
    r = Math.min(r, w / 2, h);
    return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
  };

  /**
   * Сар бүрийн хослол график (нэг тэнхлэг): bar, ghost (төсөөлөл), line цувралууд.
   * series: [{ name, color, type: 'bar'|'ghost'|'line', values: [12], dashed }]
   */
  function monthChart(width, series, opts) {
    opts = opts || {};
    const H = opts.height || 260, padL = 54, padR = 10, padT = 14, padB = opts.marks ? 40 : 26;
    const pw = width - padL - padR, ph = H - padT - padB;
    const all = series.flatMap((s) => s.values.filter((v) => v != null));
    const minV = Math.min(0, ...all);
    const max = niceMax(Math.max(...all, 1));
    const min = minV < 0 ? -niceMax(-minV) : 0;
    const y = (v) => padT + ph - ((v - min) / (max - min)) * ph;
    const gw = pw / 12;
    const bars = series.filter((s) => s.type === 'bar' || s.type === 'ghost');
    const barGroups = Array.from(new Set(bars.map((s) => s.slot || s.name)));
    const bw = Math.max(4, Math.min(20, (gw * 0.72) / barGroups.length - 2));
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const v = min + ((max - min) * i) / 4;
      g += `<line x1="${padL}" x2="${width - padR}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.ink2}">${axisFmt(v)}</text>`;
    }
    g += `<line x1="${padL}" x2="${width - padR}" y1="${y(0)}" y2="${y(0)}" stroke="${C.axis}"/>`;
    for (let m = 0; m < 12; m++) {
      const cx = padL + gw * m + gw / 2;
      g += `<text x="${cx}" y="${H - (opts.marks ? 24 : 8)}" text-anchor="middle" font-size="11" fill="${C.ink2}">${m + 1}</text>`;
      if (opts.marks && opts.marks[m]) g += `<text x="${cx}" y="${H - 6}" text-anchor="middle" font-size="12">${opts.marks[m].icon}</text>`;
      // багана бүрийн бар (2px зайтай)
      const total = barGroups.length * (bw + 2) - 2;
      bars.forEach((s) => {
        const v = s.values[m]; if (v == null || v === 0) return;
        const bi = barGroups.indexOf(s.slot || s.name);
        const x = cx - total / 2 + bi * (bw + 2);
        const top = y(Math.max(v, 0)), h = Math.abs(y(v) - y(0));
        g += s.type === 'ghost'
          ? `<path d="${roundTop(x, top, bw, h, 4)}" fill="${s.color}" fill-opacity=".18" stroke="${s.color}" stroke-dasharray="3 2" stroke-width="1.2"/>`
          : `<path d="${roundTop(x, top, bw, h, 4)}" fill="${s.color}"/>`;
      });
    }
    series.filter((s) => s.type === 'line').forEach((s) => {
      const pts = s.values.map((v, m) => (v == null ? null : [padL + gw * m + gw / 2, y(v)]));
      let d = ''; pts.forEach((p, i) => { if (!p) return; d += (d && pts[i - 1] ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); });
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" ${s.dashed ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`;
      pts.forEach((p) => { if (p) g += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`; });
    });
    // hover: сар бүрийн бүх цувралын утга
    for (let m = 0; m < 12; m++) {
      const rows = series.filter((s) => s.values[m] != null).map((s) => `<i style="background:${s.color}"></i>${s.name}: <b>${short(s.values[m])}</b>`).join('<br>');
      const hol = opts.marks && opts.marks[m] ? `<br><span class="tip-hol">${opts.marks[m].icon} ${esc(opts.marks[m].text)}</span>` : '';
      g += `<rect class="hit${opts.clickable ? ' month-hit' : ''}" data-month="${m + 1}" x="${padL + gw * m}" y="${padT}" width="${gw}" height="${H - padT}" fill="transparent" ${tipAttr(`<b>${MONTHS[m]} сар</b><br>${rows}${hol}${opts.clickable ? '<br><span class="tip-hint">Дарж өдрөөр харах →</span>' : ''}`)}/>`;
    }
    return `<svg class="chart-svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="${esc(opts.label || '')}">${g}</svg>`;
  }

  /** Өдөр бүрийн график: орлого, зардал бар + өмнөх оны мөн өдрийн орлого шугам; баярын өдөр сүүдэрлэнэ */
  function dayChart(width, days, opts) {
    const H = 280, padL = 54, padR = 10, padT = 18, padB = 40;
    const pw = width - padL - padR, ph = H - padT - padB;
    const n = days.length;
    const max = niceMax(Math.max(...days.flatMap((d) => [d.revenue, d.expenses, d.ly || 0]), 1));
    const y = (v) => padT + ph - (v / max) * ph;
    const gw = pw / n;
    const bw = Math.max(2, Math.min(9, gw / 2 - 2));
    let g = '';
    // баярын өдрүүдийн сүүдэр (доор нь)
    days.forEach((d, i) => {
      if (!d.hol.length) return;
      const lunar = d.hol.some((h) => h.kind === 'lunar');
      g += `<rect x="${padL + gw * i}" y="${padT}" width="${gw}" height="${ph}" fill="${lunar ? '#fde8e8' : d.hol.every((h) => h.kind === 'eve') ? '#fff4e6' : '#fff0f0'}"/>`;
    });
    for (let i = 0; i <= 4; i++) { const v = (max * i) / 4; g += `<line x1="${padL}" x2="${width - padR}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.ink2}">${axisFmt(v)}</text>`; }
    g += `<line x1="${padL}" x2="${width - padR}" y1="${y(0)}" y2="${y(0)}" stroke="${C.axis}"/>`;
    const WD = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];
    days.forEach((d, i) => {
      const cx = padL + gw * i + gw / 2;
      if (d.revenue > 0) g += `<path d="${roundTop(cx - bw - 1, y(d.revenue), bw, y(0) - y(d.revenue), 3)}" fill="${C.blue}"/>`;
      if (d.expenses > 0) g += `<path d="${roundTop(cx + 1, y(d.expenses), bw, y(0) - y(d.expenses), 3)}" fill="${C.orange}"/>`;
      const showLbl = n <= 16 || d.day === 1 || d.day % (gw < 16 ? 5 : 2) === 0 || d.hol.length;
      if (showLbl) g += `<text x="${cx}" y="${H - 24}" text-anchor="middle" font-size="10.5" fill="${d.dow === 0 || d.dow === 6 ? C.ink2 : C.ink}" font-weight="${d.hol.length ? 700 : 400}">${d.day}</text>`;
      if (d.hol.length) g += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11">${d.hol.some((h) => h.kind === 'lunar') ? '🏮' : d.hol.every((h) => h.kind === 'eve') ? '🌙' : '🎌'}</text>`;
    });
    if (days.some((d) => d.ly != null)) {
      let path = ''; days.forEach((d, i) => { if (d.ly == null) return; path += (path ? 'L' : 'M') + (padL + gw * i + gw / 2).toFixed(1) + ',' + y(d.ly).toFixed(1); });
      g += `<path d="${path}" fill="none" stroke="${C.violet}" stroke-width="2" stroke-linejoin="round"/>`;
    }
    days.forEach((d, i) => {
      const tip = `<b>${d.date} · ${WD[d.dow]}</b>${d.hol.length ? `<br><span class="tip-hol">${esc(Array.from(new Set(d.hol.map((h) => h.name))).join(', '))}</span>` : ''}
        <br><i style="background:${C.blue}"></i>Орлого: <b>${short(d.revenue)}</b>${d.jobs ? ` · ${Math.round(d.jobs)} ажил` : ''}
        <br><i style="background:${C.orange}"></i>Зардал: <b>${short(d.expenses)}</b>${d.expNote ? ` <span class="tip-hint">(${esc(d.expNote)})</span>` : ''}
        ${d.ly != null ? `<br><i style="background:${C.violet}"></i>${opts.lyLabel}: <b>${short(d.ly)}</b>${d.lyHol ? ` <span class="tip-hol">${esc(d.lyHol)}</span>` : ''}` : ''}`;
      g += `<rect class="hit" x="${padL + gw * i}" y="${padT}" width="${gw}" height="${H - padT}" fill="transparent" ${tipAttr(tip)}/>`;
    });
    return `<svg class="chart-svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="Өдөр бүрийн орлого, зардал">${g}</svg>`;
  }

  /** Сар дээр дарахад: тухайн сарын өдөр бүрийн орлого, зардал, баярын өдрүүд, өмнөх онтой харьцуулалт */
  function openMonth(t, Y, M) {
    const dd = daily(t, state.branch || null, state.demo);
    const build = (y, m) => {
      const dim = daysIn(y, m);
      return Array.from({ length: dim }, (_, i) => {
        const date = dstr(y, m, i + 1);
        const r = dd[date] || Object.assign(blank(), { expenses: 0, profit: 0 });
        const parts = EXP.filter((e) => r[e.id] > 0).map((e) => e.name.split(' ')[0].replace(',', ''));
        return { date, day: i + 1, dow: new Date(y, m - 1, i + 1).getDay(), revenue: r.revenue, expenses: r.expenses, jobs: r.jobs, hol: holidaysOn(t, date), expNote: parts.join(', ') };
      });
    };
    const cur = build(Y, M);
    const ly = build(Y - 1, M);
    cur.forEach((d, i) => { if (ly[i]) { d.ly = ly[i].revenue; const lh = ly[i].hol; d.lyHol = lh.length ? Array.from(new Set(lh.map((h) => h.name))).join(', ') : ''; } });
    const sum = (arr, f) => arr.reduce((a, d) => a + (d[f] || 0), 0);
    const tot = { revenue: sum(cur, 'revenue'), expenses: sum(cur, 'expenses'), jobs: sum(cur, 'jobs') };
    const lyt = { revenue: sum(ly, 'revenue'), expenses: sum(ly, 'expenses'), jobs: sum(ly, 'jobs') };
    const offDays = (arr) => arr.filter((d) => d.hol.some((h) => h.kind !== 'eve')).length;
    const holList = (arr) => {
      const groups = [];
      arr.forEach((d) => d.hol.forEach((h) => {
        const g = groups.find((x) => x.name === h.name && x.kind === h.kind && x.to === S.addDays(d.date, -1));
        if (g) { g.to = d.date; g.rev += d.revenue; } else groups.push({ name: h.name, kind: h.kind, id: h.id, from: d.date, to: d.date, rev: d.revenue });
      }));
      return groups;
    };
    const hc = holList(cur), hl = holList(ly);
    const fmtRange = (g) => (g.from === g.to ? `${Number(g.from.slice(8))}` : `${Number(g.from.slice(8))}–${Number(g.to.slice(8))}`);
    const icon = (k) => (k === 'lunar' ? '🏮' : k === 'eve' ? '🌙' : k === 'custom' ? '📌' : '🎌');
    const d = (a, b) => (b ? a / b - 1 : null);
    const tsMonth = (y) => { const ts = TSAGAAN_SAR[y]; return ts ? Number(ts.slice(5, 7)) : null; };
    // Цагаан сар аль сард таарсныг тайлбарлах
    const notes = [];
    if (tsMonth(Y) !== tsMonth(Y - 1) && (tsMonth(Y) === M || tsMonth(Y - 1) === M)) {
      notes.push(tsMonth(Y) === M
        ? `🏮 ${Y} онд Цагаан сар энэ сард таарсан (${Y - 1} онд ${tsMonth(Y - 1) ? tsMonth(Y - 1) + '-р сард' : 'тодорхойгүй'}) — орлого буурах хэвийн.`
        : `🏮 ${Y - 1} онд Цагаан сар энэ сард байсан, ${Y} онд ${tsMonth(Y) ? tsMonth(Y) + '-р сард' : 'тодорхойгүй'} — тиймээс энэ жил энэ сарын орлого өндөр.`);
    }
    if ([2, 3].includes(M) && (!TSAGAAN_SAR[Y] || !TSAGAAN_SAR[Y - 1])) notes.push(`ℹ ${!TSAGAAN_SAR[Y] ? Y : Y - 1} оны Цагаан сарын огноо оруулаагүй байна — доороос "Баяр нэмэх"-ээр оруулна уу.`);
    const off = offDays(cur), offLy = offDays(ly);
    if (off !== offLy) notes.push(`📅 Амралтын өдөр: ${Y} онд ${off}, ${Y - 1} онд ${offLy} — ${off > offLy ? 'ажлын өдөр цөөн' : 'ажлын өдөр олон'}.`);
    const kpi = (label, a, b, invert) => { const x = d(a, b); return `<div class="kpi"><small>${label}</small><b>${label === 'Ажил' ? Math.round(a) : short(a)}</b><span class="small ${x == null ? 'muted' : (x >= 0) !== !!invert ? 'up' : 'down'}">${x == null ? `${Y - 1}: —` : `${x >= 0 ? '▲' : '▼'} ${pct(x)} <span class="muted">${Y - 1} оны ${M}-р сартай</span>`}</span></div>`; };
    const holHtml = (arr, y) => (arr.length ? `<ul class="plain hol-list">${arr.map((g) => `<li><span>${icon(g.kind)} <b>${y}.${M}.${fmtRange(g)}</b> ${esc(g.name)}</span><span class="muted small">орлого ${short(g.rev)}${g.kind === 'custom' && g.id ? ` <button class="icon-btn" data-hol-del="${g.id}" title="Устгах">✕</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="muted small">Баяр, амралтын өдөр алга.</p>');
    const prev = M === 1 ? [Y - 1, 12] : [Y, M - 1];
    const next = M === 12 ? [Y + 1, 1] : [Y, M + 1];
    const now = new Date();
    const hasNext = ym(next[0], next[1]) <= ym(now.getFullYear(), now.getMonth() + 1);
    modal(`${Y} оны ${M}-р сар — өдрөөр`, `
      <div class="month-nav"><button class="btn sm" id="mPrev">‹ ${prev[1]}-р сар</button><span class="muted small">${state.branch ? esc(S.branch(t, state.branch).name) : 'Бүх салбар'}${state.demo ? ' · жишээ түүх орсон' : ''}</span><button class="btn sm" id="mNext" ${hasNext ? '' : 'disabled'}>${next[1]}-р сар ›</button></div>
      <div class="kpis month-kpis">${kpi('Орлого', tot.revenue, lyt.revenue)}${kpi('Зардал', tot.expenses, lyt.expenses, true)}${kpi('Ашиг', tot.revenue - tot.expenses, lyt.revenue - lyt.expenses)}${kpi('Ажил', tot.jobs, lyt.jobs)}</div>
      ${notes.length ? `<div class="notice month-notes">${notes.map((x) => `<div>${esc(x)}</div>`).join('')}</div>` : ''}
      <div class="ch-head"><h4 class="m0">Өдөр бүрийн орлого, зардал</h4>
        <div class="legend small"><span><i class="sw" style="background:${C.blue}"></i>Орлого</span><span><i class="sw" style="background:${C.orange}"></i>Зардал</span><span><i class="lg-line" style="border-color:${C.violet}"></i>${Y - 1} орлого</span><span><i class="sw" style="background:#fde8e8"></i>Баяр</span></div></div>
      <div class="chart" id="dayChart"></div>
      <p class="muted xs">🏮 Цагаан сар · 🎌 Нийтийн амралт · 🌙 Битүүн · 📌 Өөрийн нэмсэн. Зардал сарын тодорхой өдөрт төлөгдөнө (түрээс 1, цалин 10/25, ашиглалт 15, бараа даваа гараг).</p>
      <div class="grid-2 month-hols">
        <div><h4 class="label">${Y} оны ${M}-р сарын баярууд</h4>${holHtml(hc, Y)}</div>
        <div><h4 class="label">${Y - 1} оны ${M}-р сарын баярууд</h4>${holHtml(hl, Y - 1)}</div>
      </div>
      <details class="hol-add"><summary>＋ Баяр, амралтын өдөр нэмэх</summary>
        <form id="holF" class="form-grid">
          <label>Эхлэх огноо<input type="date" name="date" value="${dstr(Y, M, 1)}" required></label>
          <label>Хэдэн өдөр<input type="number" name="days" min="1" max="31" value="1" required></label>
          <label class="span2">Нэр<input name="name" required placeholder="Жишээ нь: Цагаан сар 2027, Чингис хааны өдөр"></label>
          <div class="span2 actions"><button class="btn primary">Нэмэх</button></div>
        </form></details>`, {
      wide: true,
      footer: '<span class="grow"></span><button class="btn" data-close>Хаах</button>',
      bind: (m) => {
        const box = $('#dayChart', m);
        const drawDay = () => { box.innerHTML = dayChart(Math.max(300, box.clientWidth), cur, { lyLabel: `${Y - 1} оны мөн өдөр` }); };
        requestAnimationFrame(drawDay);
        $('#mPrev', m).addEventListener('click', () => openMonth(t, prev[0], prev[1]));
        $('#mNext', m).addEventListener('click', () => hasNext && openMonth(t, next[0], next[1]));
        $('#holF', m).addEventListener('submit', (e) => {
          e.preventDefault();
          const f = formData(e.target);
          t.holidays = t.holidays || [];
          t.holidays.push({ id: S.uid('hol'), date: f.date, days: Number(f.days) || 1, name: f.name.trim() });
          S.save(); toast('Баяр нэмэгдлээ'); App.render(); openMonth(t, Y, M);
        });
        on(m, '[data-hol-del]', 'click', (e, x) => {
          t.holidays = (t.holidays || []).filter((h) => h.id !== x.dataset.holDel);
          S.save(); toast('Баяр устгагдлаа'); App.render(); openMonth(t, Y, M);
        });
      },
    });
  }

  /** Жилийн орлогын бар + 3/5 жилийн дундаж шугам */
  function yearChart(width, years, opts) {
    const H = 270, padL = 54, padR = 118, padT = 22, padB = 26;
    const pw = width - padL - padR, ph = H - padT - padB;
    const max = niceMax(Math.max(...years.map((x) => x.proj || x.value), opts.avg3 || 0, opts.avg5 || 0, 1));
    const y = (v) => padT + ph - (v / max) * ph;
    const gw = pw / years.length;
    const bw = Math.min(46, gw * 0.55);
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = (max * i) / 4; g += `<line x1="${padL}" x2="${width - padR}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.ink2}">${axisFmt(v)}</text>`; }
    g += `<line x1="${padL}" x2="${width - padR}" y1="${y(0)}" y2="${y(0)}" stroke="${C.axis}"/>`;
    years.forEach((x, i) => {
      const cx = padL + gw * i + gw / 2, bx = cx - bw / 2;
      if (x.proj) g += `<path d="${roundTop(bx, y(x.proj), bw, y(0) - y(x.proj), 4)}" fill="${C.blue}" fill-opacity=".18" stroke="${C.blue}" stroke-dasharray="3 2" stroke-width="1.2"/>`;
      g += `<path d="${roundTop(bx, y(x.value), bw, y(0) - y(x.value), 4)}" fill="${C.blue}"/>`;
      const top = y(x.proj || x.value);
      g += `<text x="${cx}" y="${top - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="${C.ink}">${short(x.proj || x.value).replace('₮', '')}</text>`;
      g += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${C.ink2}">${x.year}${x.proj ? '*' : ''}</text>`;
      g += `<rect class="hit" x="${padL + gw * i}" y="${padT}" width="${gw}" height="${ph}" fill="transparent" ${tipAttr(`<b>${x.year} он</b><br>Орлого: <b>${short(x.value)}</b>${x.proj ? `<br>Төсөөлөл: <b>${short(x.proj)}</b>` : ''}${x.growth != null ? `<br>Өсөлт: <b>${pct(x.growth)}</b>` : ''}`)}/>`;
    });
    [['avg3', '3 жилийн дундаж', C.orange, '6 4'], ['avg5', '5 жилийн дундаж', C.violet, '2 3']].forEach(([k, name, col, dash]) => {
      if (!opts[k]) return;
      g += `<line x1="${padL}" x2="${width - padR}" y1="${y(opts[k])}" y2="${y(opts[k])}" stroke="${col}" stroke-width="2" stroke-dasharray="${dash}"/>`;
      g += `<text x="${width - padR + 6}" y="${y(opts[k]) + (k === 'avg5' ? 14 : -4)}" font-size="11" fill="${C.ink}">${name.split(' ')[0]} жил: ${short(opts[k]).replace('₮', '').replace('тэрбум', 'тэрб')}</text>`;
    });
    return `<svg class="chart-svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="Жилийн орлого">${g}</svg>`;
  }

  /** Хэвтээ бар (ангилал, салбар) — нэг өнгө, утгыг шууд бичнэ */
  function hbars(rows, color) {
    const max = Math.max(...rows.map((r) => r.value), 1);
    return `<div class="hbars">${rows.map((r) => `<div class="hb-row" ${tipAttr(`<b>${esc(r.label)}</b><br>${short(r.value)}${r.share != null ? ` · ${(r.share * 100).toFixed(1)}%` : ''}`)}>
      <span class="hb-label">${esc(r.label)}</span>
      <span class="hb-track"><span class="hb-bar" style="width:${Math.max(1, (r.value / max) * 100)}%;background:${color}"></span></span>
      <span class="hb-val">${short(r.value)}${r.share != null ? `<small>${(r.share * 100).toFixed(0)}%</small>` : ''}</span></div>`).join('')}</div>`;
  }

  // ---------- хуудас ----------
  const state = { year: null, branch: '', demo: true };

  function render(el, params) {
    const t = S.tenant();
    const now = new Date();
    const curY = now.getFullYear();
    state.year = Number(params.get('year')) || curY;
    state.branch = params.get('branch') || '';
    state.demo = params.get('demo') !== '0';
    const Y = state.year;
    const isCur = Y === curY;
    // KPI-ийн хугацаа: жишээ түүхтэй үед дууссан сар хүртэл (өмнөх онтой шударга харьцуулна);
    // зөвхөн бодит өгөгдөлтэй үед энэ сарыг ч оруулна (бодит бүртгэл ихэвчлэн энэ сард л байдаг)
    const lastFull = isCur ? (state.demo ? Math.max(1, now.getMonth()) : now.getMonth() + 1) : 12;
    const mon = monthly(t, state.branch || null, state.demo);
    const years = []; for (let y = curY - 5; y <= curY; y++) years.push(y);
    const yearTotals = years.map((y) => ({ y, ...sumMonths(mon, y, 1, 12) }));
    const full = yearTotals.filter((x) => x.y < curY && x.revenue > 0);
    const avg = (arr, f) => (arr.length ? arr.reduce((a, x) => a + x[f], 0) / arr.length : 0);
    const last3 = full.slice(-3), last5 = full.slice(-5);
    const proj = projectYear(mon, curY, now.getMonth());

    // KPI: сонгосон оны (одоогийн он бол дууссан сар хүртэл) өмнөх оны мөн үетэй харьцуулна
    const cur = sumMonths(mon, Y, 1, lastFull);
    const prev = sumMonths(mon, Y - 1, 1, lastFull);
    const thisMonth = isCur ? (mon[ym(Y, now.getMonth() + 1)] || empty()) : null;
    const delta = (a, b) => (b ? a / b - 1 : null);
    const period = lastFull === 12 ? `${Y} он (бүтэн жил)` : `${Y} он, 1–${lastFull} сар`;
    const kpi = (label, val, d, sub, invert) => `<div class="kpi rp-kpi"><small>${label}</small><b>${val}</b>
      <span class="small ${d == null ? 'muted' : (d >= 0) !== !!invert ? 'up' : 'down'}">${d == null ? (sub || '') : `${d >= 0 ? '▲' : '▼'} ${pct(d)} <span class="muted">өмнөх оны мөн үеэс</span>`}</span>
      ${d != null && sub ? `<span class="muted xs">${sub}</span>` : ''}</div>`;
    const margin = cur.revenue ? cur.profit / cur.revenue : 0;

    // сар бүрийн цуврал
    const mv = (y, f) => Array.from({ length: 12 }, (_, i) => { const r = mon[ym(y, i + 1)]; return r ? r[f] : null; });
    const revThis = mv(Y, 'revenue').map((v, i) => (isCur && i + 1 > lastFull + 1 ? null : v));
    const revLast = mv(Y - 1, 'revenue');
    const ghost = isCur ? proj.months.map((x) => (x.actual ? null : x.revenue)) : Array(12).fill(null);
    // ашиг/зардлын график зөвхөн бүтэн сараар (дуусаагүй сард цалин, түрээс ороогүй тул)
    const fullOnly = (arr) => arr.map((v, i) => (isCur && i + 1 > lastFull ? null : v));
    const revFull = fullOnly(mv(Y, 'revenue'));
    const expThis = fullOnly(mv(Y, 'expenses'));
    const profThis = fullOnly(mv(Y, 'profit'));

    const expRows = EXP.map((e) => ({ label: e.name, value: cur[e.id] })).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
    const expTotal = expRows.reduce((a, r) => a + r.value, 0) || 1;
    expRows.forEach((r) => { r.share = r.value / expTotal; });
    const catRows = Object.entries(cur.byCat).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
    const catTotal = catRows.reduce((a, r) => a + r.value, 0) || 1;
    catRows.forEach((r) => { r.share = r.value / catTotal; });
    const brRows = state.branch ? [] : t.branches.map((b) => { const m = monthly(t, b.id, state.demo); const s = sumMonths(m, Y, 1, lastFull); return { b, ...s }; });

    const link = (o) => { const p = new URLSearchParams(params.toString()); Object.entries(o).forEach(([k, v]) => (v === '' || v == null ? p.delete(k) : p.set(k, v))); return '#/admin/reports?' + p.toString(); };
    const demoNote = state.demo ? `<span class="pill pill-amber" title="Өмнөх онуудын тоо нь туршилтын жишээ өгөгдөл">Жишээ түүх орсон</span>` : '';

    el.innerHTML = `
      <div class="page-head"><div><h1>Тайлан</h1><p class="muted">Орлого, зардал, ашиг, оны төсөөлөл, олон жилийн дундаж. ${period}${state.branch ? ' · ' + esc(S.branch(t, state.branch).name) : ' · бүх салбар'} ${demoNote}</p></div>
        <div class="row"><button class="btn" id="rpExpense">＋ Зардал бүртгэх</button><button class="btn" id="rpExcel">⬇ Excel</button></div></div>
      <div class="filters rp-filters">
        <label>Он<select id="rpYear">${years.slice().reverse().map((y) => `<option value="${y}" ${y === Y ? 'selected' : ''}>${y}${y === curY ? ' (энэ жил)' : ''}</option>`).join('')}</select></label>
        <label>Салбар<select id="rpBranch"><option value="">Бүх салбар</option>${t.branches.map((b) => `<option value="${b.id}" ${state.branch === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
        <label class="check rp-demo"><input type="checkbox" id="rpDemo" ${state.demo ? 'checked' : ''}> Өмнөх онуудын жишээ түүхийг оруулах</label>
      </div>

      <div class="kpis rp-kpis">
        ${kpi('Орлого', short(cur.revenue), delta(cur.revenue, prev.revenue))}
        ${kpi('Нийт зардал', short(cur.expenses), delta(cur.expenses, prev.expenses), '', true)}
        ${kpi('Цэвэр ашиг', short(cur.profit), delta(cur.profit, prev.profit), `Ашгийн хувь ${(margin * 100).toFixed(1)}%`)}
        ${kpi('Гүйцэтгэсэн ажил', cur.jobs.toLocaleString('en-US'), delta(cur.jobs, prev.jobs), `Дундаж чек ${short(cur.jobs ? cur.revenue / cur.jobs : 0)}`)}
        ${kpi('Бараа, сэлбэг худалдан авалт', short(cur.stock), delta(cur.stock, prev.stock), `Орлогын ${cur.revenue ? (cur.stock / cur.revenue * 100).toFixed(0) : 0}%`, true)}
        ${kpi('Засвар үйлчилгээний зардал', short(cur.maintenance), delta(cur.maintenance, prev.maintenance), 'Тоног төхөөрөмж', true)}
      </div>

      <div class="grid-2 rp-top">
        <section class="card rp-hero">
          <small class="muted">${curY} оны бүтэн жилийн төсөөлөл</small>
          <div class="hero-num">${short(proj.revenue)}</div>
          <div class="small">орлого · ашиг <b>${short(proj.profit)}</b> (${proj.revenue ? (proj.profit / proj.revenue * 100).toFixed(1) : 0}%)</div>
          <div class="small">${yearTotals[4].revenue ? `${curY - 1} онтой харьцуулахад <b class="${proj.revenue >= yearTotals[4].revenue ? 'up' : 'down'}">${pct(proj.revenue / yearTotals[4].revenue - 1)}</b>` : ''}</div>
          <p class="muted xs">Арга: дууссан ${now.getMonth()} сар бодитоор + үлдсэн сарууд = ${curY - 1} оны мөн сар × оны эхнээс хойших өсөлт (${pct(proj.growth)}).${thisMonth ? ` Энэ сард одоогоор ${short(thisMonth.revenue)}.` : ''}</p>
        </section>
        <section class="card rp-avg">
          <h3>Олон жилийн дундаж <span class="muted small">(бүтэн жилүүд)</span></h3>
          <table class="table compact rp-avg-t"><thead><tr><th></th><th class="num">Орлого</th><th class="num">Зардал</th><th class="num">Ашиг</th></tr></thead><tbody>
            <tr><td>${curY - 1} он</td><td class="num">${short(yearTotals[4].revenue)}</td><td class="num">${short(yearTotals[4].expenses)}</td><td class="num">${short(yearTotals[4].profit)}</td></tr>
            <tr><td><i class="lg-line" style="border-color:${C.orange}"></i>3 жилийн дундаж <span class="muted xs">(${last3.map((x) => x.y).join(', ') || '—'})</span></td><td class="num">${short(avg(last3, 'revenue'))}</td><td class="num">${short(avg(last3, 'expenses'))}</td><td class="num">${short(avg(last3, 'profit'))}</td></tr>
            <tr><td><i class="lg-line dotted" style="border-color:${C.violet}"></i>5 жилийн дундаж <span class="muted xs">(${last5.length} жил)</span></td><td class="num">${short(avg(last5, 'revenue'))}</td><td class="num">${short(avg(last5, 'expenses'))}</td><td class="num">${short(avg(last5, 'profit'))}</td></tr>
            <tr><td>Жилийн дундаж өсөлт <span class="muted xs">(CAGR)</span></td><td class="num" colspan="3">${last5.length >= 2 && last5[0].revenue ? pct(Math.pow(last5[last5.length - 1].revenue / last5[0].revenue, 1 / (last5.length - 1)) - 1) : '—'}</td></tr>
          </tbody></table>
        </section>
      </div>

      <section class="card"><div class="ch-head"><h3>Сар бүрийн орлого: ${Y} ба ${Y - 1} <span class="muted small">· сар дээр дарж өдрөөр харна</span></h3>
        <div class="legend small"><span><i class="sw" style="background:${C.blue}"></i>${Y}</span>${isCur ? `<span><i class="sw ghost" style="border-color:${C.blue}"></i>Төсөөлөл</span>` : ''}<span><i class="lg-line" style="border-color:${C.orange}"></i>${Y - 1}</span><span>🏮 Цагаан сар</span><span>🎌 Амралт</span></div></div>
        <div class="chart" data-chart="rev"></div></section>

      <section class="card"><div class="ch-head"><h3>Орлого, зардал, ашиг — ${Y}</h3>
        <div class="legend small"><span><i class="sw" style="background:${C.blue}"></i>Орлого</span><span><i class="sw" style="background:${C.orange}"></i>Зардал</span><span><i class="lg-line" style="border-color:${C.green}"></i>Ашиг</span></div></div>
        <div class="chart" data-chart="pl"></div></section>

      <section class="card"><div class="ch-head"><h3>Жилийн орлого ${curY - 5}–${curY}</h3>
        <div class="legend small"><span><i class="sw" style="background:${C.blue}"></i>Орлого</span><span><i class="sw ghost" style="border-color:${C.blue}"></i>${curY} төсөөлөл</span><span><i class="lg-line" style="border-color:${C.orange}"></i>3 жилийн дундаж</span><span><i class="lg-line dotted" style="border-color:${C.violet}"></i>5 жилийн дундаж</span></div></div>
        <div class="chart" data-chart="years"></div>
        <p class="muted xs">* ${curY} он: бараан хэсэг нь одоогийн бодит орлого, тасархай хүрээ нь бүтэн жилийн төсөөлөл.</p></section>

      <div class="grid-2">
        <section class="card"><h3>Зардлын бүтэц <span class="muted small">${period}</span></h3>${expRows.length ? hbars(expRows, C.orange) : '<p class="muted">Зардал алга.</p>'}</section>
        <section class="card"><h3>Үйлчилгээний ангиллаар орлого</h3>${catRows.length ? hbars(catRows, C.blue) : '<p class="muted">Орлого алга.</p>'}</section>
      </div>
      ${brRows.length ? `<section class="card"><h3>Салбараар <span class="muted small">${period}</span></h3>
        <table class="table"><thead><tr><th>Салбар</th><th class="num">Орлого</th><th class="num">Зардал</th><th class="num">Ашиг</th><th class="num">Ашгийн хувь</th><th class="num">Ажил</th><th>Орлогын хувь</th></tr></thead><tbody>
        ${brRows.map((r) => `<tr><td><b>${esc(r.b.name)}</b></td><td class="num">${short(r.revenue)}</td><td class="num">${short(r.expenses)}</td><td class="num ${r.profit < 0 ? 'neg' : ''}">${short(r.profit)}</td><td class="num">${r.revenue ? (r.profit / r.revenue * 100).toFixed(1) : 0}%</td><td class="num">${r.jobs.toLocaleString('en-US')}</td>
          <td><span class="share"><i style="width:${cur.revenue ? (r.revenue / cur.revenue * 100) : 0}%;background:${C.blue}"></i></span> <span class="small">${cur.revenue ? (r.revenue / cur.revenue * 100).toFixed(0) : 0}%</span></td></tr>`).join('')}
        </tbody></table></section>` : ''}

      <section class="card"><h3>Жилийн хураангуй</h3>
        <table class="table rp-years"><thead><tr><th>Он</th><th class="num">Орлого</th><th class="num">Зардал</th><th class="num">Үүнээс бараа</th><th class="num">Үүнээс засвар</th><th class="num">Ашиг</th><th class="num">Ашгийн хувь</th><th class="num">Ажил</th><th class="num">Өсөлт</th></tr></thead><tbody>
          ${yearTotals.map((x, i) => { const p = yearTotals[i - 1]; const g = p && p.revenue ? x.revenue / p.revenue - 1 : null; return x.revenue || x.expenses ? `<tr class="${x.y === Y ? 'sel' : ''}"><td><b>${x.y}</b>${x.y === curY ? ` <span class="muted xs">(1–${now.getMonth() + 1} сар)</span>` : ''}</td><td class="num">${short(x.revenue)}</td><td class="num">${short(x.expenses)}</td><td class="num">${short(x.stock)}</td><td class="num">${short(x.maintenance)}</td><td class="num ${x.profit < 0 ? 'neg' : ''}">${short(x.profit)}</td><td class="num">${x.revenue ? (x.profit / x.revenue * 100).toFixed(1) : 0}%</td><td class="num">${x.jobs.toLocaleString('en-US')}</td><td class="num">${x.y === curY ? '' : pct(g)}</td></tr>` : ''; }).join('')}
          <tr class="proj"><td><b>${curY}</b> <span class="muted xs">төсөөлөл</span></td><td class="num">${short(proj.revenue)}</td><td class="num">${short(proj.expenses)}</td><td></td><td></td><td class="num">${short(proj.profit)}</td><td class="num">${proj.revenue ? (proj.profit / proj.revenue * 100).toFixed(1) : 0}%</td><td></td><td class="num">${yearTotals[4].revenue ? pct(proj.revenue / yearTotals[4].revenue - 1) : ''}</td></tr>
          <tr class="avg"><td>3 жилийн дундаж</td><td class="num">${short(avg(last3, 'revenue'))}</td><td class="num">${short(avg(last3, 'expenses'))}</td><td class="num">${short(avg(last3, 'stock'))}</td><td class="num">${short(avg(last3, 'maintenance'))}</td><td class="num">${short(avg(last3, 'profit'))}</td><td class="num">${avg(last3, 'revenue') ? (avg(last3, 'profit') / avg(last3, 'revenue') * 100).toFixed(1) : 0}%</td><td class="num">${Math.round(avg(last3, 'jobs')).toLocaleString('en-US')}</td><td></td></tr>
          <tr class="avg"><td>5 жилийн дундаж</td><td class="num">${short(avg(last5, 'revenue'))}</td><td class="num">${short(avg(last5, 'expenses'))}</td><td class="num">${short(avg(last5, 'stock'))}</td><td class="num">${short(avg(last5, 'maintenance'))}</td><td class="num">${short(avg(last5, 'profit'))}</td><td class="num">${avg(last5, 'revenue') ? (avg(last5, 'profit') / avg(last5, 'revenue') * 100).toFixed(1) : 0}%</td><td class="num">${Math.round(avg(last5, 'jobs')).toLocaleString('en-US')}</td><td></td></tr>
        </tbody></table></section>

      ${holidaySection(t, Y)}
      <section class="card"><div class="row-between"><h3>Тогтмол зардал <span class="muted small">(сар бүр автоматаар тооцогдоно)</span></h3><button class="btn sm primary" id="rcAdd">＋ Тогтмол зардал</button></div>
        ${recurringList(t)}</section>
      <section class="card"><div class="row-between"><h3>Бүртгэсэн зардал</h3><span class="muted small">Бараа худалдан авалтыг агуулахын "Орлого"-оос автоматаар тооцно</span></div>
        ${expenseList(t)}</section>`;

    // графикуудыг контейнерийн өргөнөөр зурна (утсан дээр уншигдахуйц)
    const draw = () => {
      el.querySelectorAll('[data-chart]').forEach((box) => {
        const w = Math.max(300, box.clientWidth);
        const marks = Array.from({ length: 12 }, (_, i) => {
          const hs = []; const dim = daysIn(Y, i + 1);
          for (let d = 1; d <= dim; d++) holidaysOn(t, dstr(Y, i + 1, d)).forEach((h) => { if (h.kind !== 'eve' && !hs.includes(h.name)) hs.push(h.name); });
          return hs.length ? { icon: hs.includes('Цагаан сар') ? '🏮' : '🎌', text: hs.join(', ') } : null;
        });
        if (box.dataset.chart === 'rev') box.innerHTML = monthChart(w, [
          { name: String(Y), color: C.blue, type: 'bar', values: revThis, slot: 'a' },
          ...(isCur ? [{ name: 'Төсөөлөл', color: C.blue, type: 'ghost', values: ghost, slot: 'a' }] : []),
          { name: String(Y - 1), color: C.orange, type: 'line', values: revLast },
        ], { label: 'Сар бүрийн орлого', marks, clickable: true });
        if (box.dataset.chart === 'pl') box.innerHTML = monthChart(w, [
          { name: 'Орлого', color: C.blue, type: 'bar', values: revFull },
          { name: 'Зардал', color: C.orange, type: 'bar', values: expThis },
          { name: 'Ашиг', color: C.green, type: 'line', values: profThis },
        ], { label: 'Орлого, зардал, ашиг', marks, clickable: true });
        if (box.dataset.chart === 'years') box.innerHTML = yearChart(w, yearTotals.filter((x) => x.revenue > 0).map((x, i, arr) => ({
          year: x.y, value: x.revenue, proj: x.y === curY ? proj.revenue : null, growth: i ? x.revenue / arr[i - 1].revenue - 1 : null,
        })), { avg3: avg(last3, 'revenue'), avg5: avg(last5, 'revenue') });
      });
    };
    requestAnimationFrame(draw);
    clearTimeout(state.rz);
    window.onresize = () => { clearTimeout(state.rz); state.rz = setTimeout(() => { if (document.body.contains(el) && location.hash.startsWith('#/admin/reports')) draw(); }, 150); };

    on(el, '[data-open-month]', 'click', (e, b) => openMonth(t, Y, Number(b.dataset.openMonth)));
    // сар дээр дарвал өдрөөр харна
    el.querySelectorAll('[data-chart="rev"], [data-chart="pl"]').forEach((box) => box.addEventListener('click', (e) => {
      const hit = e.target.closest('[data-month]');
      if (hit) { document.querySelectorAll('.chart-tip').forEach((x) => x.remove()); openMonth(t, Y, Number(hit.dataset.month)); }
    }));
    $('#rpYear', el).addEventListener('change', (e) => { location.hash = link({ year: e.target.value }); });
    $('#rpBranch', el).addEventListener('change', (e) => { location.hash = link({ branch: e.target.value }); });
    $('#rpDemo', el).addEventListener('change', (e) => { location.hash = link({ demo: e.target.checked ? '' : '0' }); });
    $('#rpExpense', el).addEventListener('click', () => expenseModal(t));
    $('#rpExcel', el).addEventListener('click', () => exportExcel(t, mon, yearTotals, proj, Y, last3, last5));
    $('#rcAdd', el).addEventListener('click', () => recurringModal(t, null));
    on(el, '[data-rc-edit]', 'click', (e, x) => recurringModal(t, (t.recurring || []).find((r) => r.id === x.dataset.rcEdit)));
    on(el, '[data-exp-del]', 'click', (e, x) => {
      if (!confirm('Энэ зардлыг устгах уу?')) return;
      t.expenses = (t.expenses || []).filter((q) => q.id !== x.dataset.expDel);
      S.save(); App.render(); toast('Зардал устгагдлаа');
    });
  }

  // ---------- тухайн оны баярын жагсаалт ----------
  function holidaySection(t, Y) {
    const map = holidays(t, Y);
    const dd = daily(t, state.branch || null, state.demo);
    const groups = [];
    Object.keys(map).sort().forEach((date) => map[date].forEach((h) => {
      const g = groups.find((x) => x.name === h.name && x.kind === h.kind && x.to === S.addDays(date, -1));
      const rev = (dd[date] || {}).revenue || 0;
      if (g) { g.to = date; g.rev += rev; g.n++; } else groups.push({ name: h.name, kind: h.kind, id: h.id, from: date, to: date, rev, n: 1 });
    }));
    const icon = (k) => (k === 'lunar' ? '🏮' : k === 'eve' ? '🌙' : k === 'custom' ? '📌' : '🎌');
    const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
    return `<section class="card"><div class="row-between"><h3>Баяр, амралтын өдрүүд — ${Y} <span class="muted small">(сар дээр дарж нөлөөг харна)</span></h3></div>
      ${TSAGAAN_SAR[Y] ? '' : `<div class="notice warn small">${Y} оны Цагаан сарын огноо оруулаагүй байна. Тухайн сар дээр дараад "Баяр нэмэх"-ээр оруулна уу.</div>`}
      <div class="hol-chips">${groups.map((g) => `<button type="button" class="hol-chip ${g.kind}" data-open-month="${Number(g.from.slice(5, 7))}" title="${esc(g.name)} — ${g.n} өдөр, орлого ${short(g.rev)}">
        <span>${icon(g.kind)}</span><b>${md(g.from)}${g.to !== g.from ? '–' + md(g.to) : ''}</b> ${esc(g.name)}</button>`).join('')}</div></section>`;
  }

  // ---------- тогтмол зардлын жагсаалт, маягт ----------
  const seasonText = (s) => (s ? `${Number(s.from.slice(0, 2))}-р сарын ${Number(s.from.slice(3))} – ${Number(s.to.slice(0, 2))}-р сарын ${Number(s.to.slice(3))}` : 'Жилийн турш');
  function recurringList(t) {
    const list = t.recurring || [];
    if (!list.length) return `<p class="muted small">Түрээс, халаалт, цалин, интернэт зэрэг сар бүр давтагддаг зардлаа нэг удаа бүртгэвэл тайланд сар бүр автоматаар орно.</p>`;
    const now = new Date();
    return `<table class="table compact"><thead><tr><th>Нэр</th><th>Ангилал</th><th>Салбар</th><th class="num">Сарын дүн</th><th>Хугацаа</th><th>Улирал</th><th class="num">Энэ сар</th><th></th></tr></thead><tbody>
      ${list.map((r) => {
        const thisMonth = recurringAmount(r, now.getFullYear(), now.getMonth() + 1);
        return `<tr><td><b>${esc(r.name)}</b></td><td>${esc((EXP.find((e) => e.id === r.category) || {}).name || r.category)}</td><td>${esc(r.branchId ? (S.branch(t, r.branchId) || {}).name || '' : 'Бүх салбар')}</td>
          <td class="num"><b>${UI.money(r.amount)}</b></td><td class="small">${UI.fmtDate(r.start)}-аас${r.end ? ` ${UI.fmtDate(r.end)} хүртэл` : ''}</td>
          <td class="small">${r.season ? '🔥 ' : ''}${esc(seasonText(r.season))}</td>
          <td class="num ${thisMonth ? '' : 'muted'}">${thisMonth ? UI.money(Math.round(thisMonth)) : 'төлөхгүй'}</td>
          <td class="right"><button class="btn sm" data-rc-edit="${r.id}">Засах</button></td></tr>`;
      }).join('')}</tbody></table>`;
  }
  function recurringModal(t, rule) {
    const isNew = !rule;
    const now = new Date();
    const firstOfMonth = ym(now.getFullYear(), now.getMonth() + 1) + '-01';
    const r = rule || { name: '', category: 'rent', branchId: '', amount: '', start: firstOfMonth, end: '', season: null };
    const st = { season: r.season ? Object.assign({}, r.season) : null };
    const preview = (m) => {
      const f = $('#rcF', m);
      const tmp = { amount: Number(f.elements.amount.value) || 0, start: f.elements.start.value || firstOfMonth, end: f.elements.end.value || '', season: st.season };
      const y = Number(tmp.start.slice(0, 4));
      $('#rcPrev', m).innerHTML = `<div class="rc-months">${Array.from({ length: 12 }, (_, i) => {
        const mm = Number(tmp.start.slice(5, 7)) + i; const yy = y + Math.floor((mm - 1) / 12); const m1 = ((mm - 1) % 12) + 1;
        const a = recurringAmount(tmp, yy, m1);
        return `<div class="rc-m ${a ? (a < tmp.amount - 0.5 ? 'part' : 'on') : 'off'}" title="${yy}-${m1}: ${UI.money(Math.round(a))}"><small>${m1}-р</small><b>${a ? Reports.short(a).replace('₮', '') : '—'}</b></div>`;
      }).join('')}</div><p class="muted xs">Эхний 12 сар. Тод = бүтэн сар, цайвар = хэсэгчилсэн сар (өдрөөр хуваасан), "—" = төлөхгүй.</p>`;
      $('#rcSeasonBox', m).hidden = !st.season;
    };
    modal(isNew ? 'Тогтмол зардал нэмэх' : r.name + ' — засах', `
      <div class="rc-presets">
        <span class="muted small">Хурдан сонгох:</span>
        <button type="button" class="btn sm" data-preset="rent">🏢 Түрээс</button>
        <button type="button" class="btn sm" data-preset="heating">🔥 Халаалт (10/1 – 5/15)</button>
        <button type="button" class="btn sm" data-preset="power">⚡ Цахилгаан</button>
        <button type="button" class="btn sm" data-preset="salary">👥 Цалин</button>
      </div>
      <form id="rcF" class="form-grid">
        <label class="span2">Нэр<input name="name" value="${esc(r.name)}" required placeholder="Жишээ нь: Төв салбарын түрээс"></label>
        <label>Ангилал<select name="category">${EXP.filter((e) => e.id !== 'stock').map((e) => `<option value="${e.id}" ${e.id === r.category ? 'selected' : ''}>${e.name}</option>`).join('')}</select></label>
        <label>Салбар<select name="branchId"><option value="">Бүх салбар (ерөнхий)</option>${t.branches.map((b) => `<option value="${b.id}" ${b.id === r.branchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
        <label>Сарын дүн (₮)<input type="number" name="amount" min="1" step="any" value="${esc(r.amount)}" required placeholder="4500000"></label>
        <label class="check rc-season-check"><input type="checkbox" name="seasonal" ${st.season ? 'checked' : ''}> Зөвхөн тодорхой улиралд (ж: халаалт)</label>
        <div class="span2 rc-season" id="rcSeasonBox" ${st.season ? '' : 'hidden'}>
          <label>Улирал эхлэх (сар-өдөр)<input name="sFrom" value="${esc(st.season ? st.season.from : '10-01')}" pattern="[01][0-9]-[0-3][0-9]" placeholder="10-01"></label>
          <label>Улирал дуусах (сар-өдөр)<input name="sTo" value="${esc(st.season ? st.season.to : '05-15')}" pattern="[01][0-9]-[0-3][0-9]" placeholder="05-15"></label>
        </div>
        <label>Эхлэх огноо<input type="date" name="start" value="${esc(r.start)}" required></label>
        <label>Дуусах огноо <span class="muted xs">(заавал биш)</span><input type="date" name="end" value="${esc(r.end || '')}"></label>
      </form>
      <h4 class="label">Сар бүрийн тооцоо</h4>
      <div id="rcPrev"></div>
      <p class="muted xs">Жишээ түүх асаалттай үед өмнөх сарууд давхар тоологдохгүй — тогтмол зардал зөвхөн жишээ түүхгүй сараас (энэ сараас) нэмэгдэнэ.</p>`, {
      wide: true,
      footer: `${!isNew ? '<button class="btn danger-ghost" id="rcDel">Устгах</button>' : ''}<span class="grow"></span><button class="btn" data-close>Болих</button><button class="btn primary" id="rcSave">Хадгалах</button>`,
      bind: (m) => {
        const f = $('#rcF', m);
        const syncSeason = () => { st.season = f.elements.seasonal.checked ? { from: f.elements.sFrom.value || '10-01', to: f.elements.sTo.value || '05-15' } : null; preview(m); };
        ['amount', 'start', 'end', 'sFrom', 'sTo'].forEach((n) => f.elements[n].addEventListener('input', syncSeason));
        f.elements.seasonal.addEventListener('change', syncSeason);
        on(m, '[data-preset]', 'click', (e, b) => {
          const p = b.dataset.preset;
          const setv = (n, v) => { f.elements[n].value = v; f.elements[n].dispatchEvent(new Event('change', { bubbles: true })); };
          if (p === 'rent') { if (!f.elements.name.value) f.elements.name.value = 'Түрээс'; setv('category', 'rent'); f.elements.seasonal.checked = false; }
          if (p === 'heating') { if (!f.elements.name.value) f.elements.name.value = 'Халаалт'; setv('category', 'utilities'); f.elements.seasonal.checked = true; f.elements.sFrom.value = '10-01'; f.elements.sTo.value = '05-15'; }
          if (p === 'power') { if (!f.elements.name.value) f.elements.name.value = 'Цахилгаан, ус'; setv('category', 'utilities'); f.elements.seasonal.checked = false; }
          if (p === 'salary') { if (!f.elements.name.value) f.elements.name.value = 'Цалин'; setv('category', 'salaries'); f.elements.seasonal.checked = false; }
          syncSeason();
          f.elements.amount.focus();
        });
        syncSeason();
        $('#rcSave', m).addEventListener('click', () => {
          if (!f.reportValidity()) return;
          const d = formData(f);
          if (d.end && d.end < d.start) { toast('Дуусах огноо эхлэхээс хойш байх ёстой', 'error'); return; }
          const val = { name: d.name.trim(), category: d.category, branchId: d.branchId || '', amount: Number(d.amount), start: d.start, end: d.end || '', season: st.season };
          t.recurring = t.recurring || [];
          if (isNew) t.recurring.push(Object.assign({ id: S.uid('rc') }, val)); else Object.assign(rule, val);
          S.save(); closeModal(); App.render(); toast('Тогтмол зардал хадгалагдлаа');
        });
        const del = $('#rcDel', m);
        if (del) del.addEventListener('click', () => {
          if (!confirm(r.name + '-г устгах уу? Өмнөх саруудын тооцоо ч тайлангаас хасагдана.')) return;
          t.recurring = t.recurring.filter((x) => x.id !== rule.id);
          S.save(); closeModal(); App.render(); toast('Устгагдлаа');
        });
      },
    });
  }

  // ---------- зардал бүртгэх ----------
  function expenseList(t) {
    const list = (t.expenses || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    if (!list.length) return '<p class="muted small">Одоогоор бүртгэсэн зардал алга. "＋ Зардал бүртгэх" товчоор цалин, түрээс, тоног төхөөрөмжийн засвар зэргийг оруулна.</p>';
    return `<table class="table compact"><thead><tr><th>Огноо</th><th>Ангилал</th><th>Салбар</th><th>Тайлбар</th><th class="num">Дүн</th><th></th></tr></thead><tbody>
      ${list.map((x) => `<tr><td>${UI.fmtDate(x.date)}</td><td>${esc((EXP.find((e) => e.id === x.category) || {}).name || x.category)}</td><td>${esc(x.branchId ? (S.branch(t, x.branchId) || {}).name || '' : 'Бүх салбар')}</td><td class="small muted">${esc(x.note || '')}</td><td class="num"><b>${UI.money(x.amount)}</b></td><td class="right"><button class="icon-btn" data-exp-del="${x.id}" aria-label="Устгах">✕</button></td></tr>`).join('')}
    </tbody></table>`;
  }
  function expenseModal(t) {
    modal('Зардал бүртгэх', `<form id="exF" class="form-grid">
        <label>Ангилал<select name="category">${EXP.map((e) => `<option value="${e.id}" ${e.id === 'maintenance' ? 'selected' : ''}>${e.name}</option>`).join('')}</select></label>
        <label>Салбар<select name="branchId"><option value="">Бүх салбар (ерөнхий)</option>${t.branches.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label>
        <label>Огноо<input type="date" name="date" value="${S.today()}" required></label>
        <label>Дүн (₮)<input type="number" name="amount" min="1" step="any" required placeholder="1500000"></label>
        <label class="span2">Тайлбар<input name="note" placeholder="Жишээ нь: Бокс 3-ын өргөгчийн гидравлик засвар"></label>
      </form>`, {
      footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="exSave">Хадгалах</button>',
      bind: (m) => $('#exSave', m).addEventListener('click', () => {
        const f = $('#exF', m); if (!f.reportValidity()) return;
        const d = formData(f);
        t.expenses = t.expenses || [];
        t.expenses.push({ id: S.uid('ex'), category: d.category, branchId: d.branchId || '', date: d.date, amount: Number(d.amount), note: d.note.trim() });
        S.save(); closeModal(); App.render(); toast('Зардал бүртгэгдлээ');
      }),
    });
  }

  // ---------- Excel ----------
  function exportExcel(t, mon, yearTotals, proj, Y, last3, last5) {
    const r0 = (n) => Math.round(n || 0);
    const monthsSheet = [['Он', 'Сар', 'Орлого (₮)', 'Зардал (₮)', 'Ашиг (₮)', 'Бараа (₮)', 'Засвар (₮)', 'Цалин (₮)', 'Түрээс (₮)', 'Ашиглалт (₮)', 'Бусад (₮)', 'Ажил']];
    Object.keys(mon).sort().forEach((k) => { const r = mon[k]; monthsSheet.push([Number(k.slice(0, 4)), Number(k.slice(5)), r0(r.revenue), r0(r.expenses), r0(r.profit), r0(r.stock), r0(r.maintenance), r0(r.salaries), r0(r.rent), r0(r.utilities), r0(r.other), r.jobs]); });
    const yearsSheet = [['Он', 'Орлого (₮)', 'Зардал (₮)', 'Ашиг (₮)', 'Ашгийн хувь', 'Ажил']];
    yearTotals.forEach((x) => { if (x.revenue || x.expenses) yearsSheet.push([x.y, r0(x.revenue), r0(x.expenses), r0(x.profit), x.revenue ? Number((x.profit / x.revenue * 100).toFixed(1)) : 0, x.jobs]); });
    const avg = (arr, f) => (arr.length ? arr.reduce((a, x) => a + x[f], 0) / arr.length : 0);
    yearsSheet.push([], [`${new Date().getFullYear()} төсөөлөл`, r0(proj.revenue), r0(proj.expenses), r0(proj.profit)],
      ['3 жилийн дундаж', r0(avg(last3, 'revenue')), r0(avg(last3, 'expenses')), r0(avg(last3, 'profit'))],
      ['5 жилийн дундаж', r0(avg(last5, 'revenue')), r0(avg(last5, 'expenses')), r0(avg(last5, 'profit'))]);
    const note = [['Тайлан'], [''], ['Байгууллага: ' + t.name], ['Салбар: ' + (state.branch ? S.branch(t, state.branch).name : 'Бүх салбар')], ['Гаргасан: ' + S.today()],
      [state.demo ? 'Анхаар: өмнөх онуудын тоо туршилтын жишээ өгөгдөл.' : 'Зөвхөн бодит бүртгэсэн өгөгдөл.']];
    XLSX.download(XLSX.build([
      { name: 'Жилээр', rows: yearsSheet, header: true, widths: [18, 16, 16, 16, 12, 10] },
      { name: 'Сараар', rows: monthsSheet, header: true, widths: [8, 6, 16, 16, 16, 14, 14, 14, 14, 14, 12, 8] },
      { name: 'Тайлбар', rows: note, widths: [70] },
    ]), `${t.name.replace(/\s+/g, '-')}-тайлан-${S.today()}.xlsx`);
    toast('Excel тайлан татагдлаа');
  }

  // ---------- hover tooltip (бүх графикт) ----------
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el || !el.closest('.rp-page, #page')) { tip.remove(); return; }
    tip.innerHTML = el.getAttribute('data-tip');
    if (!tip.isConnected) document.body.appendChild(tip);
    el.classList.add('hover');
    el.addEventListener('mouseleave', () => { el.classList.remove('hover'); tip.remove(); }, { once: true });
  });
  document.addEventListener('mousemove', (e) => {
    if (!tip.isConnected) return;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = e.clientY - h - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });

  window.Reports = { render, daily, holidays, openMonth, monthly, projectYear, sumMonths, short, recurringAmount, SEASON_PRESETS };
})();
