/* Үндсэн бүтэц + hash router.
 *  #/                    — платформын нүүр (засварын газрууд)
 *  #/s/<байгууллага>     — тухайн байгууллагын нийтэд нээлттэй хуудас
 *  #/s/<байгууллага>/book, /my — захиалга, миний захиалга
 *  #/login, #/logout     — байгууллагын нэвтрэлт
 *  #/admin/..., #/tech   — нэвтэрсэн байгууллагын удирдлага, механикийн самбар
 */
(function () {
  const { esc, $, avatar, toast } = UI;
  const S = Store;
  const PLATFORM = 'АвтоЦаг';

  // Хажуугийн цэс: өдөр тутмын ажил + тохиргооны дэд цэс (тохируулах дарааллаар)
  const NAV = [
    { items: [['', 'Хяналтын самбар', '▦'], ['schedule', 'Хуваарь', '◷'], ['bookings', 'Захиалгууд', '☰'], ['reports', 'Тайлан', '📊']] },
    { title: 'Тохиргоо', items: [
      ['equipment', 'Тоног төхөөрөмж', '🛠'], ['branches', 'Салбар, бокс', '⌂'], ['services', 'Үйлчилгээ', '✦'],
      ['staff', 'Ажилтан', '☺'], ['inventory', 'Агуулах', '▤'], ['settings', 'Байгууллага', '⚙'],
    ] },
  ];

  function parse() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = raw.split('?');
    return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(qs || '') };
  }
  /** Одоогийн байгууллагын нийтийн хуудасны холбоос */
  const pub = (page) => `#/s/${S.tenant().id}${page ? '/' + page : ''}`;

  const logo = (t) => (t.logo
    ? `<img class="logo logo-img" src="${esc(t.logo)}" alt="${esc(t.name)}">`
    : `<span class="logo" style="background:${esc(t.color)}">${esc(t.name[0])}</span>`);

  function platformHeader(sess, onLogin, onHome, onGuide) {
    return `<header class="topbar">
      <a class="brand" href="#/"><span class="logo platform">А</span>${PLATFORM}</a>
      <nav class="topnav"><a href="#/" class="${onHome ? 'active' : ''}">Нүүр</a><a href="#/guide" class="${onGuide ? 'active' : ''}">📖 Заавар</a></nav>
      ${onLogin || (onHome && !sess) ? '' : sess ? `<a class="btn sm" href="${sess.role === 'worker' ? '#/tech' : '#/admin'}">${avatar(sess.user.name)} ${esc(sess.user.name)} — ${sess.role === 'worker' ? 'миний ажил' : 'удирдлага'}</a>` : '<a class="btn primary sm" href="#/login">Нэвтрэх</a>'}
    </header>`;
  }
  function publicHeader(t, page) {
    return `<header class="topbar">
      <a class="brand" href="${pub()}">${logo(t)}${esc(t.name)}</a>
      <nav class="topnav">
        <a href="${pub('book')}" class="${page === 'book' ? 'active' : ''}">Үйлчилгээ захиалах</a>
        <a href="${pub('my')}" class="${page === 'my' ? 'active' : ''}">Миний захиалга</a>
      </nav>
      <a class="small muted" href="#/">${PLATFORM}-д буцах</a>
    </header>`;
  }
  function staffHeader(sess, area) {
    const t = sess.tenant;
    return `<header class="topbar">
      <a class="brand" href="${sess.role === 'worker' ? '#/tech' : '#/admin'}">${logo(t)}${esc(t.name)}</a>
      <nav class="topnav">
        ${sess.role === 'worker' ? `<a href="#/tech" class="${area === 'tech' ? 'active' : ''}">Миний ажил</a><a href="#/guide?role=worker" class="${area === 'guide' ? 'active' : ''}">📖 Заавар</a>` : `
        <a href="#/admin" class="${area === 'admin' ? 'active' : ''}">Удирдлага</a>
        <a href="#/tech" class="${area === 'tech' ? 'active' : ''}">Механик</a>
        <a href="#/guide?role=owner" class="${area === 'guide' ? 'active' : ''}">📖 Заавар</a>`}
      </nav>
      <div class="user-box">${avatar(sess.user.name)}<div><b>${esc(sess.user.name)}</b><div class="muted xs">${sess.role === 'worker' ? 'Механик · ' + esc((S.branch(t, sess.staff.branchId) || {}).name || '') : 'Эзэмшигч'}</div></div>
        <a class="btn sm ghost" href="#/logout">Гарах</a></div>
    </header>`;
  }

  // ---------- туршилтын (демо) өгөгдлийн товчнууд ----------
  /** kind: 'bar' (нүүр хуудасны дээд мөр), 'card' (тохиргоо), 'nudge' (самбар дээрх сануулга) */
  function demoPanel(kind) {
    const btns = `
      <button type="button" class="btn sm primary" data-demo="add">🧪 Өнөөдрийн демо өгөгдөл нэмэх</button>
      <button type="button" class="btn sm" data-demo="clear">🧹 Захиалгуудыг цэвэрлэх</button>
      <button type="button" class="btn sm danger-ghost" data-demo="reset">↺ Бүгдийг анхны төлөвт</button>`;
    if (kind === 'nudge') {
      return `<div class="demo-bar nudge"><span>🧪 Өнөөдрөөс хойш захиалга алга байна. Туршихын тулд жишээ захиалга, QR хүсэлт нэмэх үү?</span>
        <button type="button" class="btn sm primary" data-demo="add">Демо өгөгдөл нэмэх</button></div>`;
    }
    if (kind === 'bar') {
      return `<div class="demo-bar"><span><b>🧪 Демо хувилбар.</b> Өгөгдөл зөвхөн таны хөтчид хадгалагдана. Нэвтрэх: эзэмшигч <code>liquimoly / demo123</code>, механик <code>9911-2001 / 1234</code>.</span>
        <span class="demo-btns">${btns}</span></div>`;
    }
    return `<p class="muted small">Бүх өгөгдөл энэ хөтчид (localStorage) хадгалагдана. Сайтыг өөр төхөөрөмж, хөтчөөр нээвэл тус бүр өөрийн демо өгөгдөлтэй байна.</p>
      <ul class="plain demo-list">
        <li><b>🧪 Өнөөдрийн демо өгөгдөл нэмэх</b> — одоогийн тохиргоо хэвээр, өнгөрсөн 3 өдрөөс ирэх өдрүүд хүртэл жишээ захиалга (зарим нь баталгаажуулалт хүлээж буй), QR хүсэлт нэмнэ.</li>
        <li><b>🧹 Захиалгуудыг цэвэрлэх</b> — салбар, бокс, үйлчилгээ, ажилтан, нөөц хэвээр; бүх захиалга, хүсэлт, барааны хөдөлгөөнийг устгана.</li>
        <li><b>↺ Бүгдийг анхны төлөвт</b> — бүх өгөгдлийг устгаж, анхны жишээ өгөгдлийг шинээр үүсгэнэ.</li>
      </ul>
      <div class="row demo-btns">${btns}</div>`;
  }
  function bindDemo(root) {
    root.querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.demo;
      if (act === 'add') {
        let nb = 0, nr = 0;
        S.db.tenants.forEach((t) => { const r = S.addDemoActivity(t); nb += r.bookings; nr += r.requests; });
        S.save(); App.render(); toast(`Демо өгөгдөл нэмэгдлээ: ${nb} захиалга, ${nr} QR хүсэлт`);
      } else if (act === 'clear') {
        if (!confirm('Бүх захиалга, QR хүсэлт, барааны хөдөлгөөнийг устгах уу? (Салбар, үйлчилгээ, ажилтан, нөөц хэвээр үлдэнэ)')) return;
        S.db.tenants.forEach((t) => S.clearActivity(t));
        S.save(); App.render(); toast('Захиалгууд цэвэрлэгдлээ');
      } else if (act === 'reset') {
        if (!confirm('Бүх өгөгдлийг устгаж анхны демо өгөгдлийг сэргээх үү?')) return;
        const sess = localStorage.getItem('autoservice-demo-session');
        S.reset(); Customer.reset();
        if (sess) localStorage.setItem('autoservice-demo-session', sess); // нэвтэрсэн хэвээр үлдээнэ (бүртгэл ижил)
        App.render(); toast('Демо өгөгдөл анхны төлөвт сэргээгдлээ');
      }
    }));
  }

  // ---------- платформын нүүр: зүүн — үйлчлүүлэгч (QR), баруун — засварын газар (нэвтрэх) ----------
  const SCENES = [
    { lift: 'post2', state: 'working', vehicle: 'suv', equipment: ['lift', 'diag'], seed: '2346 УБА' },
    { lift: 'none', state: 'waiting', vehicle: 'car', equipment: ['tire', 'ac'], seed: '7519 УБА' },
    { lift: 'post4', state: 'working', vehicle: 'van', equipment: ['hdlift', 'align'], seed: '1111' },
  ];
  const quickUrl = (t) => `${location.origin}${location.pathname}#/s/${t.id}/q`;

  function platformHome(el, sess) {
    setTimeout(() => bindDemo(el), 0);
    const tenants = S.db.tenants;
    el.innerHTML = `
      ${demoPanel('bar')}
      <div class="split">
        <section class="split-left">
          <div class="split-inner">
            <span class="eyebrow">🚗 Үйлчлүүлэгч</span>
            <h1>Машиндаа цаг захиалах</h1>
            <p class="lead">Утасныхаа камераар засварын газрын QR кодыг уншуулах эсвэл дээр нь дарна уу. Зөвхөн утасны дугаар, машины төрлөө оруулахад л болно — бид тантай холбогдож цагийг тохирно.</p>
            <div class="qr-grid">
              ${tenants.map((t) => `
                <a class="qr-card" href="#/s/${t.id}/q" style="--c:${esc(t.color)}">
                  <div class="qr-box">${QR.svg(quickUrl(t), { color: '#111827' })}</div>
                  <div class="qr-name">${logo(t)}<div><b>${esc(t.name)}</b><small>${t.branches.length} салбар</small></div></div>
                  <span class="btn primary sm">Захиалах →</span>
                </a>`).join('')}
            </div>
            <a class="guide-link" href="#/guide?role=customer">📖 Хэрхэн захиалах вэ? — алхам алхмаар</a>
            <p class="muted xs">Өдөр, цагаа өөрөө сонгомоор бол: ${tenants.map((t) => `<a href="#/s/${t.id}/book">${esc(t.name)}</a>`).join(' · ')}</p>
          </div>
        </section>
        <section class="split-right">
          <div class="split-inner">
            <span class="eyebrow light">🏢 Засварын газар</span>
            <h2>Ажилтны нэвтрэлт</h2>
            <p class="lead light">Засварын газраа сонгоод эзэмшигч эсвэл механикаар нэвтэрнэ үү.</p>
            <div class="guide-links"><a class="guide-link light" href="#/guide?role=owner">📖 Эзэмшигчийн заавар</a><a class="guide-link light" href="#/guide?role=worker">📖 Механикийн заавар</a></div>
            <div class="biz-grid">
              ${tenants.map((t, i) => {
                const mine = sess && sess.tenant.id === t.id;
                return `<a class="biz-card" href="${mine ? (sess.role === 'worker' ? '#/tech' : '#/admin') : '#/login?biz=' + t.id}" style="--c:${esc(t.color)}">
                  <div class="biz-img">${BayArt.render(Object.assign({ label: t.name }, SCENES[i % SCENES.length]))}</div>
                  <div class="biz-info">
                    <div class="row">${logo(t)}<div><b>${esc(t.name)}</b><small>${t.branches.length} салбар · ${(t.staff || []).filter((x) => x.role === 'technician').length} механик</small></div></div>
                    <span class="biz-go">${mine ? 'Үргэлжлүүлэх →' : 'Нэвтрэх →'}</span>
                  </div>
                </a>`;
              }).join('')}
            </div>
          </div>
        </section>
      </div>`;
  }

  // ---------- байгууллагын нийтийн нүүр ----------
  function tenantHome(el, t) {
    el.innerHTML = `
      <div class="container">
        <section class="hero">
          <div>
            <h1>${esc(t.name)}</h1>
            <p>Тос солих, тоормос, дугуй, оношилгоо, өвлийн бэлтгэл зэрэг үйлчилгээг манай ${t.branches.length} салбарын аль нэгэнд онлайнаар захиалаарай. Таны машинд тохирох тоноглолтой салбар, бокс, механикийг бид автоматаар сонгоно.</p>
            <div class="row"><a class="btn primary lg" href="${pub('book')}">Үйлчилгээ захиалах</a><a class="btn lg" href="${pub('my')}">Миний захиалга</a></div>
          </div>
        </section>
        <div class="branch-grid">
          ${t.branches.map((b) => {
            const h = S.getHours(b, S.today());
            return `<div class="card"><h3>${esc(b.name)}</h3><p class="muted small">${esc(b.address)} · ${esc(b.phone)}</p>
              <p class="small">Өнөөдөр: <b>${h ? h.open + '–' + h.close : 'Амарна'}</b></p>
              <p class="small">${S.branchServiceIds(b).map((id) => esc(S.svc(t, id).name)).join(' · ')}</p></div>`;
          }).join('')}
        </div>
      </div>`;
  }

  // ---------- нэвтрэх ----------
  function loginPage(el, params) {
    const as = params.get('as') === 'worker' ? 'worker' : 'owner';
    const biz = S.tenantById(params.get('biz'));
    const keep = (biz ? '&biz=' + biz.id : '') + (params.get('next') ? '&next=' + encodeURIComponent(params.get('next')) : '');
    const tab = (k, l) => `<a class="${as === k ? 'active' : ''}" href="#/login?as=${k}${keep}">${l}</a>`;
    const tenants = biz ? [biz] : S.db.tenants;
    let form, demo;
    if (as === 'owner') {
      const accounts = tenants.flatMap((t) => (t.users || []).map((u) => ({ t, u })));
      form = `
        <p class="muted small">Засварын газрын эзэмшигч өөрийн байгууллагын удирдлагад нэвтэрнэ.</p>
        <label>Нэвтрэх нэр<input name="username" autocomplete="username" required></label>
        <label>Нууц үг<input name="password" type="password" autocomplete="current-password" required></label>`;
      demo = accounts.map(({ t, u }) => `<button type="button" class="demo-acc" data-a="${esc(u.username)}" data-b="${esc(u.password)}">${logo(t)}<span><b>${esc(t.name)}</b><small>${esc(u.username)} / ${esc(u.password)}</small></span></button>`).join('');
    } else {
      form = `
        <p class="muted small">Механик утасны дугаар, 4 оронтой PIN кодоороо нэвтэрч өөрийн ажлыг харна.</p>
        <label>Утасны дугаар<input name="phone" inputmode="tel" autocomplete="tel" placeholder="9911-2001" required></label>
        <label>PIN код<input name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••" required></label>`;
      demo = tenants.map((t) => {
        const techs = (t.staff || []).filter((x) => x.role === 'technician' && x.active !== false).slice(0, 3);
        return `<div class="muted xs upper">${esc(t.name)}</div>` + techs.map((x) => `<button type="button" class="demo-acc" data-a="${esc(x.phone)}" data-b="${esc(x.pin)}">${avatar(x.name)}<span><b>${esc(x.name)}</b><small>${esc(x.phone)} / ${esc(x.pin)} · ${esc((S.branch(t, x.branchId) || {}).name || '')}</small></span></button>`).join('');
      }).join('');
    }
    el.innerHTML = `
      <div class="container login-wrap">
        <form class="card login-card" id="loginF">
          ${biz ? `<div class="login-biz" style="--c:${esc(biz.color)}">${logo(biz)}<div><b>${esc(biz.name)}</b><small>${biz.branches.length} салбар</small></div><a class="small" href="#/">Солих</a></div>` : ''}
          <nav class="tabs login-tabs">${tab('owner', '🏢 Эзэмшигч')}${tab('worker', '🔧 Механик')}</nav>
          <h2>${as === 'owner' ? 'Байгууллагаар нэвтрэх' : 'Ажилтнаар нэвтрэх'}</h2>
          ${form}
          <div class="reason" id="loginErr" hidden></div>
          <button class="btn primary">Нэвтрэх</button>
          <a class="small center" href="#/">← Нүүр хуудас руу буцах</a>
          <a class="small center" href="#/guide?role=${as}">📖 ${as === 'worker' ? 'Механикийн' : 'Эзэмшигчийн'} заавар</a>
        </form>
        <div class="card login-card demo-accounts">
          <h4>Демо бүртгэлүүд</h4>
          <p class="muted xs">Дарж бөглөнө. Демо тул нууц үг хөтөч дээр хадгалагдана — жинхэнэ системд сервер дээр шалгана.</p>
          ${demo}
        </div>
      </div>`;
    const f = $('#loginF', el);
    const [fa, fb] = as === 'owner' ? ['username', 'password'] : ['phone', 'pin'];
    el.querySelectorAll('.demo-acc').forEach((b) => b.addEventListener('click', () => {
      f.elements[fa].value = b.dataset.a; f.elements[fb].value = b.dataset.b; f.elements[fb].focus();
    }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = $('#loginErr', el);
      if (as === 'owner') {
        const sess = S.login(f.elements.username.value, f.elements.password.value, biz && biz.id);
        if (!sess) { err.textContent = 'Нэвтрэх нэр эсвэл нууц үг буруу байна.'; err.hidden = false; return; }
        toast(sess.tenant.name + '-д тавтай морил');
        location.hash = params.get('next') || '#/admin';
      } else {
        const res = S.loginWorker(f.elements.phone.value, f.elements.pin.value, biz && biz.id);
        if (res.error) { err.textContent = res.error; err.hidden = false; return; }
        toast('Сайн байна уу, ' + res.staff.name);
        location.hash = '#/tech';
      }
    });
  }

  const pendingCount = (t) => t.bookings.filter((k) => k.status === 'booked' && !k.verified && k.date >= S.today()).length;

  function render() {
    S.sweep();
    const { parts, params } = parse();
    const area = parts[0] || 'home';
    const root = $('#root');
    const sess = S.session();
    let t = null;

    if (area === 'logout') { S.logout(); location.hash = '#/login'; return; }

    // Удирдлага, механик: зөвхөн нэвтэрсэн байгууллагын өгөгдөл
    if (area === 'admin' || area === 'tech') {
      if (!sess) { location.hash = '#/login?next=' + encodeURIComponent('#/' + parts.join('/') + (params.toString() ? '?' + params : '')); return; }
      if (area === 'admin' && sess.role === 'worker') { toast('Удирдлагын хэсэгт зөвхөн эзэмшигч нэвтэрнэ', 'error'); location.hash = '#/tech'; return; }
      t = sess.tenant;
      S.useTenant(t.id);
    } else if (area === 'guide' && sess) {
      t = sess.tenant;
      S.useTenant(t.id);
    } else if (area === 's') {
      t = S.tenantById(parts[1]);
      if (!t) { location.hash = '#/'; return; }
      S.useTenant(t.id);
    }

    document.title = (t ? t.name : PLATFORM) + ' · Авто засварын захиалга';
    document.documentElement.style.setProperty('--brand', t ? t.color : '#e8590c');

    if (area === 'admin') {
      const page = parts[1] || '';
      root.innerHTML = staffHeader(sess, 'admin') + `
        <div class="admin">
          <aside class="sidebar">${NAV.map((grp) => `${grp.title ? `<div class="side-group">${grp.title}</div>` : ''}${grp.items.map(([k, l, i]) => `<a href="#/admin${k ? '/' + k : ''}" class="${page === k ? 'active' : ''} ${grp.title ? 'sub' : ''}"><span class="ico">${i}</span>${l}${k === 'bookings' && pendingCount(t) ? `<span class="count">${pendingCount(t)}</span>` : ''}</a>`).join('')}`).join('')}</aside>
          <main id="page" class="admin-main"></main>
        </div>`;
      const el = $('#page');
      if (page === '') Admin.dashboard(el, params);
      else if (page === 'schedule') Admin.schedule(el, params);
      else if (page === 'bookings') Admin.bookings(el, params);
      else if (page === 'reports') Reports.render(el, params);
      else if (page === 'staff') Admin.staff(el, params);
      else if (page === 'branches' && parts[2]) Admin.branchDetail(el, parts[2], params);
      else if (page === 'branches') Admin.branches(el, params);
      else if (page === 'services') Admin.services(el, params);
      else if (page === 'inventory') Admin.inventory(el, params);
      else if (page === 'equipment') Admin.equipment(el, params);
      else if (page === 'settings') Admin.settings(el, params);
      else el.innerHTML = '<p>Хуудас олдсонгүй</p>';
    } else if (area === 'guide') {
      root.innerHTML = (sess ? staffHeader(sess, 'guide') : platformHeader(sess, false, false, true)) + '<main id="page"></main>';
      Guide.render($('#page'), params);
    } else if (area === 'tech') {
      root.innerHTML = staffHeader(sess, 'tech') + '<main id="page"></main>';
      Tech.render($('#page'), params, sess.role === 'worker' ? sess.staff.id : null);
    } else if (area === 's') {
      const page = parts[2] || '';
      root.innerHTML = publicHeader(t, page) + '<main id="page"></main>';
      const el = $('#page');
      if (page === 'q') Customer.renderQuick(el);
      else if (page === 'book') Customer.renderBook(el);
      else if (page === 'my') Customer.renderMy(el, params);
      else tenantHome(el, t);
    } else {
      root.innerHTML = platformHeader(sess, area === 'login', area === 'home') + '<main id="page"></main>';
      if (area === 'login') loginPage($('#page'), params);
      else platformHome($('#page'), sess);
    }
  }

  window.App = { render, pub, demoPanel, bindDemo };
  window.addEventListener('store-full', () => toast('Хөтчийн санах ой дүүрсэн тул хадгалж чадсангүй. Зарим барааны зургийг хасна уу.', 'error'));
  S.load();
  window.addEventListener('hashchange', () => { UI.closeModal(); render(); window.scrollTo(0, 0); });
  render();
  // Хуудас нээлттэй байхад минут тутамд шалгаж, хугацаа хэтэрсэн ажлыг хаана (модал нээлттэй үед дэлгэцийг шинэчлэхгүй)
  setInterval(() => { if (S.sweep() && !document.getElementById('modal')) render(); }, 60000);
})();
