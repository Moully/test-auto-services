/* Хэрэглэгчийн хэсэг: захиалгын алхамууд ба "Миний захиалгууд". */
(function () {
  const { esc, money, dur, fmtDate, weekdayShort, pill, $, on, toast } = UI;
  const S = Store;

  let W = null;
  const fresh = () => ({ step: 1, vehicleType: 'car', serviceIds: [], branchId: null, date: null, time: null, slotId: null, done: null });

  function summary(t) {
    const ids = W.serviceIds;
    const b = W.branchId && S.branch(t, W.branchId);
    const slot = b && S.slotOf(b, W.slotId);
    return `
      <aside class="card summary">
        <h4>Таны захиалга</h4>
        <div class="sum-row"><span>Тээврийн хэрэгсэл</span><b>${esc(S.VEHICLES.find((v) => v.id === W.vehicleType).name)}</b></div>
        ${ids.length ? ids.map((id) => { const s = S.svc(t, id); return `<div class="sum-row"><span>${esc(s.name)}</span><b>${money(s.price)}</b></div>`; }).join('') : '<p class="muted small">Үйлчилгээ сонгоогүй байна.</p>'}
        ${b ? `<div class="sum-row"><span>Салбар</span><b>${esc(b.name)}</b></div>` : ''}
        ${W.date && W.time ? `<div class="sum-row"><span>Цаг</span><b>${fmtDate(W.date)} · ${W.time}</b></div>` : ''}
        ${slot ? `<div class="sum-row"><span>Бокс</span><b>${esc(slot.name)}</b></div>` : ''}
        <hr>
        <div class="sum-row"><span>Үргэлжлэх хугацаа</span><b>${dur(S.totalDuration(t, ids))}</b></div>
        <div class="sum-row total"><span>Нийт</span><b>${money(S.totalPrice(t, ids))}</b></div>
      </aside>`;
  }

  function stepper() {
    const steps = ['Үйлчилгээ', 'Салбар, цаг', 'Мэдээлэл'];
    return `<ol class="stepper">${steps.map((s, i) => `<li class="${W.step === i + 1 ? 'active' : W.step > i + 1 ? 'done' : ''}" ${W.step > i + 1 ? `data-goto="${i + 1}"` : ''}><span>${i + 1}</span>${s}</li>`).join('')}</ol>`;
  }

  // ---------- 1-р алхам: машин, үйлчилгээ ----------
  function step1(t) {
    const offered = new Set();
    t.branches.forEach((b) => S.branchServiceIds(b).forEach((id) => offered.add(id)));
    const cats = {};
    t.services.filter((s) => offered.has(s.id)).forEach((s) => { (cats[s.category] = cats[s.category] || []).push(s); });
    return `
      <h2>Танай машинд ямар үйлчилгээ хэрэгтэй вэ?</h2>
      <h4 class="label">Тээврийн хэрэгслийн төрөл</h4>
      <div class="choice-row">
        ${S.VEHICLES.map((v) => `<label class="choice ${W.vehicleType === v.id ? 'selected' : ''}"><input type="radio" name="vt" value="${v.id}" ${W.vehicleType === v.id ? 'checked' : ''}><b>${esc(v.name)}</b><small>${esc(v.hint)}</small></label>`).join('')}
      </div>
      ${Object.keys(cats).map((c) => `
        <h4 class="label">${esc(c)}</h4>
        <div class="svc-grid">
          ${cats[c].map((s) => `
            <label class="svc-card ${W.serviceIds.includes(s.id) ? 'selected' : ''}">
              <input type="checkbox" name="svc" value="${s.id}" ${W.serviceIds.includes(s.id) ? 'checked' : ''}>
              <div class="svc-top"><b>${esc(s.name)}</b><span class="price">${money(s.price)}</span></div>
              <div class="muted small">${dur(s.duration)}${s.requires.length ? ' · ' + s.requires.map((e) => esc((S.equip(t, e) || {}).name || e)).join(', ') : ''}</div>
              <div class="small avail">${t.branches.length} салбараас ${t.branches.filter((b) => S.branchServiceIds(b).includes(s.id)).length}-д нь хийгдэнэ</div>
            </label>`).join('')}
        </div>`).join('')}
      <div class="actions"><button class="btn primary" data-next ${W.serviceIds.length ? '' : 'disabled'}>Цаг сонгох →</button></div>`;
  }

  // ---------- Бүх салбарын сул цагаас сонгох (захиалга, QR маягт хоёуланд) ----------
  /** st: { serviceIds, vehicleType, date, branchId, time, onlyBranch? } — сонголтыг шууд энд хадгална.
   *  onlyBranch өгвөл зөвхөн тэр салбарын цагийг харуулна (механик өөр салбар руу шилжүүлэхгүй). */
  function branchRows(t, st) {
    return t.branches.filter((b) => !st.onlyBranch || b.id === st.onlyBranch).map((b) => {
      const fit = S.branchFit(t, b, st.serviceIds, st.vehicleType);
      const short = fit.ok ? S.shortages(t, b, st.serviceIds) : [];
      const reasons = fit.reasons.concat(short.map((x) => S.item(t, x.itemId).name + ' одоогоор дууссан байна'));
      return { b, ok: fit.ok && !short.length, reasons };
    });
  }
  function slotPicker(t, st) {
    const rows = branchRows(t, st);
    const okRows = rows.filter((r) => r.ok);
    const days = [];
    for (let i = 0; i < 14; i++) days.push(S.addDays(S.today(), i));
    const freeTimes = (b, d) => S.availability(t, b, d, st.serviceIds, st.vehicleType).times.filter((x) => x.free.length);
    const counts = days.map((d) => ({ d, n: okRows.reduce((a, r) => a + freeTimes(r.b, d).length, 0), closed: okRows.every((r) => !S.getHours(r.b, d)) }));
    if (!st.date || !counts.some((c) => c.d === st.date)) st.date = (counts.find((c) => c.n) || counts[0]).d;
    // тухайн өдрийн салбарууд: эрт сул цагтай нь эхэндээ, боломжгүй нь сүүлд
    const list = rows.map((r) => Object.assign({}, r, r.ok ? { av: S.availability(t, r.b, st.date, st.serviceIds, st.vehicleType) } : {}))
      .map((r) => Object.assign(r, { free: r.av ? r.av.times.filter((x) => x.free.length) : [] }))
      .sort((a, c) => (c.ok - a.ok) || ((c.free.length > 0) - (a.free.length > 0)) || ((a.free[0] || { time: '99' }).time.localeCompare((c.free[0] || { time: '99' }).time)));
    const chosen = st.branchId && st.time ? S.branch(t, st.branchId) : null;
    // Салбар бүрт эхний MORE цагийг харуулж, үлдсэнийг "+N цаг" дарж дэлгэнэ (утсан дээр урт жагсаалтгүй)
    const MORE = 8;
    st.expanded = st.expanded || {};
    const open = (b) => st.expanded[b.id] || (st.branchId === b.id && !r0(b));
    const r0 = (b) => { const r = list.find((x) => x.b.id === b.id); return r && r.free.slice(0, MORE).some((x) => x.time === st.time); };
    return `
      ${okRows.length ? '' : '<div class="notice warn">Сонгосон үйлчилгээг бүгдийг нь нэг дор хийх салбар алга. Тусад нь захиална уу.</div>'}
      <div class="date-strip">
        ${counts.map((c) => `<button type="button" class="date-btn ${c.d === st.date ? 'selected' : ''}" data-pdate="${c.d}" ${c.closed || !c.n ? 'disabled' : ''}>
          <small>${weekdayShort(c.d)}</small><b>${S.parseDate(c.d).getDate()}</b>
          <small>${c.closed ? 'Амарна' : c.n ? c.n + ' цаг' : 'Дүүрсэн'}</small></button>`).join('')}
      </div>
      <div class="pick-branches">
        ${list.map((r) => {
          const b = r.b;
          if (!r.ok) {
            return `<div class="pick-branch disabled">
              <div class="pb-head"><div><b>${esc(b.name)}</b><div class="muted small">${esc(b.address)}</div></div><span class="pill pill-gray">Боломжгүй</span></div>
              ${r.reasons.map((x) => `<div class="reason">✕ ${esc(x)}</div>`).join('')}</div>`;
          }
          const h = r.av.closed ? null : r.av;
          return `<div class="pick-branch ${st.branchId === b.id ? 'has-pick' : ''}">
            <div class="pb-head"><div><b>${esc(b.name)}</b><div class="muted small">${esc(b.address)}${h ? ` · ${h.open}–${h.close}` : ''}</div></div>
              ${r.av.closed ? '<span class="pill pill-gray">Амарна</span>' : r.free.length ? `<span class="pill pill-green">${r.free.length} сул цаг</span>` : '<span class="pill pill-gray">Дүүрсэн</span>'}</div>
            ${r.av.closed ? `<div class="muted small">Энэ өдөр амарна${r.av.note ? ' (' + esc(r.av.note) + ')' : ''}.</div>`
              : r.free.length ? `<div class="time-grid">${(open(b) ? r.free : r.free.slice(0, MORE)).map((x) => `<button type="button" class="time-btn ${st.branchId === b.id && st.time === x.time ? 'selected' : ''}" data-pb="${b.id}" data-ptime="${x.time}" title="Сул бокс: ${x.free.length}">${x.time}</button>`).join('')}${!open(b) && r.free.length > MORE ? `<button type="button" class="time-btn more" data-pmore="${b.id}">+${r.free.length - MORE} цаг</button>` : ''}</div>`
              : '<div class="muted small">Энэ өдөр сул цаг үлдсэнгүй.</div>'}
          </div>`;
        }).join('')}
      </div>
      ${chosen ? `<div class="pick-summary">✓ Сонгосон: <b>${esc(chosen.name)}</b> · ${fmtDate(st.date, true)} · <b>${st.time}</b></div>` : ''}`;
  }
  function bindSlotPicker(app, st, rerender) {
    on(app, '[data-pdate]', 'click', (e, el) => { st.date = el.dataset.pdate; st.branchId = null; st.time = null; st.expanded = {}; rerender(); });
    on(app, '[data-pmore]', 'click', (e, el) => { st.expanded = st.expanded || {}; st.expanded[el.dataset.pmore] = true; rerender(); });
    on(app, '[data-ptime]', 'click', (e, el) => { st.branchId = el.dataset.pb; st.time = el.dataset.ptime; rerender(); });
  }

  // ---------- 2-р алхам: салбар, цаг ----------
  function step2(t) {
    return `
      <h2>Хэзээ, аль салбарт ирэх вэ?</h2>
      <p class="muted">Өдрөө сонгоход тухайн ажлыг хийж чадах бүх салбарын сул цаг харагдана · ойролцоогоор ${dur(S.totalDuration(t, W.serviceIds))} үргэлжилнэ</p>
      ${slotPicker(t, W)}
      <div class="actions"><button class="btn" data-back>← Буцах</button><button class="btn primary" data-next ${W.time ? '' : 'disabled'}>Мэдээлэл оруулах →</button></div>`;
  }

  // ---------- 4-р алхам: мэдээлэл ----------
  function step4() {
    const c = W.customer || {};
    return `
      <h2>Таны мэдээлэл</h2>
      <form id="details" class="form-grid">
        <label>Овог, нэр<input name="name" required value="${esc(c.name)}" autocomplete="name" placeholder="Б.Болд"></label>
        <label>Утасны дугаар<input name="phone" required value="${esc(c.phone)}" autocomplete="tel" placeholder="9911-2233"></label>
        <label>И-мэйл <span class="muted small">(заавал биш)</span><input name="email" type="email" value="${esc(c.email)}" autocomplete="email"></label>
        <label>Улсын дугаар<input name="plate" required value="${esc(c.plate)}" placeholder="1234 УБА"></label>
        <label class="span2">Машины марк, загвар<input name="model" value="${esc(c.model)}" placeholder="Жишээ нь: Toyota Prius 2015"></label>
        <label class="span2">Механикт хэлэх зүйл<textarea name="notes" rows="3">${esc(c.notes)}</textarea></label>
        <div class="actions span2"><button type="button" class="btn" data-back>← Буцах</button><button class="btn primary" type="submit">Захиалга баталгаажуулах</button></div>
      </form>`;
  }

  function done(t) {
    const bk = W.done;
    const b = S.branch(t, bk.branchId);
    const tech = S.staffOf(t, bk.technicianId);
    return `
      <div class="card confirm">
        <div class="big-check">✓</div>
        <h2>Таны захиалга бүртгэгдлээ!</h2>
        <p>Захиалгын дугаар <b class="ref">${esc(bk.ref)}</b></p>
        <p>${fmtDate(bk.date, true)}, <b>${bk.start}</b> цагт · ${esc(b.name)}, ${esc(S.slotOf(b, bk.slotId).name)}</p>
        ${tech ? `<p>Хариуцах механик: <b>${esc(tech.name)}</b></p>` : ''}
        <p class="muted">${esc(b.address)} · ${esc(b.phone)}</p>
        <div class="notice">⏳ Манай ажилтан таны цагийг шалгаж баталгаажуулна. Өөрчлөх шаардлага гарвал ${esc(bk.customer.phone)} дугаарт залгана.</div>
        <div class="actions center"><a class="btn" href="${App.pub('my')}?phone=${encodeURIComponent(bk.customer.phone)}">Миний захиалгууд</a><button class="btn primary" data-again>Өөр үйлчилгээ захиалах</button></div>
      </div>`;
  }

  function renderBook(app) {
    const t = S.tenant();
    if (!W || W.tenantId !== t.id || W.doneShown) { W = fresh(); W.tenantId = t.id; }
    if (W.done) {
      W.doneShown = true; // дараагийн удаа шинэ захиалгаар эхэлнэ
      app.innerHTML = `<div class="container narrow">${done(t)}</div>`;
      on(app, '[data-again]', 'click', () => { W = null; renderBook(app); });
      return;
    }
    const body = W.step === 1 ? step1(t) : W.step === 2 ? step2(t) : step4(t);
    app.innerHTML = `
      <div class="container">
        <div class="hero-sm"><h1>${esc(t.name)} — үйлчилгээ захиалах</h1><p class="muted">${t.branches.length} салбар · шууд баталгаажна</p></div>
        ${stepper()}
        <div class="book-layout"><section class="card">${body}</section>${summary(t)}</div>
      </div>`;
    const rerender = () => renderBook(app);

    on(app, '[data-goto]', 'click', (e, el) => { W.step = Number(el.dataset.goto); rerender(); });
    on(app, '[data-back]', 'click', () => { W.step--; rerender(); });
    on(app, '[data-next]', 'click', () => { W.step++; rerender(); });
    on(app, 'input[name=vt]', 'change', (e, el) => { W.vehicleType = el.value; W.branchId = null; W.time = null; W.slotId = null; rerender(); });
    on(app, 'input[name=svc]', 'change', (e, el) => {
      W.serviceIds = el.checked ? W.serviceIds.concat(el.value) : W.serviceIds.filter((x) => x !== el.value);
      W.branchId = null; W.time = null; W.slotId = null; W.date = null;
      rerender();
    });
    bindSlotPicker(app, W, rerender);

    const form = $('#details', app);
    if (form) {
      form.addEventListener('input', () => { W.customer = UI.formData(form); });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = UI.formData(form);
        W.customer = d;
        try {
          const bk = S.createBooking(t, {
            branchId: W.branchId, slotId: W.slotId, serviceIds: W.serviceIds, date: W.date, start: W.time, vehicleType: W.vehicleType,
            customer: { name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim() },
            vehicle: { plate: d.plate.trim().toUpperCase(), model: d.model.trim() }, notes: d.notes, source: 'онлайн',
          });
          S.save();
          W.done = bk;
          rerender();
        } catch (err) {
          toast(err.message, 'error');
          W.step = 2; W.time = null; rerender();
        }
      });
    }
  }

  // ---------- миний захиалгууд ----------
  function renderMy(app, params) {
    const t = S.tenant();
    const phone = (params.get('phone') || '').trim();
    const norm = (p) => p.replace(/\D/g, '');
    const list = phone ? t.bookings.filter((k) => norm(k.customer.phone) === norm(phone)).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start)) : [];
    const sample = (t.bookings[0] || { customer: { phone: '' } }).customer.phone;
    app.innerHTML = `
      <div class="container narrow">
        <div class="hero-sm"><h1>Миний захиалгууд</h1><p class="muted">${esc(t.name)} — захиалгаа утасны дугаараараа хайна уу.</p></div>
        <form class="card inline-form" id="lookup"><input name="phone" placeholder="Утасны дугаар" value="${esc(phone)}" required><button class="btn primary">Хайх</button></form>
        ${phone && !list.length ? '<p class="muted">Энэ дугаараар захиалга олдсонгүй.</p>' : ''}
        <div class="stack">
          ${list.map((k) => {
            const b = S.branch(t, k.branchId);
            const tech = S.staffOf(t, k.technicianId);
            const canCancel = k.status === 'booked' && k.date >= S.today();
            return `<div class="card booking-row">
              <div class="grow">
                <div class="row-between"><b>${k.serviceIds.map((id) => esc((S.svc(t, id) || {}).name)).join(' + ') || 'Үзлэг'}</b><span>${Verify.badge(k)} ${pill(k.status)}</span></div>
                <div class="muted small">${fmtDate(k.date)} · ${k.start}–${k.end} · ${esc(b ? b.name : '')} · ${esc(k.vehicle.plate)} · №${esc(k.ref)}${tech ? ' · Механик: ' + esc(tech.name) : ''}</div>
              </div>
              ${canCancel ? `<button class="btn danger-ghost" data-cancel="${k.id}">Цуцлах</button>` : ''}
            </div>`;
          }).join('')}
        </div>
        ${!phone && sample ? `<p class="muted small">Жишээ хэрэглэгчээр туршиж үзэх: <a href="${App.pub('my')}?phone=${encodeURIComponent(sample)}">${esc(sample)}</a></p>` : ''}
      </div>`;
    $('#lookup', app).addEventListener('submit', (e) => { e.preventDefault(); location.hash = App.pub('my') + '?phone=' + encodeURIComponent(UI.formData(e.target).phone); });
    on(app, '[data-cancel]', 'click', (e, el) => {
      if (!confirm('Энэ захиалгыг цуцлах уу?')) return;
      S.setStatus(t, el.dataset.cancel, 'cancelled'); S.save(); toast('Захиалга цуцлагдлаа'); renderMy(app, params);
    });
  }

  // ---------- QR: богино хүсэлт (утас + машины төрөл + сонголтоор үйлчилгээ) ----------
  const BODY_ICON = {
    sedan: 'M3 22v-5l7-2 9-6h20l9 6 11 2v5z',
    hatch: 'M4 22v-6l7-2 9-7h22l7 8v7z',
    suv: 'M3 22v-8l6-2 4-7h38l6 7 4 2v8z',
    pickup: 'M3 22v-7l6-1 5-7h15v8h32v7z',
    minivan: 'M3 22v-7l8-10h43l7 8v9z',
    truck: 'M3 22V6h38v16zM43 22V11h10l8 6v5z',
  };
  const bodyIcon = (id) => `<svg viewBox="0 0 64 28" class="body-ico" aria-hidden="true"><path d="${BODY_ICON[id]}" fill="currentColor"/><circle cx="15" cy="22" r="4.2" fill="#1d2330" stroke="#fff" stroke-width="1.6"/><circle cx="49" cy="22" r="4.2" fill="#1d2330" stroke="#fff" stroke-width="1.6"/></svg>`;
  let Q = null;

  function renderQuick(app) {
    const t = S.tenant();
    if (!Q || Q.tenantId !== t.id || Q.doneShown) Q = { tenantId: t.id, phone: '', bodyType: '', serviceIds: [], mode: 'call', date: null, branchId: null, time: null, done: null };
    const rerender = () => renderQuick(app);
    if (Q.done) {
      Q.doneShown = true; // дахин орж ирэхэд шинэ хоосон маягт харагдана
      const x = Q.done;
      const b = x.kind === 'booking' && S.branch(t, x.item.branchId);
      app.innerHTML = `<div class="container quick">
        <div class="card confirm">
          <div class="big-check">✓</div>
          ${b ? `<h2>Цаг бүртгэгдлээ!</h2>
            <p>Захиалгын дугаар <b class="ref">${esc(x.item.ref)}</b></p>
            <p><b>${esc(b.name)}</b> · ${fmtDate(x.item.date, true)}, <b>${x.item.start}</b> цагт</p>
            <p class="muted">${esc(b.address)} · ${esc(b.phone)}</p>
            <div class="notice">⏳ Ажилтан цагийг шалгаж баталгаажуулна. Өөрчлөх шаардлага гарвал танд залгана.</div>`
          : `<h2>Хүсэлт хүлээн авлаа!</h2>
            <p>Хүсэлтийн дугаар <b class="ref">${esc(x.item.ref)}</b></p>
            <p>${esc(t.name)} ажилтан <b>${esc(x.item.phone)}</b> дугаарт удахгүй залгаж, танд тохирох салбар, цагийг тохирно.</p>`}
          <div class="actions center">${b ? `<a class="btn" href="${App.pub('my')}?phone=${encodeURIComponent(x.item.customer.phone)}">Миний захиалгууд</a>` : ''}<button class="btn primary" id="again">Шинэ хүсэлт</button></div>
        </div></div>`;
      $('#again', app).addEventListener('click', () => { Q = null; rerender(); });
      return;
    }
    const offered = new Set();
    t.branches.forEach((b) => S.branchServiceIds(b).forEach((id) => offered.add(id)));
    const body = S.BODY_TYPES.find((x) => x.id === Q.bodyType);
    Q.vehicleType = body ? body.vt : 'car';
    app.innerHTML = `
      <div class="container quick">
        <form class="card quick-card" id="quickF" novalidate>
          <h1>${esc(t.name)}</h1>
          <p class="muted">Утас, машины төрлөө оруулаад илгээнэ үү. Цагаа өөрөө сонгох эсвэл бидэнд залгуулж болно.</p>
          <label class="q-label" for="qPhone">1. Утасны дугаар</label>
          <input id="qPhone" class="q-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="9911-2233" value="${esc(Q.phone)}" required>
          <label class="q-label">2. Машины төрөл</label>
          <div class="body-grid" role="radiogroup">
            ${S.BODY_TYPES.map((b) => `<label class="body-opt ${Q.bodyType === b.id ? 'selected' : ''}"><input type="radio" name="body" value="${b.id}" ${Q.bodyType === b.id ? 'checked' : ''}>${bodyIcon(b.id)}<span>${esc(b.name)}</span></label>`).join('')}
          </div>
          <label class="q-label">3. Үйлчилгээ <span class="muted small">(заавал биш)</span></label>
          <div class="chip-grid">
            ${t.services.filter((x) => offered.has(x.id)).map((x) => `<label class="svc-chip ${Q.serviceIds.includes(x.id) ? 'on' : ''}"><input type="checkbox" name="svc" value="${x.id}" ${Q.serviceIds.includes(x.id) ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}
          </div>
          <label class="q-label">4. Цаг</label>
          <div class="mode-toggle">
            <label class="${Q.mode === 'call' ? 'on' : ''}"><input type="radio" name="mode" value="call" ${Q.mode === 'call' ? 'checked' : ''}>📞 Над руу залгаарай</label>
            <label class="${Q.mode === 'pick' ? 'on' : ''}"><input type="radio" name="mode" value="pick" ${Q.mode === 'pick' ? 'checked' : ''}>🕒 Цагаа өөрөө сонгоно</label>
          </div>
          ${Q.mode === 'pick' ? (Q.bodyType ? `<div class="quick-picker">${slotPicker(t, Q)}</div>` : '<div class="notice">Сул цагийг харахын тулд эхлээд машины төрлөө сонгоно уу.</div>') : ''}
          <div class="reason" id="qErr" hidden></div>
          <button class="btn primary lg q-submit">${Q.mode === 'pick' ? 'Цаг захиалах' : 'Хүсэлт илгээх'}</button>
        </form>
      </div>`;
    const f = $('#quickF', app);
    f.elements.phone.addEventListener('input', (e) => { Q.phone = e.target.value; });
    const reset = () => { Q.branchId = null; Q.time = null; };
    on(app, 'input[name=body]', 'change', (e, el) => { Q.bodyType = el.value; reset(); rerender(); });
    on(app, 'input[name=svc]', 'change', (e, el) => {
      Q.serviceIds = el.checked ? Q.serviceIds.concat(el.value) : Q.serviceIds.filter((x) => x !== el.value);
      reset(); rerender();
    });
    on(app, 'input[name=mode]', 'change', (e, el) => { Q.mode = el.value; rerender(); });
    bindSlotPicker(app, Q, rerender);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = $('#qErr', app);
      const fail = (msg) => { err.textContent = msg; err.hidden = false; };
      if (Q.phone.replace(/\D/g, '').length < 8) { fail('Утасны дугаараа зөв оруулна уу (8 оронтой).'); f.elements.phone.focus(); return; }
      if (!Q.bodyType) { fail('Машины төрлөө сонгоно уу.'); return; }
      if (Q.mode === 'call') {
        Q.done = { kind: 'request', item: S.createRequest(t, { phone: Q.phone.trim(), bodyType: Q.bodyType, serviceIds: Q.serviceIds }) };
      } else {
        if (!Q.time) { fail('Салбар, цагаа сонгоно уу.'); return; }
        try {
          const bk = S.createBooking(t, {
            branchId: Q.branchId, serviceIds: Q.serviceIds, date: Q.date, start: Q.time, vehicleType: Q.vehicleType,
            customer: { name: 'QR үйлчлүүлэгч', phone: Q.phone.trim(), email: '' },
            vehicle: { plate: '—', model: body.name }, source: 'QR',
            notes: Q.serviceIds.length ? '' : 'Үйлчилгээ сонгоогүй — ирэхэд нь тодруулна',
          });
          Q.done = { kind: 'booking', item: bk };
        } catch (ex) { Q.time = null; Q.branchId = null; rerender(); toast(ex.message, 'error'); return; }
      }
      S.save();
      rerender();
    });
  }

  window.Customer = { slotPicker, bindSlotPicker, renderQuick, renderBook, renderMy, reset: () => { W = null; Q = null; } };
})();
