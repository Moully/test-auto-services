/* Боксын изометрик 3D зураг (SVG): 2 багана өргөгч, 4 багана өргөгч эсвэл энгийн зогсоол + багаж хэрэгсэл. */
(function () {
  const U = 11;                 // 1 нэгж = U пиксел (босоо)
  const CX = 0.866 * U, CY = 0.5 * U;
  const OX = 14 * CX + 16, OY = 104;
  const W = Math.ceil(24 * CX + 32), H = 290;

  const P = (x, y, z) => [OX + (x - y) * CX, OY + (x + y) * CY - z * U];
  const pts = (list) => list.map((p) => P(p[0], p[1], p[2]).map((n) => n.toFixed(1)).join(',')).join(' ');

  function shade(hex, amt) {
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    const n = parseInt(c, 16);
    const f = amt < 0 ? 0 : 255;
    const p = Math.abs(amt);
    const ch = (v) => Math.round((f - v) * p + v);
    return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  }

  /** Тэгш өнцөгт хайрцаг: дээд, урд-зүүн (y+d), урд-баруун (x+w) талуудыг зурна */
  function box(x, y, z, w, d, h, color, extra) {
    const st = `stroke="${shade(color, -0.4)}" stroke-width=".6" stroke-linejoin="round"`;
    return `<g ${extra || ''}>
      <polygon points="${pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${shade(color, -0.12)}" ${st}/>
      <polygon points="${pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])}" fill="${shade(color, -0.3)}" ${st}/>
      <polygon points="${pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${shade(color, 0.18)}" ${st}/>
    </g>`;
  }
  /** z тэнхлэгийн дагуу босоо цилиндр */
  function cyl(x, y, z, r, h, color, topExtra) {
    const [bx, by] = P(x, y, z);
    const [, ty] = P(x, y, z + h);
    const rx = r * CX * 1.2, ry = rx * 0.55;
    return `<g>
      <path d="M${bx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${ty} Z" fill="${shade(color, -0.2)}" stroke="${shade(color, -0.45)}" stroke-width=".6"/>
      <ellipse cx="${bx}" cy="${ty}" rx="${rx}" ry="${ry}" fill="${shade(color, 0.15)}" stroke="${shade(color, -0.45)}" stroke-width=".6"/>
      ${topExtra ? topExtra(bx, ty, rx, ry) : ''}
    </g>`;
  }
  const flat = (list, fill, extra) => `<polygon points="${pts(list)}" fill="${fill}" ${extra || ''}/>`;
  const line = (a, b, color, wdt) => { const p1 = P(...a), p2 = P(...b); return `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="${color}" stroke-width="${wdt}" stroke-linecap="round"/>`; };

  // ---------- орчин ----------
  function room() {
    let s = '';
    s += box(-0.6, -0.6, 0, 0.6, 14.6, 6.5, '#dfe3ea');               // зүүн хана
    s += box(0, -0.6, 0, 10.4, 0.6, 6.5, '#e8ebf0');                   // арын хана
    // багажны самбар (арын хананд)
    s += flat([[1.2, 0, 2.6], [5.2, 0, 2.6], [5.2, 0, 5.4], [1.2, 0, 5.4]], '#b98b5a', 'stroke="#8a6440" stroke-width=".6"');
    for (let i = 0; i < 5; i++) s += line([1.7 + i * 0.75, 0, 4.9], [1.7 + i * 0.75, 0, 3.3 + (i % 2) * 0.4], '#5b616b', 1.6);
    s += line([1.6, 0, 3.0], [4.8, 0, 3.0], '#7c5530', 1);
    s += box(-0.2, -0.2, -0.35, 10.4, 14.4, 0.35, '#cfd4db');          // шал
    // шалны будаг
    s += flat([[0.3, 0.6, 0], [0.6, 0.6, 0], [0.6, 13.6, 0], [0.3, 13.6, 0]], '#f2c200');
    s += flat([[9.5, 0.6, 0], [9.8, 0.6, 0], [9.8, 13.6, 0], [9.5, 13.6, 0]], '#f2c200');
    s += flat([[0.3, 13.6, 0], [9.8, 13.6, 0], [9.8, 13.9, 0], [0.3, 13.9, 0]], '#f2c200');
    // тосны толбо
    const [ox, oy] = P(5.2, 8.5, 0);
    s += `<ellipse cx="${ox}" cy="${oy}" rx="13" ry="5" fill="#b9bfc8" opacity=".55"/>`;
    return s;
  }

  // ---------- машин ----------
  const CAR_COLORS = ['#2f6fd6', '#c0392b', '#eef0f2', '#2d2f36', '#8a8f98', '#1f8a5b', '#d98e04', '#6c3fb5'];
  function carColor(seed) {
    let h = 0; String(seed || '').split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    return CAR_COLORS[h % CAR_COLORS.length];
  }
  function car(x0, y0, z0, color, kind) {
    const bh = kind === 'suv' ? 2.0 : kind === 'van' ? 1.9 : 1.6;
    const L = kind === 'van' ? 11 : 10.4, Wd = 5.2;
    const zb = z0 + 0.6;
    let s = '';
    const wheel = (x, y) => box(x, y, z0, 0.7, 1.7, 1.5, '#2a2c31');
    s += wheel(x0 - 0.25, y0 + 1.3) + wheel(x0 - 0.25, y0 + L - 3);
    s += box(x0, y0, zb, Wd, L, bh, color);                                         // кузов
    if (kind === 'van') {
      s += box(x0 + 0.2, y0 + 0.3, zb + bh, Wd - 0.4, L - 2.6, 1.9, color);
      s += box(x0 + 0.3, y0 + L - 2.3, zb + bh, Wd - 0.6, 0.15, 1.5, '#8fb6d8');     // салхины шил
    } else {
      const cy0 = y0 + (kind === 'suv' ? 2.4 : 3.1), cl = kind === 'suv' ? 6.2 : 4.9;
      s += box(x0 + 0.45, cy0, zb + bh, Wd - 0.9, cl, kind === 'suv' ? 1.5 : 1.3, '#8fb6d8'); // салон (шил)
      s += box(x0 + 0.55, cy0 + 0.2, zb + bh + (kind === 'suv' ? 1.5 : 1.3), Wd - 1.1, cl - 0.4, 0.22, color); // дээвэр
    }
    s += box(x0 + 0.5, y0 + L - 0.05, zb + 0.8, 1.1, 0.12, 0.45, '#fff4c2');         // гэрэл
    s += box(x0 + Wd - 1.6, y0 + L - 0.05, zb + 0.8, 1.1, 0.12, 0.45, '#fff4c2');
    s += box(x0 + 1.8, y0 + L - 0.05, zb + 0.2, 1.6, 0.12, 0.35, '#e9edf2');           // дугаар
    s += wheel(x0 + Wd - 0.45, y0 + 1.3) + wheel(x0 + Wd - 0.45, y0 + L - 3);
    return s;
  }

  // ---------- багаж хэрэгсэл, тоног төхөөрөмж ----------
  const PROPS = {
    toolCart: (x, y) => {
      let s = box(x, y, 0.3, 1.5, 1.1, 2.5, '#c43d2f');
      for (let i = 0; i < 4; i++) s += line([x + 0.15, y + 1.1, 0.8 + i * 0.55], [x + 1.35, y + 1.1, 0.8 + i * 0.55], '#7d2018', 0.8);
      s += cyl(x + 0.2, y + 0.2, 0, 0.15, 0.3, '#333') + cyl(x + 1.3, y + 0.9, 0, 0.15, 0.3, '#333');
      s += line([x + 0.3, y + 0.5, 2.9], [x + 1.1, y + 0.6, 3.0], '#9aa1ab', 2);      // түлхүүр
      return s;
    },
    tireStack: (x, y) => [0, 0.55, 1.1].map((z) => cyl(x + 0.8, y + 0.8, z, 0.85, 0.5, '#26282c', (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.45}" ry="${ry * 0.45}" fill="#6b717b"/>`)).join(''),
    oilDrum: (x, y) => cyl(x + 0.7, y + 0.7, 0, 0.65, 2.1, '#1f5fa8', (cx, cy, rx, ry) => `<ellipse cx="${cx - rx * 0.35}" cy="${cy}" rx="${rx * 0.18}" ry="${ry * 0.18}" fill="#123"/>`) + cyl(x + 1.6, y + 1.2, 0, 0.45, 1.5, '#2b8a3e'),
    jack: (x, y) => box(x, y + 0.2, 0, 0.9, 1.8, 0.45, '#f2b705') + line([x + 0.45, y + 2.0, 0.4], [x + 0.45, y + 3.0, 1.8], '#333', 2),
    diag: (x, y) => box(x, y, 0, 1.3, 1.0, 2.6, '#566070') + box(x + 0.1, y + 0.8, 2.6, 1.1, 0.12, 1.0, '#13263f') +
      flat([[x + 0.2, y + 0.93, 2.75], [x + 1.1, y + 0.93, 2.75], [x + 1.1, y + 0.93, 3.45], [x + 0.2, y + 0.93, 3.45]], '#4fd1ff', 'opacity=".85"'),
    ac: (x, y) => box(x, y, 0, 1.4, 1.1, 2.8, '#2b7bd6') + box(x + 0.25, y + 1.1, 1.8, 0.9, 0.08, 0.6, '#e7f1fc') +
      cyl(x + 0.4, y + 0.4, 2.8, 0.3, 0.5, '#d9dee5') + cyl(x + 1.0, y + 0.7, 2.8, 0.3, 0.5, '#d9dee5'),
    ev: (x, y) => box(x, y, 0, 1.0, 0.9, 3.2, '#2d3440') + box(x + 0.15, y + 0.9, 1.9, 0.7, 0.08, 0.8, '#f08c00') +
      `<text x="${P(x + 0.5, y + 1, 2.1)[0]}" y="${P(x + 0.5, y + 1, 2.1)[1]}" font-size="9" text-anchor="middle" fill="#fff">⚡</text>`,
    tire: (x, y) => box(x, y, 0, 1.6, 1.4, 1.4, '#3d6fb0') + box(x + 1.2, y + 0.2, 1.4, 0.3, 0.3, 1.6, '#3d6fb0') +
      cyl(x + 0.7, y + 0.7, 1.4, 0.75, 0.45, '#26282c', (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.5}" ry="${ry * 0.5}" fill="#a9b0ba"/>`),
  };
  // Боксын хажуу дахь чөлөөт байрлалууд (машин, баганатай давхцахгүй)
  const SPOTS = [[7.9, 0.7], [0.5, 0.7], [7.9, 3.0], [0.5, 2.9], [8.0, 9.2], [0.6, 9.4], [8.0, 11.6], [0.6, 11.7]];

  /**
   * @param {object} o { lift: 'none'|'post2'|'post4', equipment:[], state:'free'|'waiting'|'working', vehicle:'car'|'suv'|'van', seed }
   */
  function render(o) {
    const working = o.state === 'working';
    const hasCar = o.state !== 'free';
    const color = carColor(o.seed);
    const carX = 2.4, carY = o.vehicle === 'van' ? 1.6 : 2.0;
    let back = '', front = '';

    // тоног төхөөрөмжийн жагсаалт
    const props = [];
    const eq = o.equipment || [];
    if (eq.includes('diag')) props.push('diag');
    if (eq.includes('ac')) props.push('ac');
    if (eq.includes('ev')) props.push('ev');
    if (eq.includes('tire')) props.push('tire');
    props.push('toolCart');
    if (o.lift === 'none') props.push('tireStack', 'oilDrum', 'jack');
    else props.push('oilDrum', 'tireStack');
    props.slice(0, SPOTS.length).forEach((name, i) => {
      const [x, y] = SPOTS[i];
      const g = PROPS[name](x, y);
      if (x < 2.2 || y < 1.8) back += g; else front += g;
    });

    let s = room();
    // развал тохируулагч: арын хананд камертай хөндлөвч
    if (eq.includes('align')) {
      s += box(1.5, 0.05, 5.6, 7.2, 0.25, 0.3, '#59606b');
      s += box(2.0, 0.25, 5.2, 0.7, 0.5, 0.6, '#1d2330') + box(7.4, 0.25, 5.2, 0.7, 0.5, 0.6, '#1d2330');
      [3, 7.4].forEach((x) => { s += flat([[x, 13.2, 0.01], [x + 0.9, 13.2, 0.01], [x + 0.9, 13.5, 0.01], [x, 13.5, 0.01]], '#1d2330'); });
    }
    s += back;
    if (hasCar) {  // машины сүүдэр шалан дээр (өргөгдсөн үед өндрийг мэдрүүлнэ)
      const L = o.vehicle === 'van' ? 11 : 10.4;
      s += flat([[carX - 0.3, carY + 0.3, 0.02], [carX + 5.5, carY + 0.3, 0.02], [carX + 5.5, carY + L + 0.3, 0.02], [carX - 0.3, carY + L + 0.3, 0.02]], 'rgba(20,24,33,' + (working && o.lift !== 'none' ? '.12' : '.22') + ')');
    }

    const lamp = (x, y, z) => { const [lx, ly] = P(x, y, z); return `<circle cx="${lx}" cy="${ly}" r="3.2" class="${working ? 'lamp-work' : hasCar ? 'lamp-wait' : 'lamp-free'}"/>`; };

    if (o.lift === 'post2') {
      const za = working ? 3.4 : 0.25;
      const post = (x) => box(x, 6.1, 0, 0.9, 0.9, 8.2, '#d6452f') + box(x - 0.15, 5.95, 0, 1.2, 1.2, 0.25, '#8f2a1c');
      s += flat([[2.6, 5.6, 0.01], [7.4, 5.6, 0.01], [7.4, 7.4, 0.01], [2.6, 7.4, 0.01]], '#bdc3cc');      // суурь хавтан
      s += post(0.5);
      const arm = (from, to) => line(from, to, '#3a3f47', 3.2) + (() => { const p = P(...to); return `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="#f2b705"/>`; })();
      const armsZ = za + 0.2;
      s += `<g class="${working ? 'rise' : ''}">`;
      s += arm([1.4, 6.5, armsZ], [3.0, 3.4, armsZ]) + arm([1.4, 6.5, armsZ], [3.0, 9.6, armsZ]);
      s += arm([8.6, 6.5, armsZ], [7.0, 3.4, armsZ]) + arm([8.6, 6.5, armsZ], [7.0, 9.6, armsZ]);
      if (hasCar) s += car(carX, carY, za + (working ? 0.3 : -0.25), color, o.vehicle);
      s += '</g>';
      s += post(8.6);
      s += box(0.5, 6.1, 8.2, 9.0, 0.9, 0.45, '#b83a27');                                                  // дээд хөндлөвч
      s += lamp(1.0, 6.6, 8.9);
    } else if (o.lift === 'post4') {
      const zr = working ? 3.0 : 0.15;
      const post = (x, y) => box(x, y, 0, 0.8, 0.8, 6.2, '#2b5fa8');
      s += post(1.0, 0.9) + post(8.3, 0.9);
      s += box(1.0, 0.9, 6.2, 8.1, 0.8, 0.45, '#244f8c');
      s += `<g class="${working ? 'rise' : ''}">`;
      s += box(2.2, 1.0, zr, 1.6, 12.4, 0.4, '#6e7783') + box(6.2, 1.0, zr, 1.6, 12.4, 0.4, '#6e7783');
      s += box(1.8, 1.3, zr, 6.4, 0.5, 0.35, '#58606b');
      if (hasCar) s += car(carX, carY, zr + 0.4 - 0.6 + 0.6, color, o.vehicle);
      s += box(1.8, 12.4, zr, 6.4, 0.5, 0.35, '#58606b');
      s += '</g>';
      s += post(1.0, 12.4) + post(8.3, 12.4);
      s += box(1.0, 12.4, 6.2, 8.1, 0.8, 0.45, '#244f8c');
      s += lamp(1.4, 13.0, 6.95);
    } else {
      // энгийн зогсоол: дугуй тогтоогч + шалны тэмдэглэгээ
      s += box(3.2, 1.0, 0, 3.8, 0.45, 0.35, '#f2c200');
      s += flat([[2.1, 0.6, 0.01], [2.35, 0.6, 0.01], [2.35, 13.4, 0.01], [2.1, 13.4, 0.01]], '#ffffff', 'opacity=".8"');
      s += flat([[7.65, 0.6, 0.01], [7.9, 0.6, 0.01], [7.9, 13.4, 0.01], [7.65, 13.4, 0.01]], '#ffffff', 'opacity=".8"');
      if (hasCar) s += car(carX, carY, 0, color, o.vehicle);
      s += lamp(0.2, 0.2, 6.9);
    }
    s += front;

    return `<svg class="bay-svg" viewBox="0 18 ${W} ${H - 54}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${o.label || ''}">
      <defs><linearGradient id="bayBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8fb"/><stop offset="1" stop-color="#eaedf2"/></linearGradient></defs>
      <rect y="0" width="${W}" height="${H}" fill="url(#bayBg)"/>${s}</svg>`;
  }

  /** Боксын тоног төхөөрөмжөөс өргөгчийн төрлийг тодорхойлох */
  const liftType = (equipment) => (equipment.includes('hdlift') ? 'post4' : equipment.includes('lift') ? 'post2' : 'none');

  window.BayArt = { render, liftType };
})();
