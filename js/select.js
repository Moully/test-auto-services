/* Загварчилсан dropdown: хуудсан дээрх бүх <select>-ийг автоматаар солино.
 * Жинхэнэ <select> нь нуугдаж үлдэх тул форм, утга, 'change' үйлдэл хэвээр ажиллана. */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let openState = null; // { sel, btn, pop, idx }

  function label(sel) {
    const o = sel.options[sel.selectedIndex];
    return o ? o.text : '';
  }
  function sync(sel) {
    const btn = sel._cbtn;
    if (!btn) return;
    btn.querySelector('.cselect-label').textContent = label(sel);
    btn.disabled = sel.disabled;
  }

  function enhance(sel) {
    if (sel._cbtn || sel.multiple) return;
    const wrap = document.createElement('div');
    wrap.className = 'cselect';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('cselect-native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cselect-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="cselect-label"></span><svg class="cselect-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (sel.title) btn.title = sel.title;
    wrap.appendChild(btn);
    sel._cbtn = btn;
    sync(sel);
    sel.addEventListener('change', () => sync(sel));
    btn.addEventListener('click', () => (openState && openState.sel === sel ? close() : open(sel)));
    btn.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(sel); }
    });
  }

  function open(sel) {
    close();
    sync(sel);
    const btn = sel._cbtn;
    if (btn.disabled) return;
    const pop = document.createElement('div');
    pop.className = 'cselect-pop';
    pop.setAttribute('role', 'listbox');
    pop.tabIndex = -1;
    let lastGroup = null;
    pop.innerHTML = Array.from(sel.options).map((o, i) => {
      const g = o.parentNode && o.parentNode.tagName === 'OPTGROUP' ? o.parentNode.label : null;
      const head = g && g !== lastGroup ? `<div class="cselect-group">${esc(g)}</div>` : '';
      lastGroup = g;
      return head + `
      <div class="cselect-opt ${o.disabled ? 'disabled' : ''} ${i === sel.selectedIndex ? 'selected' : ''}" role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}" aria-disabled="${o.disabled}">
        <span>${esc(o.text)}</span>${i === sel.selectedIndex ? '<b>✓</b>' : ''}
      </div>`;
    }).join('');
    document.body.appendChild(pop);
    place(btn, pop);
    openState = { sel, btn, pop, idx: sel.selectedIndex };
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('open');
    highlight(sel.selectedIndex >= 0 ? sel.selectedIndex : step(-1, 1));
    pop.addEventListener('mousedown', (e) => e.preventDefault()); // фокус товчноос алдагдахгүй
    pop.addEventListener('click', (e) => {
      const el = e.target.closest('.cselect-opt');
      if (el && !el.classList.contains('disabled')) choose(Number(el.dataset.i));
    });
    pop.addEventListener('mousemove', (e) => {
      const el = e.target.closest('.cselect-opt');
      if (el && !el.classList.contains('disabled')) highlight(Number(el.dataset.i), true);
    });
    btn.focus();
  }

  function place(btn, pop) {
    const r = btn.getBoundingClientRect();
    pop.style.minWidth = r.width + 'px';
    const below = window.innerHeight - r.bottom - 8;
    const h = Math.min(pop.scrollHeight, 300);
    pop.style.left = Math.min(r.left, window.innerWidth - pop.offsetWidth - 8) + 'px';
    if (below < h && r.top > below) { pop.style.top = Math.max(8, r.top - h - 4) + 'px'; pop.classList.add('up'); }
    else pop.style.top = (r.bottom + 4) + 'px';
  }

  function step(from, dir) {
    const opts = openState ? openState.sel.options : [];
    for (let i = from + dir; i >= 0 && i < opts.length; i += dir) if (!opts[i].disabled) return i;
    return from;
  }
  function highlight(i, noScroll) {
    if (!openState) return;
    openState.idx = i;
    openState.pop.querySelectorAll('.cselect-opt').forEach((el) => el.classList.toggle('active', Number(el.dataset.i) === i));
    const el = openState.pop.querySelector(`[data-i="${i}"]`);
    if (el && !noScroll) el.scrollIntoView({ block: 'nearest' });
  }
  function choose(i) {
    const { sel, btn } = openState;
    close();
    if (sel.selectedIndex !== i) {
      sel.selectedIndex = i;
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    sync(sel);
    if (document.body.contains(btn)) btn.focus();
  }
  function close() {
    if (!openState) return;
    openState.pop.remove();
    openState.btn.setAttribute('aria-expanded', 'false');
    openState.btn.classList.remove('open');
    openState = null;
  }

  // Гарын товчлуур: сонголтын жагсаалт нээлттэй үед
  document.addEventListener('keydown', (e) => {
    if (!openState) return;
    const k = e.key;
    if (k === 'Escape' || k === 'Tab') { e.stopPropagation(); if (k === 'Escape') e.preventDefault(); const b = openState.btn; close(); b.focus(); return; }
    if (k === 'ArrowDown') { e.preventDefault(); highlight(step(openState.idx, 1)); }
    else if (k === 'ArrowUp') { e.preventDefault(); highlight(step(openState.idx, -1)); }
    else if (k === 'Home') { e.preventDefault(); highlight(step(-1, 1)); }
    else if (k === 'End') { e.preventDefault(); highlight(step(openState.sel.options.length, -1)); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (openState.idx >= 0) choose(openState.idx); }
    else if (k.length === 1) {
      const opts = Array.from(openState.sel.options);
      const start = openState.idx + 1;
      const hit = opts.slice(start).concat(opts.slice(0, start)).find((o) => !o.disabled && o.text.toLowerCase().startsWith(k.toLowerCase()));
      if (hit) highlight(hit.index);
    }
  }, true);
  document.addEventListener('mousedown', (e) => {
    if (openState && !openState.pop.contains(e.target) && !openState.btn.contains(e.target)) close();
  }, true);
  window.addEventListener('resize', close);
  window.addEventListener('scroll', (e) => { if (openState && !openState.pop.contains(e.target)) close(); }, true);

  function scan(root) {
    if (root.tagName === 'SELECT') enhance(root);
    else if (root.querySelectorAll) root.querySelectorAll('select').forEach(enhance);
  }
  const mo = new MutationObserver((muts) => {
    muts.forEach((m) => {
      m.addedNodes.forEach((n) => { if (n.nodeType === 1) scan(n); });
      if (m.type === 'attributes' && m.target.tagName === 'SELECT') sync(m.target);
    });
    if (openState && !document.body.contains(openState.btn)) close();
  });
  function start() {
    scan(document.body);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.CSelect = { sync, close };
})();
