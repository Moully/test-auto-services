/* Удирдлагын хэсэг: самбар, хуваарь, салбар/бокс, ажилтан, үйлчилгээ, агуулах, тохиргоо. */
(function () {
  const { esc, money, qty, dur, fmtDate, fmtDateTime, pill, chip, avatar, $, $$, on, modal, closeModal, toast, formData, arr } = UI;
  const S = Store;
  const T = () => S.tenant();
  const commit = (msg) => { S.save(); if (msg) toast(msg); App.render(); };
  const svcNames = (t, ids) => ids.map((id) => (S.svc(t, id) || { name: '?' }).name).join(' + ');
  const eqName = (t, id) => (S.equip(t, id) || { name: id }).name;
  const vtName = (id) => (S.VEHICLES.find((v) => v.id === id) || { name: id }).name;
  const techName = (t, id) => { const s = S.staffOf(t, id); return s ? s.name : ''; };
  const branchOpts = (t, sel, extra) => (extra || '') + t.branches.map((b) => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${esc(b.name)}</option>`).join('');

  /** Тухайн захиалгад механик сонгох <option>-ууд */
  function techOptions(t, k, selected) {
    const all = (t.staff || []).filter((s) => s.role === 'technician' && s.active !== false && s.branchId === k.branchId);
    const opts = all.map((s) => {
      const skill = k.serviceIds.every((id) => s.skills.includes(id));
      const works = S.worksOn(s, k.date);
      const busy = S.techBusy(t, s.id, k.date, S.toMin(k.start), S.toMin(k.end), k.id);
      const why = !works ? 'амралтын өдөр' : !skill ? 'ур чадвар хүрэхгүй' : busy ? 'өөр ажилтай' : '';
      return `<option value="${s.id}" ${s.id === selected ? 'selected' : ''} ${why ? 'disabled' : ''}>${esc(s.name)}${why ? ' — ' + why : ''}</option>`;
    }).join('');
    return `<option value="">— Хуваарилаагүй —</option>` + opts;
  }

  // ======================= САМБАР =======================
  /** Нэг боксын 3D зураг + өнөөдрийн цагийн хуваарь */
  const dayWords = UI.dayWords;

  function bayCard(t, b, slot, td, h) {
    const dw = dayWords(td);
    const isToday = dw.off === 0;
    const now = isToday ? S.nowMin() : -1;
    const jobs = t.bookings.filter((k) => k.slotId === slot.id && k.date === td && k.status !== 'cancelled').sort((a, c) => a.start.localeCompare(c.start));
    const working = isToday && jobs.find((k) => k.status === 'in_progress');
    const waiting = isToday && !working && jobs.find((k) => k.status === 'booked' && S.toMin(k.start) <= now && S.toMin(k.end) > now);
    const cur = working || waiting;
    const state = slot.active === false ? 'free' : working ? 'working' : waiting ? 'waiting' : 'free';
    const next = isToday && jobs.find((k) => k.status === 'booked' && S.toMin(k.start) > now);
    const label = slot.active === false ? '<span class="pill pill-gray">Идэвхгүй</span>'
      : !isToday ? (jobs.length ? `<span class="pill pill-blue">${jobs.length} захиалга</span>` : '<span class="pill pill-green">Сул</span>')
      : working ? '<span class="pill pill-amber">Засвар хийгдэж байна</span>'
      : waiting ? '<span class="pill pill-blue">Машин хүлээж байна</span>' : '<span class="pill pill-green">Сул</span>';
    const open = S.toMin(h ? h.open : '09:00'), close = S.toMin(h ? h.close : '18:00');
    const pct = (m) => Math.max(0, Math.min(100, ((m - open) / (close - open)) * 100));
    const art = BayArt.render({
      lift: BayArt.liftType(slot.equipment), equipment: slot.equipment, state,
      vehicle: cur ? cur.vehicleType : 'car', seed: cur ? cur.vehicle.plate : '', label: slot.name,
    });
    return `<div class="card bay-card ${slot.active === false ? 'inactive' : ''}">
      <div class="row-between"><b>${esc(slot.name)}</b>${label}</div>
      <div class="bay-art">${art}
        ${cur ? `<div class="bay-plate">${esc(cur.vehicle.plate)}<span>${esc(cur.vehicle.model || vtName(cur.vehicleType))}</span></div>` : ''}
      </div>
      <div class="eq">${slot.equipment.length ? slot.equipment.map((e) => chip(eqName(t, e), 'xs')).join('') : '<span class="muted xs">Өргөгчгүй энгийн зогсоол</span>'}</div>
      <div class="mini-day" title="${h ? h.open + '–' + h.close : 'Амарна'}">
        ${jobs.map((k) => `<i class="st-${k.status}" style="left:${pct(S.toMin(k.start))}%;width:${pct(S.toMin(k.end)) - pct(S.toMin(k.start))}%"></i>`).join('')}
        ${h && isToday && now > open && now < close ? `<b style="left:${pct(now)}%"></b>` : ''}
      </div>
      <div class="mini-scale"><span>${h ? h.open : ''}</span><span>${h ? h.close : 'Амарна'}</span></div>
      <h4 class="label">${dw.gen} хуваарь</h4>
      <div class="bay-jobs">
        ${jobs.map((k) => `<button class="bay-job ${k === cur ? 'current' : ''}" data-open="${k.id}">
            <span class="bj-time">${k.start}<small>${k.end}</small></span>
            <span class="bj-main"><b>${esc(k.vehicle.plate)} · ${esc(svcNames(t, k.serviceIds))}</b>
              <small>${k.technicianId ? '🔧 ' + esc(techName(t, k.technicianId)) : '<span class="reason-inline">⚠ Механик хуваарилаагүй</span>'}</small></span>
            ${pill(k.status)}</button>`).join('') || `<p class="muted small">${h ? 'Захиалга алга.' : 'Салбар амарна.'}</p>`}
      </div>
      ${next && !cur ? `<p class="muted xs">Дараагийн машин: <b>${next.start}</b> · ${esc(next.vehicle.plate)}</p>` : ''}
    </div>`;
  }

  // ---------- QR-аар ирсэн хүсэлтүүд ----------
  const RQ_STATUS = { new: ['Шинэ', 'red'], contacted: ['Залгасан', 'amber'], booked: ['Захиалга болсон', 'green'], closed: ['Хаасан', 'gray'] };
  const ago = (iso) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 1 ? 'дөнгөж сая' : m < 60 ? m + ' мин өмнө' : m < 1440 ? Math.floor(m / 60) + ' цагийн өмнө' : fmtDateTime(iso);
  };
  function requestsCard(t) {
    const open = (t.requests || []).filter((r) => r.status === 'new' || r.status === 'contacted');
    const recent = (t.requests || []).filter((r) => r.status === 'booked' || r.status === 'closed').slice(0, 3);
    if (!open.length && !recent.length) return '';
    const row = (r) => {
      const body = S.BODY_TYPES.find((x) => x.id === r.bodyType);
      const st = RQ_STATUS[r.status];
      const live = r.status === 'new' || r.status === 'contacted';
      return `<tr class="${live ? '' : 'inactive'}">
        <td class="nowrap"><b>${esc(r.phone)}</b><div class="muted xs">${esc(r.ref)} · ${ago(r.createdAt)}</div></td>
        <td>${esc(body ? body.name : r.bodyType)}</td>
        <td class="small">${r.serviceIds.length ? esc(r.serviceIds.map((id) => (S.svc(t, id) || { name: '?' }).name).join(', ')) : '<span class="muted">Сонгоогүй — залгаж тодруулна</span>'}</td>
        <td><span class="pill pill-${st[1]}">${st[0]}</span>${r.bookingRef ? `<div class="muted xs">${esc(r.bookingRef)}</div>` : ''}</td>
        <td class="right nowrap">${live ? `
          <a class="btn sm ghost" href="tel:${esc(r.phone.replace(/[^0-9+]/g, ''))}" data-call="${r.id}">📞 Залгах</a>
          <button class="btn sm primary" data-rq-book="${r.id}">Захиалга үүсгэх</button>
          <button class="icon-btn" data-rq-close="${r.id}" title="Хаах" aria-label="Хүсэлтийг хаах">✕</button>` : ''}</td></tr>`;
    };
    return `<section class="card rq-card">
      <div class="row-between"><h3 class="m0">📱 QR-аар ирсэн хүсэлт ${open.length ? `<span class="pill pill-red">${open.length} нээлттэй</span>` : ''}</h3>
        <span class="muted small">Үйлчлүүлэгч утас, машины төрлөө үлдээсэн. Залгаж цагийг тохироод захиалга үүсгэнэ.</span></div>
      <table class="table compact"><thead><tr><th>Утас</th><th>Машины төрөл</th><th>Үйлчилгээ</th><th>Төлөв</th><th></th></tr></thead>
      <tbody>${open.map(row).join('')}${recent.map(row).join('')}</tbody></table></section>`;
  }
  function bindRequests(el, t, b) {
    on(el, '[data-call]', 'click', (e, x) => { const r = (t.requests || []).find((q) => q.id === x.dataset.call); if (r && r.status === 'new') { S.setRequestStatus(t, r.id, 'contacted'); S.save(); setTimeout(() => App.render(), 50); } });
    on(el, '[data-rq-book]', 'click', (e, x) => {
      const r = t.requests.find((q) => q.id === x.dataset.rqBook);
      if (r.status === 'new') { S.setRequestStatus(t, r.id, 'contacted'); S.save(); }
      walkInModal(b.id, S.today(), { phone: r.phone, vehicleType: r.vehicleType, serviceIds: r.serviceIds, requestId: r.id });
    });
    on(el, '[data-rq-close]', 'click', (e, x) => { if (!confirm('Энэ хүсэлтийг хаах уу?')) return; S.setRequestStatus(t, x.dataset.rqClose, 'closed'); commit('Хүсэлт хаагдлаа'); });
  }

  function dashboard(el, params) {
    const t = T();
    const td = (params && params.get('date')) || S.today();
    const dw = dayWords(td);
    const future = dw.off > 0;
    const floorBranch = S.branch(t, params && params.get('branch')) || t.branches[0];
    const fh = S.getHours(floorBranch, td);
    const todays = t.bookings.filter((k) => k.date === td && k.status !== 'cancelled').sort((a, b) => a.start.localeCompare(b.start));
    const revenue = todays.filter((k) => future || k.status === 'completed').reduce((a, k) => a + k.price, 0);
    const unassigned = t.bookings.filter((k) => k.date >= S.today() && k.status === 'booked' && !k.technicianId);
    const link = (d, br) => `#/admin?date=${d}&branch=${br || floorBranch.id}`;
    const alerts = [];
    t.branches.forEach((b) => t.items.forEach((it) => {
      const r = S.stockRow(t, b, it.id);
      if (r.status !== 'ok' && r.status !== 'none') alerts.push({ b, it, r });
    }));
    el.innerHTML = `
      <div class="page-head"><div><h1>Сайн байна уу 👋</h1><p class="muted">${fmtDate(td, true)}${dw.off !== 0 ? ` <b class="day-tag">${esc(dw.name)}</b>` : ''} · ${t.branches.length} салбар · ${(t.staff || []).filter((s) => s.role === 'technician').length} механик</p></div>
        <a class="btn primary" href="#/admin/schedule?branch=${floorBranch.id}&date=${td}">Хуваарь нээх</a></div>
      ${UI.dayStrip(td, (d) => link(d), (d) => {
        const n = t.bookings.filter((k) => k.date === d && k.status !== 'cancelled').length;
        return { text: n ? n + ' захиалга' : 'захиалгагүй' };
      })}
      <div class="kpis">
        <div class="kpi"><small>${dw.gen} ажил</small><b>${todays.length}</b><span class="muted small">${todays.filter((k) => k.status === 'completed').length} дууссан, ${todays.filter((k) => k.status === 'in_progress').length} хийгдэж байна</span></div>
        <div class="kpi"><small>${dw.gen} ${future ? 'төлөвлөсөн орлого' : 'орлого'}</small><b>${money(revenue)}</b><span class="muted small">${future ? 'захиалгын дүнгээр' : 'дууссан ажлаас'}</span></div>
        <div class="kpi ${unassigned.length ? 'kpi-warn' : ''}"><small>Механик хуваарилаагүй</small><b>${unassigned.length}</b><span class="muted small">ирэх захиалгууд</span></div>
        <div class="kpi ${alerts.length ? 'kpi-warn' : ''}"><small>Нөөцийн анхааруулга</small><b>${alerts.length}</b><span class="muted small">бүх салбараар</span></div>
      </div>
      <section class="card floor">
        <div class="row-between wrap">
          <div><h3 class="m0">Засварын талбай — ${esc(dw.name.toLowerCase())}</h3><p class="muted small m0">${esc(floorBranch.name)} · ${fh ? `Ажиллах цаг ${fh.open}–${fh.close}` : 'Амарна'} · ${floorBranch.slots.length} бокс</p></div>
          <div class="seg">${t.branches.map((x) => `<a class="${x.id === floorBranch.id ? 'active' : ''}" href="${link(td, x.id)}">${esc(x.name)}</a>`).join('')}</div>
        </div>
        <div class="bay-grid">${floorBranch.slots.map((s) => bayCard(t, floorBranch, s, td, fh)).join('')}</div>
        <div class="legend small"><span><i class="dot lamp-free"></i>Сул</span><span><i class="dot lamp-wait"></i>Машин ирсэн, хүлээж байна</span><span><i class="dot lamp-work"></i>Засвар хийгдэж байна (өргөгч өргөгдсөн)</span></div>
      </section>
      ${(() => {
        const n = t.bookings.filter((k) => k.status === 'booked' && !k.verified && k.date >= S.today()).length;
        return n ? `<a class="card verify-banner" href="#/admin/bookings?tab=verify"><span class="vb-ico">⏳</span><div><b>${n} захиалга баталгаажуулах шаардлагатай</b><div class="muted small">Үйлчлүүлэгч онлайн/QR-аар өөрөө захиалсан. Залгаж шалгаад баталгаажуулна уу.</div></div><span class="btn sm primary">Шалгах →</span></a>` : '';
      })()}
      ${requestsCard(t)}
      ${unassigned.length ? `<section class="card warn-card"><h3>Механик хуваарилах шаардлагатай</h3>
        <table class="table compact"><thead><tr><th>Өдөр, цаг</th><th>Салбар</th><th>Үйлчилгээ</th><th>Машин</th><th></th></tr></thead><tbody>
        ${unassigned.slice(0, 6).map((k) => `<tr><td>${fmtDate(k.date)} ${k.start}</td><td>${esc(S.branch(t, k.branchId).name)}</td><td>${esc(svcNames(t, k.serviceIds))}</td><td>${esc(k.vehicle.plate)}</td><td class="right"><button class="btn sm primary" data-open="${k.id}">Хуваарилах</button></td></tr>`).join('')}
        </tbody></table></section>` : ''}
      <div class="grid-2">
        <section class="card">
          <h3>Механикуудын ${dw.gen.toLowerCase()} ачаалал</h3>
          ${t.branches.map((b) => {
            const techs = (t.staff || []).filter((s) => s.role === 'technician' && s.branchId === b.id && s.active !== false);
            const h = S.getHours(b, td);
            const cap = h ? S.toMin(h.close) - S.toMin(h.open) : 0;
            return `<div class="util-group"><div class="muted xs upper">${esc(b.name)}${h ? '' : ' · амарна'}</div>
              ${techs.map((s) => {
                const jobs = S.techJobs(t, s.id, td);
                const used = jobs.reduce((a, k) => a + S.toMin(k.end) - S.toMin(k.start), 0);
                const pct = cap ? Math.min(100, Math.round((used / cap) * 100)) : 0;
                const off = !S.worksOn(s, td);
                return `<div class="util"><div class="row-between"><a href="#/tech?staff=${s.id}" class="row">${avatar(s.name)}<b>${esc(s.name)}</b></a><span class="small">${off ? '<span class="muted">Амралт</span>' : `${jobs.length} ажил · ${pct}%`}</span></div>${off ? '' : `<div class="bar"><i style="width:${pct}%"></i></div>`}</div>`;
              }).join('') || '<p class="muted small">Механик бүртгэгдээгүй.</p>'}</div>`;
          }).join('')}
        </section>
        <section class="card">
          <h3>Нөөцийн анхааруулга</h3>
          ${alerts.length ? `<table class="table compact"><thead><tr><th>Бараа</th><th>Салбар</th><th class="num">Үлдэгдэл</th><th class="num">Нөөцлөсөн</th><th></th></tr></thead><tbody>
            ${alerts.slice(0, 8).map((a) => `<tr><td>${esc(a.it.name)}</td><td>${esc(a.b.name)}</td><td class="num">${qty(a.r.qty)} ${esc(a.it.unit)}</td><td class="num">${qty(a.r.reserved)}</td><td>${pill(a.r.status)}</td></tr>`).join('')}
          </tbody></table><a class="small" href="#/admin/inventory">Агуулах руу →</a>` : '<p class="muted">Бүх салбарын нөөц хангалттай байна.</p>'}
        </section>
      </div>
      <section class="card">
        <h3>${dw.gen} ажлууд</h3>
        ${todays.length ? `<table class="table"><thead><tr><th>Цаг</th><th>Салбар / бокс</th><th>Үйлчилгээ</th><th>Үйлчлүүлэгч</th><th>Механик</th><th>Төлөв</th><th></th></tr></thead><tbody>
          ${todays.map((k) => { const b = S.branch(t, k.branchId); const sl = S.slotOf(b, k.slotId); return `<tr>
            <td>${k.start}–${k.end}</td><td>${esc(b.name)}<div class="muted small">${esc(sl ? sl.name : '')}</div></td>
            <td>${esc(svcNames(t, k.serviceIds))}</td><td>${esc(k.customer.name)}<div class="muted small">${esc(k.vehicle.plate)} · ${esc(k.vehicle.model || vtName(k.vehicleType))}</div></td>
            <td>${k.technicianId ? esc(techName(t, k.technicianId)) : '<span class="pill pill-red">Хуваарилаагүй</span>'}</td>
            <td>${pill(k.status)}</td><td><button class="btn sm" data-open="${k.id}">Нээх</button></td></tr>`; }).join('')}
        </tbody></table>` : '<p class="muted">Энэ өдөр ажил алга.</p>'}
      </section>`;
    on(el, '[data-open]', 'click', (e, b) => bookingModal(b.dataset.open));
    bindRequests(el, t, floorBranch);
    UI.bindDayStrip(el, (d) => link(d));
  }

  // ======================= ЗАХИАЛГА =======================
  function bookingModal(id) {
    const t = T();
    const k = t.bookings.find((x) => x.id === id);
    if (!k) return;
    const b = S.branch(t, k.branchId);
    const sl = S.slotOf(b, k.slotId);
    const parts = k.status === 'completed' ? k.consumed : S.consumption(t, k.serviceIds);
    const editable = k.status === 'booked' || k.status === 'in_progress';
    const body = `
      <div class="detail-grid">
        <div><small class="muted">Дугаар</small><b>${esc(k.ref)}</b></div>
        <div><small class="muted">Төлөв</small><span>${pill(k.status)} ${Verify.badge(k)} ${Verify.carBadge(k)}</span>${k.verifiedBy ? `<div class="muted xs">${esc(k.verifiedBy)} шалгасан</div>` : ''}</div>
        <div><small class="muted">Хэзээ</small><b>${fmtDate(k.date)} · ${k.start}–${k.end}</b></div>
        <div><small class="muted">Хаана</small><b>${esc(b.name)} · ${esc(sl ? sl.name : '')}</b></div>
        <div><small class="muted">Үйлчлүүлэгч</small><b>${esc(k.customer.name)}</b><div class="small">${esc(k.customer.phone)} ${esc(k.customer.email || '')}</div></div>
        <div><small class="muted">Машин</small><b>${esc(k.vehicle.plate)}</b><div class="small">${esc(k.vehicle.model || '')} · ${esc(vtName(k.vehicleType))}</div></div>
        <div class="span2"><small class="muted">Хариуцах механик</small>
          ${editable ? `<select id="techSel">${techOptions(t, k, k.technicianId)}</select>` : `<b>${esc(techName(t, k.technicianId) || '—')}</b>`}</div>
      </div>
      <h4 class="label">Үйлчилгээ</h4>
      <ul class="plain">${k.serviceIds.map((sid) => { const s = S.svc(t, sid) || { name: '?', price: 0, duration: 0 }; return `<li class="row-between"><span>${esc(s.name)} <span class="muted small">${dur(s.duration)}</span></span><b>${money(s.price)}</b></li>`; }).join('')}
        <li class="row-between total"><span>Нийт</span><b>${money(k.price)}</b></li></ul>
      <h4 class="label">${k.status === 'completed' ? 'Зарцуулсан сэлбэг (агуулахаас хасагдсан)' : 'Зарцуулагдах сэлбэг'}</h4>
      ${parts.length ? `<ul class="plain">${parts.map((p) => { const it = S.item(t, p.itemId) || { name: p.itemId, unit: '' }; return `<li class="row-between"><span>${esc(it.name)}</span><span>${qty(p.qty)} ${esc(it.unit)}</span></li>`; }).join('')}</ul>` : '<p class="muted small">Сэлбэг зарцуулахгүй.</p>'}
      ${k.notes ? `<h4 class="label">Тэмдэглэл</h4><p>${esc(k.notes)}</p>` : ''}
      ${Verify.historyHtml(k)}
      <p class="muted small">${fmtDateTime(k.createdAt)}-нд ${esc(k.source)} захиалсан${k.completedAt ? ' · ' + fmtDateTime(k.completedAt) + '-нд дууссан' : ''}${k.autoClosed ? ` <span class="pill pill-gray">Дуусах цагаас ${S.OVERRUN}+ мин хэтэрсэн тул автоматаар хаагдсан</span>` : ''}</p>`;
    const footer = `
      ${Verify.canAct(k) ? Verify.actions(k) : editable ? '<button class="btn danger-ghost" data-job-cancel="' + k.id + '">✕ Цуцлах</button>' : ''}
      ${editable ? `<button class="btn sm" data-job-add="${k.id}">± Үйлчилгээ</button>` : ''}
      <span class="foot-primary">
        ${k.status === 'booked' ? '<button class="btn" data-act="start">Ажил эхлүүлэх</button>' : ''}
        ${editable ? '<button class="btn primary" data-act="complete">Дуусгаж, нөөцөөс хасах</button>' : '<button class="btn" data-close>Хаах</button>'}
      </span>`;
    modal('Захиалга ' + k.ref, body, {
      wide: true,
      footer,
      bind: (m) => {
        Verify.bind(m);
        Verify.bindJobs(m);
        const ts = $('#techSel', m);
        if (ts) ts.addEventListener('change', () => {
          try { S.assignTech(t, k.id, ts.value || null); S.save(); toast(ts.value ? 'Механик хуваарилагдлаа' : 'Хуваарилалт цуцлагдлаа'); App.render(); } catch (err) { toast(err.message, 'error'); }
        });
        on(m, '[data-act]', 'click', (e, btn) => {
          const act = btn.dataset.act;
          if (act === 'cancel') { if (!confirm('Энэ захиалгыг цуцлах уу?')) return; S.setStatus(t, k.id, 'cancelled'); closeModal(); commit('Захиалга цуцлагдлаа'); }
          if (act === 'start') {
            if (!k.technicianId) { toast('Эхлээд механик хуваарилна уу', 'error'); return; }
            S.setStatus(t, k.id, 'in_progress'); closeModal(); commit('Ажил эхэллээ');
          }
          if (act === 'complete') completeModal(k.id);
        });
      },
    });
  }

  /**
   * Ажил дуусгах: сэлбэгийн мөр бүрт механик бодитоор ашигласан бараагаа сонгоно.
   * Ижил ангилалд олон бараа (ж: Mobil 1 4л, Liqui Moly 1л, задгай тос) байвал санал болгосныг ⭐-оор тэмдэглэж,
   * сонголт хийтэл дуусгах товч идэвхгүй байна.
   */
  function completeModal(id) {
    const t = T();
    const k = t.bookings.find((x) => x.id === id);
    const b = S.branch(t, k.branchId);
    const usedBy = (itemId) => k.serviceIds.filter((sid) => (S.svc(t, sid) || { consumes: [] }).consumes.some((c) => c.itemId === itemId)).map((sid) => S.svc(t, sid).name);
    const lines = S.consumption(t, k.serviceIds).map((c) => {
      const o = S.partOptions(t, b, c.itemId, c.qty);
      const multi = o.options.length > 1;
      return { baseId: c.itemId, opt: o, multi, chosen: multi ? null : c.itemId, qty: multi ? null : c.qty, services: usedBy(c.itemId) };
    });
    const extras = []; // нэмэлт сэлбэг: { itemId, qty }
    const onHand = (itemId) => (b.stock[itemId] || { qty: 0 }).qty;
    const unitOf = (itemId) => (S.item(t, itemId) || { unit: '' }).unit;
    const qtyRow = (key, itemId, q) => {
      const after = S.round2(onHand(itemId) - (Number(q) || 0));
      return `<div class="pl-qty"><span>Зарцуулсан</span><input type="number" step="0.1" min="0" class="qty-in" data-q="${key}" value="${q}"> ${esc(unitOf(itemId))}
        <span class="muted small">· үлдэгдэл ${qty(onHand(itemId))} → <b class="${after < 0 ? 'neg' : ''}" data-after="${key}">${qty(after)}</b></span></div>`;
    };
    const draw = (m) => {
      $('#parts', m).innerHTML = lines.map((ln, i) => {
        const it0 = S.item(t, ln.baseId);
        const head = `<div class="pl-head"><div><b>${esc(ln.multi ? ln.opt.category : S.itemLabel(it0))}</b> — ${esc(ln.opt.needLabel)} хэрэгтэй
            ${ln.services.length ? `<div class="muted xs">${esc(ln.services.join(', '))}</div>` : ''}</div>
          ${ln.chosen === 'none' ? '<span class="pill pill-gray">Ашиглаагүй</span>' : ln.chosen ? '<span class="pill pill-green">✓ Сонгосон</span>' : '<span class="pill pill-amber">Сонгоно уу</span>'}</div>`;
        let body = '';
        if (ln.multi) {
          body = `<div class="pl-opts">${ln.opt.options.map((o) => {
            const sel = ln.chosen === o.item.id;
            const out = o.onHand <= 0;
            return `<button type="button" class="pl-opt ${sel ? 'sel' : ''} ${o.item.id === ln.opt.suggested ? 'sug' : ''}" data-pick="${i}:${o.item.id}" ${out ? 'disabled' : ''}>
              ${o.item.id === ln.opt.suggested ? `<span class="sug-tag">⭐ Санал болгох${o.preferred ? ' · ' + esc(o.item.brand) : ''}</span>` : ''}
              ${o.item.image ? `<img class="pl-img" src="${o.item.image}" alt="">` : '<span class="pl-img empty">📦</span>'}
              <b>${esc(o.item.name)}</b>${o.item.size ? ` <span class="size-tag">${esc(o.item.size)}</span>` : ''}
              <span class="muted xs">${esc(o.item.brand || '')}</span>
              <span class="small">Үлдэгдэл: <b>${qty(o.onHand)} ${esc(o.item.unit)}</b></span>
              <span class="small">Зарцуулах: <b>${qty(o.qty)} ${esc(o.item.unit)}</b>${o.waste > 0 ? ` <span class="muted xs">(илүүдэл ${qty(S.round2(o.waste / 1000))} ${String(o.item.unit).match(/кг|kg/i) ? 'кг' : 'л'})</span>` : ''}</span>
              ${out ? '<span class="xs neg">Дууссан</span>' : !o.enough ? '<span class="xs warn-text">Хүрэлцэхгүй</span>' : ''}
            </button>`;
          }).join('')}</div>`;
        }
        if (ln.chosen && ln.chosen !== 'none') body += qtyRow('l' + i, ln.chosen, ln.qty);
        const skip = ln.chosen === 'none'
          ? `<button type="button" class="btn sm ghost" data-unskip="${i}">Буцаах</button>`
          : `<button type="button" class="btn sm ghost" data-skip="${i}">Ашиглаагүй</button>`;
        return `<div class="part-line ${ln.chosen ? 'done' : 'todo'}">${head}${ln.chosen === 'none' ? '' : body}<div class="pl-foot">${skip}</div></div>`;
      }).join('') + extras.map((x, j) => `<div class="part-line done extra"><div class="pl-head"><div><b>${esc(S.itemLabel(S.item(t, x.itemId)))}</b> <span class="muted xs">нэмэлт</span></div>
          <button type="button" class="icon-btn" data-rmx="${j}" aria-label="Хасах">✕</button></div>${qtyRow('x' + j, x.itemId, x.qty)}</div>`).join('')
        || '<p class="muted">Энэ ажилд сэлбэг зарцуулахгүй.</p>';
      const left = lines.filter((ln) => !ln.chosen).length;
      $('#doComplete', m).disabled = left > 0;
      $('#cmLeft', m).textContent = left ? `${left} мөрөнд ашигласан бараагаа сонгоно уу` : '';
      on(m, '[data-pick]', 'click', (e, el) => {
        const [i, itemId] = el.dataset.pick.split(':');
        const ln = lines[i];
        ln.chosen = itemId;
        ln.qty = ln.opt.options.find((o) => o.item.id === itemId).qty;
        draw(m);
      });
      on(m, '[data-skip]', 'click', (e, el) => { lines[el.dataset.skip].chosen = 'none'; draw(m); });
      on(m, '[data-unskip]', 'click', (e, el) => { const ln = lines[el.dataset.unskip]; ln.chosen = ln.multi ? null : ln.baseId; ln.qty = ln.multi ? null : ln.opt.options.find((o) => o.isDefault).qty; draw(m); });
      on(m, '[data-rmx]', 'click', (e, el) => { extras.splice(Number(el.dataset.rmx), 1); draw(m); });
      on(m, '.qty-in', 'input', (e, inp) => {
        const key = inp.dataset.q;
        const target = key[0] === 'l' ? lines[key.slice(1)] : extras[key.slice(1)];
        target.qty = Number(inp.value);
        const itemId = key[0] === 'l' ? target.chosen : target.itemId;
        const after = S.round2(onHand(itemId) - (Number(inp.value) || 0));
        const cell = m.querySelector(`[data-after="${key}"]`); cell.textContent = qty(after); cell.classList.toggle('neg', after < 0);
      });
    };
    modal(k.ref + ' — ажил дуусгах', `
      <p class="muted">Бодитоор ашигласан бараагаа сонгоно уу. Ижил ангилалд хэд хэдэн бараа байвал (ж: өөр брэндийн тос, савлагаа) <b>⭐ санал болгосныг</b> харгалзан аль нэгийг нь сонгоно. Сонгосон хэмжээ <b>${esc(b.name)}</b>-ын агуулахаас хасагдана.</p>
      <div id="parts" class="part-lines"></div>
      <div class="inline-form"><select id="addItem"><option value="">+ Нэмэлт сэлбэг нэмэх…</option>${S.itemGroups(t).map((g) => `<optgroup label="${esc(g.category)}">${g.items.map((i) => `<option value="${i.id}">${esc(S.itemLabel(i))} (${esc(i.unit)})</option>`).join('')}</optgroup>`).join('')}</select></div>`,
    {
      wide: true,
      footer: '<button class="btn" data-close>Буцах</button><span class="grow"></span><span class="muted small" id="cmLeft"></span><button class="btn primary" id="doComplete">Дууссан гэж тэмдэглэх</button>',
      bind: (m) => {
        draw(m);
        $('#addItem', m).addEventListener('change', (e) => {
          if (!e.target.value) return;
          const ex = extras.find((r) => r.itemId === e.target.value);
          if (ex) ex.qty = S.round2(Number(ex.qty) + 1); else extras.push({ itemId: e.target.value, qty: 1 });
          e.target.value = ''; draw(m);
        });
        $('#doComplete', m).addEventListener('click', () => {
          const used = lines.filter((ln) => ln.chosen && ln.chosen !== 'none').map((ln) => ({ itemId: ln.chosen, qty: S.round2(Number(ln.qty) || 0) }))
            .concat(extras.map((x) => ({ itemId: x.itemId, qty: S.round2(Number(x.qty) || 0) })));
          // ижил барааг нэгтгэнэ
          const merged = {};
          used.forEach((u) => { merged[u.itemId] = S.round2((merged[u.itemId] || 0) + u.qty); });
          S.completeBooking(t, k.id, Object.keys(merged).map((itemId) => ({ itemId, qty: merged[itemId] })));
          closeModal(); commit('Ажил дууслаа — нөөц шинэчлэгдлээ');
        });
      },
    });
  }

  /**
   * prefill: { phone, vehicleType, serviceIds, requestId } — QR хүсэлтээс захиалга үүсгэх үед
   *          { lockBranch, techId, source, title, overnight } — механик өөрөө ажил бүртгэх үед
   */
  function walkInModal(branchId, date, prefill) {
    prefill = prefill || {};
    const t = T();
    const st = { branchId, date, vehicleType: prefill.vehicleType || 'car', serviceIds: (prefill.serviceIds || []).slice(), time: '', slotId: '', techId: '', overnight: !!prefill.overnight, prefTech: prefill.techId || '' };
    const draw = (m) => {
      const b = S.branch(t, st.branchId);
      // 🌙 Машиныг үлдээсэн: салбарын дараагийн ажлын өдрийн өглөө
      if (st.overnight) {
        const day = S.nextOpenDay(b, S.today());
        if (day) st.date = day.date;
        const di = $('#wi', m).elements.date; di.value = st.date; di.disabled = true;
        $('#wiNight', m).textContent = day ? `Машин байранд үлдэнэ · ${fmtDate(day.date, true)}, салбар ${day.open}-д нээгдэнэ` : 'Ойрын өдрүүдэд салбар ажиллахгүй';
      } else { $('#wi', m).elements.date.disabled = false; $('#wiNight', m).textContent = ''; }
      const offered = S.branchServiceIds(b);
      st.serviceIds = st.serviceIds.filter((id) => offered.includes(id));
      const av = st.serviceIds.length ? S.availability(t, b, st.date, st.serviceIds, st.vehicleType, 15) : { times: [] };
      const okTimes = av.times.filter((x) => x.free.length);
      if (!okTimes.find((x) => x.time === st.time)) st.time = okTimes.length ? okTimes[0].time : '';
      const free = st.time ? okTimes.find((x) => x.time === st.time).free : [];
      if (!free.find((s) => s.id === st.slotId)) st.slotId = free.length ? free[0].id : '';
      const start = st.time ? S.toMin(st.time) : 0;
      const techs = st.time ? S.freeTechs(t, b.id, st.date, start, start + S.totalDuration(t, st.serviceIds), st.serviceIds) : [];
      if (!techs.find((s) => s.id === st.techId)) st.techId = techs.find((s) => s.id === st.prefTech) ? st.prefTech : (techs.length ? techs[0].id : '');
      const short = st.serviceIds.length ? S.shortages(t, b, st.serviceIds) : [];
      const fit = st.serviceIds.length ? S.branchFit(t, b, st.serviceIds, st.vehicleType) : { ok: true, reasons: [] };
      $('#wiDyn', m).innerHTML = `
        <h4 class="label">${esc(b.name)}-ын үйлчилгээ</h4>
        <div class="svc-pick">${offered.map((id) => { const s = S.svc(t, id); return `<label class="svc-tile"><input type="checkbox" name="svc" value="${id}" ${st.serviceIds.includes(id) ? 'checked' : ''}><span class="svc-name">${esc(s.name)}</span><span class="svc-dur">${dur(s.duration)}</span></label>`; }).join('')}</div>
        ${fit.reasons.map((r) => `<div class="notice warn">${esc(r)}</div>`).join('')}
        ${short.map((s) => `<div class="notice warn">Нөөц бага: ${esc(S.item(t, s.itemId).name)} — ${qty(s.need)} хэрэгтэй, ${qty(s.have)} байна. Захиалах боломжтой.</div>`).join('')}
        <div class="form-grid">
          <label>Эхлэх цаг<select name="time" ${okTimes.length ? '' : 'disabled'}>${okTimes.map((x) => `<option ${x.time === st.time ? 'selected' : ''}>${x.time}</option>`).join('') || '<option>Сул цаг алга</option>'}</select></label>
          <label>Бокс<select name="slot" ${free.length ? '' : 'disabled'}>${free.map((s) => `<option value="${s.id}" ${s.id === st.slotId ? 'selected' : ''}>${esc(s.name)}</option>`).join('') || '<option>—</option>'}</select></label>
          <label class="span2">Механик<select name="tech"><option value="">— Дараа хуваарилах —</option>${techs.map((s) => `<option value="${s.id}" ${s.id === st.techId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        </div>
        ${st.time && !techs.length ? '<div class="notice warn">Энэ цагт чөлөөтэй, ур чадвар тохирох механик алга. Дараа нь хуваарилж болно.</div>' : ''}
        ${av.closed ? `<div class="notice">Энэ өдөр салбар амарна${av.note ? ' (' + esc(av.note) + ')' : ''}.</div>` : ''}`;
      on(m, '#wiDyn input[name=svc]', 'change', (e, el) => { st.serviceIds = el.checked ? st.serviceIds.concat(el.value) : st.serviceIds.filter((x) => x !== el.value); draw(m); });
      on(m, '#wiDyn select[name=time]', 'change', (e, el) => { st.time = el.value; draw(m); });
      on(m, '#wiDyn select[name=slot]', 'change', (e, el) => { st.slotId = el.value; });
      on(m, '#wiDyn select[name=tech]', 'change', (e, el) => { st.techId = el.value; });
      $('#wiSave', m).disabled = !(st.serviceIds.length && st.time && st.slotId);
    };
    modal(prefill.title || 'Шинэ захиалга (биеэр / утсаар)', `
      <form id="wi">
        <div class="mode-toggle when-toggle">
          <label class="${st.overnight ? '' : 'on'}"><input type="radio" name="when" value="now" ${st.overnight ? '' : 'checked'}>🔧 Өнөөдөр / сонгосон өдөр</label>
          <label class="${st.overnight ? 'on' : ''}"><input type="radio" name="when" value="night" ${st.overnight ? 'checked' : ''}>🌙 Машин үлдээсэн — дараагийн өглөө</label>
        </div>
        <p class="muted small" id="wiNight"></p>
        <div class="form-grid">
          <label>Салбар<select name="branch" ${prefill.lockBranch ? 'disabled' : ''}>${branchOpts(t, branchId)}</select></label>
          <label>Өдөр<input type="date" name="date" value="${date}" min="${S.today()}"></label>
          <label class="span2">Тээврийн хэрэгслийн төрөл<select name="vt">${S.VEHICLES.map((v) => `<option value="${v.id}" ${v.id === st.vehicleType ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
        </div>
        <div id="wiDyn"></div>
        <div class="form-grid">
          <label>Үйлчлүүлэгчийн нэр<input name="name" required></label>
          <label>Утас<input name="phone" required value="${esc(prefill.phone || '')}"></label>
          <label>Улсын дугаар<input name="plate" required placeholder="1234 УБА"></label>
          <label>Марк, загвар<input name="model"></label>
        </div>
      </form>`, {
      wide: true,
      footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="wiSave">Захиалга үүсгэх</button>',
      bind: (m) => {
        draw(m);
        const f = $('#wi', m);
        f.elements.branch.addEventListener('change', () => { st.branchId = f.elements.branch.value; draw(m); });
        f.elements.date.addEventListener('change', () => { st.date = f.elements.date.value || S.today(); draw(m); });
        f.elements.vt.addEventListener('change', () => { st.vehicleType = f.elements.vt.value; draw(m); });
        on(m, 'input[name=when]', 'change', (e, r) => {
          st.overnight = r.value === 'night';
          if (!st.overnight) { st.date = date; f.elements.date.value = date; }
          m.querySelectorAll('.when-toggle label').forEach((l) => l.classList.toggle('on', l.contains(r)));
          st.time = ''; draw(m);
        });
        $('#wiSave', m).addEventListener('click', () => {
          if (!f.reportValidity()) return;
          const d = formData(f);
          try {
            const bk = S.createBooking(t, {
              branchId: st.branchId, slotId: st.slotId, serviceIds: st.serviceIds, date: st.date, start: st.time, vehicleType: st.vehicleType,
              technicianId: st.techId || null,
              customer: { name: d.name, phone: d.phone, email: '' }, vehicle: { plate: d.plate.toUpperCase(), model: d.model }, source: prefill.source || 'ресепшнээр',
              carOnSite: st.overnight, notes: st.overnight ? 'Машин байранд үлдсэн — өглөө хийнэ' : '',
            }, { skipStockCheck: true });
            S.logHistory(bk, (S.session() || { user: { name: 'Ажилтан' } }).user.name, 'created', st.overnight ? 'Машин байранд үлдээсэн' : '');
            if (prefill.requestId) S.setRequestStatus(t, prefill.requestId, 'booked', { bookingRef: bk.ref });
            closeModal(); commit(bk.ref + ' захиалга үүслээ');
          } catch (err) { toast(err.message, 'error'); }
        });
      },
    });
  }

  // ======================= ХУВААРЬ =======================
  function schedule(el, params) {
    const t = T();
    const b = S.branch(t, params.get('branch')) || t.branches[0];
    const date = params.get('date') || S.today();
    const view = params.get('view') === 'tech' ? 'tech' : 'bay';
    const h = S.getHours(b, date);
    const open = S.toMin(h ? h.open : '09:00');
    const close = S.toMin(h ? h.close : '18:00');
    const span = close - open;
    const pct = (m) => ((m - open) / span) * 100;
    const hrs = [];
    for (let m = Math.ceil(open / 60) * 60; m <= close; m += 60) hrs.push(m);
    const dayBookings = t.bookings.filter((k) => k.branchId === b.id && k.date === date && k.status !== 'cancelled');
    const nowLine = date === S.today() && S.nowMin() > open && S.nowMin() < close ? `<div class="now-line" style="left:${pct(S.nowMin())}%"></div>` : '';
    const go = (d, v) => `#/admin/schedule?branch=${b.id}&date=${d}&view=${v || view}`;
    const block = (k, sub) => `
      <button class="tl-block st-${k.status} ${k.technicianId ? '' : 'unassigned'} ${k.status === 'booked' && !k.verified ? 'unverified' : ''} ${k.carOnSite && k.status !== 'completed' ? 'carsite' : ''}" data-open="${k.id}" style="left:${pct(S.toMin(k.start))}%;width:${pct(S.toMin(k.end)) - pct(S.toMin(k.start))}%" title="${esc(k.start + '–' + k.end + ' ' + svcNames(t, k.serviceIds) + ' · ' + k.customer.name)}">
        <b>${k.start} ${esc(k.vehicle.plate)}</b><span>${esc(svcNames(t, k.serviceIds))}</span><span class="who">${esc(sub)}</span></button>`;
    let rows;
    if (view === 'bay') {
      rows = b.slots.map((s) => `
        <div class="tl-row ${s.active === false ? 'inactive' : ''}">
          <div class="tl-label"><b>${esc(s.name)}</b><div class="eq">${s.equipment.length ? s.equipment.map((e) => chip(eqName(t, e), 'xs')).join('') : '<span class="muted small">Тусгай тоноглолгүй</span>'}</div><div class="muted xs">${s.vehicleTypes.map(vtName).join(' · ')}</div></div>
          <div class="tl-track">${hrs.map((m) => `<i class="tick" style="left:${pct(m)}%"></i>`).join('')}${nowLine}
            ${dayBookings.filter((k) => k.slotId === s.id).map((k) => block(k, k.technicianId ? '🔧 ' + techName(t, k.technicianId) : '⚠ Механикгүй')).join('')}</div>
        </div>`).join('');
    } else {
      const techs = (t.staff || []).filter((s) => s.role === 'technician' && s.branchId === b.id && s.active !== false);
      const lanes = techs.map((s) => ({ s, jobs: dayBookings.filter((k) => k.technicianId === s.id) }));
      const un = dayBookings.filter((k) => !k.technicianId);
      rows = lanes.map(({ s, jobs }) => `
        <div class="tl-row ${S.worksOn(s, date) ? '' : 'inactive'}">
          <div class="tl-label"><div class="row">${avatar(s.name)}<b>${esc(s.name)}</b></div><div class="muted xs">${S.worksOn(s, date) ? s.skills.length + ' төрлийн ажил хийдэг' : 'Амралтын өдөр'}</div></div>
          <div class="tl-track">${hrs.map((m) => `<i class="tick" style="left:${pct(m)}%"></i>`).join('')}${nowLine}
            ${jobs.map((k) => block(k, (S.slotOf(b, k.slotId) || {}).name || '')).join('')}</div>
        </div>`).join('') + (un.length ? `
        <div class="tl-row unassigned-row">
          <div class="tl-label"><b>⚠ Хуваарилаагүй</b><div class="muted xs">Дарж механик сонгоно</div></div>
          <div class="tl-track">${hrs.map((m) => `<i class="tick" style="left:${pct(m)}%"></i>`).join('')}
            ${un.map((k) => block(k, (S.slotOf(b, k.slotId) || {}).name || '')).join('')}</div>
        </div>` : '');
    }
    el.innerHTML = `
      <div class="page-head"><div><h1>Хуваарь</h1><p class="muted">Захиалга зөвхөн тухайн ажилд тоноглогдсон бокс, ур чадвар бүхий механикт хуваарилагдана.</p></div>
        <button class="btn primary" id="newBk">+ Шинэ захиалга</button></div>
      <div class="toolbar card">
        <select id="schBranch">${branchOpts(t, b.id)}</select>
        <a class="btn sm" href="${go(S.addDays(date, -1))}">←</a>
        <input type="date" id="schDate" value="${date}">
        <a class="btn sm" href="${go(S.addDays(date, 1))}">→</a>
        <a class="btn sm ghost" href="${go(S.today())}">Өнөөдөр</a>
        <div class="seg"><a class="${view === 'bay' ? 'active' : ''}" href="${go(date, 'bay')}">Боксоор</a><a class="${view === 'tech' ? 'active' : ''}" href="${go(date, 'tech')}">Механикаар</a></div>
        <span class="grow"></span>
        <span class="muted small">${h ? `Ажиллах цаг ${h.open}–${h.close}` : `Амарна${S.closureNote(b, date) ? ' · ' + esc(S.closureNote(b, date)) : ''}`} · ${dayBookings.length} захиалга</span>
      </div>
      <div class="card timeline ${h ? '' : 'closed'}">
        <div class="tl-head"><div class="tl-label"></div><div class="tl-track">${hrs.map((m) => `<span style="left:${pct(m)}%">${S.toTime(m)}</span>`).join('')}</div></div>
        ${rows || '<p class="muted pad">Мэдээлэл алга.</p>'}
      </div>
      <div class="legend">${['booked', 'in_progress', 'completed'].map((s) => `<span><i class="st-${s}"></i>${pill(s)}</span>`).join('')}<span><i class="st-booked unassigned"></i><span class="pill pill-red">Механикгүй</span></span></div>`;
    $('#schBranch', el).addEventListener('change', (e) => { location.hash = `#/admin/schedule?branch=${e.target.value}&date=${date}&view=${view}`; });
    $('#schDate', el).addEventListener('change', (e) => { if (e.target.value) location.hash = go(e.target.value); });
    $('#newBk', el).addEventListener('click', () => walkInModal(b.id, date < S.today() ? S.today() : date));
    on(el, '[data-open]', 'click', (e, x) => bookingModal(x.dataset.open));
  }

  // ======================= ЗАХИАЛГУУД, ҮЙЛЧЛҮҮЛЭГЧИД =======================
  const normPhone = (p) => String(p || '').replace(/\D/g, '');
  function bookingRow(t, k) {
    const b = S.branch(t, k.branchId);
    const sl = S.slotOf(b, k.slotId);
    return `<tr class="${k.status === 'cancelled' ? 'inactive' : ''} ${k.status === 'booked' && !k.verified ? 'needs-verify' : ''}">
      <td class="nowrap"><b>${fmtDate(k.date)}</b><div class="muted small">${k.start}–${k.end}</div></td>
      <td><b>${esc(k.customer.name)}</b><div class="small"><a href="tel:${esc(normPhone(k.customer.phone))}">${esc(k.customer.phone)}</a></div></td>
      <td class="small">${esc(k.vehicle.plate)}<div class="muted xs">${esc(k.vehicle.model || vtName(k.vehicleType))}</div></td>
      <td class="small">${k.serviceIds.length ? esc(svcNames(t, k.serviceIds)) : '<span class="muted">Үзлэг (тодруулна)</span>'}</td>
      <td class="small">${esc(b ? b.name : '—')}<div class="muted xs">${esc(sl ? sl.name : '')}${k.technicianId ? ' · 🔧 ' + esc(techName(t, k.technicianId)) : ''}</div></td>
      <td>${pill(k.status)} ${Verify.badge(k)}<div class="muted xs">${esc(k.source)} · ${esc(k.ref)}</div>${k.cancelReason ? `<div class="muted xs">${esc(k.cancelReason)}</div>` : ''}</td>
      <td class="right nowrap">${Verify.actions(k, true)}<button class="btn sm ghost" data-open="${k.id}">Нээх</button></td></tr>`;
  }
  const BK_HEAD = '<thead><tr><th>Өдөр, цаг</th><th>Үйлчлүүлэгч</th><th>Машин</th><th>Үйлчилгээ</th><th>Салбар</th><th>Төлөв</th><th></th></tr></thead>';

  function bookings(el, params) {
    const t = T();
    const tab = params.get('tab') || 'verify';
    const td = S.today();
    const pending = t.bookings.filter((k) => k.status === 'booked' && !k.verified && k.date >= td).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const link = (o) => {
      const p = new URLSearchParams(params.toString());
      Object.keys(o).forEach((key) => (o[key] === '' || o[key] == null ? p.delete(key) : p.set(key, o[key])));
      return '#/admin/bookings?' + p.toString();
    };
    let body = '';
    if (tab === 'verify') {
      body = `<section class="card">
        <p class="muted small m0">Үйлчлүүлэгч онлайн эсвэл QR-аар өөрөө захиалсан цагууд. Залгаж шалгаад <b>баталгаажуулах</b>, тохирохгүй бол <b>цаг өөрчлөх</b> эсвэл <b>цуцлах</b>.</p>
        ${pending.length ? `<table class="table bk-table">${BK_HEAD}<tbody>${pending.map((k) => bookingRow(t, k)).join('')}</tbody></table>`
          : '<div class="empty">🎉 Баталгаажуулах захиалга алга.</div>'}</section>`;
    } else if (tab === 'all') {
      const q = (params.get('q') || '').trim().toLowerCase();
      const br = params.get('branch') || '';
      const status = params.get('status') || '';
      const period = params.get('period') || 'upcoming';
      let list = t.bookings.slice();
      if (period === 'upcoming') list = list.filter((k) => k.date >= td);
      if (period === 'today') list = list.filter((k) => k.date === td);
      if (period === 'past') list = list.filter((k) => k.date < td);
      if (br) list = list.filter((k) => k.branchId === br);
      if (status === 'unverified') list = list.filter((k) => k.status === 'booked' && !k.verified);
      else if (status) list = list.filter((k) => k.status === status);
      if (q) list = list.filter((k) => [k.customer.name, k.customer.phone, normPhone(k.customer.phone), k.vehicle.plate, k.ref].join(' ').toLowerCase().includes(q));
      list.sort((a, b) => (period === 'past' ? -1 : 1) * (a.date + a.start).localeCompare(b.date + b.start));
      body = `<section class="card">
        <div class="filters">
          <input type="search" id="bkQ" placeholder="Нэр, утас, улсын дугаар, захиалгын №" value="${esc(params.get('q') || '')}">
          <select id="bkPeriod">${[['upcoming', 'Ирэх'], ['today', 'Өнөөдөр'], ['past', 'Өнгөрсөн'], ['all', 'Бүх хугацаа']].map(([v, l]) => `<option value="${v}" ${period === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select id="bkBranch"><option value="">Бүх салбар</option>${t.branches.map((x) => `<option value="${x.id}" ${br === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
          <select id="bkStatus">${[['', 'Бүх төлөв'], ['unverified', 'Баталгаажаагүй'], ['booked', 'Захиалсан'], ['in_progress', 'Хийгдэж байна'], ['completed', 'Дууссан'], ['cancelled', 'Цуцалсан']].map(([v, l]) => `<option value="${v}" ${status === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <span class="muted small">${list.length} захиалга</span>
        </div>
        ${list.length ? `<table class="table bk-table">${BK_HEAD}<tbody>${list.slice(0, 200).map((k) => bookingRow(t, k)).join('')}</tbody></table>` : '<div class="empty">Захиалга олдсонгүй.</div>'}
      </section>`;
    } else {
      // Үйлчлүүлэгчид: утасны дугаараар бүлэглэнэ
      const map = {};
      t.bookings.forEach((k) => {
        const key = normPhone(k.customer.phone);
        if (!key) return;
        const c = map[key] || (map[key] = { phone: k.customer.phone, name: '', plates: new Set(), visits: 0, upcoming: 0, spent: 0, last: '', next: '', total: 0 });
        if (k.customer.name && k.customer.name !== 'QR үйлчлүүлэгч') c.name = k.customer.name;
        if (k.vehicle.plate && k.vehicle.plate !== '—') c.plates.add(k.vehicle.plate);
        c.total++;
        if (k.status === 'completed') { c.visits++; c.spent += k.price; if (k.date > c.last) c.last = k.date; }
        if ((k.status === 'booked' || k.status === 'in_progress') && k.date >= td) { c.upcoming++; if (!c.next || k.date < c.next) c.next = k.date; }
      });
      const q = (params.get('q') || '').trim().toLowerCase();
      const clients = Object.values(map).filter((c) => !q || [c.name, c.phone, ...c.plates].join(' ').toLowerCase().includes(q))
        .sort((a, b) => (b.next ? 1 : 0) - (a.next ? 1 : 0) || (a.next || '').localeCompare(b.next || '') || b.last.localeCompare(a.last));
      body = `<section class="card">
        <div class="filters"><input type="search" id="bkQ" placeholder="Нэр, утас, улсын дугаар" value="${esc(params.get('q') || '')}"><span class="muted small">${clients.length} үйлчлүүлэгч</span></div>
        <table class="table"><thead><tr><th>Үйлчлүүлэгч</th><th>Машин</th><th class="num">Ирсэн</th><th class="num">Нийт төлсөн</th><th>Сүүлд ирсэн</th><th>Дараагийн захиалга</th><th></th></tr></thead><tbody>
          ${clients.map((c) => `<tr>
            <td><div class="row">${avatar(c.name || '?')}<div><b>${esc(c.name || 'Нэр тодорхойгүй')}</b><div class="small"><a href="tel:${esc(normPhone(c.phone))}">${esc(c.phone)}</a></div></div></div></td>
            <td class="small">${esc(Array.from(c.plates).join(', ') || '—')}</td>
            <td class="num">${c.visits}</td><td class="num">${money(c.spent)}</td>
            <td class="small">${c.last ? fmtDate(c.last) : '—'}</td>
            <td class="small">${c.next ? `<b>${fmtDate(c.next)}</b>${c.upcoming > 1 ? ` <span class="muted">+${c.upcoming - 1}</span>` : ''}` : '<span class="muted">—</span>'}</td>
            <td class="right"><a class="btn sm" href="${link({ tab: 'all', q: normPhone(c.phone), period: 'all', status: '', branch: '' })}">Захиалгууд</a></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Үйлчлүүлэгч олдсонгүй.</td></tr>'}
        </tbody></table></section>`;
    }
    el.innerHTML = `
      <div class="page-head"><div><h1>Захиалгууд</h1><p class="muted">Захиалсан үйлчлүүлэгчид, тэдний цагийг шалгаж баталгаажуулах, өөрчлөх, цуцлах.</p></div>
        <button class="btn primary" id="newBk2">+ Шинэ захиалга</button></div>
      <nav class="tabs">
        <a class="${tab === 'verify' ? 'active' : ''}" href="#/admin/bookings?tab=verify">Баталгаажуулах ${pending.length ? `<span class="count">${pending.length}</span>` : ''}</a>
        <a class="${tab === 'all' ? 'active' : ''}" href="#/admin/bookings?tab=all">Бүх захиалга</a>
        <a class="${tab === 'clients' ? 'active' : ''}" href="#/admin/bookings?tab=clients">Үйлчлүүлэгчид</a>
      </nav>
      ${body}`;
    Verify.bind(el);
    on(el, '[data-open]', 'click', (e, x) => bookingModal(x.dataset.open));
    $('#newBk2', el).addEventListener('click', () => walkInModal(t.branches[0].id, td));
    const q = $('#bkQ', el);
    if (q) q.addEventListener('change', () => { location.hash = link({ q: q.value.trim() }); });
    [['#bkPeriod', 'period'], ['#bkBranch', 'branch'], ['#bkStatus', 'status']].forEach(([sel, key]) => {
      const x = $(sel, el);
      if (x) x.addEventListener('change', () => { location.hash = link({ [key]: x.value }); });
    });
  }

  // ======================= АЖИЛТАН =======================
  function staff(el, params) {
    const t = T();
    t.staff = t.staff || [];
    const bid = params.get('branch') || 'all';
    const list = t.staff.filter((s) => bid === 'all' || s.branchId === bid);
    const td = S.today();
    el.innerHTML = `
      <div class="page-head"><div><h1>Ажилтан</h1><p class="muted">Механик бүр салбар, ажлын өдөр, хийж чадах үйлчилгээ (ур чадвар)-тэй. Захиалга зөвхөн тохирох механикт хуваарилагдана.</p></div>
        <button class="btn primary" id="addStaff">+ Ажилтан нэмэх</button></div>
      <nav class="tabs"><a class="${bid === 'all' ? 'active' : ''}" href="#/admin/staff">Бүх салбар</a>${t.branches.map((x) => `<a class="${bid === x.id ? 'active' : ''}" href="#/admin/staff?branch=${x.id}">${esc(x.name)}</a>`).join('')}</nav>
      <section class="card"><table class="table"><thead><tr><th>Нэр</th><th>Албан тушаал</th><th>Салбар</th><th>Ажлын өдөр</th><th>Ур чадвар</th><th class="num">Өнөөдөр</th><th></th></tr></thead><tbody>
        ${list.map((s) => {
          const b = S.branch(t, s.branchId);
          const jobs = S.techJobs(t, s.id, td);
          return `<tr class="${s.active === false ? 'inactive' : ''}">
            <td><div class="row">${avatar(s.name)}<div><b>${esc(s.name)}</b><div class="muted xs">${esc(s.phone || '')}</div></div></div></td>
            <td>${esc(S.ROLES[s.role] || s.role)}${s.active === false ? ' <span class="pill pill-gray">Идэвхгүй</span>' : ''}</td>
            <td>${esc(b ? b.name : '—')}</td>
            <td class="days">${S.WEEK.map((d) => `<span class="day ${s.workDays.includes(d) ? 'on' : ''}">${S.DAY_SHORT[d]}</span>`).join('')}</td>
            <td class="small">${s.role === 'technician' ? (s.skills.length ? s.skills.map((id) => esc((S.svc(t, id) || { name: '' }).name)).filter(Boolean).slice(0, 3).join(', ') + (s.skills.length > 3 ? ` +${s.skills.length - 3}` : '') : '<span class="reason-inline">Ур чадвар оруулаагүй</span>') : '<span class="muted">—</span>'}</td>
            <td class="num">${s.role === 'technician' ? (S.worksOn(s, td) ? jobs.length + ' ажил' : '<span class="muted">амралт</span>') : ''}</td>
            <td class="right nowrap">${s.role === 'technician' ? `<a class="btn sm ghost" href="#/tech?staff=${s.id}">Самбар</a>` : ''}<button class="btn sm" data-edit="${s.id}">Засах</button></td></tr>`;
        }).join('') || '<tr><td colspan="7" class="muted">Ажилтан бүртгэгдээгүй.</td></tr>'}
      </tbody></table></section>
      <section class="card"><h3>Ур чадварын хүснэгт</h3><p class="muted small">Аль механик ямар үйлчилгээ хийж чаддаг вэ.</p>
        <div class="scroll-x"><table class="table matrix"><thead><tr><th>Үйлчилгээ</th>${list.filter((s) => s.role === 'technician').map((s) => `<th class="c">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>
          ${t.services.map((sv) => `<tr><td>${esc(sv.name)}</td>${list.filter((s) => s.role === 'technician').map((s) => s.skills.includes(sv.id) ? '<td class="c yes">✓</td>' : '<td class="c no">✕</td>').join('')}</tr>`).join('')}
        </tbody></table></div></section>`;
    $('#addStaff', el).addEventListener('click', () => staffModal(t, null, bid !== 'all' ? bid : t.branches[0].id));
    on(el, '[data-edit]', 'click', (e, x) => staffModal(t, S.staffOf(t, x.dataset.edit)));
  }

  function staffModal(t, person, defaultBranch) {
    const isNew = !person;
    const s = person ? JSON.parse(JSON.stringify(person)) : { id: S.uid('st'), name: '', phone: '', role: 'technician', branchId: defaultBranch, workDays: ['mon', 'tue', 'wed', 'thu', 'fri'], skills: [], active: true };
    const drawSkills = (m) => {
      const b = S.branch(t, s.branchId);
      $('#skills', m).innerHTML = s.role !== 'technician' ? '<p class="muted small">Зөвхөн механикт ур чадвар оноодог.</p>'
        : t.services.map((sv) => `<label class="check"><input type="checkbox" name="skill" value="${sv.id}" ${s.skills.includes(sv.id) ? 'checked' : ''}> ${esc(sv.name)}${b && !S.branchServiceIds(b).includes(sv.id) ? ' <span class="muted xs">(энэ салбарт хийгддэггүй)</span>' : ''}</label>`).join('');
      on(m, 'input[name=skill]', 'change', () => { s.skills = $$('input[name=skill]:checked', m).map((i) => i.value); });
    };
    const futureJobs = isNew ? 0 : t.bookings.filter((k) => k.technicianId === s.id && k.status === 'booked' && k.date >= S.today()).length;
    modal(isNew ? 'Ажилтан нэмэх' : s.name + ' — засах', `
      <form id="stF">
        <div class="form-grid">
          <label>Овог, нэр<input name="name" value="${esc(s.name)}" required placeholder="Б.Болд"></label>
          <label>Утас <span class="muted xs">(механик нэвтрэхэд ашиглана)</span><input name="phone" value="${esc(s.phone)}"></label>
          <label>PIN код<input name="pin" value="${esc(s.pin || S.DEMO_PIN)}" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" title="4–6 оронтой тоо"></label>
          <label>Албан тушаал<select name="role">${Object.keys(S.ROLES).map((r) => `<option value="${r}" ${s.role === r ? 'selected' : ''}>${S.ROLES[r]}</option>`).join('')}</select></label>
          <label>Салбар<select name="branch">${branchOpts(t, s.branchId)}</select></label>
          <label class="check span2"><input type="checkbox" name="active" ${s.active !== false ? 'checked' : ''}> Идэвхтэй</label>
        </div>
        <h4 class="label">Ажлын өдөр</h4>
        <div class="row">${S.WEEK.map((d) => `<label class="check day-check"><input type="checkbox" name="wd" value="${d}" ${s.workDays.includes(d) ? 'checked' : ''}> ${S.DAY_LABEL[d]}</label>`).join('')}</div>
        <div class="row-between"><h4 class="label">Хийж чадах үйлчилгээ</h4><button type="button" class="btn sm ghost" id="allSkills">Бүгдийг сонгох</button></div>
        <div class="check-grid" id="skills"></div>
      </form>`, {
      wide: true,
      footer: `${!isNew ? `<button class="btn danger-ghost" id="stDel">Устгах</button>` : ''}<span class="grow"></span><button class="btn" data-close>Болих</button><button class="btn primary" id="stSave">Хадгалах</button>`,
      bind: (m) => {
        const f = $('#stF', m);
        drawSkills(m);
        f.elements.role.addEventListener('change', () => { s.role = f.elements.role.value; drawSkills(m); });
        f.elements.branch.addEventListener('change', () => { s.branchId = f.elements.branch.value; drawSkills(m); });
        $('#allSkills', m).addEventListener('click', () => { s.skills = t.services.map((x) => x.id); drawSkills(m); });
        $('#stSave', m).addEventListener('click', () => {
          if (!f.reportValidity()) return;
          s.name = f.elements.name.value.trim();
          s.phone = f.elements.phone.value.trim();
          s.pin = f.elements.pin.value.trim() || S.DEMO_PIN;
          const dig = (p) => String(p || '').replace(/\D/g, '');
          if (s.role === 'technician' && !dig(s.phone)) { toast('Механик нэвтрэхийн тулд утасны дугаар заавал оруулна', 'error'); return; }
          const dup = S.db.tenants.some((tt) => (tt.staff || []).some((x) => x.id !== s.id && dig(s.phone) && dig(x.phone) === dig(s.phone)));
          if (dup) { toast('Энэ утасны дугаартай ажилтан бүртгэлтэй байна', 'error'); return; }
          s.active = f.elements.active.checked;
          s.workDays = $$('input[name=wd]:checked', m).map((i) => i.value);
          if (s.role !== 'technician') s.skills = [];
          if (isNew) t.staff.push(s);
          else {
            const movedBranch = person.branchId !== s.branchId;
            Object.assign(person, s);
            // салбар солигдсон эсвэл идэвхгүй болсон бол ирэх ажлуудаас чөлөөлнө
            if (movedBranch || !s.active || s.role !== 'technician') t.bookings.forEach((k) => { if (k.technicianId === s.id && k.status === 'booked' && k.date >= S.today()) k.technicianId = null; });
          }
          closeModal(); commit('Ажилтан хадгалагдлаа');
        });
        const del = $('#stDel', m);
        if (del) del.addEventListener('click', () => {
          if (!confirm(s.name + '-г устгах уу?' + (futureJobs ? `\n${futureJobs} ирэх ажил хуваарилаагүй болно.` : ''))) return;
          t.bookings.forEach((k) => { if (k.technicianId === s.id && k.status === 'booked') k.technicianId = null; });
          t.staff = t.staff.filter((x) => x.id !== s.id);
          closeModal(); commit('Ажилтан устгагдлаа');
        });
      },
    });
  }

  // ======================= САЛБАР =======================
  function hoursSummary(b) {
    const groups = [];
    S.WEEK.forEach((d) => {
      const h = b.hours[d];
      const label = h ? h.open + '–' + h.close : 'Амарна';
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.to = d; else groups.push({ from: d, to: d, label });
    });
    return groups.map((g) => (g.from === g.to ? S.DAY_SHORT[g.from] : S.DAY_SHORT[g.from] + '–' + S.DAY_SHORT[g.to]) + ' ' + g.label).join(' · ');
  }

  function branches(el) {
    const t = T();
    el.innerHTML = `
      <div class="page-head"><div><h1>Салбарууд</h1><p class="muted">Салбар бүр өөрийн цагийн хуваарь, бокс, тоног төхөөрөмж, үйлчилгээ, ажилтан, нөөцтэй.</p></div>
        <button class="btn primary" id="addBranch">+ Салбар нэмэх</button></div>
      <div class="branch-grid">
        ${t.branches.map((b) => {
          const offered = S.branchServiceIds(b);
          const eqs = Array.from(new Set(b.slots.flatMap((s) => s.equipment)));
          const techs = (t.staff || []).filter((s) => s.branchId === b.id && s.role === 'technician').length;
          const missing = t.services.filter((s) => !offered.includes(s.id));
          return `<a class="card branch-tile" href="#/admin/branches/${b.id}">
            <div class="row-between"><h3>${esc(b.name)}</h3><span class="muted small">${b.slots.length} бокс · ${techs} механик</span></div>
            <p class="muted small">${esc(b.address)} · ${esc(b.phone)}</p>
            <p class="small">${esc(hoursSummary(b))}</p>
            <div class="eq">${eqs.map((e) => chip(eqName(t, e), 'xs')).join('')}</div>
            <div class="small">${t.services.length} үйлчилгээнээс <b>${offered.length}</b>-г үзүүлдэг</div>
            ${missing.length ? `<div class="muted xs">Хийгддэггүй: ${esc(missing.map((s) => s.name).join(', '))}</div>` : ''}
          </a>`;
        }).join('')}
      </div>`;
    $('#addBranch', el).addEventListener('click', () => {
      modal('Салбар нэмэх', `<form id="nb" class="form-grid">
          <label class="span2">Салбарын нэр<input name="name" required></label>
          <label>Хаяг<input name="address" required></label><label>Утас<input name="phone"></label>
          <label class="span2 check"><input type="checkbox" name="copy" checked> Стандарт цагийн хуваарь (Да–Ба 09:00–18:00), нэг энгийн бокстой эхлэх</label>
        </form>`, {
        footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="nbSave">Үүсгэх</button>',
        bind: (m) => $('#nbSave', m).addEventListener('click', () => {
          const f = $('#nb', m); if (!f.reportValidity()) return;
          const d = formData(f);
          const nb = { id: S.uid('br'), name: d.name, address: d.address, phone: d.phone || '', closures: [], serviceIds: [], slots: [], stock: {}, hours: {} };
          S.WEEK.forEach((day) => { nb.hours[day] = d.copy && !['sat', 'sun'].includes(day) ? { open: '09:00', close: '18:00' } : null; });
          if (d.copy) nb.slots.push({ id: S.uid('bay'), name: 'Бокс 1', equipment: [], vehicleTypes: ['car', 'suv'], serviceIds: [], active: true });
          t.items.forEach((i) => { nb.stock[i.id] = { qty: 0, reorder: 0 }; });
          t.branches.push(nb);
          closeModal(); S.save(); location.hash = '#/admin/branches/' + nb.id;
        }),
      });
    });
  }

  function branchDetail(el, id, params) {
    const t = T();
    const b = S.branch(t, id);
    if (!b) { el.innerHTML = '<p>Салбар олдсонгүй.</p>'; return; }
    const tab = params.get('tab') || 'bays';
    const tabs = [['bays', 'Бокс, тоног төхөөрөмж'], ['services', 'Үйлчилгээ'], ['hours', 'Цагийн хуваарь'], ['info', 'Ерөнхий мэдээлэл']];
    let body = '';
    if (tab === 'bays') body = baysTab(t, b);
    if (tab === 'services') body = servicesTab(t, b);
    if (tab === 'hours') body = hoursTab(t, b);
    if (tab === 'info') body = infoTab(t, b);
    el.innerHTML = `
      <div class="page-head"><div><a class="small" href="#/admin/branches">← Бүх салбар</a><h1>${esc(b.name)}</h1><p class="muted">${esc(b.address)} · ${esc(b.phone)}</p></div>
        <div class="row"><a class="btn" href="#/admin/schedule?branch=${b.id}">Хуваарь</a><a class="btn" href="#/admin/staff?branch=${b.id}">Ажилтан</a><a class="btn" href="#/admin/inventory?branch=${b.id}">Нөөц</a></div></div>
      <nav class="tabs">${tabs.map(([k, l]) => `<a class="${k === tab ? 'active' : ''}" href="#/admin/branches/${b.id}?tab=${k}">${l}</a>`).join('')}</nav>
      ${body}`;
    if (tab === 'bays') bindBays(el, t, b);
    if (tab === 'services') bindServicesTab(el, t, b);
    if (tab === 'hours') bindHours(el, t, b);
    if (tab === 'info') bindInfo(el, t, b);
  }

  function baysTab(t, b) {
    const offered = b.serviceIds;
    return `
      <section class="card">
        <div class="row-between"><h3>Боксууд</h3><button class="btn primary sm" id="addBay">+ Бокс нэмэх</button></div>
        <table class="table"><thead><tr><th>Бокс</th><th>Тоног төхөөрөмж</th><th>Багтах машин</th><th>Үйлчилгээ</th><th></th></tr></thead><tbody>
          ${b.slots.map((s) => `<tr class="${s.active === false ? 'inactive' : ''}">
            <td><b>${esc(s.name)}</b>${s.active === false ? ' <span class="pill pill-gray">Идэвхгүй</span>' : ''}</td>
            <td>${s.equipment.map((e) => chip(eqName(t, e), 'xs')).join('') || '<span class="muted small">Байхгүй</span>'}</td>
            <td class="small">${s.vehicleTypes.map(vtName).join(', ')}</td>
            <td class="small">${s.serviceIds.filter((id) => offered.includes(id)).length} үйлчилгээ</td>
            <td class="right"><button class="btn sm" data-edit="${s.id}">Засах</button></td></tr>`).join('')}
        </tbody></table>
      </section>
      <section class="card">
        <h3>Чадамжийн хүснэгт</h3>
        <p class="muted small">Аль бокс ямар үйлчилгээ хийж чадах вэ. Бокс зохих тоног төхөөрөмжтэй <i>бөгөөд</i> тухайн үйлчилгээ идэвхтэй байх ёстой.</p>
        <div class="scroll-x"><table class="table matrix"><thead><tr><th>Үйлчилгээ</th><th>Шаардлага</th>${b.slots.map((s) => `<th class="c">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>
          ${t.services.map((sv) => `<tr class="${offered.includes(sv.id) ? '' : 'inactive'}"><td>${esc(sv.name)}${offered.includes(sv.id) ? '' : ' <span class="muted xs">(энд хийгддэггүй)</span>'}</td>
            <td class="xs muted">${sv.requires.map((e) => esc(eqName(t, e))).join(', ') || '—'}</td>
            ${b.slots.map((s) => {
              const miss = S.missingEquipment(sv, s);
              if (miss.length) return `<td class="c no" title="Дутуу: ${esc(miss.map((e) => eqName(t, e)).join(', '))}">✕</td>`;
              if (s.serviceIds.includes(sv.id)) return '<td class="c yes" title="Хийнэ">✓</td>';
              return '<td class="c off" title="Тоноглолтой ч унтраасан">○</td>';
            }).join('')}</tr>`).join('')}
        </tbody></table></div>
        <div class="legend small"><span><b class="yes">✓</b> хийнэ</span><span><b class="off">○</b> тоноглолтой, унтраасан</span><span><b class="no">✕</b> тоног төхөөрөмж дутуу</span></div>
      </section>`;
  }

  function bindBays(el, t, b) {
    $('#addBay', el).addEventListener('click', () => bayModal(t, b, null));
    on(el, '[data-edit]', 'click', (e, x) => bayModal(t, b, S.slotOf(b, x.dataset.edit)));
  }

  function bayModal(t, b, slot) {
    const isNew = !slot;
    const s = slot ? JSON.parse(JSON.stringify(slot)) : { id: S.uid('bay'), name: 'Бокс ' + (b.slots.length + 1), equipment: [], vehicleTypes: ['car', 'suv'], serviceIds: [], active: true };
    const drawSvc = (m) => {
      $('#baySvc', m).innerHTML = t.services.map((sv) => {
        const miss = S.missingEquipment(sv, s);
        const offered = b.serviceIds.includes(sv.id);
        const dis = miss.length > 0;
        if (dis) s.serviceIds = s.serviceIds.filter((x) => x !== sv.id);
        return `<label class="check ${dis ? 'disabled' : ''}"><input type="checkbox" name="svc" value="${sv.id}" ${s.serviceIds.includes(sv.id) ? 'checked' : ''} ${dis ? 'disabled' : ''}>
          ${esc(sv.name)} ${dis ? `<span class="xs reason-inline">${esc(miss.map((e) => eqName(t, e)).join(', '))} хэрэгтэй</span>` : ''}${!offered ? '<span class="xs muted"> · салбарт хийгддэггүй</span>' : ''}</label>`;
      }).join('');
      on(m, '#baySvc input', 'change', (e, i) => { s.serviceIds = i.checked ? s.serviceIds.concat(i.value) : s.serviceIds.filter((x) => x !== i.value); });
    };
    const hasFuture = !isNew && t.bookings.some((k) => k.slotId === s.id && k.date >= S.today() && k.status === 'booked');
    modal(isNew ? 'Бокс нэмэх' : slot.name + ' — засах', `
      <form id="bayF">
        <div class="form-grid">
          <label>Боксын нэр<input name="name" value="${esc(s.name)}" required></label>
          <label class="check"><input type="checkbox" name="active" ${s.active !== false ? 'checked' : ''}> Идэвхтэй (захиалга авна)</label>
        </div>
        <h4 class="label">Суурилуулсан тоног төхөөрөмж</h4>
        <div class="check-grid">${t.equipment.map((e) => `<label class="check"><input type="checkbox" name="eq" value="${e.id}" ${s.equipment.includes(e.id) ? 'checked' : ''}> ${esc(e.name)}</label>`).join('')}</div>
        <h4 class="label">Багтах тээврийн хэрэгсэл</h4>
        <div class="check-grid">${S.VEHICLES.map((v) => `<label class="check"><input type="checkbox" name="vt" value="${v.id}" ${s.vehicleTypes.includes(v.id) ? 'checked' : ''}> ${esc(v.name)}</label>`).join('')}</div>
        <div class="row-between"><h4 class="label">Энэ бокст хийх үйлчилгээ</h4><button type="button" class="btn sm ghost" id="allSvc">Боломжтой бүгдийг сонгох</button></div>
        <div class="check-grid" id="baySvc"></div>
      </form>`, {
      wide: true,
      footer: `${!isNew ? `<button class="btn danger-ghost" id="bayDel" ${hasFuture ? 'disabled title="Ирэх захиалгатай"' : ''}>Бокс устгах</button>` : ''}<span class="grow"></span><button class="btn" data-close>Болих</button><button class="btn primary" id="baySave">Хадгалах</button>`,
      bind: (m) => {
        drawSvc(m);
        on(m, 'input[name=eq]', 'change', () => { s.equipment = $$('input[name=eq]:checked', m).map((i) => i.value); drawSvc(m); });
        $('#allSvc', m).addEventListener('click', () => { s.serviceIds = t.services.filter((sv) => !S.missingEquipment(sv, s).length).map((sv) => sv.id); drawSvc(m); });
        $('#baySave', m).addEventListener('click', () => {
          const f = $('#bayF', m); if (!f.reportValidity()) return;
          s.name = f.elements.name.value.trim();
          s.active = f.elements.active.checked;
          s.vehicleTypes = $$('input[name=vt]:checked', m).map((i) => i.value);
          if (!s.vehicleTypes.length) { toast('Дор хаяж нэг төрлийн машин сонгоно уу', 'error'); return; }
          if (isNew) b.slots.push(s); else Object.assign(slot, s);
          closeModal(); commit('Бокс хадгалагдлаа');
        });
        const del = $('#bayDel', m);
        if (del) del.addEventListener('click', () => {
          if (!confirm(slot.name + '-г устгах уу?')) return;
          b.slots = b.slots.filter((x) => x.id !== slot.id); closeModal(); commit('Бокс устгагдлаа');
        });
      },
    });
  }

  function servicesTab(t, b) {
    return `<section class="card">
      <h3>Энэ салбарт үзүүлэх үйлчилгээ</h3>
      <p class="muted small">Үйлчилгээг унтраавал энэ салбарт хэрэглэгчдэд харагдахгүй. Дор хаяж нэг бокс тоноглогдсон үед л захиалах боломжтой.</p>
      <form id="bsF"><table class="table"><thead><tr><th>Үзүүлэх</th><th>Үйлчилгээ</th><th>Шаардлага</th><th>Хийх бокс</th><th>Хийх механик</th></tr></thead><tbody>
        ${t.services.map((sv) => {
          const capable = b.slots.filter((s) => !S.missingEquipment(sv, s).length);
          const enabled = S.bayNamesFor(b, sv.id);
          const techs = S.qualifiedTechs(t, b.id, [sv.id]);
          return `<tr><td><input type="checkbox" name="svc" value="${sv.id}" ${b.serviceIds.includes(sv.id) ? 'checked' : ''}></td>
            <td><b>${esc(sv.name)}</b><div class="muted xs">${esc(sv.category)} · ${dur(sv.duration)} · ${money(sv.price)}</div></td>
            <td class="xs">${sv.requires.map((e) => chip(eqName(t, e), 'xs')).join('') || '<span class="muted">—</span>'}</td>
            <td class="small">${capable.length ? (enabled.length ? esc(enabled.join(', ')) : '<span class="warn-text">Тоноглолтой бокс бий ч идэвхгүй</span>') : '<span class="reason-inline">Тоноглолтой бокс алга</span>'}</td>
            <td class="small">${techs.length ? esc(techs.map((s) => s.name).join(', ')) : '<span class="warn-text">Механик алга</span>'}</td></tr>`;
        }).join('')}
      </tbody></table>
      <div class="actions"><button class="btn primary">Хадгалах</button></div></form></section>`;
  }
  function bindServicesTab(el, t, b) {
    $('#bsF', el).addEventListener('submit', (e) => {
      e.preventDefault();
      const ids = $$('input[name=svc]:checked', el).map((i) => i.value);
      ids.filter((id) => !b.serviceIds.includes(id)).forEach((id) => {
        const sv = S.svc(t, id);
        b.slots.forEach((s) => { if (!S.missingEquipment(sv, s).length && !s.serviceIds.includes(id)) s.serviceIds.push(id); });
      });
      b.serviceIds = ids;
      commit('Үйлчилгээ шинэчлэгдлээ');
    });
  }

  function hoursTab(t, b) {
    return `<div class="grid-2">
      <section class="card"><h3>Долоо хоногийн хуваарь</h3>
        <form id="hrF"><table class="table"><thead><tr><th>Гараг</th><th>Ажиллана</th><th>Нээх</th><th>Хаах</th></tr></thead><tbody>
          ${S.WEEK.map((d) => { const h = b.hours[d]; return `<tr><td>${S.DAY_LABEL[d]}</td>
            <td><input type="checkbox" name="open_${d}" ${h ? 'checked' : ''}></td>
            <td><input type="time" name="from_${d}" value="${h ? h.open : '09:00'}" step="900"></td>
            <td><input type="time" name="to_${d}" value="${h ? h.close : '18:00'}" step="900"></td></tr>`; }).join('')}
        </tbody></table>
        <div class="actions"><button class="btn primary">Хадгалах</button></div></form>
      </section>
      <section class="card"><h3>Амралт, баярын өдөр</h3>
        <p class="muted small">Эдгээр өдөр захиалга авахгүй (Цагаан сар, Наадам гэх мэт).</p>
        <ul class="plain">${(b.closures || []).slice().sort((x, y) => x.date.localeCompare(y.date)).map((c) => `<li class="row-between"><span><b>${fmtDate(c.date)}</b> ${esc(c.note)}</span><button class="icon-btn" data-rmc="${c.date}" aria-label="Хасах">✕</button></li>`).join('') || '<li class="muted">Төлөвлөсөн амралт алга.</li>'}</ul>
        <form id="clF" class="inline-form"><input type="date" name="date" required min="${S.today()}"><input name="note" placeholder="Шалтгаан (ж: Цагаан сар)"><button class="btn">Нэмэх</button></form>
      </section></div>`;
  }
  function bindHours(el, t, b) {
    $('#hrF', el).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target.elements;
      for (const d of S.WEEK) {
        if (f['open_' + d].checked) {
          if (f['from_' + d].value >= f['to_' + d].value) { toast(S.DAY_LABEL[d] + ': хаах цаг нээх цагаас хойш байх ёстой', 'error'); return; }
          b.hours[d] = { open: f['from_' + d].value, close: f['to_' + d].value };
        } else b.hours[d] = null;
      }
      commit('Цагийн хуваарь хадгалагдлаа');
    });
    $('#clF', el).addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formData(e.target);
      b.closures = (b.closures || []).filter((c) => c.date !== d.date).concat({ date: d.date, note: d.note || 'Амарна' });
      const clash = t.bookings.filter((k) => k.branchId === b.id && k.date === d.date && k.status === 'booked').length;
      commit(clash ? `Амралт нэмэгдлээ — тухайн өдөр ${clash} захиалга байгаа тул шилжүүлэх шаардлагатай` : 'Амралт нэмэгдлээ');
    });
    on(el, '[data-rmc]', 'click', (e, x) => { b.closures = b.closures.filter((c) => c.date !== x.dataset.rmc); commit('Амралт хасагдлаа'); });
  }

  function infoTab(t, b) {
    return `<section class="card narrow-card"><h3>Салбарын мэдээлэл</h3>
      <form id="infoF" class="form-grid">
        <label class="span2">Нэр<input name="name" value="${esc(b.name)}" required></label>
        <label>Хаяг<input name="address" value="${esc(b.address)}"></label>
        <label>Утас<input name="phone" value="${esc(b.phone)}"></label>
        <div class="actions span2"><button type="button" class="btn danger-ghost" id="delBranch">Салбар устгах</button><span class="grow"></span><button class="btn primary">Хадгалах</button></div>
      </form></section>`;
  }
  function bindInfo(el, t, b) {
    $('#infoF', el).addEventListener('submit', (e) => { e.preventDefault(); Object.assign(b, formData(e.target)); commit('Салбар хадгалагдлаа'); });
    $('#delBranch', el).addEventListener('click', () => {
      if (t.branches.length === 1) { toast('Дор хаяж нэг салбар байх ёстой', 'error'); return; }
      const fut = t.bookings.filter((k) => k.branchId === b.id && k.status === 'booked' && k.date >= S.today()).length;
      if (fut) { toast(`Салбарт ${fut} ирэх захиалга байна. Эхлээд цуцална уу.`, 'error'); return; }
      if (!confirm(b.name + '-г устгах уу? Бокс, нөөц, ажилтны бүртгэл хамт устна.')) return;
      t.branches = t.branches.filter((x) => x.id !== b.id);
      t.staff = (t.staff || []).filter((s) => s.branchId !== b.id);
      S.save(); location.hash = '#/admin/branches';
    });
  }

  // ======================= ҮЙЛЧИЛГЭЭ =======================
  function services(el) {
    const t = T();
    el.innerHTML = `
      <div class="page-head"><div><h1>Үйлчилгээ</h1><p class="muted">Байгууллагын нийт үйлчилгээний жагсаалт. Үйлчилгээ бүр шаардлагатай тоног төхөөрөмж, зарцуулах сэлбэгтэй.</p></div>
        <button class="btn primary" id="addSvc">+ Үйлчилгээ нэмэх</button></div>
      <section class="card"><table class="table"><thead><tr><th>Үйлчилгээ</th><th>Хугацаа</th><th class="num">Үнэ</th><th>Тоног төхөөрөмж</th><th>Нэг удаад зарцуулах</th><th></th></tr></thead><tbody>
        ${t.services.map((s) => `<tr><td><b>${esc(s.name)}</b><div class="muted xs">${esc(s.category)}</div></td><td>${dur(s.duration)}</td><td class="num">${money(s.price)}</td>
          <td>${s.requires.map((e) => chip(eqName(t, e), 'xs')).join('') || '<span class="muted small">—</span>'}</td>
          <td class="small">${s.consumes.map((c) => { const it = S.item(t, c.itemId) || { name: c.itemId, unit: '' }; return `${esc(it.name)} — ${qty(c.qty)} ${esc(it.unit)}`; }).join('<br>') || '<span class="muted">—</span>'}</td>
          <td class="right"><button class="btn sm" data-edit="${s.id}">Засах</button></td></tr>`).join('')}
      </tbody></table></section>
      <section class="card"><h3>Салбараар хамрах хүрээ</h3><p class="muted small">Тухайн үйлчилгээг хийж чадах боксын тоо.</p>
        <div class="scroll-x"><table class="table matrix"><thead><tr><th>Үйлчилгээ</th>${t.branches.map((b) => `<th class="c">${esc(b.name)}</th>`).join('')}</tr></thead><tbody>
          ${t.services.map((s) => `<tr><td>${esc(s.name)}</td>${t.branches.map((b) => {
            const n = b.serviceIds.includes(s.id) ? S.bayNamesFor(b, s.id).length : 0;
            return `<td class="c ${n ? 'yes' : 'no'}" title="${n ? esc(S.bayNamesFor(b, s.id).join(', ')) : 'Хийгддэггүй'}">${n ? n + ' бокс' : '✕'}</td>`;
          }).join('')}</tr>`).join('')}
        </tbody></table></div></section>`;
    $('#addSvc', el).addEventListener('click', () => serviceModal(t, null));
    on(el, '[data-edit]', 'click', (e, x) => serviceModal(t, S.svc(t, x.dataset.edit)));
  }

  function serviceModal(t, sv) {
    const isNew = !sv;
    const s = sv ? JSON.parse(JSON.stringify(sv)) : { id: S.uid('svc'), name: '', category: 'Тогтмол үйлчилгээ', duration: 30, price: 50000, requires: [], consumes: [] };
    const drawParts = (m) => {
      $('#cons', m).innerHTML = s.consumes.map((c, i) => `<div class="inline-form"><select data-ci="${i}">${S.itemGroups(t).map((g) => `<optgroup label="${esc(g.category)}">${g.items.map((it) => `<option value="${it.id}" ${it.id === c.itemId ? 'selected' : ''}>${esc(S.itemLabel(it))} (${esc(it.unit)})</option>`).join('')}</optgroup>`).join('')}</select>
        <input type="number" step="0.1" min="0" value="${c.qty}" data-cq="${i}" class="qty-in"><button type="button" class="icon-btn" data-cr="${i}" aria-label="Хасах">✕</button></div>`).join('') || '<p class="muted small">Сэлбэг зарцуулахгүй.</p>';
      on(m, '[data-ci]', 'change', (e, x) => { s.consumes[x.dataset.ci].itemId = x.value; });
      on(m, '[data-cq]', 'input', (e, x) => { s.consumes[x.dataset.cq].qty = Number(x.value); });
      on(m, '[data-cr]', 'click', (e, x) => { s.consumes.splice(Number(x.dataset.cr), 1); drawParts(m); });
    };
    modal(isNew ? 'Үйлчилгээ нэмэх' : 'Үйлчилгээ засах', `
      <form id="svF"><div class="form-grid">
        <label class="span2">Нэр<input name="name" value="${esc(s.name)}" required></label>
        <label>Ангилал<input name="category" value="${esc(s.category)}" list="cats"></label>
        <datalist id="cats">${Array.from(new Set(t.services.map((x) => x.category))).map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
        <label>Хугацаа (минут)<input type="number" name="duration" min="5" step="5" value="${s.duration}" required></label>
        <label>Үнэ (₮)<input type="number" name="price" min="0" step="1000" value="${s.price}" required></label>
      </div>
      <h4 class="label">Боксод шаардлагатай тоног төхөөрөмж</h4>
      <div class="check-grid">${t.equipment.map((e) => `<label class="check"><input type="checkbox" name="req" value="${e.id}" ${s.requires.includes(e.id) ? 'checked' : ''}> ${esc(e.name)}</label>`).join('')}</div>
      <div class="row-between"><h4 class="label">Нэг удаад зарцуулах сэлбэг</h4><button type="button" class="btn sm ghost" id="addCons">+ Сэлбэг нэмэх</button></div>
      <div id="cons"></div></form>`, {
      wide: true,
      footer: `${!isNew ? '<button class="btn danger-ghost" id="svDel">Устгах</button>' : ''}<span class="grow"></span><button class="btn" data-close>Болих</button><button class="btn primary" id="svSave">Хадгалах</button>`,
      bind: (m) => {
        drawParts(m);
        $('#addCons', m).addEventListener('click', () => { if (!t.items.length) return; s.consumes.push({ itemId: t.items[0].id, qty: 1 }); drawParts(m); });
        $('#svSave', m).addEventListener('click', () => {
          const f = $('#svF', m); if (!f.reportValidity()) return;
          const d = formData(f);
          s.name = d.name.trim(); s.category = d.category.trim() || 'Бусад'; s.duration = Number(d.duration); s.price = Number(d.price);
          s.requires = arr(d.req);
          s.consumes = s.consumes.filter((c) => c.qty > 0);
          if (isNew) t.services.push(s);
          else {
            Object.assign(sv, s);
            t.branches.forEach((b) => b.slots.forEach((sl) => { if (S.missingEquipment(sv, sl).length) sl.serviceIds = sl.serviceIds.filter((x) => x !== sv.id); }));
          }
          closeModal(); commit(isNew ? 'Үйлчилгээ нэмэгдлээ — Салбар → Үйлчилгээ хэсгээс идэвхжүүлж, механикт ур чадвар оноогоорой' : 'Үйлчилгээ хадгалагдлаа');
        });
        const del = $('#svDel', m);
        if (del) del.addEventListener('click', () => {
          if (t.bookings.some((k) => k.serviceIds.includes(sv.id) && k.status === 'booked')) { toast('Энэ үйлчилгээнд нээлттэй захиалга байна', 'error'); return; }
          if (!confirm(sv.name + '-г устгах уу?')) return;
          t.services = t.services.filter((x) => x.id !== sv.id);
          t.branches.forEach((b) => { b.serviceIds = b.serviceIds.filter((x) => x !== sv.id); b.slots.forEach((sl) => { sl.serviceIds = sl.serviceIds.filter((x) => x !== sv.id); }); });
          (t.staff || []).forEach((p) => { p.skills = p.skills.filter((x) => x !== sv.id); });
          closeModal(); commit('Үйлчилгээ устгагдлаа');
        });
      },
    });
  }

  // ======================= АГУУЛАХ =======================
  const MV_LABEL = { service: 'Ажилд зарцуулсан', receive: 'Орлого', adjust: 'Тооллого', opening: 'Эхний үлдэгдэл', transfer_in: 'Шилжүүлэг (орсон)', transfer_out: 'Шилжүүлэг (гарсан)' };
  const invUI = { collapsed: {} }; // ангилал хураасан эсэх (хуудас солигдоход хадгална)
  const thumb = (it, cls) => (it.image ? `<img class="thumb ${cls || ''}" src="${it.image}" alt="">` : `<span class="thumb empty ${cls || ''}">📦</span>`);
  const itemName = (it) => `${thumb(it)}<span class="item-txt"><b>${esc(it.name)}</b>${it.size ? ` <span class="size-tag">${esc(it.size)}</span>` : ''}<div class="muted xs">${[it.subcategory && it.subcategory !== it.category ? it.subcategory : '', it.brand].filter(Boolean).map(esc).join(' · ')}</div></span>`;

  function inventory(el, params) {
    const t = T();
    const bid = params.get('branch') || 'all';
    const b = S.branch(t, bid);
    const cat = params.get('cat') || '';
    const q = (params.get('q') || '').trim().toLowerCase();
    const link = (o) => { const p = new URLSearchParams(params.toString()); Object.keys(o).forEach((k) => (o[k] ? p.set(k, o[k]) : p.delete(k))); return '#/admin/inventory?' + p.toString(); };
    const allGroups = S.itemGroups(t);
    const groups = allGroups
      .filter((g) => !cat || g.category === cat)
      .map((g) => ({ category: g.category, items: g.items.filter((it) => !q || [it.name, it.brand, it.size, it.category, it.subcategory].join(' ').toLowerCase().includes(q)) }))
      .filter((g) => g.items.length);
    const groupHead = (g, cols, extra) => `<tr class="cat-row ${invUI.collapsed[g.category] ? 'collapsed' : ''}" data-cat="${esc(g.category)}">
      <td colspan="${cols}"><span class="cat-chev">▾</span> <b>${esc(g.category)}</b> <span class="muted small">${g.items.length} бараа</span>${extra ? `<span class="cat-extra">${extra}</span>` : ''}</td></tr>`;

    let main;
    if (!b) {
      const cols = t.branches.length + 2;
      main = `<section class="card"><h3>Салбаруудын нөөц</h3><div class="scroll-x"><table class="table matrix inv-table"><thead><tr><th>Бараа</th>${t.branches.map((x) => `<th class="num">${esc(x.name)}</th>`).join('')}<th class="num">Нийт</th></tr></thead>
        ${groups.map((g) => `<tbody>${groupHead(g, cols)}${g.items.map((it) => {
          let total = 0;
          return `<tr class="item-row" data-in="${esc(g.category)}"><td><a href="#" class="item-link" data-edit-item="${it.id}">${itemName(it)}</a></td>${t.branches.map((x) => { const r = S.stockRow(t, x, it.id); total += r.qty; return `<td class="num st-cell st-${r.status}"><a href="${link({ branch: x.id })}">${qty(r.qty)}</a>${r.reserved ? `<div class="xs muted">${qty(r.reserved)} нөөцлөсөн</div>` : ''}</td>`; }).join('')}<td class="num"><b>${qty(S.round2(total))}</b> <span class="muted xs">${esc(it.unit)}</span></td></tr>`;
        }).join('')}</tbody>`).join('') || '<tbody><tr><td class="muted">Бараа олдсонгүй.</td></tr></tbody>'}</table></div>
        <div class="legend small"><span><i class="sw st-low"></i>Дахин захиалах түвшинд хүрсэн</span><span><i class="sw st-out"></i>Дууссан / хүрэлцэхгүй</span></div></section>`;
    } else {
      main = `<section class="card">
        <div class="row-between"><h3>${esc(b.name)} — нөөц</h3><span class="muted small">"Нөөцлөсөн" = нээлттэй захиалгад хэрэгтэй · "Боломжит" = үлдэгдэл − нөөцлөсөн</span></div>
        <div class="scroll-x"><table class="table inv-table"><thead><tr><th>Бараа</th><th class="num">Үлдэгдэл</th><th class="num">Нөөцлөсөн</th><th class="num">Боломжит</th><th class="num">Захиалах түвшин</th><th>Төлөв</th><th class="num">Үнэ дүн</th><th></th></tr></thead>
          ${groups.map((g) => {
            const value = g.items.reduce((a, it) => a + S.stockRow(t, b, it.id).qty * (it.cost || 0), 0);
            return `<tbody>${groupHead(g, 8, money(value))}${g.items.map((it) => { const r = S.stockRow(t, b, it.id); return `<tr class="item-row" data-in="${esc(g.category)}">
              <td><a href="#" class="item-link" data-edit-item="${it.id}">${itemName(it)}</a></td><td class="num">${qty(r.qty)} ${esc(it.unit)}</td><td class="num">${qty(r.reserved)}</td>
              <td class="num ${r.available < 0 ? 'neg' : ''}">${qty(r.available)}</td><td class="num">${qty(r.reorder)}</td><td>${pill(r.status)}</td>
              <td class="num">${money(r.qty * (it.cost || 0))}</td>
              <td class="right nowrap"><button class="btn sm" data-recv="${it.id}">Орлого</button><button class="btn sm ghost" data-adj="${it.id}">Тооллого</button>${t.branches.length > 1 ? `<button class="btn sm ghost" data-xfer="${it.id}">Шилжүүлэх</button>` : ''}</td></tr>`; }).join('')}</tbody>`;
          }).join('') || '<tbody><tr><td class="muted">Бараа олдсонгүй.</td></tr></tbody>'}
        </table></div></section>`;
    }
    const moves = t.movements.filter((mv) => !b || mv.branchId === b.id).slice(0, 40);
    el.innerHTML = `
      <div class="page-head"><div><h1>Агуулах</h1><p class="muted">Нөөцийг салбар бүрээр, ангиллаар хөтөлнө. Ажил дуусахад зарцуулсан сэлбэг автоматаар хасагдана.</p></div>
        <div class="row">
          <button class="btn" id="xlTemplate" title="Одоогийн бүх бараа, үлдэгдэлтэй Excel татах">⬇ Excel загвар</button>
          <label class="btn" title="Эхний үлдэгдлийг Excel-ээс оруулах">⬆ Excel оруулах<input type="file" id="xlFile" accept=".xlsx,.csv" hidden></label>
          <button class="btn primary" id="addItem">+ Шинэ бараа</button>
        </div></div>
      <nav class="tabs"><a class="${!b ? 'active' : ''}" href="${link({ branch: '' })}">Бүх салбар</a>${t.branches.map((x) => `<a class="${b && b.id === x.id ? 'active' : ''}" href="${link({ branch: x.id })}">${esc(x.name)}</a>`).join('')}</nav>
      <div class="filters inv-filters">
        <div class="cat-chips"><a class="cat-chip ${!cat ? 'on' : ''}" href="${link({ cat: '' })}">Бүгд <span>${t.items.length}</span></a>${allGroups.map((g) => `<a class="cat-chip ${cat === g.category ? 'on' : ''}" href="${link({ cat: g.category })}">${esc(g.category)} <span>${g.items.length}</span></a>`).join('')}</div>
        <input type="search" id="invQ" placeholder="Бараа, брэнд хайх…" value="${esc(params.get('q') || '')}">
      </div>
      ${main}
      <section class="card"><h3>Барааны хөдөлгөөн ${b ? '· ' + esc(b.name) : ''}</h3>
        ${moves.length ? `<div class="scroll-x"><table class="table compact"><thead><tr><th>Огноо</th>${b ? '' : '<th>Салбар</th>'}<th>Бараа</th><th>Төрөл</th><th class="num">Өөрчлөлт</th><th>Лавлах</th><th>Тайлбар</th></tr></thead><tbody>
          ${moves.map((mv) => { const it = S.item(t, mv.itemId) || { name: mv.itemId, unit: '' }; const br = S.branch(t, mv.branchId); return `<tr><td class="nowrap">${fmtDateTime(mv.at)}</td>${b ? '' : `<td>${esc(br ? br.name : '—')}</td>`}<td>${esc(S.itemLabel(it))}</td><td>${esc(MV_LABEL[mv.type] || mv.type)}</td>
            <td class="num ${mv.delta < 0 ? 'neg' : 'pos'}">${mv.delta > 0 ? '+' : ''}${qty(mv.delta)} ${esc(it.unit)}</td><td>${esc(mv.ref)}</td><td class="small muted">${esc(mv.note)}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="muted">Хөдөлгөөн алга.</p>'}</section>`;

    // ангилал хураах/дэлгэх
    on(el, '.cat-row', 'click', (e, row) => {
      const c = row.dataset.cat;
      invUI.collapsed[c] = !invUI.collapsed[c];
      row.classList.toggle('collapsed', invUI.collapsed[c]);
    });
    const qi = $('#invQ', el);
    qi.addEventListener('change', () => { location.hash = link({ q: qi.value.trim() }); });
    $('#addItem', el).addEventListener('click', () => itemModal(t, null, cat));
    on(el, '[data-edit-item]', 'click', (e, x) => { e.preventDefault(); itemModal(t, S.item(t, x.dataset.editItem)); });
    $('#xlTemplate', el).addEventListener('click', () => downloadTemplate(t));
    $('#xlFile', el).addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try { importPreview(t, await XLSX.readFile(file, { sheet: 'Бараа' }), file.name); } catch (err) { toast(err.message || 'Файл уншиж чадсангүй', 'error'); }
    });
    if (!b) return;
    on(el, '[data-recv]', 'click', (e, x) => {
      const it = S.item(t, x.dataset.recv);
      modal(S.itemLabel(it) + ' — орлого авах', `<form id="rcF" class="form-grid">
        <label>Тоо хэмжээ (${esc(it.unit)})<input name="qty" type="number" min="0.01" step="0.01" required></label>
        <label>Падаан / PO дугаар<input name="ref" placeholder="PO-1234"></label>
        <label class="span2">Тайлбар<input name="note" placeholder="Нийлүүлэгч, багц…"></label></form>`, {
        footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="rcSave">Нөөцөд нэмэх</button>',
        bind: (m) => $('#rcSave', m).addEventListener('click', () => {
          const f = $('#rcF', m); if (!f.reportValidity()) return;
          const d = formData(f);
          S.moveStock(t, b.id, it.id, Number(d.qty), 'receive', d.ref, d.note || 'Орлого');
          closeModal(); commit('Орлого бүртгэгдлээ');
        }),
      });
    });
    on(el, '[data-adj]', 'click', (e, x) => {
      const it = S.item(t, x.dataset.adj);
      const st = S.ensureStock(b, it.id);
      modal(S.itemLabel(it) + ' — тооллого', `<form id="adF" class="form-grid">
        <label>Тоолсон үлдэгдэл (${esc(it.unit)})<input name="qty" type="number" min="0" step="0.01" value="${st.qty}" required></label>
        <label>Дахин захиалах түвшин<input name="reorder" type="number" min="0" step="0.01" value="${st.reorder}" required></label>
        <label class="span2">Шалтгаан<input name="note" placeholder="Тооллого, гэмтэл, асгаралт…"></label></form>`, {
        footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="adSave">Хадгалах</button>',
        bind: (m) => $('#adSave', m).addEventListener('click', () => {
          const f = $('#adF', m); if (!f.reportValidity()) return;
          const d = formData(f);
          const delta = S.round2(Number(d.qty) - st.qty);
          st.reorder = Number(d.reorder);
          if (delta) S.moveStock(t, b.id, it.id, delta, 'adjust', 'ТООЛЛОГО', d.note || 'Тооллого');
          closeModal(); commit('Нөөц шинэчлэгдлээ');
        }),
      });
    });
    on(el, '[data-xfer]', 'click', (e, x) => {
      const it = S.item(t, x.dataset.xfer);
      const st = S.ensureStock(b, it.id);
      modal(S.itemLabel(it) + ' — шилжүүлэх', `<form id="xfF" class="form-grid">
        <label>Хаанаас<input value="${esc(b.name)} (${qty(st.qty)} ${esc(it.unit)})" disabled></label>
        <label>Хаашаа<select name="to">${t.branches.filter((o) => o.id !== b.id).map((o) => `<option value="${o.id}">${esc(o.name)} (${qty(S.stockRow(t, o, it.id).qty)} байгаа)</option>`).join('')}</select></label>
        <label>Тоо хэмжээ (${esc(it.unit)})<input name="qty" type="number" min="0.01" max="${st.qty}" step="0.01" required></label></form>`, {
        footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="xfSave">Шилжүүлэх</button>',
        bind: (m) => $('#xfSave', m).addEventListener('click', () => {
          const f = $('#xfF', m); if (!f.reportValidity()) return;
          const d = formData(f);
          S.transferStock(t, b.id, d.to, it.id, Number(d.qty));
          closeModal(); commit('Шилжүүлэг бүртгэгдлээ');
        }),
      });
    });
  }

  /** Бараа нэмэх / засах (ангилал, брэнд, хэмжээ) */
  /** Бараа нэмэх / засах: зүүн талд зураг (заавал биш), баруун талд 2 баганатай талбарууд */
  function itemModal(t, it, defaultCat) {
    const isNew = !it;
    const d0 = it || { name: '', category: defaultCat || '', subcategory: '', brand: '', size: '', unit: 'ш', cost: 0, image: '' };
    let image = d0.image || '';
    const cats = Array.from(new Set(t.items.map((x) => x.category).filter(Boolean)));
    const subs = Array.from(new Set(t.items.map((x) => x.subcategory).filter(Boolean)));
    const brands = Array.from(new Set(t.items.map((x) => x.brand).filter(Boolean)));
    const usedBy = isNew ? [] : t.services.filter((sv) => sv.consumes.some((c) => c.itemId === it.id));
    const hasStock = !isNew && t.branches.some((b) => (b.stock && b.stock[it.id] ? b.stock[it.id].qty : 0) !== 0);
    const hint = (txt) => `<span class="hint" title="${esc(txt)}" aria-label="${esc(txt)}">ⓘ</span>`;
    modal(isNew ? 'Шинэ бараа' : S.itemLabel(it) + ' — засах', `
      <div class="item-form">
        <div class="img-pick" id="imgPick">
          <div class="img-box" id="imgBox"></div>
          <label class="btn sm">📷 Зураг сонгох<input type="file" id="imgFile" accept="image/*" hidden></label>
          <button type="button" class="btn sm ghost" id="imgDel">Зураг хасах</button>
          <p class="muted xs">Заавал биш. Ажил дуусгахад механик барааг зургаар нь танина. Чирж оруулж болно.</p>
        </div>
        <form id="itF" class="form-grid">
          <label><span class="lbl">Ангилал</span><input name="category" list="catList" value="${esc(d0.category)}" required placeholder="Моторын тос, Шүүлтүүр…"></label>
          <label><span class="lbl">Дэд ангилал ${hint('Хооронд нь орлуулж болох бараанууд нэг дэд ангилалд байна. Ажил дуусгахад механикт эдгээрээс сонгох санал гарна.')}</span><input name="subcategory" list="subList" value="${esc(d0.subcategory || '')}" placeholder="Моторын тос, Антифриз…"></label>
          <label><span class="lbl">Брэнд</span><input name="brand" list="brandList" value="${esc(d0.brand)}" placeholder="Mobil 1, Pennzoil, Liqui Moly…"></label>
          <label><span class="lbl">Барааны нэр</span><input name="name" value="${esc(d0.name)}" required placeholder="Mobil 1 0W-40"></label>
          <label><span class="lbl">Хэмжээ / савлагаа</span><input name="size" value="${esc(d0.size)}" placeholder="450мл, 4л, 5л…"></label>
          <label><span class="lbl">Хэмжих нэгж</span><input name="unit" value="${esc(d0.unit)}" required placeholder="ш, л, иж, кг…"></label>
          <label class="${isNew ? '' : 'span2'}"><span class="lbl">Нэгжийн өртөг (₮)</span><input name="cost" type="number" min="0" step="100" value="${d0.cost || 0}"></label>
          ${isNew ? '<label><span class="lbl">Дахин захиалах түвшин</span><input name="reorder" type="number" min="0" step="1" value="5"></label>' : ''}
        </form>
      </div>
      <datalist id="catList">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <datalist id="subList">${subs.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <datalist id="brandList">${brands.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      ${usedBy.length ? `<p class="muted small">Энэ барааг ашигладаг үйлчилгээ: ${esc(usedBy.map((x) => x.name).join(', '))}</p>` : ''}`, {
      wide: true,
      footer: `${!isNew ? `<button class="btn danger-ghost" id="itDel" ${usedBy.length || hasStock ? 'disabled title="Үйлчилгээнд ашиглагдаж эсвэл үлдэгдэлтэй байна"' : ''}>Устгах</button>` : ''}<span class="grow"></span><button class="btn" data-close>Болих</button><button class="btn primary" id="itSave">${isNew ? 'Үүсгэх' : 'Хадгалах'}</button>`,
      bind: (m) => {
        const drawImg = () => {
          $('#imgBox', m).innerHTML = image ? `<img src="${image}" alt="">` : '<span class="img-empty">📦<small>Зураггүй</small></span>';
          $('#imgDel', m).hidden = !image;
        };
        const take = async (file) => {
          if (!file || !file.type.startsWith('image/')) { toast('Зурган файл сонгоно уу', 'error'); return; }
          try { image = await UI.readImage(file, 320); drawImg(); } catch (e) { toast('Зургийг уншиж чадсангүй', 'error'); }
        };
        drawImg();
        $('#imgFile', m).addEventListener('change', (e) => take(e.target.files[0]));
        $('#imgDel', m).addEventListener('click', () => { image = ''; drawImg(); });
        const pick = $('#imgPick', m);
        pick.addEventListener('dragover', (e) => { e.preventDefault(); pick.classList.add('drag'); });
        pick.addEventListener('dragleave', () => pick.classList.remove('drag'));
        pick.addEventListener('drop', (e) => { e.preventDefault(); pick.classList.remove('drag'); take(e.dataTransfer.files[0]); });
        $('#itSave', m).addEventListener('click', () => {
          const f = $('#itF', m); if (!f.reportValidity()) return;
          const d = formData(f);
          const fields = { name: d.name.trim(), category: d.category.trim(), subcategory: (d.subcategory || '').trim() || d.category.trim(), brand: d.brand.trim(), size: d.size.trim(), unit: d.unit.trim(), cost: Number(d.cost) || 0, image };
          if (isNew) {
            const ni = Object.assign({ id: S.uid('it') }, fields);
            t.items.push(ni);
            t.branches.forEach((x) => { const st = S.ensureStock(x, ni.id); st.reorder = Number(d.reorder) || 0; });
            closeModal(); commit('Бараа бүх салбарт нэмэгдлээ');
          } else { Object.assign(it, fields); closeModal(); commit('Бараа хадгалагдлаа'); }
        });
        const del = $('#itDel', m);
        if (del) del.addEventListener('click', () => {
          if (!confirm(S.itemLabel(it) + '-г устгах уу?')) return;
          t.items = t.items.filter((x) => x.id !== it.id);
          t.branches.forEach((b) => { if (b.stock) delete b.stock[it.id]; });
          closeModal(); commit('Бараа устгагдлаа');
        });
      },
    });
  }

  // ---------- Excel: загвар татах, эхний үлдэгдэл оруулах ----------
  const XL_COLS = ['Код', 'Ангилал', 'Дэд ангилал', 'Брэнд', 'Бараа', 'Хэмжээ', 'Нэгж', 'Нэгжийн өртөг (₮)', 'Захиалах түвшин'];
  function downloadTemplate(t) {
    const head = XL_COLS.concat(t.branches.map((b) => b.name));
    const rows = [head];
    S.itemGroups(t).forEach((g) => g.items.forEach((it) => {
      const reorder = Math.max(...t.branches.map((b) => (b.stock && b.stock[it.id] ? b.stock[it.id].reorder : 0)));
      rows.push([it.id, it.category || '', it.subcategory || '', it.brand || '', it.name, it.size || '', it.unit, it.cost || 0, reorder || '',
        ...t.branches.map((b) => (b.stock && b.stock[it.id] ? b.stock[it.id].qty : 0))]);
    }));
    const help = [
      ['Агуулахын эхний үлдэгдэл оруулах заавар'],
      [''],
      ['1. "Бараа" хуудсанд мөр бүр нэг бараа. Одоо байгаа бараа, үлдэгдэл урьдчилан бөглөгдсөн.'],
      ['2. Шинэ бараа нэмэх бол доод талд шинэ мөр нэмж "Код"-ыг хоосон үлдээнэ.'],
      ['3. Ангилал: Моторын тос, Шүүлтүүр, Тоормос гэх мэт. Дэд ангилал: хооронд нь орлуулж болох бараа (ж: Тосны шүүлтүүр, Агаарын шүүлтүүр). Нэг дэд ангилалд олон брэнд, хэмжээ байж болно (ж: Mobil 1 0W-40 · 450мл, 4л).'],
      ['4. Салбарын багана бүрт тухайн салбарын үлдэгдлийн тоог бичнэ (нэгжээр). Хоосон үлдээвэл тэр салбарын үлдэгдэл өөрчлөгдөхгүй.'],
      ['5. "Код" баганыг өөрчлөхгүй байна уу — системийн бараатай тааруулахад ашиглана.'],
      ['6. Хадгалаад Агуулах → "⬆ Excel оруулах" товчоор файлаа сонгоно. Оруулахаас өмнө өөрчлөлтийг харуулж баталгаажуулна.'],
      [''],
      ['Салбарууд: ' + t.branches.map((b) => b.name).join(', ')],
    ];
    const blob = XLSX.build([
      { name: 'Бараа', rows, header: true, widths: [16, 18, 20, 14, 34, 10, 8, 16, 14, ...t.branches.map(() => 14)] },
      { name: 'Заавар', rows: help, widths: [110] },
    ]);
    XLSX.download(blob, `${t.name.replace(/\s+/g, '-')}-агуулах-${S.today()}.xlsx`);
    toast('Excel загвар татагдлаа');
  }

  const normH = (v) => String(v || '').toLowerCase().replace(/\s+/g, ' ').replace(/[()₮]/g, '').trim();
  function parseNum(v) {
    let s = String(v == null ? '' : v).replace(/[\s₮\u00a0]/g, '');
    if (s === '') return null;
    if (s.includes(',') && !s.includes('.')) s = s.replace(',', '.'); else s = s.replace(/,/g, '');
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  /** Excel-ийн мөрүүдийг шалгаж, юу өөрчлөгдөхийг харуулна */
  function importPreview(t, rows, fileName) {
    const hi = rows.findIndex((r) => r && r.some((c) => normH(c) === 'бараа'));
    if (hi < 0) { toast('"Бараа" гэсэн гарчигтай багана олдсонгүй. Загварыг татаж ашиглана уу.', 'error'); return; }
    const head = rows[hi].map(normH);
    const col = (name) => head.indexOf(normH(name));
    const c = { code: col('Код'), cat: col('Ангилал'), sub: col('Дэд ангилал'), brand: col('Брэнд'), name: col('Бараа'), size: col('Хэмжээ'), unit: col('Нэгж'), cost: head.findIndex((h) => h.startsWith('нэгжийн өртөг')), reorder: col('Захиалах түвшин') };
    const brCols = t.branches.map((b) => ({ b, i: head.findIndex((h) => h === normH(b.name)) })).filter((x) => x.i >= 0);
    if (!brCols.length) { toast('Салбарын нэртэй багана олдсонгүй (' + t.branches.map((b) => b.name).join(', ') + ')', 'error'); return; }
    const val = (r, i) => (i >= 0 && r[i] != null ? String(r[i]).trim() : '');
    const key = (x) => [x.category, x.brand, x.name, x.size].map((v) => String(v || '').toLowerCase().trim()).join('|');
    const plan = [];
    rows.slice(hi + 1).forEach((r, k) => {
      if (!r || !r.some((x) => String(x || '').trim())) return;
      const line = hi + 2 + k;
      const rec = { line, errors: [], fields: { category: val(r, c.cat), subcategory: val(r, c.sub), brand: val(r, c.brand), name: val(r, c.name), size: val(r, c.size), unit: val(r, c.unit) || 'ш' } };
      const cost = parseNum(val(r, c.cost)), reorder = parseNum(val(r, c.reorder));
      if (!rec.fields.name) rec.errors.push('Барааны нэр хоосон');
      if (!rec.fields.category) rec.fields.category = 'Бусад';
      if (!rec.fields.subcategory) { if (c.sub >= 0) rec.fields.subcategory = rec.fields.category; else delete rec.fields.subcategory; }
      if (Number.isNaN(cost)) rec.errors.push('Өртөг тоо биш'); else if (cost != null) rec.fields.cost = cost;
      if (Number.isNaN(reorder)) rec.errors.push('Захиалах түвшин тоо биш'); else rec.reorder = reorder;
      rec.qty = brCols.map(({ b, i }) => {
        const n = parseNum(val(r, i));
        if (Number.isNaN(n)) rec.errors.push(b.name + ': тоо биш');
        else if (n != null && n < 0) rec.errors.push(b.name + ': сөрөг тоо');
        return { b, n: Number.isNaN(n) ? null : n };
      });
      const code = val(r, c.code);
      rec.item = (code && S.item(t, code)) || t.items.find((x) => key(x) === key(rec.fields)) || null;
      plan.push(rec);
    });
    const ok = plan.filter((p) => !p.errors.length);
    const bad = plan.filter((p) => p.errors.length);
    const nNew = ok.filter((p) => !p.item).length;
    const changes = (p, mode) => p.qty.filter((x) => x.n != null).map((x) => {
      const cur = p.item && x.b.stock && x.b.stock[p.item.id] ? x.b.stock[p.item.id].qty : 0;
      const after = mode === 'add' ? S.round2(cur + x.n) : x.n;
      return { b: x.b, cur, after, delta: S.round2(after - cur) };
    });
    const draw = (m, mode) => {
      const total = ok.reduce((a, p) => a + changes(p, mode).filter((x) => x.delta).length, 0);
      $('#impBody', m).innerHTML = `
        <div class="imp-stats"><span><b>${plan.length}</b> мөр</span><span class="pill pill-blue">${nNew} шинэ бараа</span><span class="pill pill-green">${ok.length - nNew} шинэчлэх</span>${bad.length ? `<span class="pill pill-red">${bad.length} алдаатай</span>` : ''}<span class="muted small">${total} үлдэгдэл өөрчлөгдөнө</span></div>
        ${bad.length ? `<div class="notice warn"><b>Алдаатай мөрүүдийг алгасна:</b><ul class="plain">${bad.map((p) => `<li>${p.line}-р мөр${p.fields.name ? ' (' + esc(p.fields.name) + ')' : ''}: ${esc(p.errors.join(', '))}</li>`).join('')}</ul></div>` : ''}
        <div class="scroll-x imp-scroll"><table class="table compact"><thead><tr><th>Мөр</th><th>Бараа</th><th>Ангилал</th>${brCols.map((x) => `<th class="num">${esc(x.b.name)}</th>`).join('')}</tr></thead><tbody>
          ${ok.map((p) => {
            const ch = changes(p, mode);
            return `<tr><td class="muted">${p.line}</td><td>${p.item ? '' : '<span class="pill pill-blue">шинэ</span> '}<b>${esc(p.fields.name)}</b>${p.fields.size ? ' <span class="size-tag">' + esc(p.fields.size) + '</span>' : ''}<div class="muted xs">${esc(p.fields.brand)}</div></td><td class="small">${esc(p.fields.category)}</td>
              ${brCols.map(({ b }) => { const x = ch.find((y) => y.b === b); return `<td class="num">${!x ? '<span class="muted">—</span>' : x.delta ? `<span class="muted">${qty(x.cur)} →</span> <b>${qty(x.after)}</b>` : `<span class="muted">${qty(x.after)}</span>`}</td>`; }).join('')}</tr>`;
          }).join('')}
        </tbody></table></div>`;
    };
    modal('Excel-ээс оруулах — ' + fileName, `
      <div class="mode-toggle imp-mode">
        <label class="on"><input type="radio" name="imode" value="set" checked>📋 Эхний үлдэгдэл болгох<small>Салбарын үлдэгдлийг яг Excel-ийн тоогоор тохируулна</small></label>
        <label><input type="radio" name="imode" value="add">➕ Орлого болгож нэмэх<small>Одоогийн үлдэгдэл дээр Excel-ийн тоог нэмнэ</small></label>
      </div>
      <div id="impBody"></div>`, {
      wide: true,
      footer: `<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="impGo" ${ok.length ? '' : 'disabled'}>${ok.length} мөрийг оруулах</button>`,
      bind: (m) => {
        let mode = 'set';
        draw(m, mode);
        on(m, 'input[name=imode]', 'change', (e, r) => {
          mode = r.value;
          m.querySelectorAll('.imp-mode label').forEach((l) => l.classList.toggle('on', l.contains(r)));
          draw(m, mode);
        });
        $('#impGo', m).addEventListener('click', () => {
          let created = 0, moved = 0;
          ok.forEach((p) => {
            const ch = changes(p, mode);
            let it = p.item;
            if (!it) {
              it = Object.assign({ id: S.uid('it'), cost: 0 }, p.fields);
              t.items.push(it);
              t.branches.forEach((b) => S.ensureStock(b, it.id));
              created++;
            } else Object.assign(it, p.fields);
            if (p.reorder != null) p.qty.forEach(({ b }) => { S.ensureStock(b, it.id).reorder = p.reorder; });
            ch.forEach((x) => {
              if (!x.delta) return;
              S.moveStock(t, x.b.id, it.id, x.delta, mode === 'add' ? 'receive' : 'opening', 'EXCEL', mode === 'add' ? 'Excel-ээс орлого' : 'Эхний үлдэгдэл (Excel)');
              moved++;
            });
          });
          closeModal(); commit(`Оруулсан: ${created} шинэ бараа, ${moved} үлдэгдэл шинэчлэгдлээ`);
        });
      },
    });
  }

  // ======================= ТОНОГ ТӨХӨӨРӨМЖ =======================
  /** Тоног төхөөрөмжийн төрөл: бокс бүрт суурилуулж, үйлчилгээ бүрт шаардлага болгож ашиглана. */
  function equipment(el) {
    const t = T();
    const usage = (id) => ({
      bays: t.branches.flatMap((b) => b.slots.filter((s) => s.equipment.includes(id)).map((s) => ({ b, s }))),
      services: t.services.filter((sv) => sv.requires.includes(id)),
    });
    el.innerHTML = `
      <div class="page-head"><div><h1>Тоног төхөөрөмж</h1>
        <p class="muted">Эхлээд байгууллагад байгаа тоног төхөөрөмжийн төрлүүдээ бүртгэнэ. Дараа нь <a href="#/admin/branches">бокс бүрт</a> аль нь суурилагдсаныг, <a href="#/admin/services">үйлчилгээ бүрт</a> аль нь шаардлагатайг сонгоно.</p></div>
        <button class="btn primary" id="addEq">+ Тоног төхөөрөмж нэмэх</button></div>
      <div class="setup-steps">
        <span class="on">① Тоног төхөөрөмж</span><span>→</span><a href="#/admin/branches">② Салбар, бокс</a><span>→</span><a href="#/admin/services">③ Үйлчилгээ</a>
      </div>
      <section class="card">
        <table class="table"><thead><tr><th>Тоног төхөөрөмж</th><th>Суурилуулсан бокс</th><th>Шаардлагатай үйлчилгээ</th><th></th></tr></thead><tbody>
          ${t.equipment.map((e) => {
            const u = usage(e.id);
            return `<tr>
              <td><b>${esc(e.name)}</b>${e.note ? `<div class="muted xs">${esc(e.note)}</div>` : ''}</td>
              <td class="small">${u.bays.length ? u.bays.map(({ b, s }) => `<span class="chip xs">${esc(b.name)} · ${esc(s.name)}</span>`).join('') : '<span class="muted">Аль ч бокст байхгүй</span>'}</td>
              <td class="small">${u.services.length ? esc(u.services.map((x) => x.name).join(', ')) : '<span class="muted">—</span>'}</td>
              <td class="right nowrap"><button class="btn sm" data-eq-edit="${e.id}">Засах</button></td></tr>`;
          }).join('') || '<tr><td colspan="4" class="muted">Тоног төхөөрөмж бүртгээгүй байна.</td></tr>'}
        </tbody></table>
        ${t.equipment.some((e) => usage(e.id).services.length && !usage(e.id).bays.length)
          ? `<div class="notice warn">Анхааруулга: ${esc(t.equipment.filter((e) => usage(e.id).services.length && !usage(e.id).bays.length).map((e) => e.name).join(', '))} ямар ч бокст суурилуулаагүй тул түүнийг шаарддаг үйлчилгээг захиалах боломжгүй.</div>` : ''}
      </section>`;
    $('#addEq', el).addEventListener('click', () => equipmentModal(t, null));
    on(el, '[data-eq-edit]', 'click', (e, x) => equipmentModal(t, t.equipment.find((q) => q.id === x.dataset.eqEdit)));

    function equipmentModal(tt, eq) {
      const isNew = !eq;
      const u = isNew ? { bays: [], services: [] } : usage(eq.id);
      const used = u.bays.length || u.services.length;
      modal(isNew ? 'Тоног төхөөрөмж нэмэх' : eq.name + ' — засах', `<form id="eqF" class="form-grid">
          <label class="span2">Нэр<input name="name" value="${esc(eq ? eq.name : '')}" required placeholder="Жишээ нь: Шүүлтүүр цэвэрлэгч, Дугуй задлагч"></label>
          <label class="span2">Тайлбар <span class="muted xs">(заавал биш)</span><input name="note" value="${esc(eq && eq.note ? eq.note : '')}" placeholder="Загвар, даац, анхаарах зүйл…"></label>
        </form>
        ${used ? `<p class="muted small">Ашиглаж буй: ${u.bays.length} бокс, ${u.services.length} үйлчилгээ. Устгахын өмнө бокс, үйлчилгээнээс хасна уу.</p>` : ''}`, {
        footer: `${!isNew ? `<button class="btn danger-ghost" id="eqDel" ${used ? 'disabled title="Бокс эсвэл үйлчилгээнд ашиглагдаж байна"' : ''}>Устгах</button>` : ''}<span class="grow"></span><button class="btn" data-close>Болих</button><button class="btn primary" id="eqSave">${isNew ? 'Нэмэх' : 'Хадгалах'}</button>`,
        bind: (m) => {
          $('#eqSave', m).addEventListener('click', () => {
            const f = $('#eqF', m); if (!f.reportValidity()) return;
            const d = formData(f);
            const name = d.name.trim();
            if (tt.equipment.some((q) => q !== eq && q.name.toLowerCase() === name.toLowerCase())) { toast('Ийм нэртэй тоног төхөөрөмж бүртгэлтэй байна', 'error'); return; }
            if (isNew) tt.equipment.push({ id: S.uid('eq'), name, note: d.note.trim() });
            else Object.assign(eq, { name, note: d.note.trim() });
            closeModal(); commit(isNew ? 'Тоног төхөөрөмж нэмэгдлээ' : 'Хадгалагдлаа');
          });
          const del = $('#eqDel', m);
          if (del) del.addEventListener('click', () => {
            if (!confirm(eq.name + '-г устгах уу?')) return;
            tt.equipment = tt.equipment.filter((q) => q.id !== eq.id);
            closeModal(); commit('Тоног төхөөрөмж устгагдлаа');
          });
        },
      });
    }
  }

  // ======================= ТОХИРГОО =======================
  function settings(el) {
    const t = T();
    el.innerHTML = `
      <div class="page-head"><div><h1>Тохиргоо</h1><p class="muted">Байгууллагын мэдээлэл, демо өгөгдөл. Тоног төхөөрөмжийн төрлийг <a href="#/admin/equipment">Тоног төхөөрөмж</a> хэсгээс тохируулна.</p></div></div>
      <div class="grid-2 settings-grid">
        <section class="card"><h3>Байгууллагын мэдээлэл</h3>
          <form id="prF" class="form-grid">
            <label class="span2">Байгууллагын нэр<input name="name" value="${esc(t.name)}" required></label>
            <label>Захиалгын дугаарын угтвар<input name="prefix" value="${esc(t.prefix)}" maxlength="4" required></label>
            <label>Брэнд өнгө<span class="color-field"><input name="color" type="color" value="${esc(t.color)}"><code id="colorHex">${esc(String(t.color).toUpperCase())}</code></span></label>
            <label class="span2">Санал болгох брэнд <span class="muted xs">(ажил дуусгахад тос, антифриз зэргээс энэ брэндийг эхэнд санал болгоно)</span>
              <input name="preferredBrand" list="prefBrands" value="${esc(t.preferredBrand || '')}" placeholder="Жишээ нь: Liqui Moly"></label>
            <datalist id="prefBrands">${Array.from(new Set(t.items.map((x) => x.brand).filter((x) => x && x !== 'Задгай'))).map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
            <div class="actions span2"><button class="btn primary">Хадгалах</button></div>
          </form></section>
      </div>
      <section class="card"><h3>Демо өгөгдөл</h3><p class="muted small">Бүх өгөгдөл энэ хөтчид (localStorage) хадгалагдана. Анхны жишээ байгууллага, салбар, ажилтан, захиалга, нөөцийг сэргээх бол дахин эхлүүлнэ үү.</p>
        <button class="btn danger-ghost" id="reset">Демо өгөгдлийг дахин эхлүүлэх</button></section>`;
    const colorIn = $('#prF', el).elements.color;
    colorIn.addEventListener('input', () => { $('#colorHex', el).textContent = colorIn.value.toUpperCase(); });
    $('#prF', el).addEventListener('submit', (e) => { e.preventDefault(); const d = formData(e.target); t.name = d.name; t.prefix = d.prefix.toUpperCase(); t.color = d.color; t.preferredBrand = (d.preferredBrand || '').trim(); commit('Хадгалагдлаа'); });
    $('#reset', el).addEventListener('click', () => { if (!confirm('Бүх демо өгөгдлийг дахин эхлүүлэх үү?')) return; S.reset(); Customer.reset(); location.hash = '#/admin'; App.render(); toast('Демо өгөгдөл сэргээгдлээ'); });
  }

  window.Admin = { walkInModal, dashboard, schedule, bookings, staff, branches, branchDetail, services, inventory, equipment, settings, bookingModal, completeModal };
})();
