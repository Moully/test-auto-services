/* Механикийн самбар: өөрт хуваарилагдсан ажлаа харах, эхлүүлэх, дуусгах. */
(function () {
  const { esc, dur, qty, fmtDate, pill, avatar, $, on, toast } = UI;
  const S = Store;
  const svcNames = (t, ids) => ids.map((id) => (S.svc(t, id) || { name: '?' }).name).join(' + ');
  const vtName = (id) => (S.VEHICLES.find((v) => v.id === id) || { name: id }).name;

  function picker(el, t) {
    el.innerHTML = `
      <div class="container narrow">
        <div class="hero-sm"><h1>Механикийн самбар</h1><p class="muted">Механикийн самбарыг харах бол нэрийг нь сонгоно уу. Механикууд өөрсдөө утас, PIN кодоороо нэвтэрч зөвхөн өөрийн ажлыг харна.</p></div>
        ${t.branches.map((b) => {
          const techs = (t.staff || []).filter((s) => s.role === 'technician' && s.branchId === b.id && s.active !== false);
          return `<h4 class="label">${esc(b.name)}</h4>
            <div class="tech-grid">${techs.map((s) => {
              const n = S.techJobs(t, s.id, S.today()).filter((k) => k.status !== 'completed').length;
              return `<a class="card tech-pick" href="#/tech?staff=${s.id}">${avatar(s.name)}<div><b>${esc(s.name)}</b><div class="muted xs">${S.worksOn(s, S.today()) ? `Өнөөдөр ${n} ажил үлдсэн` : 'Өнөөдөр амралт'}</div></div></a>`;
            }).join('') || '<p class="muted small">Механик алга.</p>'}</div>`;
        }).join('')}
      </div>`;
  }

  function jobCard(t, b, k, mine) {
    const sl = S.slotOf(b, k.slotId);
    const parts = S.consumption(t, k.serviceIds);
    return `<div class="card job ${k.status}">
      <div class="row-between"><div class="job-time">${k.start}<span>–${k.end}</span></div><span>${Verify.carBadge(k)} ${Verify.badge(k)} ${pill(k.status)}</span></div>
      <h3>${esc(svcNames(t, k.serviceIds) || 'Үзлэг')}</h3>
      <div class="job-meta">
        <div><small class="muted">Бокс</small><b>${esc(sl ? sl.name : '—')}</b></div>
        <div><small class="muted">Машин</small><b>${esc(k.vehicle.plate)}</b><div class="xs">${esc(k.vehicle.model || vtName(k.vehicleType))}</div></div>
        <div><small class="muted">Үйлчлүүлэгч</small><b>${esc(k.customer.name)}</b><div class="xs">${esc(k.customer.phone)}</div></div>
      </div>
      ${parts.length ? `<div class="small"><span class="muted">Бэлтгэх сэлбэг:</span> ${parts.map((p) => { const it = S.item(t, p.itemId) || { name: p.itemId, unit: '' }; return `${esc(it.name)} ${qty(p.qty)} ${esc(it.unit)}`; }).join(', ')}</div>` : ''}
      ${k.notes ? `<div class="notice small">📝 ${esc(k.notes)}</div>` : ''}
      <div class="actions">
        ${!mine ? `<button class="btn primary" data-take="${k.id}">Энэ ажлыг авах</button>` : ''}
        ${mine && k.status === 'booked' ? (k.date === S.today() ? `<button class="btn primary" data-start="${k.id}">Ажил эхлүүлэх</button>` : `<span class="muted small">${k.date < S.today() ? 'Өнгөрсөн өдрийн ажил' : 'Тухайн өдөр эхлүүлнэ'}</span>`) : ''}
        ${mine && k.status === 'in_progress' ? `<button class="btn primary" data-done="${k.id}">Дуусгах</button>` : ''}
        ${mine ? `<span class="grow"></span>${Verify.jobActions(k)}` : ''}
      </div>
    </div>`;
  }

  /** lockedId: механик өөрөө нэвтэрсэн бол зөвхөн өөрийн самбарыг харна */
  function render(el, params, lockedId) {
    const t = S.tenant();
    const me = S.staffOf(t, lockedId || params.get('staff'));
    if (!me || me.role !== 'technician') { picker(el, t); return; }
    const b = S.branch(t, me.branchId);
    const date = params.get('date') || S.today();
    const jobs = S.techJobs(t, me.id, date);
    const open = jobs.filter((k) => k.status !== 'completed');
    const doneJobs = jobs.filter((k) => k.status === 'completed');
    // Салбарын баталгаажуулаагүй ирэх захиалгууд — ажилтан залгаж шалгана
    const toVerify = t.bookings.filter((k) => k.branchId === me.branchId && k.status === 'booked' && !k.verified && k.date >= S.today())
      .sort((a, c) => (a.date + a.start).localeCompare(c.date + c.start));
    const pool = t.bookings.filter((k) => k.branchId === me.branchId && k.date === date && k.status === 'booked' && !k.technicianId
      && k.serviceIds.every((id) => me.skills.includes(id)) && !S.techBusy(t, me.id, date, S.toMin(k.start), S.toMin(k.end), k.id));
    const go = (d) => `#/tech?staff=${me.id}&date=${d}`;
    el.innerHTML = `
      <div class="container narrow">
        <div class="tech-head card">
          <div class="row">${avatar(me.name)}<div><h2 class="m0">${esc(me.name)}</h2><div class="muted small">${esc(S.ROLES[me.role])} · ${esc(b ? b.name : '')}</div></div></div>
          <div class="row">
            ${lockedId ? '' : '<a class="btn sm ghost" href="#/tech">Өөр механик</a>'}
            <button class="btn sm" id="newJob">＋ Ажил бүртгэх</button>
            <button class="btn sm" id="nightJob" title="Хаалтын өмнө машинаа үлдээсэн үйлчлүүлэгч">🌙 Машин үлдээсэн</button>
          </div>
        </div>
        <div class="tech-date"><b>${fmtDate(date, true)}</b>${UI.dayWords(date).off !== 0 ? ` <span class="day-tag">${esc(UI.dayWords(date).name)}</span>` : ''}</div>
        ${UI.dayStrip(date, go, (d) => {
          if (!S.worksOn(me, d)) return { text: 'амралт', off: true };
          const n = S.techJobs(t, me.id, d).length;
          return { text: n ? n + ' ажил' : 'ажилгүй' };
        })}
        ${!S.worksOn(me, date) ? '<div class="notice">Энэ өдөр таны амралтын өдөр.</div>' : ''}
        ${toVerify.length ? `<details class="card verify-box" ${toVerify.some((k) => k.date === date) ? 'open' : ''}>
          <summary><b>⏳ Баталгаажуулах захиалга (${toVerify.length})</b><span class="muted small">${esc(b ? b.name : '')} · үйлчлүүлэгч рүү залгаж шалгана уу</span></summary>
          <ul class="plain">${toVerify.map((k) => `<li class="vf-row">
            <div class="grow"><b>${fmtDate(k.date)} · ${k.start}</b> — ${esc(svcNames(t, k.serviceIds) || 'Үзлэг')}
              <div class="small"><a href="tel:${esc(k.customer.phone.replace(/[^0-9+]/g, ''))}">📞 ${esc(k.customer.phone)}</a> · ${esc(k.customer.name)} · ${esc(k.vehicle.plate)}</div></div>
            ${Verify.actions(k, true)}</li>`).join('')}</ul>
        </details>` : ''}
        <h4 class="label">Миний ажлууд (${open.length})</h4>
        <div class="stack">${open.map((k) => jobCard(t, b, k, true)).join('') || '<p class="muted">Хуваарилагдсан ажил алга.</p>'}</div>
        ${pool.length ? `<h4 class="label">Авч болох ажил (${pool.length})</h4><p class="muted small">Таны ур чадварт тохирох, механик хуваарилаагүй ажлууд.</p>
          <div class="stack">${pool.map((k) => jobCard(t, b, k, false)).join('')}</div>` : ''}
        ${doneJobs.length ? `<h4 class="label">Дууссан (${doneJobs.length})</h4>
          <div class="card"><ul class="plain">${doneJobs.map((k) => `<li class="row-between"><span>${k.start} · ${esc(svcNames(t, k.serviceIds))} · ${esc(k.vehicle.plate)}</span>${pill('completed')}</li>`).join('')}</ul></div>` : ''}
      </div>`;
    UI.bindDayStrip(el, go);
    Verify.bind(el);
    on(el, '[data-take]', 'click', (e, x) => {
      try { S.assignTech(t, x.dataset.take, me.id); S.save(); toast('Ажил танд хуваарилагдлаа'); App.render(); } catch (err) { toast(err.message, 'error'); }
    });
    on(el, '[data-start]', 'click', (e, x) => { S.setStatus(t, x.dataset.start, 'in_progress'); S.save(); toast('Ажил эхэллээ'); App.render(); });
    on(el, '[data-done]', 'click', (e, x) => Admin.completeModal(x.dataset.done));
    Verify.bindJobs(el);
    // Механик өөрийн салбарт шинэ ажил бүртгэнэ (өөрийгөө механикаар сонгоно)
    const reg = (overnight) => Admin.walkInModal(me.branchId, date < S.today() ? S.today() : date, {
      lockBranch: true, techId: me.id, source: 'механик', overnight,
      title: overnight ? '🌙 Машин үлдээсэн — өглөөний ажил бүртгэх' : '＋ Шинэ ажил бүртгэх',
    });
    $('#newJob', el).addEventListener('click', () => reg(false));
    $('#nightJob', el).addEventListener('click', () => reg(true));
  }

  window.Tech = { render };
})();
