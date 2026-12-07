/* Өгөгдлийн загвар, жишээ өгөгдөл, бизнес логик. localStorage-д хадгална. */
(function () {
  const KEY = 'autoservice-demo-mn-v2';
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const DAY_LABEL = { mon: 'Даваа', tue: 'Мягмар', wed: 'Лхагва', thu: 'Пүрэв', fri: 'Баасан', sat: 'Бямба', sun: 'Ням' };
  const DAY_SHORT = { mon: 'Да', tue: 'Мя', wed: 'Лх', thu: 'Пү', fri: 'Ба', sat: 'Бя', sun: 'Ня' };
  const VEHICLES = [
    { id: 'car', name: 'Суудлын тэрэг', hint: 'Седан, хэтчбек' },
    { id: 'suv', name: 'Жийп / Пикап', hint: 'Өндөр явах эд анги' },
    { id: 'van', name: 'Микро / Ачааны тэрэг', hint: 'Хүнд даацын өргөгч хэрэгтэй' },
  ];
  // Машины биеийн төрөл (QR хүсэлтэд) → боксын багтаамжийн ангилал (car/suv/van)
  const BODY_TYPES = [
    { id: 'sedan', name: 'Седан', vt: 'car' },
    { id: 'hatch', name: 'Хэтчбек', vt: 'car' },
    { id: 'suv', name: 'Жийп / SUV', vt: 'suv' },
    { id: 'pickup', name: 'Пикап', vt: 'suv' },
    { id: 'minivan', name: 'Микро / Вэн', vt: 'van' },
    { id: 'truck', name: 'Ачааны тэрэг', vt: 'van' },
  ];
  const ROLES = { technician: 'Механик', advisor: 'Үйлчилгээний зөвлөх', manager: 'Салбарын менежер' };

  // ---------- туслах функцууд ----------
  const pad = (n) => String(n).padStart(2, '0');
  const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 9);
  const toDateStr = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return toDateStr(d); };
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const toTime = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const today = () => toDateStr(new Date());
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const dayKey = (date) => DAYS[parseDate(date).getDay()];
  const round2 = (n) => Math.round(n * 100) / 100;

  function hours(spec) {
    const h = {};
    WEEK.forEach((d) => { h[d] = spec[d] ? { open: spec[d][0], close: spec[d][1] } : null; });
    return h;
  }
  const weekdays = (open, close, sat, sun) => ({
    mon: [open, close], tue: [open, close], wed: [open, close], thu: [open, close], fri: [open, close],
    sat: sat || null, sun: sun || null,
  });

  // ---------- жишээ өгөгдөл ----------
  function defaultEquipment() {
    return [
      { id: 'lift', name: 'Өргөгч (2 багана)' },
      { id: 'hdlift', name: 'Хүнд даацын өргөгч (4 багана)' },
      { id: 'align', name: 'Развал тохируулагч' },
      { id: 'tire', name: 'Дугуй задлагч, балансын машин' },
      { id: 'diag', name: 'OBD оношилгооны төхөөрөмж' },
      { id: 'ac', name: 'Кондиционер цэнэглэгч' },
      { id: 'ev', name: 'Хайбрид/EV өндөр хүчдэлийн иж бүрдэл' },
    ];
  }

  function makeBay(tenant, name, equipment, vehicleTypes, branchServiceIds) {
    const slot = { id: uid('bay'), name, equipment, vehicleTypes, serviceIds: [], active: true };
    slot.serviceIds = tenant.services
      .filter((s) => branchServiceIds.includes(s.id) && missingEquipment(s, slot).length === 0)
      .map((s) => s.id);
    return slot;
  }

  function makeStock(items, spec) {
    const st = {};
    items.forEach((it) => {
      const v = spec[it.id] || [0, 0];
      st[it.id] = { qty: v[0], reorder: v[1] };
    });
    return st;
  }

  const ALL_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const MON_FRI = ['mon', 'tue', 'wed', 'thu', 'fri'];
  const MON_SAT = MON_FRI.concat('sat');
  function person(name, role, branchId, phone, workDays, skills) {
    return { id: uid('st'), name, role, branchId, phone, workDays, skills: skills || [], active: true };
  }

  // Байгууллагын брэнд (лого нь assets/ хавтаст)
  const BRAND = { id: 'liquimoly', name: 'Liqui Moly', prefix: 'LM', color: '#004f9f', logo: 'assets/liqui-moly.png', preferredBrand: 'Liqui Moly' };

  function seedMain() {
    const t = {
      id: BRAND.id, name: BRAND.name, prefix: BRAND.prefix, currency: 'MNT', color: BRAND.color, logo: BRAND.logo, preferredBrand: BRAND.preferredBrand,
      equipment: defaultEquipment(), items: [], services: [], branches: [], staff: [], bookings: [], movements: [], seq: 1040,
    };
    t.items = [
      { id: 'oil', name: 'Моторын тос 5W-30', unit: 'л', cost: 25000 },
      { id: 'ofilter', name: 'Тосны шүүлтүүр', unit: 'ш', cost: 15000 },
      { id: 'afilter', name: 'Агаарын шүүлтүүр', unit: 'ш', cost: 25000 },
      { id: 'cfilter', name: 'Салоны шүүлтүүр', unit: 'ш', cost: 20000 },
      { id: 'pads', name: 'Тоормосны колодк (урд)', unit: 'иж', cost: 90000 },
      { id: 'bfluid', name: 'Тоормосны шингэн DOT4', unit: 'л', cost: 18000 },
      { id: 'coolant', name: 'Антифриз (-40°C)', unit: 'л', cost: 12000 },
      { id: 'wipers', name: 'Шил арчигч', unit: 'хос', cost: 30000 },
      { id: 'refrig', name: 'Хөргөгч бодис R134a', unit: 'кг', cost: 120000 },
      { id: 'valve', name: 'Дугуйн хавхлага', unit: 'ш', cost: 3000 },
      { id: 'weights', name: 'Балансын тугалга', unit: 'ш', cost: 1000 },
      { id: 'heater', name: 'Хөдөлгүүрийн халаагуур', unit: 'ш', cost: 150000 },
    ];
    t.services = [
      { id: 'svc_oil', name: 'Тос, шүүлтүүр солих', category: 'Тогтмол үйлчилгээ', duration: 45, price: 150000, requires: ['lift'], consumes: [{ itemId: 'oil', qty: 4.5 }, { itemId: 'ofilter', qty: 1 }] },
      { id: 'svc_filters', name: 'Агаар, салоны шүүлтүүр солих', category: 'Тогтмол үйлчилгээ', duration: 30, price: 80000, requires: [], consumes: [{ itemId: 'afilter', qty: 1 }, { itemId: 'cfilter', qty: 1 }] },
      { id: 'svc_wipers', name: 'Шил арчигч солих', category: 'Тогтмол үйлчилгээ', duration: 15, price: 45000, requires: [], consumes: [{ itemId: 'wipers', qty: 1 }] },
      { id: 'svc_coolant', name: 'Антифриз солих', category: 'Өвлийн бэлтгэл', duration: 45, price: 120000, requires: ['lift'], consumes: [{ itemId: 'coolant', qty: 6 }] },
      { id: 'svc_heater', name: 'Хөдөлгүүрийн халаагуур суурилуулах', category: 'Өвлийн бэлтгэл', duration: 90, price: 250000, requires: ['lift'], consumes: [{ itemId: 'heater', qty: 1 }, { itemId: 'coolant', qty: 1 }] },
      { id: 'svc_brakes', name: 'Урд тоормосны колодк солих', category: 'Тоормос', duration: 90, price: 220000, requires: ['lift'], consumes: [{ itemId: 'pads', qty: 1 }, { itemId: 'bfluid', qty: 0.5 }] },
      { id: 'svc_align', name: 'Развал тохируулах', category: 'Дугуй', duration: 60, price: 90000, requires: ['align'], consumes: [] },
      { id: 'svc_rotate', name: 'Дугуй балансжуулах', category: 'Дугуй', duration: 45, price: 60000, requires: ['tire'], consumes: [{ itemId: 'weights', qty: 8 }] },
      { id: 'svc_tirefit', name: 'Өвлийн/зуны дугуй солих (4 ш)', category: 'Дугуй', duration: 60, price: 80000, requires: ['tire'], consumes: [{ itemId: 'valve', qty: 4 }, { itemId: 'weights', qty: 12 }] },
      { id: 'svc_diag', name: 'Хөдөлгүүрийн оношилгоо', category: 'Оношилгоо', duration: 30, price: 50000, requires: ['diag'], consumes: [] },
      { id: 'svc_hybrid', name: 'Хайбрид батарей шалгах', category: 'Оношилгоо', duration: 45, price: 100000, requires: ['ev', 'diag'], consumes: [] },
      { id: 'svc_ac', name: 'Кондиционер цэнэглэх', category: 'Агааржуулалт', duration: 60, price: 150000, requires: ['ac'], consumes: [{ itemId: 'refrig', qty: 0.6 }] },
    ];

    const all = t.services.map((s) => s.id);
    const center = {
      id: 'br_center', name: 'Төв салбар', address: 'СБД, 1-р хороо, Энхтайвны өргөн чөлөө 12', phone: '7011-1200',
      hours: hours(weekdays('09:00', '19:00', ['10:00', '17:00'])), closures: [], serviceIds: all.slice(), slots: [],
    };
    center.slots = [
      makeBay(t, 'Бокс 1', ['lift'], ['car'], all),
      makeBay(t, 'Бокс 2', ['lift', 'tire'], ['car', 'suv'], all),
      makeBay(t, 'Бокс 3', ['hdlift', 'lift', 'align', 'tire'], ['car', 'suv', 'van'], all),
      makeBay(t, 'Бокс 4 (шуурхай)', [], ['car', 'suv', 'van'], all),
      makeBay(t, 'Бокс 5 (оношилгоо)', ['diag', 'ac', 'ev'], ['car', 'suv'], all),
    ];
    center.stock = makeStock(t.items, {
      oil: [120, 40], ofilter: [36, 10], afilter: [14, 5], cfilter: [12, 5], pads: [8, 3], bfluid: [10, 3],
      coolant: [60, 15], wipers: [15, 5], refrig: [6, 2], valve: [80, 20], weights: [400, 100], heater: [6, 2],
    });

    const bzdServices = ['svc_oil', 'svc_filters', 'svc_wipers', 'svc_coolant', 'svc_heater', 'svc_brakes', 'svc_diag', 'svc_rotate', 'svc_tirefit'];
    const bzd = {
      id: 'br_bzd', name: 'Баянзүрх салбар', address: 'БЗД, 26-р хороо, Их Монгол Улсын гудамж 88', phone: '7011-8800',
      hours: hours(weekdays('09:00', '18:00', ['09:00', '18:00'])), closures: [], serviceIds: bzdServices, slots: [],
    };
    bzd.slots = [
      makeBay(t, 'Бокс 1', ['lift'], ['car', 'suv'], bzdServices),
      makeBay(t, 'Бокс 2', ['lift'], ['car', 'suv'], bzdServices),
      makeBay(t, 'Бокс 3', ['tire', 'diag'], ['car', 'suv', 'van'], bzdServices),
      makeBay(t, 'Бокс 4', [], ['car', 'suv', 'van'], bzdServices),
    ];
    bzd.stock = makeStock(t.items, {
      oil: [60, 30], ofilter: [9, 10], afilter: [6, 4], cfilter: [5, 4], pads: [1, 3], bfluid: [4, 2],
      coolant: [30, 12], wipers: [7, 4], valve: [40, 16], weights: [180, 80], heater: [2, 2],
    });

    const yarmagServices = ['svc_oil', 'svc_filters', 'svc_wipers', 'svc_diag'];
    const yarmag = {
      id: 'br_yarmag', name: 'Яармаг салбар', address: 'ХУД, 11-р хороо, Чингисийн өргөн чөлөө 2', phone: '7011-2020',
      hours: hours({ mon: ['08:00', '21:00'], tue: ['08:00', '21:00'], wed: ['08:00', '21:00'], thu: ['08:00', '21:00'], fri: ['08:00', '21:00'], sat: ['08:00', '21:00'], sun: ['10:00', '18:00'] }),
      closures: [], serviceIds: yarmagServices, slots: [],
    };
    yarmag.slots = [
      makeBay(t, 'Шугам 1', ['lift'], ['car', 'suv'], yarmagServices),
      makeBay(t, 'Шугам 2', ['diag'], ['car', 'suv', 'van'], yarmagServices),
      makeBay(t, 'Шугам 3', [], ['car', 'suv', 'van'], yarmagServices),
    ];
    yarmag.stock = makeStock(t.items, {
      oil: [45, 20], ofilter: [12, 6], afilter: [8, 4], cfilter: [8, 4], wipers: [10, 4],
    });

    t.branches = [center, bzd, yarmag];
    bzd.closures.push({ date: addDays(today(), 9), note: 'Ажилтны сургалт' });

    t.staff = [
      person('Д.Ганбат', 'technician', 'br_center', '9911-2001', MON_SAT, all.slice()),
      person('Б.Тэмүүлэн', 'technician', 'br_center', '9911-2002', MON_FRI, ['svc_oil', 'svc_filters', 'svc_wipers', 'svc_coolant', 'svc_heater', 'svc_brakes']),
      person('Э.Мөнхбат', 'technician', 'br_center', '9911-2003', ['tue', 'wed', 'thu', 'fri', 'sat'], ['svc_align', 'svc_rotate', 'svc_tirefit', 'svc_oil', 'svc_wipers']),
      person('О.Сарангэрэл', 'technician', 'br_center', '9911-2004', MON_FRI, ['svc_diag', 'svc_ac', 'svc_hybrid', 'svc_filters', 'svc_wipers']),
      person('Н.Оюунаа', 'manager', 'br_center', '9911-2000', MON_FRI, []),
      person('Г.Батбаяр', 'technician', 'br_bzd', '9922-3001', MON_SAT, ['svc_oil', 'svc_filters', 'svc_wipers', 'svc_coolant', 'svc_heater', 'svc_brakes']),
      person('С.Энхжаргал', 'technician', 'br_bzd', '9922-3002', MON_SAT, ['svc_diag', 'svc_rotate', 'svc_tirefit', 'svc_oil', 'svc_wipers', 'svc_filters']),
      person('Т.Ариунаа', 'advisor', 'br_bzd', '9922-3000', MON_SAT, []),
      person('Ж.Тэргэл', 'technician', 'br_yarmag', '9933-4001', ALL_DAYS, ['svc_oil', 'svc_filters', 'svc_wipers', 'svc_diag']),
      person('Л.Хонгор', 'technician', 'br_yarmag', '9933-4002', MON_FRI, ['svc_oil', 'svc_filters', 'svc_wipers']),
    ];
    return t;
  }

  const NAMES = ['Б.Энхбаяр', 'Д.Сарангэрэл', 'Г.Ганбаатар', 'О.Нарантуяа', 'Ц.Тэмүүжин', 'С.Мөнхзул', 'Л.Болдбаатар', 'Э.Ариунзаяа', 'Ж.Түвшинбаяр', 'Н.Дөлгөөн', 'П.Хулан', 'А.Билгүүн'];
  const CARS = ['Toyota Prius 30', 'Toyota Land Cruiser 200', 'Lexus LX570', 'Hyundai Porter', 'Toyota Harrier', 'Nissan X-Trail', 'Hyundai Sonata', 'Toyota Alphard'];
  const PLATE_LETTERS = ['УБА', 'УБВ', 'УНК', 'УАМ', 'УБЕ', 'УКЕ', 'УЕР'];

  function seedBookings(t, opts) {
    opts = opts || {};
    let n = opts.offset || 0;
    const made = [];
    const plan = [
      // өдөр, салбар, цаг, үйлчилгээ, төрөл, механикгүй үлдээх эсэх
      [-3, 0, '09:00', ['svc_oil'], 'car'], [-3, 0, '10:00', ['svc_brakes'], 'suv'], [-3, 1, '11:00', ['svc_oil', 'svc_filters'], 'car'],
      [-2, 0, '13:00', ['svc_ac'], 'car'], [-2, 2, '08:00', ['svc_oil'], 'suv'], [-2, 1, '09:30', ['svc_tirefit'], 'van'],
      [-1, 0, '10:00', ['svc_align'], 'suv'], [-1, 1, '14:00', ['svc_heater'], 'car'], [-1, 2, '16:00', ['svc_wipers', 'svc_filters'], 'car'],
      [0, 0, '09:00', ['svc_oil'], 'car'], [0, 0, '10:00', ['svc_brakes'], 'suv'], [0, 0, '11:00', ['svc_diag'], 'car'],
      [0, 0, '13:30', ['svc_hybrid'], 'car'], [0, 0, '14:00', ['svc_align', 'svc_rotate'], 'van'], [0, 1, '10:00', ['svc_oil'], 'suv'],
      [0, 1, '15:00', ['svc_coolant'], 'car', true], [0, 2, '12:00', ['svc_oil'], 'car'], [0, 2, '17:30', ['svc_diag'], 'van', true],
      [0, 0, '16:00', ['svc_heater'], 'suv', true],
      [1, 0, '09:00', ['svc_oil', 'svc_wipers'], 'car'], [1, 0, '11:00', ['svc_tirefit'], 'suv'], [1, 1, '09:30', ['svc_oil'], 'car'],
      [1, 2, '10:00', ['svc_filters'], 'suv', true], [2, 0, '10:00', ['svc_ac'], 'suv'], [2, 1, '13:00', ['svc_brakes'], 'car'],
    ];
    const now = nowMin();
    plan.forEach(([off, bi, time, svcs, vt, noTech]) => {
      n++;
      const b = t.branches[bi];
      if (!b) return;
      if (!svcs.every((id) => svc(t, id))) svcs = ['svc_oil'];
      const date = addDays(today(), off);
      const h = getHours(b, date);
      if (!h) return;
      const dur = totalDuration(t, svcs);
      const start = toMin(time);
      if (start < toMin(h.open) || start + dur > toMin(h.close)) return;
      const free = freeSlots(t, b, date, start, start + dur, svcs, vt);
      if (!free.length) return;
      const bk = createBooking(t, {
        branchId: b.id, slotId: free[0].id, serviceIds: svcs, date, start: time, vehicleType: vt,
        customer: { name: NAMES[(n * 5) % NAMES.length], phone: '99' + pad(n) + '-' + pad((n * 37) % 100) + pad((n * 7) % 100), email: '' },
        vehicle: { plate: String(1000 + ((n * 739) % 9000)) + ' ' + PLATE_LETTERS[n % PLATE_LETTERS.length], model: CARS[(n * 3) % CARS.length] },
        source: n % 3 ? 'онлайн' : 'утсаар', technicianId: noTech && off >= 0 ? null : undefined,
      }, { skipStockCheck: true });
      made.push(bk);
      if (off < 0 || (off === 0 && start + dur < now - 30)) {
        bk.verified = true;
        completeBooking(t, bk.id, consumption(t, svcs));
      } else if (off === 0 && start <= now && start + dur > now && bk.technicianId) {
        bk.status = 'in_progress'; bk.verified = true;
      }
    });
    if (opts.restock !== false) t.branches.forEach((b) => {
      b.stock && Object.keys(b.stock).slice(0, 2).forEach((itemId) => {
        t.movements.unshift({ id: uid('mv'), at: new Date(parseDate(addDays(today(), -5)).getTime() + 10 * 3600e3).toISOString(), branchId: b.id, itemId, delta: 10, type: 'receive', ref: 'PO-' + (2200 + t.movements.length), note: 'Нийлүүлэгчээс орлого' });
      });
    });
    return made;
  }

  // ---------- туршилтын (демо) өгөгдөл ----------
  /** Хэрэглэгчийн тохиргоо хэвээр, өнөөдрөөс эхлэн (өмнөх 3 өдөр + ирэх өдрүүд) жишээ захиалга, QR хүсэлт нэмнэ. */
  function addDemoActivity(t) {
    const made = seedBookings(t, { restock: false, offset: t.bookings.length });
    const phones = ['8800-12' + pad(Math.floor(Math.random() * 90) + 10), '9500-34' + pad(Math.floor(Math.random() * 90) + 10)];
    const reqs = [
      createRequest(t, { phone: phones[0], bodyType: 'suv', serviceIds: [] }),
      createRequest(t, { phone: phones[1], bodyType: 'sedan', serviceIds: t.services.slice(0, 1).map((x) => x.id) }),
    ];
    // ирэх онлайн захиалгууд баталгаажуулалт хүлээх төлөвтэй
    made.forEach((k) => { if (k.status === 'booked' && k.date >= today() && SELF_SERVE.includes(k.source)) k.verified = false; });
    return { bookings: made.length, requests: reqs.length };
  }
  /** Тохиргоо (салбар, бокс, үйлчилгээ, ажилтан, нөөц) хэвээр, бүх захиалга, хүсэлт, хөдөлгөөнийг цэвэрлэнэ. */
  function clearActivity(t) {
    const n = t.bookings.length + (t.requests || []).length;
    t.bookings = []; t.requests = []; t.movements = [];
    return n;
  }
  /** Өнөөдрөөс хойш захиалга байхгүй бол true (демо өгөгдөл хуучирсан эсэх) */
  const needsDemo = (t) => !t.bookings.some((k) => k.date >= today() && k.status !== 'cancelled');

  function seed() {
    const a = seedMain();
    seedBookings(a);
    return { version: 2, currentTenantId: a.id, tenants: [a], seededOn: today() };
  }

  // ---------- хадгалалт ----------
  let db;
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || db.version !== 2) { db = seed(); save(); }
    migrateBrand();
    ensureCatalog();
    ensureAccounts();
    sweep();
  }

  // ---------- барааны ангилал ----------
  // Бараа бүр: { id, name, category, brand, size, unit, cost }. Ангилал → брэнд → бараа гэж бүлэглэнэ.
  const CATEGORY_OF = {
    oil: 'Моторын тос', ofilter: 'Шүүлтүүр', afilter: 'Шүүлтүүр', cfilter: 'Шүүлтүүр', pads: 'Тоормос', bfluid: 'Тоормос',
    coolant: 'Шингэн', refrig: 'Шингэн', wipers: 'Бусад', valve: 'Дугуй', weights: 'Дугуй', heater: 'Өвлийн бэлтгэл',
  };
  // Жишээ брэндийн тоснууд — [бараа, салбар бүрийн үлдэгдэл [төв, баянзүрх, яармаг], захиалах түвшин]
  const SAMPLE_OILS = [
    [{ id: 'oil_pz_4l', name: 'Pennzoil Platinum 5W-30', brand: 'Pennzoil', size: '4л', unit: 'ш', cost: 95000 }, [12, 4, 3], 3],
    [{ id: 'oil_m1_450', name: 'Mobil 1 0W-40', brand: 'Mobil 1', size: '450мл', unit: 'ш', cost: 22000 }, [24, 10, 6], 6],
    [{ id: 'oil_m1_4l', name: 'Mobil 1 0W-40', brand: 'Mobil 1', size: '4л', unit: 'ш', cost: 165000 }, [8, 2, 2], 2],
    [{ id: 'oil_lm_tt_1l', name: 'Liqui Moly Top Tec 4200 5W-30', brand: 'Liqui Moly', size: '1л', unit: 'ш', cost: 48000 }, [30, 12, 10], 8],
    [{ id: 'oil_lm_tt_5l', name: 'Liqui Moly Top Tec 4200 5W-30', brand: 'Liqui Moly', size: '5л', unit: 'ш', cost: 210000 }, [10, 4, 3], 3],
    [{ id: 'oil_lm_st_4l', name: 'Liqui Moly Special Tec AA 0W-20', brand: 'Liqui Moly', size: '4л', unit: 'ш', cost: 175000 }, [6, 2, 0], 2],
  ];
  // Дэд ангилал = хооронд нь орлуулж болох бараа (ж: бүх моторын тос, бүх антифриз). Ажил дуусгахад үүгээр санал болгоно.
  const SUBCAT_OF = {
    oil: 'Моторын тос', ofilter: 'Тосны шүүлтүүр', afilter: 'Агаарын шүүлтүүр', cfilter: 'Салоны шүүлтүүр',
    pads: 'Тоормосны колодк', bfluid: 'Тоормосны шингэн', coolant: 'Антифриз', refrig: 'Хөргөгч бодис',
    wipers: 'Шил арчигч', valve: 'Дугуйн хавхлага', weights: 'Балансын тугалга', heater: 'Хөдөлгүүрийн халаагуур',
  };
  const SAMPLE_COOLANTS = [
    [{ id: 'cool_lm_5l', name: 'Liqui Moly Coolant Ready Mix RAF 12+', brand: 'Liqui Moly', size: '5л', unit: 'ш', cost: 68000 }, [8, 4, 0], 2],
    [{ id: 'cool_pr_4l', name: 'Prestone Antifreeze -40°C', brand: 'Prestone', size: '4л', unit: 'ш', cost: 52000 }, [6, 3, 0], 2],
  ];
  const groupOf = (it) => (it && (it.subcategory || it.category)) || 'Бусад';
  // v3: Liqui Moly тосны зураг (assets/products дахь зурмал зураг — хүссэн үедээ жинхэнэ зургаар солино)
  const PRODUCT_IMAGES = {
    oil_lm_tt_1l: 'assets/products/lm-top-tec-4200-5w30-1l.svg',
    oil_lm_tt_5l: 'assets/products/lm-top-tec-4200-5w30-5l.svg',
    oil_lm_st_4l: 'assets/products/lm-special-tec-aa-0w20-4l.svg',
    // v4: бусад бүх бараа (зурмал зураг; бусад брэндэд зөвхөн нэр, лого ашиглаагүй)
    oil: 'assets/products/bulk-oil-5w30.svg',
    ofilter: 'assets/products/oil-filter.svg',
    afilter: 'assets/products/air-filter.svg',
    cfilter: 'assets/products/cabin-filter.svg',
    pads: 'assets/products/brake-pads.svg',
    bfluid: 'assets/products/brake-fluid-dot4.svg',
    coolant: 'assets/products/bulk-coolant.svg',
    wipers: 'assets/products/wiper-blades.svg',
    refrig: 'assets/products/refrigerant-r134a.svg',
    valve: 'assets/products/tire-valve.svg',
    weights: 'assets/products/balance-weights.svg',
    heater: 'assets/products/engine-heater.svg',
    oil_pz_4l: 'assets/products/pennzoil-platinum-5w30-4l.svg',
    oil_m1_450: 'assets/products/mobil1-0w40-450ml.svg',
    oil_m1_4l: 'assets/products/mobil1-0w40-4l.svg',
    cool_lm_5l: 'assets/products/lm-coolant-raf12-5l.svg',
    cool_pr_4l: 'assets/products/prestone-antifreeze-4l.svg',
  };
  /** Зураггүй бараанд зурмал зураг өгнө (хэрэглэгчийн оруулсан зургийг дарахгүй) */
  function upgradeCatalog3(t) {
    t.items.forEach((it) => { if (!it.image && PRODUCT_IMAGES[it.id]) it.image = PRODUCT_IMAGES[it.id]; });
  }
  /** v5: Liqui Moly байгууллагад өөрийн брэндийг санал болгох брэнд болгоно */
  function upgradeCatalog5(t) {
    if (t.preferredBrand === undefined && t.id === BRAND.id) t.preferredBrand = BRAND.preferredBrand;
  }
  function ensureCatalog() {
    let changed = false;
    db.tenants.forEach((t) => {
      if (t.catalogV >= 5) return;
      if (t.catalogV === 4) { upgradeCatalog5(t); t.catalogV = 5; changed = true; return; }
      if (t.catalogV === 2 || t.catalogV === 3) { upgradeCatalog3(t); upgradeCatalog5(t); t.catalogV = 5; changed = true; return; }
      if (t.catalogV === 1) { upgradeCatalog2(t); upgradeCatalog3(t); upgradeCatalog5(t); t.catalogV = 5; changed = true; return; }
      t.items.forEach((it) => {
        if (!it.category) it.category = CATEGORY_OF[it.id] || 'Бусад';
        if (it.brand === undefined) it.brand = it.id === 'oil' ? 'Задгай' : '';
        if (it.size === undefined) it.size = '';
      });
      if (t.id === BRAND.id) {
        SAMPLE_OILS.forEach(([item, qty, reorder]) => {
          if (t.items.some((x) => x.id === item.id)) return;
          t.items.push(Object.assign({ category: 'Моторын тос' }, item));
          t.branches.forEach((b, i) => { const st = ensureStock(b, item.id); st.qty = qty[i] || 0; st.reorder = qty[i] ? reorder : 0; });
        });
      }
      upgradeCatalog2(t);
      upgradeCatalog3(t);
      upgradeCatalog5(t);
      t.catalogV = 5; changed = true;
    });
    if (changed) save();
  }
  /** v2: дэд ангилал нэмэх, жишээ антифризүүд */
  function upgradeCatalog2(t) {
    t.items.forEach((it) => {
      if (it.subcategory) return;
      it.subcategory = SUBCAT_OF[it.id] || (it.category === 'Моторын тос' ? 'Моторын тос' : (it.category || 'Бусад'));
    });
    if (t.id === BRAND.id) {
      SAMPLE_COOLANTS.forEach(([item, qty, reorder]) => {
        if (t.items.some((x) => x.id === item.id)) return;
        t.items.push(Object.assign({ category: 'Шингэн', subcategory: 'Антифриз' }, item));
        t.branches.forEach((b, i) => { const st = ensureStock(b, item.id); st.qty = qty[i] || 0; st.reorder = qty[i] ? reorder : 0; });
      });
      const bulk = t.items.find((x) => x.id === 'coolant');
      if (bulk && !bulk.brand) bulk.brand = 'Задгай';
    }
  }
  /** Савлагааг эрэмбэлэхэд: "450мл" → 450, "4л" → 4000, "1кг" → 1000 */
  function sizeValue(sz) {
    const m = /([\d.,]+)\s*(мл|ml|л|l|г|g|кг|kg)?/i.exec(String(sz || ''));
    if (!m) return 0;
    const n = parseFloat(m[1].replace(',', '.')) || 0;
    return /^(л|l|кг|kg)$/i.test(m[2] || '') ? n * 1000 : n;
  }
  /** Барааны хэмжээг суурь нэгжээр (мл / г): 4.5 л → 4500, Mobil 1 · 4л 2 ш → 8000. Хөрвүүлэх боломжгүй бол null */
  function baseAmount(it, qty) {
    const u = String(it.unit || '').toLowerCase();
    if (u === 'л' || u === 'l' || u === 'кг' || u === 'kg') return qty * 1000;
    if (u === 'мл' || u === 'ml' || u === 'г' || u === 'g') return qty;
    const sz = sizeValue(it.size);
    return sz ? qty * sz : null;
  }
  /**
   * Ажил дуусгахад сэлбэгийн нэг мөрөнд ижил ангиллын аль барааг хэр хэмжээгээр ашиглахыг санал болгоно.
   * Эрэмбэ: нөөц хүрэлцэх → илүүдэл бага (савласан бараанд) → үйлчилгээний үндсэн бараа → хямд.
   */
  function partOptions(t, b, itemId, qty) {
    const base = item(t, itemId);
    const cat = groupOf(base);
    const need = base ? baseAmount(base, qty) : null;
    const options = t.items.filter((x) => groupOf(x) === cat).map((x) => {
      const onHand = (b.stock && b.stock[x.id] ? b.stock[x.id].qty : 0);
      const per = baseAmount(x, 1);
      let use = qty, waste = 0;
      if (x.id !== itemId) {
        if (need != null && per) { use = Math.ceil(round2(need / per) - 1e-9); if (String(x.unit).match(/^(л|l|кг|kg|мл|ml|г|g)$/i)) use = round2(need / per); waste = round2(use * per - need); }
        else if (need != null || per) use = qty; // хөрвүүлэх боломжгүй бол ижил тоо
      }
      const enough = onHand >= use;
      const cost = use * (x.cost || 0);
      return { item: x, qty: use, onHand, enough, waste, cost, isDefault: x.id === itemId };
    });
    // Эрэмбэ: нөөц хүрэлцэх → байгууллагын санал болгох брэнд (ж: Liqui Moly) → илүүдэл бага → үндсэн бараа → хямд
    const pref = String(t.preferredBrand || '').trim().toLowerCase();
    options.forEach((o) => { o.preferred = !!pref && String(o.item.brand || '').trim().toLowerCase() === pref; });
    const rank = (o) => [o.enough ? 0 : 1, o.preferred ? 0 : 1, o.waste, o.isDefault ? 0 : 1, o.cost];
    const sorted = options.slice().sort((a, c) => { const x = rank(a), y = rank(c); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
    const best = sorted.find((o) => o.enough);
    return { category: cat, needLabel: base ? `${round2(qty)} ${base.unit}` : '', options: sorted, suggested: best ? best.item.id : null };
  }
  /** "Mobil 1 0W-40 · 4л" гэх мэт бүтэн нэр */
  const itemLabel = (it) => (it ? it.name + (it.size ? ' · ' + it.size : '') : '?');
  /** Ангиллаар бүлэглэсэн бараа: [{ category, items: [...] }] — ангилал, брэнд, нэрээр эрэмбэлнэ */
  function itemGroups(t) {
    const map = {};
    t.items.forEach((it) => { (map[it.category || 'Бусад'] = map[it.category || 'Бусад'] || []).push(it); });
    return Object.keys(map).sort((a, b) => a.localeCompare(b, 'mn')).map((category) => ({
      category,
      items: map[category].sort((a, b) => groupOf(a).localeCompare(groupOf(b)) || (a.brand || '').localeCompare(b.brand || '') || a.name.localeCompare(b.name) || sizeValue(a.size) - sizeValue(b.size)),
    }));
  }

  /** Хуучин хадгалсан өгөгдөл: "Хурд Авто Засвар"-ыг Liqui Moly болгож, "Шуурхай Тос"-ыг хасна. Захиалга, нөөц хэвээр. */
  function migrateBrand() {
    const old = db.tenants.find((t) => t.id === 'khurd');
    const removed = db.tenants.some((t) => t.id === 'shuurkhai');
    if (!old && !removed) return;
    if (old) {
      Object.assign(old, { id: BRAND.id, name: BRAND.name, prefix: BRAND.prefix, color: BRAND.color, logo: BRAND.logo });
      (old.users || []).forEach((u) => { if (u.username === 'khurd') u.username = BRAND.id; });
    }
    db.tenants = db.tenants.filter((t) => t.id !== 'shuurkhai');
    db.currentTenantId = db.tenants[0].id;
    try {
      const sess = JSON.parse(localStorage.getItem(SESSION_KEY));
      if (sess && sess.tenantId === 'khurd') { sess.tenantId = BRAND.id; if (sess.username === 'khurd') sess.username = BRAND.id; localStorage.setItem(SESSION_KEY, JSON.stringify(sess)); }
      else if (sess && sess.tenantId === 'shuurkhai') localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* хоосон */ }
    save();
  }

  // ---------- нэвтрэлт (демо) ----------
  // Анхаар: энэ бол зөвхөн хөтөч дээр ажилладаг демо. Жинхэнэ системд нууц үгийг сервер дээр hash хийж шалгана.
  const SESSION_KEY = 'autoservice-demo-session';
  const DEMO_ACCOUNTS = {
    liquimoly: [{ username: 'liquimoly', password: 'demo123', name: 'Н.Оюунаа', role: 'owner' }],
  };
  const DEMO_PIN = '1234';
  const SELF_SERVE = ['онлайн', 'QR']; // үйлчлүүлэгч өөрөө хийсэн → ажилтан баталгаажуулна
  function ensureAccounts() {
    let changed = false;
    db.tenants.forEach((t) => {
      if (!t.users) { t.users = (DEMO_ACCOUNTS[t.id] || []).map((u) => Object.assign({}, u)); changed = true; }
      (t.staff || []).forEach((st) => { if (!st.pin) { st.pin = DEMO_PIN; changed = true; } });
      // Хуучин өгөгдөл: ирэх онлайн/QR захиалгыг "баталгаажаагүй", бусдыг баталгаажсан гэж тэмдэглэнэ
      t.bookings.forEach((k) => {
        if (k.verified === undefined) { k.verified = !(k.status === 'booked' && k.date >= today() && SELF_SERVE.includes(k.source)); changed = true; }
      });
    });
    if (changed) save();
  }
  const digits = (p) => String(p || '').replace(/\D/g, '');
  /** Нэвтэрсэн хэрэглэгч: { role: 'owner', tenant, user } эсвэл { role: 'worker', tenant, staff, user } */
  function session() {
    try {
      const sess = JSON.parse(localStorage.getItem(SESSION_KEY));
      const t = sess && db.tenants.find((x) => x.id === sess.tenantId);
      if (!t) return null;
      if (sess.role === 'worker') {
        const st = (t.staff || []).find((x) => x.id === sess.staffId && x.active !== false && x.role === 'technician');
        return st ? { role: 'worker', tenant: t, staff: st, user: { name: st.name } } : null;
      }
      const u = (t.users || []).find((x) => x.username === sess.username);
      return u ? { role: 'owner', tenant: t, user: u } : null;
    } catch (e) { return null; }
  }
  function login(username, password, bizId) {
    const name = String(username || '').trim().toLowerCase();
    for (const t of db.tenants.filter((x) => !bizId || x.id === bizId)) {
      const u = (t.users || []).find((x) => x.username.toLowerCase() === name && x.password === password);
      if (u) { localStorage.setItem(SESSION_KEY, JSON.stringify({ role: 'owner', tenantId: t.id, username: u.username })); return session(); }
    }
    return null;
  }
  /** Механик утасны дугаар + PIN-ээр нэвтэрнэ. Амжилтгүй бол { error } буцаана. */
  function loginWorker(phone, pin, bizId) {
    const ph = digits(phone);
    if (!ph) return { error: 'Утасны дугаараа оруулна уу.' };
    for (const t of db.tenants.filter((x) => !bizId || x.id === bizId)) {
      const st = (t.staff || []).find((x) => digits(x.phone) === ph);
      if (!st) continue;
      if (st.pin !== String(pin || '').trim()) return { error: 'PIN код буруу байна.' };
      if (st.active === false) return { error: 'Таны бүртгэл идэвхгүй байна. Менежерт хандана уу.' };
      if (st.role !== 'technician') return { error: 'Ажилтны самбар одоогоор зөвхөн механикт зориулагдсан. Менежер эзэмшигчийн бүртгэлээр нэвтэрнэ.' };
      localStorage.setItem(SESSION_KEY, JSON.stringify({ role: 'worker', tenantId: t.id, staffId: st.id }));
      return session();
    }
    return { error: bizId ? 'Энэ байгууллагад ийм утасны дугаартай ажилтан алга.' : 'Энэ утасны дугаартай ажилтан олдсонгүй.' };
  }
  function logout() { localStorage.removeItem(SESSION_KEY); }
  /** Тухайн хуудсанд аль байгууллагын өгөгдлийг ашиглахыг заана (хадгалахгүй). */
  function useTenant(id) { if (db.tenants.some((t) => t.id === id)) db.currentTenantId = id; }
  const tenantById = (id) => db.tenants.find((t) => t.id === id);
  /** Дуусах цагаасаа OVERRUN минутаас илүү хэтэрсэн "хийгдэж байна" ажлуудыг автоматаар дуусгана.
   *  Ингэснээр өргөгч мөнхөд өргөгдсөн хэвээр үлдэхгүй. Өөрчлөлт гарсан бол true буцаана. */
  const OVERRUN = 30;
  function sweep() {
    const td = today(), now = nowMin();
    let changed = false;
    db.tenants.forEach((t) => t.bookings.forEach((k) => {
      if (k.status !== 'in_progress') return;
      if (k.date < td || (k.date === td && toMin(k.end) + OVERRUN <= now)) {
        completeBooking(t, k.id, consumption(t, k.serviceIds), true);
        changed = true;
      }
    }));
    if (changed) save();
    return changed;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { window.dispatchEvent(new CustomEvent('store-full')); } // зураг ихдэж хөтчийн санах ой дүүрвэл
  }
  function reset() { db = seed(); ensureAccounts(); save(); }
  const tenant = () => db.tenants.find((t) => t.id === db.currentTenantId) || db.tenants[0];

  // ---------- хайлт ----------
  const svc = (t, id) => t.services.find((s) => s.id === id);
  const item = (t, id) => t.items.find((i) => i.id === id);
  const branch = (t, id) => t.branches.find((b) => b.id === id);
  const equip = (t, id) => t.equipment.find((e) => e.id === id);
  const slotOf = (b, id) => b && b.slots.find((s) => s.id === id);
  const staffOf = (t, id) => (t.staff || []).find((s) => s.id === id);

  // ---------- чадамж ----------
  function missingEquipment(service, slot) {
    return (service.requires || []).filter((e) => !slot.equipment.includes(e));
  }
  function slotCan(slot, serviceIds, vehicleType) {
    return slot.active !== false
      && serviceIds.every((id) => slot.serviceIds.includes(id))
      && (!vehicleType || slot.vehicleTypes.includes(vehicleType));
  }
  function bayNamesFor(b, serviceId) {
    return b.slots.filter((s) => s.active !== false && s.serviceIds.includes(serviceId)).map((s) => s.name);
  }
  function branchServiceIds(b) {
    return b.serviceIds.filter((id) => b.slots.some((s) => s.active !== false && s.serviceIds.includes(id)));
  }
  function branchFit(t, b, serviceIds, vehicleType) {
    const reasons = [];
    const notOffered = serviceIds.filter((id) => !branchServiceIds(b).includes(id));
    if (notOffered.length) reasons.push('Энэ салбарт хийгддэггүй: ' + notOffered.map((id) => svc(t, id).name).join(', '));
    if (!notOffered.length) {
      const anyBay = b.slots.some((s) => slotCan(s, serviceIds, null));
      const vtBay = b.slots.some((s) => slotCan(s, serviceIds, vehicleType));
      if (!anyBay) reasons.push('Сонгосон бүх үйлчилгээг нэг дор хийх тоноглолтой бокс алга');
      else if (!vtBay) reasons.push('"' + (VEHICLES.find((v) => v.id === vehicleType) || {}).name + '" багтах бокс алга');
    }
    return { ok: reasons.length === 0, reasons };
  }

  // ---------- цагийн хуваарь ----------
  function getHours(b, date) {
    if ((b.closures || []).some((c) => c.date === date)) return null;
    return b.hours[dayKey(date)] || null;
  }
  function closureNote(b, date) {
    const c = (b.closures || []).find((x) => x.date === date);
    return c ? c.note || 'Амарна' : null;
  }
  // Үйлчилгээ сонгоогүй бол (QR хүсэлт) 30 минутын үзлэгийн цаг гэж үзнэ
  const totalDuration = (t, ids) => (ids.length ? ids.reduce((a, id) => a + (svc(t, id) ? svc(t, id).duration : 0), 0) : 30);
  const totalPrice = (t, ids) => ids.reduce((a, id) => a + (svc(t, id) ? svc(t, id).price : 0), 0);

  const overlapsRange = (k, date, start, end) => k.date === date && k.status !== 'cancelled' && toMin(k.start) < end && toMin(k.end) > start;
  function overlaps(t, slotId, date, start, end, ignoreId) {
    return t.bookings.some((k) => k.slotId === slotId && k.id !== ignoreId && overlapsRange(k, date, start, end));
  }
  function freeSlots(t, b, date, start, end, serviceIds, vehicleType, ignoreId) {
    return b.slots.filter((s) => slotCan(s, serviceIds, vehicleType) && !overlaps(t, s.id, date, start, end, ignoreId));
  }
  function availability(t, b, date, serviceIds, vehicleType, step) {
    step = step || 30;
    const h = getHours(b, date);
    if (!h) return { closed: true, note: closureNote(b, date), times: [] };
    const dur = totalDuration(t, serviceIds);
    const earliest = date === today() ? Math.ceil((nowMin() + 30) / step) * step : -1;
    const times = [];
    for (let m = toMin(h.open); m + dur <= toMin(h.close); m += step) {
      if (m < earliest) continue;
      times.push({ time: toTime(m), free: freeSlots(t, b, date, m, m + dur, serviceIds, vehicleType) });
    }
    return { closed: false, open: h.open, close: h.close, times };
  }

  // ---------- ажилтан, механик ----------
  const worksOn = (s, date) => s.workDays.includes(dayKey(date));
  /** Тухайн салбарт тухайн өдөр ажиллах, бүх үйлчилгээг хийж чадах механикууд. */
  function qualifiedTechs(t, branchId, serviceIds, date) {
    return (t.staff || []).filter((s) => s.active !== false && s.role === 'technician' && s.branchId === branchId
      && (!date || worksOn(s, date)) && serviceIds.every((id) => s.skills.includes(id)));
  }
  function techBusy(t, staffId, date, start, end, ignoreId) {
    return t.bookings.some((k) => k.technicianId === staffId && k.id !== ignoreId && overlapsRange(k, date, start, end));
  }
  function freeTechs(t, branchId, date, start, end, serviceIds, ignoreId) {
    const load = (s) => t.bookings.filter((k) => k.technicianId === s.id && k.date === date && k.status !== 'cancelled').length;
    return qualifiedTechs(t, branchId, serviceIds, date)
      .filter((s) => !techBusy(t, s.id, date, start, end, ignoreId))
      .sort((a, b) => load(a) - load(b));
  }
  function techJobs(t, staffId, date) {
    return t.bookings.filter((k) => k.technicianId === staffId && k.date === date && k.status !== 'cancelled')
      .sort((a, b) => a.start.localeCompare(b.start));
  }
  function assignTech(t, bookingId, staffId) {
    const k = t.bookings.find((x) => x.id === bookingId);
    if (!k) return;
    if (staffId && techBusy(t, staffId, k.date, toMin(k.start), toMin(k.end), k.id)) throw new Error('Механик тухайн цагт өөр ажилтай байна');
    k.technicianId = staffId || null;
  }

  // ---------- агуулах ----------
  function consumption(t, serviceIds) {
    const map = {};
    serviceIds.forEach((id) => {
      const s = svc(t, id);
      (s ? s.consumes : []).forEach((c) => { map[c.itemId] = round2((map[c.itemId] || 0) + c.qty); });
    });
    return Object.keys(map).map((itemId) => ({ itemId, qty: map[itemId] }));
  }
  function reserved(t, branchId) {
    const r = {};
    t.bookings.filter((k) => k.branchId === branchId && (k.status === 'booked' || k.status === 'in_progress'))
      .forEach((k) => consumption(t, k.serviceIds).forEach((c) => { r[c.itemId] = round2((r[c.itemId] || 0) + c.qty); }));
    return r;
  }
  function stockRow(t, b, itemId) {
    const s = (b.stock && b.stock[itemId]) || { qty: 0, reorder: 0 };
    const res = reserved(t, b.id)[itemId] || 0;
    const available = round2(s.qty - res);
    let status = 'ok';
    if (s.qty <= 0 && !s.reorder && !res) status = 'none';
    else if (s.qty <= 0) status = 'out';
    else if (available < 0) status = 'short';
    else if (s.qty <= s.reorder) status = 'low';
    return { qty: s.qty, reorder: s.reorder, reserved: res, available, status };
  }
  function shortages(t, b, serviceIds) {
    const res = reserved(t, b.id);
    return consumption(t, serviceIds)
      .map((c) => {
        const have = round2(((b.stock && b.stock[c.itemId]) ? b.stock[c.itemId].qty : 0) - (res[c.itemId] || 0));
        return { itemId: c.itemId, need: c.qty, have };
      })
      .filter((x) => x.have < x.need);
  }
  function ensureStock(b, itemId) {
    b.stock = b.stock || {};
    if (!b.stock[itemId]) b.stock[itemId] = { qty: 0, reorder: 0 };
    return b.stock[itemId];
  }
  function moveStock(t, branchId, itemId, delta, type, ref, note) {
    const b = branch(t, branchId);
    const s = ensureStock(b, itemId);
    s.qty = round2(s.qty + delta);
    const mv = { id: uid('mv'), at: new Date().toISOString(), branchId, itemId, delta: round2(delta), type, ref: ref || '', note: note || '' };
    t.movements.unshift(mv);
    return mv;
  }
  function transferStock(t, fromId, toId, itemId, qty, note) {
    const ref = 'TR-' + (++t.seq);
    moveStock(t, fromId, itemId, -qty, 'transfer_out', ref, note || ('Хаашаа: ' + branch(t, toId).name));
    moveStock(t, toId, itemId, qty, 'transfer_in', ref, note || ('Хаанаас: ' + branch(t, fromId).name));
  }

  // ---------- захиалга ----------
  /** data.technicianId: undefined = автоматаар хуваарилах, null = хуваарилахгүй, id = тодорхой механик */
  function createBooking(t, data, opts) {
    opts = opts || {};
    const b = branch(t, data.branchId);
    if (!b) throw new Error('Салбар олдсонгүй');
    const dur = totalDuration(t, data.serviceIds);
    const start = toMin(data.start);
    const end = start + dur;
    let slotId = data.slotId;
    if (!slotId) {
      const free = freeSlots(t, b, data.date, start, end, data.serviceIds, data.vehicleType);
      if (!free.length) throw new Error('Тухайн цагт сул бокс үлдсэнгүй. Өөр цаг сонгоно уу.');
      slotId = free[0].id;
    } else if (overlaps(t, slotId, data.date, start, end)) {
      throw new Error('Энэ бокс тухайн цагт захиалгатай байна.');
    }
    if (!opts.skipStockCheck) {
      const short = shortages(t, b, data.serviceIds);
      if (short.length) throw new Error('Нөөц хүрэлцэхгүй: ' + short.map((s) => item(t, s.itemId).name).join(', '));
    }
    let technicianId = data.technicianId;
    if (technicianId === undefined) {
      const ft = freeTechs(t, b.id, data.date, start, end, data.serviceIds);
      technicianId = ft.length ? ft[0].id : null;
    } else if (technicianId && techBusy(t, technicianId, data.date, start, end)) {
      throw new Error('Сонгосон механик тухайн цагт өөр ажилтай байна.');
    }
    const bk = {
      id: uid('bk'), ref: t.prefix + '-' + (++t.seq), branchId: b.id, slotId, technicianId, serviceIds: data.serviceIds.slice(),
      date: data.date, start: data.start, end: toTime(end), vehicleType: data.vehicleType,
      customer: data.customer, vehicle: data.vehicle, notes: data.notes || '', source: data.source || 'онлайн',
      price: totalPrice(t, data.serviceIds), status: 'booked', createdAt: new Date().toISOString(), consumed: [],
      verified: data.verified !== undefined ? data.verified : !SELF_SERVE.includes(data.source || 'онлайн'), history: [],
      carOnSite: !!data.carOnSite, parentRef: data.parentRef || '',
    };
    t.bookings.push(bk);
    return bk;
  }
  function completeBooking(t, id, used, auto) {
    const bk = t.bookings.find((k) => k.id === id);
    if (!bk || bk.status === 'completed' || bk.status === 'cancelled') return;
    const names = bk.serviceIds.map((s) => (svc(t, s) || {}).name).join(', ');
    used.filter((u) => u.qty > 0).forEach((u) => moveStock(t, bk.branchId, u.itemId, -u.qty, 'service', bk.ref, names + (auto ? ' (автоматаар дуусгасан)' : '')));
    bk.consumed = used.filter((u) => u.qty > 0);
    bk.status = 'completed';
    bk.completedAt = new Date().toISOString();
    if (auto) bk.autoClosed = true;
  }
  // ---------- QR-аар ирсэн богино хүсэлт ----------
  /** Үйлчлүүлэгч зөвхөн утас, машины төрөл (+ сонголтоор үйлчилгээ) өгнө. Ажилтан залгаж цагийг тохирно. */
  function createRequest(t, data) {
    t.requests = t.requests || [];
    const body = BODY_TYPES.find((x) => x.id === data.bodyType);
    const rq = {
      id: uid('rq'), ref: t.prefix + '-Х' + (++t.seq), phone: data.phone, bodyType: data.bodyType,
      vehicleType: body ? body.vt : 'car', serviceIds: (data.serviceIds || []).slice(),
      status: 'new', createdAt: new Date().toISOString(), source: 'QR',
    };
    t.requests.unshift(rq);
    return rq;
  }
  function setRequestStatus(t, id, status, extra) {
    const rq = (t.requests || []).find((x) => x.id === id);
    if (rq) { rq.status = status; rq.updatedAt = new Date().toISOString(); Object.assign(rq, extra || {}); }
    return rq;
  }

  function setStatus(t, id, status) {
    const bk = t.bookings.find((k) => k.id === id);
    if (!bk) return;
    bk.status = status;
    if (status === 'in_progress' || status === 'completed') bk.verified = true; // ажил эхэлсэн бол баталгаажсан гэсэн үг
  }

  // ---------- захиалгыг ажилтан шалгах: баталгаажуулах, цаг өөрчлөх, цуцлах ----------
  function logHistory(k, by, action, note) {
    k.history = k.history || [];
    k.history.push({ at: new Date().toISOString(), by: by || 'Ажилтан', action, note: note || '' });
  }
  function verifyBooking(t, id, by) {
    const k = t.bookings.find((x) => x.id === id);
    if (!k || k.status !== 'booked') return;
    k.verified = true; k.verifiedBy = by; k.verifiedAt = new Date().toISOString();
    logHistory(k, by, 'verify', 'Цаг баталгаажсан');
  }
  /** Шинэ салбар/өдөр/цаг руу шилжүүлнэ. Бокс, механикийг дахин сонгоно. */
  function rescheduleBooking(t, id, to, by, opts) {
    const k = t.bookings.find((x) => x.id === id);
    if (!k) throw new Error('Захиалга олдсонгүй');
    if (opts && opts.onlyBranch && (to.branchId !== opts.onlyBranch || k.branchId !== opts.onlyBranch)) throw new Error('Механик зөвхөн өөрийн салбарын хуваарийг өөрчилнө');
    const b = branch(t, to.branchId);
    const start = toMin(to.start), end = start + totalDuration(t, k.serviceIds);
    if (!getHours(b, to.date)) throw new Error('Салбар тэр өдөр амарна');
    const free = freeSlots(t, b, to.date, start, end, k.serviceIds, k.vehicleType, k.id);
    if (!free.length) throw new Error('Тэр цагт сул бокс алга. Өөр цаг сонгоно уу.');
    const from = `${branch(t, k.branchId).name} ${k.date} ${k.start}`;
    let tech = k.technicianId;
    const keep = tech && k.branchId === b.id && qualifiedTechs(t, b.id, k.serviceIds, to.date).some((x) => x.id === tech) && !techBusy(t, tech, to.date, start, end, k.id);
    if (!keep) { const ft = freeTechs(t, b.id, to.date, start, end, k.serviceIds, k.id); tech = ft.length ? ft[0].id : null; }
    Object.assign(k, { branchId: b.id, slotId: free[0].id, date: to.date, start: to.start, end: toTime(end), technicianId: tech });
    k.verified = true; k.verifiedBy = by; k.verifiedAt = new Date().toISOString();
    logHistory(k, by, 'reschedule', `${from} → ${b.name} ${to.date} ${to.start}`);
    return k;
  }
  /** Салбар дараагийн ажиллах өдөр (fromDate-аас хойш), { date, open, close } */
  function nextOpenDay(b, fromDate) {
    for (let i = 1; i <= 14; i++) {
      const d = addDays(fromDate, i);
      const h = getHours(b, d);
      if (h) return { date: d, open: h.open, close: h.close };
    }
    return null;
  }
  /** Тухайн өдрийн хамгийн эрт сул цаг (нээх цагаас эхлэн) — машин байранд байгаа тул "одоо + 30 мин" хязгаар хэрэглэхгүй */
  function earliestSlot(t, b, date, serviceIds, vehicleType, ignoreId, after) {
    const h = getHours(b, date);
    if (!h) return null;
    const dur = totalDuration(t, serviceIds);
    let from = Math.max(toMin(h.open), after || 0);
    if (date === today()) from = Math.max(from, Math.ceil(nowMin() / 15) * 15);
    for (let m = from; m + dur <= toMin(h.close); m += 15) {
      const free = freeSlots(t, b, date, m, m + dur, serviceIds, vehicleType, ignoreId);
      if (free.length) return { start: toTime(m), slot: free[0] };
    }
    return null;
  }
  /**
   * Ажлын үйлчилгээг өөрчлөх төлөвлөгөө (өгөгдөл өөрчлөхгүй).
   * Одоогийн бокс нэмэлтийг хийж чадахгүй бол:
   *   1) ажил эхлээгүй бөгөөд өөр бокс бүгдийг нэг дор хийж чадвал → бүх ажлыг тэр бокс руу шилжүүлнэ;
   *   2) үгүй бол хийж чадахгүй үйлчилгээг тохирох бокст энэ ажлын дараа тусдаа ажил болгоно.
   * Амжилттай: { ok, hereIds, moveTo, extra: [{ ids, slot, start, end }], newEnd, added, removed }
   * Боломжгүй: { ok: false, reason, message }
   */
  function planServices(t, id, newIds) {
    const k = t.bookings.find((x) => x.id === id);
    if (!k) throw new Error('Захиалга олдсонгүй');
    const all = Array.from(new Set(newIds));
    const added = all.filter((x) => !k.serviceIds.includes(x));
    const removed = k.serviceIds.filter((x) => !all.includes(x));
    const names = (ids) => ids.map((x) => svc(t, x).name).join(', ');
    if (!added.length && !removed.length) return { ok: false, reason: 'none', message: 'Өөрчлөлт алга' };
    if (!all.length) return { ok: false, reason: 'empty', message: 'Дор хаяж нэг үйлчилгээ үлдээнэ үү. Бүгдийг нь болих бол захиалгыг цуцална уу' };
    const b = branch(t, k.branchId);
    const slot = slotOf(b, k.slotId);
    const h = getHours(b, k.date);
    const close = h ? toMin(h.close) : 24 * 60;
    const start = toMin(k.start);
    let hereIds = all, moveTo = null, extraIds = [];
    if (!slot || !slotCan(slot, all, k.vehicleType)) {
      // 1) бүх ажлыг өөр бокс руу (машин өргөгч дээр гараагүй үед л)
      if (k.status === 'booked') {
        const end = start + totalDuration(t, all);
        const alt = end <= close ? freeSlots(t, b, k.date, start, end, all, k.vehicleType, k.id) : [];
        if (alt.length) moveTo = alt[0];
      }
      // 2) энэ бокс хийж чадахгүйг тусдаа ажил болгоно
      if (!moveTo) {
        hereIds = all.filter((x) => k.serviceIds.includes(x) || (slot && slot.serviceIds.includes(x)));
        extraIds = all.filter((x) => !hereIds.includes(x));
        if (!hereIds.length) return { ok: false, reason: 'bay', message: `${slot ? slot.name : 'Энэ бокс'}-д хийх үйлчилгээ үлдэхгүй байна. Захиалгын цагийг өөрчилж өөр бокс руу шилжүүлнэ үү` };
      }
    }
    const newEnd = start + totalDuration(t, hereIds);
    if (newEnd > toMin(k.end)) {
      if (newEnd > close) return { ok: false, reason: 'closing', message: `Салбар ${h.close}-д хаагдана — ажил ${toTime(newEnd)} хүртэл үргэлжлэх тул өнөөдөр амжихгүй` };
      const target = moveTo || slot;
      const clash = !moveTo && t.bookings.find((x) => x.slotId === target.id && x.id !== k.id && x.date === k.date && x.status !== 'cancelled' && toMin(x.start) < newEnd && toMin(x.end) > start);
      if (clash) return { ok: false, reason: 'conflict', message: `${target.name}-д ${clash.start} цагт ${clash.vehicle.plate} дугаартай машин захиалгатай байна` };
    }
    // тусдаа ажлууд: энэ ажил дууссаны дараа дараалан, өөр бокст
    const extra = [];
    let after = newEnd;
    for (const g of splitByBay(b, extraIds, k.vehicleType)) {
      if (!b.slots.some((s) => slotCan(s, g, k.vehicleType))) return { ok: false, reason: 'nobay', message: `${b.name}-д ${names(g)} хийх бокс алга` };
      const at = earliestSlot(t, b, k.date, g, k.vehicleType, null, after);
      if (!at) return { ok: false, reason: 'full', message: `${names(g)}-г өнөөдөр хийх сул бокс алга (салбар ${h ? h.close : ''}-д хаагдана)` };
      const end = toMin(at.start) + totalDuration(t, g);
      extra.push({ ids: g, slot: at.slot, start: at.start, end: toTime(end) });
      after = end;
    }
    return { ok: true, hereIds, moveTo, extra, newEnd: toTime(newEnd), added, removed };
  }

  /** planServices-ийн дагуу өөрчлөлтийг хадгална. { ok, booking, added, removed, moved, extra: [шинэ захиалгууд] } */
  function setServices(t, id, newIds, by) {
    const plan = planServices(t, id, newIds);
    if (!plan.ok) return plan;
    const k = t.bookings.find((x) => x.id === id);
    const b = branch(t, k.branchId);
    const names = (ids) => ids.map((x) => svc(t, x).name).join(', ');
    const oldEnd = k.end, oldSlot = slotOf(b, k.slotId);
    k.serviceIds = plan.hereIds;
    k.end = plan.newEnd;
    k.price = totalPrice(t, plan.hereIds);
    if (plan.moveTo) {
      k.slotId = plan.moveTo.id;
      if (k.technicianId && !qualifiedTechs(t, b.id, k.serviceIds, k.date).some((x) => x.id === k.technicianId)) {
        const ft = freeTechs(t, b.id, k.date, toMin(k.start), toMin(k.end), k.serviceIds, k.id);
        k.technicianId = ft.length ? ft[0].id : null;
      }
      logHistory(k, by, 'move_bay', `${oldSlot ? oldSlot.name : ''} → ${plan.moveTo.name} (бүх үйлчилгээг нэг дор хийхийн тулд)`);
    }
    const hereAdded = plan.added.filter((x) => plan.hereIds.includes(x));
    if (hereAdded.length) logHistory(k, by, 'add_service', 'Нэмсэн: ' + names(hereAdded));
    if (plan.removed.length) logHistory(k, by, 'remove_service', 'Хассан: ' + names(plan.removed));
    if (oldEnd !== k.end) logHistory(k, by, 'time', `Дуусах цаг ${oldEnd} → ${k.end}`);
    const made = plan.extra.map((x) => {
      const st = toMin(x.start), en = toMin(x.end);
      const keepTech = k.technicianId && qualifiedTechs(t, b.id, x.ids, k.date).some((q) => q.id === k.technicianId) && !techBusy(t, k.technicianId, k.date, st, en);
      const nb = createBooking(t, {
        branchId: b.id, slotId: x.slot.id, serviceIds: x.ids, date: k.date, start: x.start, vehicleType: k.vehicleType,
        technicianId: keepTech ? k.technicianId : undefined,
        customer: Object.assign({}, k.customer), vehicle: Object.assign({}, k.vehicle), source: 'ажилтан',
        verified: true, parentRef: k.ref, notes: `${k.ref}-ийн нэмэлт ажил (${oldSlot ? oldSlot.name : ''}-д хийх боломжгүй)`,
      }, { skipStockCheck: true });
      logHistory(nb, by, 'created', `${k.ref}-ийн нэмэлт ажил`);
      logHistory(k, by, 'add_service', `Нэмсэн: ${names(x.ids)} → ${nb.ref} (${x.slot.name}, ${x.start})`);
      return nb;
    });
    return { ok: true, booking: k, added: plan.added, removed: plan.removed, moved: plan.moveTo, extra: made };
  }
  /** Нэмэлт үйлчилгээ (хуучин дуудлагад зориулсан товч хэлбэр) */
  function addServices(t, id, extraIds, by) {
    const k = t.bookings.find((x) => x.id === id);
    if (!k) throw new Error('Захиалга олдсонгүй');
    return setServices(t, id, k.serviceIds.concat(extraIds), by);
  }
  /** Үйлчилгээг нэг бокст хийж болох бүлгүүдэд хуваана (ж: тос солих + развал → 2 өөр бокс) */
  function splitByBay(b, serviceIds, vehicleType) {
    const groups = [];
    serviceIds.forEach((id) => {
      const g = groups.find((x) => b.slots.some((s) => slotCan(s, x.concat(id), vehicleType)));
      if (g) g.push(id); else groups.push([id]);
    });
    return groups;
  }
  /**
   * Машиныг үлдээсэн: үйлчилгээг дараагийн ажлын өдрийн өглөө бүртгэнэ.
   * Нэг бокст бүгдийг хийх боломжгүй бол бокс бүрээр хувааж дараалан бүртгэнэ. Шинэ захиалгуудын жагсаалт буцаана.
   */
  function carryOver(t, id, serviceIds, by) {
    const k = t.bookings.find((x) => x.id === id);
    const b = branch(t, k.branchId);
    const day = nextOpenDay(b, k.date);
    if (!day) throw new Error('Ойрын 14 хоногт салбар ажиллах өдөр алга');
    const groups = splitByBay(b, serviceIds, k.vehicleType);
    const bad = groups.find((g) => !b.slots.some((s) => slotCan(s, g, k.vehicleType)));
    if (bad) throw new Error(`${b.name}-д ${bad.map((x) => svc(t, x).name).join(', ')} хийх бокс алга`);
    // эхлээд бүгдэд цаг олдох эсэхийг шалгана (хагас бүртгэл үлдээхгүй)
    let after = 0;
    const plan = groups.map((g) => {
      const at = earliestSlot(t, b, day.date, g, k.vehicleType, null, after);
      if (!at) throw new Error(`${fmtDay(day.date)}-нд ${g.map((x) => svc(t, x).name).join(', ')}-д сул бокс алга`);
      after = toMin(at.start) + totalDuration(t, g);
      return { g, at };
    });
    // бүлэг бүр өмнөхийнхөө дараа эхэлдэг тул нэг машин зэрэг хоёр бокст байхгүй
    return plan.map(({ g, at }) => {
      const st = toMin(at.start), en = st + totalDuration(t, g);
      const keepTech = k.technicianId && qualifiedTechs(t, b.id, g, day.date).some((x) => x.id === k.technicianId) && !techBusy(t, k.technicianId, day.date, st, en);
      const nb = createBooking(t, {
        branchId: b.id, slotId: at.slot.id, serviceIds: g, date: day.date, start: at.start, vehicleType: k.vehicleType,
        technicianId: keepTech ? k.technicianId : undefined,
        customer: Object.assign({}, k.customer), vehicle: Object.assign({}, k.vehicle), source: 'ажилтан',
        verified: true, carOnSite: true, parentRef: k.ref, notes: `Машин байранд үлдсэн (${k.ref}-ийн үргэлжлэл)`,
      }, { skipStockCheck: true });
      logHistory(nb, by, 'carry_over', `${k.ref}-ээс шилжсэн`);
      logHistory(k, by, 'carry_over', `${nb.ref} — ${day.date} ${nb.start}-д үргэлжилнэ`);
      return nb;
    });
  }
  const fmtDay = (d) => { const x = parseDate(d); return `${x.getMonth() + 1}/${x.getDate()}`; };

  function cancelBooking(t, id, reason, by) {
    const k = t.bookings.find((x) => x.id === id);
    if (!k) return;
    k.status = 'cancelled'; k.cancelReason = reason || '';
    logHistory(k, by, 'cancel', reason);
  }

  window.Store = {
    DAYS, WEEK, DAY_LABEL, DAY_SHORT, VEHICLES, BODY_TYPES, ROLES, createRequest, setRequestStatus,
    pad, uid, toDateStr, parseDate, addDays, toMin, toTime, today, nowMin, dayKey, round2,
    load, save, reset, get db() { return db; }, tenant, useTenant, tenantById,
    session, login, loginWorker, logout, DEMO_PIN,
    svc, item, branch, equip, slotOf, staffOf,
    missingEquipment, slotCan, bayNamesFor, branchServiceIds, branchFit,
    getHours, closureNote, totalDuration, totalPrice, freeSlots, availability, overlaps,
    worksOn, qualifiedTechs, techBusy, freeTechs, techJobs, assignTech,
    itemLabel, itemGroups, groupOf, partOptions, baseAmount,
    consumption, reserved, stockRow, shortages, ensureStock, moveStock, transferStock,
    addDemoActivity, clearActivity, needsDemo,
    createBooking, completeBooking, setStatus, verifyBooking, rescheduleBooking, cancelBooking, logHistory,
    nextOpenDay, earliestSlot, planServices, setServices, addServices, carryOver, sweep, OVERRUN,
  };
})();
