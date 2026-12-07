/* Дэлгэцийн туслах функцууд: escape, формат, modal, toast. */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => Math.round(Number(n || 0)).toLocaleString('en-US') + '₮';
  const qty = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const dur = (m) => (m >= 60 ? Math.floor(m / 60) + ' цаг' + (m % 60 ? ' ' + (m % 60) + ' мин' : '') : m + ' мин');

  const WD = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
  const WD_SHORT = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];
  /** "12-р сарын 4, Баасан" */
  function fmtDate(s, long) {
    const d = Store.parseDate(s);
    return `${d.getMonth() + 1}-р сарын ${d.getDate()}${long ? ', ' + WD[d.getDay()] + ' гараг' : ', ' + WD[d.getDay()]}`;
  }
  const weekdayShort = (s) => WD_SHORT[Store.parseDate(s).getDay()];
  function fmtDateTime(iso) {
    const d = new Date(iso);
    const p = Store.pad;
    return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  const STATUS = {
    booked: ['Захиалсан', 'blue'], in_progress: ['Хийгдэж байна', 'amber'], completed: ['Дууссан', 'green'], cancelled: ['Цуцалсан', 'gray'],
    ok: ['Хангалттай', 'green'], low: ['Бага үлдсэн', 'amber'], short: ['Хүрэлцэхгүй', 'red'], out: ['Дууссан', 'red'], none: ['Байршуулдаггүй', 'gray'],
  };
  const pill = (key) => { const s = STATUS[key] || [key, 'gray']; return `<span class="pill pill-${s[1]}">${esc(s[0])}</span>`; };
  const chip = (text, cls) => `<span class="chip ${cls || ''}">${esc(text)}</span>`;
  const avatar = (name) => {
    const n = String(name || '?');
    const ch = n.includes('.') ? n.split('.')[1][0] : n[0];
    return `<span class="avatar">${esc(ch || '?')}</span>`;
  };

  /** Өнөөдрөөс хэдэн хоног зайтай + "Маргааш" / "Маргаашийн" гэх мэт үг */
  function dayWords(td) {
    const off = Math.round((Store.parseDate(td) - Store.parseDate(Store.today())) / 864e5);
    const map = { '-1': ['Өчигдөр', 'Өчигдрийн'], 0: ['Өнөөдөр', 'Өнөөдрийн'], 1: ['Маргааш', 'Маргаашийн'], 2: ['Нөгөөдөр', 'Нөгөөдрийн'] };
    return map[off] ? { off, name: map[off][0], gen: map[off][1] } : { off, name: fmtDate(td), gen: 'Тухайн өдрийн' };
  }
  /**
   * Өдөр сонгогч: өчигдрөөс 6 хоногийн дараа хүртэлх товч + хуанли.
   * @param selected  сонгосон өдөр (YYYY-MM-DD)
   * @param link      d => hash холбоос
   * @param sub       d => { text, off } товчны доод бичиг, off=true бол бүдгэрүүлнэ
   */
  function dayStrip(selected, link, sub) {
    const days = [];
    for (let i = -1; i <= 6; i++) days.push(Store.addDays(Store.today(), i));
    return `<div class="day-strip" data-daylink>
      ${days.map((d) => {
        const w = dayWords(d);
        const pd = Store.parseDate(d);
        const info = sub(d);
        return `<a class="day-chip ${d === selected ? 'active' : ''} ${w.off < 0 || info.off ? 'past' : ''}" href="${link(d)}">
          <small>${Math.abs(w.off) <= 2 ? esc(w.name) : weekdayShort(d)}</small>
          <b>${pd.getMonth() + 1}/${pd.getDate()}</b>
          <span>${esc(info.text)}</span></a>`;
      }).join('')}
      <label class="day-pick" title="Өөр өдөр сонгох">📅<input type="date" class="day-input" value="${selected}"></label>
    </div>`;
  }
  /** Хуанлиас өдөр сонгоход шилжинэ */
  function bindDayStrip(root, link) {
    const inp = root.querySelector('.day-strip .day-input');
    if (inp) inp.addEventListener('change', (e) => { if (e.target.value) location.hash = link(e.target.value); });
  }

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const on = (root, sel, ev, fn) => $$(sel, root).forEach((el) => el.addEventListener(ev, (e) => fn(e, el)));

  function modal(title, body, opts) {
    opts = opts || {};
    closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.id = 'modal';
    wrap.innerHTML = `
      <div class="modal ${opts.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Хаах">✕</button></div>
        <div class="modal-body">${body}</div>
        ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ''}
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeModal(); });
    on(wrap, '[data-close]', 'click', closeModal);
    if (opts.bind) opts.bind(wrap);
    const first = wrap.querySelector('input:not([type=hidden]):not([type=checkbox]),select,textarea');
    if (first) first.focus();
    return wrap;
  }
  function closeModal() { const m = document.getElementById('modal'); if (m) m.remove(); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  function toast(msg, kind) {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.classList.add('hide'), 2800);
    setTimeout(() => el.remove(), 3300);
  }

  function formData(form) {
    const o = {};
    new FormData(form).forEach((v, k) => {
      if (o[k] !== undefined) { o[k] = [].concat(o[k], v); } else { o[k] = v; }
    });
    return o;
  }
  /** Зургийг max px хүртэл багасгаж JPEG data URL болгоно (хөтчийн санах ойд хэмнэлттэй хадгалах) */
  function readImage(file, max) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // ил тод PNG-г цагаан дэвсгэртэй болгоно
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }
  const arr = (v) => (v === undefined ? [] : [].concat(v));

  /**
   * Утсан дээр хүснэгтийн мөр бүрийг карт болгож харуулахын тулд нүд бүрт баганын гарчгийг data-label болгон өгнө.
   * (CSS @media дотор td::before { content: attr(data-label) } ашиглана.) Хуудас, модалд шинээр нэмэгдсэн хүснэгтэд автоматаар ажиллана.
   */
  function labelTable(tbl) {
    if (tbl.classList.contains('matrix')) return;
    const heads = Array.from(tbl.querySelectorAll('thead th')).map((th) => th.textContent.trim());
    if (!heads.length) return;
    tbl.classList.add('stackable');
    tbl.querySelectorAll('tbody tr').forEach((tr) => {
      let col = 0;
      Array.from(tr.children).forEach((td) => {
        if (!td.hasAttribute('data-label') && heads[col]) td.setAttribute('data-label', heads[col]);
        if (!heads[col]) td.classList.add('no-label');
        col += Number(td.getAttribute('colspan') || 1);
      });
    });
  }
  function labelTables(root) {
    if (root.matches && root.matches('table.table')) labelTable(root);
    if (root.querySelectorAll) root.querySelectorAll('table.table').forEach(labelTable);
  }
  const tableObserver = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) labelTables(n); })));
  const startTables = () => { labelTables(document.body); tableObserver.observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startTables); else startTables();

  window.UI = { readImage, dayWords, dayStrip, bindDayStrip, esc, money, qty, dur, fmtDate, weekdayShort, fmtDateTime, pill, chip, avatar, $, $$, on, modal, closeModal, toast, formData, arr };
})();
