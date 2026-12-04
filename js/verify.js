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
    const st = { serviceIds: k.serviceIds, vehicleType: k.vehicleType, date: k.date < S.today() ? S.today() : k.date, branchId: null, time: null };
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
      <p class="muted small">Үйлчлүүлэгчтэй ярьж тохирсон шинэ өдөр, цагийг сонгоно уу. Бүх салбарын сул цаг харагдана.</p>
      <div id="rsPick"></div>`, {
      wide: true,
      footer: '<button class="btn" data-close>Болих</button><span class="grow"></span><button class="btn primary" id="rsSave" disabled>Шинэ цагийг хадгалах</button>',
      bind: (m) => {
        draw(m);
        $('#rsSave', m).addEventListener('click', () => {
          try {
            S.rescheduleBooking(t, k.id, { branchId: st.branchId, date: st.date, start: st.time }, actor());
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

  const ACTION_LABEL = { verify: '✓ Баталгаажуулсан', reschedule: '🕒 Цаг өөрчилсөн', cancel: '✕ Цуцалсан' };
  function historyHtml(k) {
    if (!k.history || !k.history.length) return '';
    return `<h4 class="label">Түүх</h4><ul class="plain history">${k.history.slice().reverse().map((h) =>
      `<li><b>${ACTION_LABEL[h.action] || esc(h.action)}</b> · ${esc(h.by)} · <span class="muted">${fmtDateTime(h.at)}</span>${h.note && h.action !== 'verify' ? `<div class="muted small">${esc(h.note)}</div>` : ''}</li>`).join('')}</ul>`;
  }

  window.Verify = { badge, actions, bind, rescheduleModal, cancelModal, historyHtml, canAct };
})();
