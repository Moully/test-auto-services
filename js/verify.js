/* Ажилтан захиалгыг шалгах: баталгаажуулах, цаг өөрчлөх, цуцлах.
 * Удирдлага (эзэмшигч) болон механикийн самбар хоёуланд ашиглана. */
(function () {
  const { esc, fmtDate, fmtDateTime, $, on, modal, closeModal, toast } = UI;
  const S = Store;

  const actor = () => { const s = S.session(); return s ? s.user.name : 'Ажилтан'; };
  const find = (id) => S.tenant().bookings.find((k) => k.id === id);
  const done = (msg) => { S.save(); toast(msg); closeModal(); App.render(); };
  const canAct = (k) => k.status === 'booked' && k.date >= S.today();

  /** Баталгаажсан эсэхийн тэмдэг */
  function badge(k) {
    if (k.status !== 'booked') return '';
    return k.verified ? '<span class="pill pill-green">✓ Баталгаажсан</span>' : '<span class="pill pill-amber">⏳ Баталгаажаагүй</span>';
  }

  /** Мөрөнд харагдах товчнууд. compact = зөвхөн дүрс */
  function actions(k, compact) {
    if (!canAct(k)) return '';
    return `<span class="vf-actions">
      ${k.verified ? '' : `<button type="button" class="btn sm primary" data-vf-ok="${k.id}" title="Цагийг баталгаажуулах">✓${compact ? '' : ' Баталгаажуулах'}</button>`}
      <button type="button" class="btn sm" data-vf-move="${k.id}" title="Цаг өөрчлөх">🕒${compact ? '' : ' Цаг өөрчлөх'}</button>
      <button type="button" class="btn sm danger-ghost" data-vf-cancel="${k.id}" title="Цуцлах">✕${compact ? '' : ' Цуцлах'}</button>
    </span>`;
  }

  function bind(root) {
    on(root, '[data-vf-ok]', 'click', (e, el) => { e.stopPropagation(); S.verifyBooking(S.tenant(), el.dataset.vfOk, actor()); done('Захиалга баталгаажлаа'); });
    on(root, '[data-vf-move]', 'click', (e, el) => { e.stopPropagation(); rescheduleModal(el.dataset.vfMove); });
    on(root, '[data-vf-cancel]', 'click', (e, el) => { e.stopPropagation(); cancelModal(el.dataset.vfCancel); });
  }

  function rescheduleModal(id) {
    const t = S.tenant();
    const k = find(id);
    if (!k) return;
    const b0 = S.branch(t, k.branchId);
    // Сонголтын төлөв: бусад салбарын цагийг ч харуулна
    const sess = S.session();
    const worker = sess && sess.role === 'worker';
    // Механик зөвхөн өөрийн салбарын хуваарийг өөрчилнө
    const st = { serviceIds: k.serviceIds, vehicleType: k.vehicleType, date: k.date < S.today() ? S.today() : k.date, branchId: null, time: null, onlyBranch: worker ? sess.staff.branchId : null };
    const draw = (m) => {
      // Энэ захиалгын одоогийн цагийг чөлөөтэй гэж тооцохын тулд түр "цуцалсан" болгоно
      const prev = k.status; k.status = 'cancelled';
      let html;
      try { html = Customer.slotPicker(t, st); } finally { k.status = prev; }
      const box = $('#rsPick', m);
      box.innerHTML = html;
      Customer.bindSlotPicker(box, st, () => draw(m));
      $('#rsSave', m).disabled = !st.time;
    };
    modal('Цаг өөрчлөх — ' + k.ref, `
      <div class="rs-current">
        <div><small class="muted">Одоогийн цаг</small><b>${esc(b0.name)} · ${fmtDate(k.date, true)} · ${k.start}–${k.end}</b></div>
        <div><small class="muted">Үйлчлүүлэгч</small><b>${esc(k.customer.name)}</b> <a href="tel:${esc(k.customer.phone.replace(/[^0-9+]/g, ''))}">📞 ${esc(k.customer.phone)}</a></div>
      </div>
      <p class="muted small">Үйлчлүүлэгчтэй ярьж тохирсон шинэ өдөр, цагийг сонгоно уу. ${worker ? `Зөвхөн <b>${esc((S.branch(t, sess.staff.branchId) || {}).name || '')}</b>-ын сул цаг харагдана — өөр салбар руу шилжүүлэх бол менежерт хандана уу.` : 'Бүх салбарын сул цаг харагдана.'}</p>
      <div id="rsPick"></div>`, {
      wide: true,
      footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="rsSave" disabled>Шинэ цагийг хадгалах</button>',
      bind: (m) => {
        draw(m);
        $('#rsSave', m).addEventListener('click', () => {
          try {
            S.rescheduleBooking(t, k.id, { branchId: st.branchId, date: st.date, start: st.time }, actor(), { onlyBranch: st.onlyBranch });
            done(`Цаг өөрчлөгдлөө: ${S.branch(t, st.branchId).name}, ${st.time}`);
          } catch (err) { toast(err.message, 'error'); }
        });
      },
    });
  }

  const REASONS = ['Үйлчлүүлэгч цуцалсан', 'Холбогдож чадаагүй', 'Давхардсан захиалга', 'Салбар хүлээн авах боломжгүй', 'Бусад'];
  function cancelModal(id) {
    const t = S.tenant();
    const k = find(id);
    if (!k) return;
    modal('Захиалга цуцлах — ' + k.ref, `
      <p><b>${esc(k.customer.name)}</b> · ${esc(k.customer.phone)} · ${fmtDate(k.date)} ${k.start}</p>
      <form id="cnF" class="form-grid">
        <label class="span2">Шалтгаан<select name="reason">${REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select></label>
        <label class="span2">Тайлбар <span class="muted xs">(заавал биш)</span><input name="note" placeholder="Нэмэлт тайлбар"></label>
      </form>
      <p class="muted small">Цуцалсан захиалга жагсаалтад "Цуцалсан" төлөвтэй үлдэж, нөөцлөсөн сэлбэг чөлөөлөгдөнө.</p>`, {
      footer: '<button class="btn" data-close>Буцах</button><span class="grow"></span><button class="btn danger" id="cnSave">Захиалгыг цуцлах</button>',
      bind: (m) => $('#cnSave', m).addEventListener('click', () => {
        const d = UI.formData($('#cnF', m));
        S.cancelBooking(t, k.id, d.reason + (d.note ? ' — ' + d.note : ''), actor());
        done('Захиалга цуцлагдлаа');
      }),
    });
  }

  // ---------- явагдаж буй ажил: үйлчилгээ нэмэх / цуцлах ----------
  const live = (k) => k.status === 'booked' || k.status === 'in_progress';
  /** Ажлын картанд: нэмэлт үйлчилгээ, цуцлах */
  function jobActions(k) {
    if (!live(k)) return '';
    return `<button type="button" class="btn sm" data-job-add="${k.id}">± Үйлчилгээ нэмэх / хасах</button>
      <button type="button" class="btn sm danger-ghost" data-job-cancel="${k.id}">✕ Цуцлах</button>`;
  }
  function bindJobs(root) {
    on(root, '[data-job-add]', 'click', (e, el) => { e.stopPropagation(); addServicesModal(el.dataset.jobAdd); });
    on(root, '[data-job-cancel]', 'click', (e, el) => { e.stopPropagation(); cancelModal(el.dataset.jobCancel); });
  }

  /** Ажлын үйлчилгээг засах: одоогийнхоос хасах, шинээр нэмэх (үйлчлүүлэгч засвар хийлгэж байхдаа өөрчилбөл) */
  function addServicesModal(id) {
    const t = S.tenant();
    const k = find(id);
    if (!k) return;
    const b = S.branch(t, k.branchId);
    const current = k.serviceIds.slice();
    const others = S.branchServiceIds(b).filter((x) => !current.includes(x));
    const keep = new Set(current); // одоогийнхоос үлдэх
    const add = new Set(); // шинээр нэмэх
    const list = () => current.filter((x) => keep.has(x)).concat(Array.from(add));
    const row = (x, on, kind) => { const sv = S.svc(t, x); return `<label class="svc-row ${kind} ${on ? 'on' : ''}"><input type="checkbox" value="${x}" data-kind="${kind}" ${on ? 'checked' : ''}><span class="grow">${esc(sv.name)}</span><span class="muted small">${UI.dur(sv.duration)} · ${UI.money(sv.price)}</span></label>`; };
    const draw = (m) => {
      const removed = current.filter((x) => !keep.has(x));
      const newList = list();
      const changed = removed.length || add.size;
      const plan = changed ? S.planServices(t, k.id, newList) : null;
      const names = (ids) => ids.map((x) => S.svc(t, x).name).join(', ');
      const price = S.totalPrice(t, newList);
      const slot0 = S.slotOf(b, k.slotId);
      $('#asSum', m).innerHTML = !changed ? '<p class="muted small">Хасах үйлчилгээний сонголтыг арилгаж, нэмэх үйлчилгээгээ сонгоно уу.</p>' : `
        <div class="as-sum">
          ${add.size ? `<span class="add">＋ ${add.size} нэмэх</span>` : ''}${removed.length ? `<span class="rem">− ${removed.length} хасах</span>` : ''}
          ${plan.ok ? `<span>Дуусах цаг: <s class="muted">${k.end}</s> → <b>${plan.newEnd}</b></span>` : ''}
          <span>Нийт дүн: <s class="muted">${UI.money(k.price)}</s> → <b>${UI.money(price)}</b></span></div>
        ${plan.ok && (plan.moveTo || plan.extra.length) ? `<div class="as-plan">
          ${plan.moveTo ? `<div>🔁 <b>${esc(slot0 ? slot0.name : '')}</b> бүх үйлчилгээг хийж чадахгүй тул ажлыг бүхэлд нь <b>${esc(plan.moveTo.name)}</b> руу шилжүүлнэ (${k.start}–${plan.newEnd}).</div>` : ''}
          ${plan.extra.map((x) => `<div>➕ <b>${esc(names(x.ids))}</b> — ${esc(slot0 ? slot0.name : '')}-д хийх тоног төхөөрөмжгүй тул <b>${esc(x.slot.name)}</b>-д ${x.start}–${x.end} тусдаа ажил болно (энэ ажлын дараа).</div>`).join('')}
        </div>` : ''}`;
      const day = S.nextOpenDay(b, k.date);
      $('#asNow', m).disabled = !changed || !plan.ok;
      $('#asMsg', m).innerHTML = changed && !plan.ok && plan.reason !== 'none'
        ? `<div class="notice warn"><b>Өнөөдөр хийх боломжгүй:</b> ${esc(plan.message)}.${add.size && plan.reason !== 'empty' ? '<br>Нэмэлтийг машин үлдээж дараагийн өглөө хийх бол "🌙" товчийг дарна уу.' : ''}</div>` : '';
      $('#asLater', m).disabled = !add.size || !day;
      $('#asLater', m).textContent = day ? `🌙 Нэмэлтийг дараагийн өглөө (${fmtDate(day.date)})` : '🌙 Дараагийн өглөө';
    };
    modal('Үйлчилгээ засах — ' + k.ref, `
      <div class="rs-current">
        <div><small class="muted">Машин</small><b>${esc(k.vehicle.plate)} · ${esc(k.vehicle.model || '')}</b></div>
        <div><small class="muted">Цаг</small><b>${fmtDate(k.date)} ${k.start}–${k.end}</b></div>
      </div>
      <h4 class="label">Одоогийн үйлчилгээ <span class="muted small">(сонголтыг арилгавал хасагдана)</span></h4>
      <div class="svc-rows">${current.map((x) => row(x, true, 'cur')).join('') || '<p class="muted small">Үйлчилгээ сонгоогүй (үзлэг).</p>'}</div>
      <h4 class="label">Нэмэх үйлчилгээ</h4>
      <div class="svc-rows">${others.map((x) => row(x, false, 'new')).join('') || '<p class="muted small">Энэ салбарт нэмж болох өөр үйлчилгээ алга.</p>'}</div>
      <div id="asSum"></div>
      <div id="asMsg"></div>
      <p class="muted xs">Хасвал ажлын хугацаа богиносож, нөөцлөсөн сэлбэг чөлөөлөгдөнө. Нэмэлт өнөөдөр амжихгүй бол (салбар хаагдах, бокс дараагийн машинд захиалагдсан) машиныг үлдээж дараагийн ажлын өдрийн өглөө хийхээр бүртгэнэ.</p>`, {
      wide: true,
      footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn" id="asLater">🌙 Дараагийн өглөө</button><button class="btn primary" id="asNow">Хадгалах</button>',
      bind: (m) => {
        draw(m);
        on(m, '.svc-rows input', 'change', (e, i) => {
          const set = i.dataset.kind === 'cur' ? keep : add;
          if (i.checked) set.add(i.value); else set.delete(i.value);
          i.closest('.svc-row').classList.toggle('on', i.checked);
          draw(m);
        });
        $('#asNow', m).addEventListener('click', () => {
          const r = S.setServices(t, k.id, list(), actor());
          if (r.ok) {
            const parts = [];
            if (r.added.length) parts.push(r.added.length + ' нэмсэн');
            if (r.removed.length) parts.push(r.removed.length + ' хассан');
            if (r.moved) parts.push(r.moved.name + ' руу шилжсэн');
            r.extra.forEach((x) => parts.push(`${x.ref} ${(S.slotOf(b, x.slotId) || {}).name} ${x.start}`));
            done(`Үйлчилгээ шинэчлэгдлээ: ${parts.join(', ')}`);
            return;
          }
          $('#asMsg', m).innerHTML = `<div class="notice warn"><b>Хадгалах боломжгүй:</b> ${esc(r.message)}.${add.size && r.reason !== 'empty' ? '<br>Нэмэлтийг машин үлдээж дараагийн өглөө хийх бол "🌙" товчийг дарна уу.' : ''}</div>`;
        });
        $('#asLater', m).addEventListener('click', () => {
          try {
            // хасах үйлчилгээг одоо хасаж, нэмэлтийг маргааш өглөө рүү бүртгэнэ
            const keepList = current.filter((x) => keep.has(x));
            if (keepList.length !== current.length) {
              const r = S.setServices(t, k.id, keepList, actor());
              if (!r.ok) { $('#asMsg', m).innerHTML = `<div class="notice warn">${esc(r.message)}.</div>`; return; }
            }
            const made = S.carryOver(t, k.id, Array.from(add), actor());
            done(`🌙 ${fmtDate(made[0].date)}: ` + made.map((x) => `${x.ref} ${x.start} (${(S.slotOf(b, x.slotId) || {}).name})`).join(', ') + ' — машин байранд');
          } catch (err) { toast(err.message, 'error'); }
        });
      },
    });
  }

  const ACTION_LABEL = { verify: '✓ Баталгаажуулсан', reschedule: '🕒 Цаг өөрчилсөн', cancel: '✕ Цуцалсан', add_service: '＋ Үйлчилгээ нэмсэн', remove_service: '− Үйлчилгээ хассан', time: '🕒 Хугацаа өөрчлөгдсөн', carry_over: '🌙 Дараагийн өдөр шилжүүлсэн', created: '＋ Бүртгэсэн' };
  function historyHtml(k) {
    if (!k.history || !k.history.length) return '';
    return `<h4 class="label">Түүх</h4><ul class="plain history">${k.history.slice().reverse().map((h) =>
      `<li><b>${ACTION_LABEL[h.action] || esc(h.action)}</b> · ${esc(h.by)} · <span class="muted">${fmtDateTime(h.at)}</span>${h.note && h.action !== 'verify' ? `<div class="muted small">${esc(h.note)}</div>` : ''}</li>`).join('')}</ul>`;
  }

  /** Машин байранд байгаа тэмдэг */
  const carBadge = (k) => (k.carOnSite && (k.status === 'booked' || k.status === 'in_progress') ? '<span class="pill pill-violet">🚗 Машин байранд</span>' : '');

  window.Verify = { badge, carBadge, actions, bind, jobActions, bindJobs, addServicesModal, rescheduleModal, cancelModal, historyHtml, canAct };
})();
