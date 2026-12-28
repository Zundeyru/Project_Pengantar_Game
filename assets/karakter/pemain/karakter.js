/* One Of Us: karakter kotak 2D yang bisa ganti baju.
   Semua bagian digambar di kanvas 512x512 dengan titik jangkar yang sama,
   jadi setiap bagian bisa ditumpuk atau diganti tanpa digeser.

   Karakter.svg({warna:'kuning', mata:'bulat', mulut:'senyum', baju:'trench',
                 warnaBaju:'pasir', topi:'fedora', kacamata:'tanpa'},
                {arah:'depan', gerak:'jalan', t:0.25, barang:'senter'})  -> teks <svg>
   hanya: 'kacamata' menggambar satu bagian saja, di letak yang sama dengan karakter utuh
   arah : depan | belakang | kanan | kiri      gerak: diam | jalan      t: 0..1 (satu putaran) */
(function (root) {
  const O = '#2b2233', SW = 9;
  let n = 0;

  const WARNA = {
    putih: ['Putih', '#f8f5f3'],
    tomat: ['Tomat', '#e8604a'], jingga: ['Jingga', '#f29436'], kuning: ['Kuning', '#f7cb45'],
    daun: ['Daun', '#7dbb4e'], toska: ['Toska', '#3fb3a6'], biru: ['Biru', '#4c8fe0'],
    ungu: ['Ungu', '#9a70d6'], merahmuda: ['Merah muda', '#f59bb9'], krem: ['Krem', '#f3d6b3'], cokelat: ['Cokelat', '#a66d4b']
  };
  const KAIN = {
    pasir: ['Pasir', '#cfa36a'], arang: ['Arang', '#4b4a5e'], bata: ['Bata', '#b8483a'], lumut: ['Lumut', '#66793f'],
    laut: ['Laut', '#2f5d86'], anggur: ['Anggur', '#7a3b62'], mustar: ['Mustar', '#dba32c'], awan: ['Awan', '#dfe3ea']
  };
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const gelap = (c, k = .2) => mix(c, '#3a1f4d', k), terang = (c, k = .35) => mix(c, '#ffffff', k);

  // alat gambar
  const P = (d, f, s = SW) => `<path d="${d}" fill="${f}" stroke="${O}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const F = (d, f) => `<path d="${d}" fill="${f}"/>`;
  const L = (d, c = O, w = 7) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const C = (x, y, r, f, s = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${s ? ` stroke="${O}" stroke-width="${s}"` : ''}/>`;
  const E = (x, y, a, b, f, s = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${s ? ` stroke="${O}" stroke-width="${s}"` : ''}/>`;
  const R = (x, y, w, h, r, f, s = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${s ? ` stroke="${O}" stroke-width="${s}"` : ''}/>`;
  const G = (t, s) => `<g transform="${t}">${s}</g>`;
  // isi digunting mengikuti bentuk, lalu garis tepi digambar di atasnya
  const potong = (d, f, isi) => { const id = 'k' + (++n); return `<clipPath id="${id}"><path d="${d}"/></clipPath>${F(d, f)}<g clip-path="url(#${id})">${isi}</g>` + P(d, 'none'); };

  const geo = v => v === 'samping' ? { l: 160, r: 352, m: 256, d: 40, w: 96, v } : { l: 144, r: 368, m: 256, d: 0, w: 112, v };
  const ATAS = 168, BAWAH = 424;

  function badan(g, c) {
    const { l, r } = g, q = 38;
    const d = `M${l} ${ATAS + q}Q${l} ${ATAS} ${l + q} ${ATAS}H${r - q}Q${r} ${ATAS} ${r} ${ATAS + q}V${BAWAH - q}Q${r} ${BAWAH} ${r - q} ${BAWAH}H${l + q}Q${l} ${BAWAH} ${l} ${BAWAH - q}Z`;
    return potong(d, c, F(`M${r - 26} 150H${r + 20}V440H${l}V400Q${r - 26} 404 ${r - 26} 340Z`, gelap(c, .16)) + L(`M${l + 24} ${ATAS + 60}V${ATAS + 44}Q${l + 24} ${ATAS + 24} ${l + 44} ${ATAS + 24}`, terang(c, .5), 10));
  }

  // potongan kain dasar yang menutup bagian bawah badan
  function kain(g, f, isi, o = {}) {
    const { top = 318, hem = 428, fl = 0, q = 38 } = o, dip = g.v === 'belakang' ? 6 : 16;
    const l = g.l - 4, r = g.r + 4, a = l - fl, b = r + fl;
    const d = `M${l} ${top}Q${g.m} ${top + dip} ${r} ${top}L${b} ${hem - q}Q${b} ${hem} ${b - q} ${hem}H${a + q}Q${a} ${hem} ${a} ${hem - q}Z`;
    return potong(d, f, F(`M${r - 26} 290H${b + 20}V460H${r - 26}Z`, gelap(f, .16)) + isi);
  }
  const saku = (x, y, w, h, f) => P(`M${x} ${y}h${w}v${h - 8}q0 8 -8 8h${16 - w}q-8 0 -8 -8Z`, f, 6);
  const dasi = (m, c) => P(`M${m - 12} 334h24l-5 16l13 46l-20 20l-20 -20l13 -46Z`, c, 6);
  const V = (m, f, y = 392) => P(`M${m - 40} 312L${m} ${y}L${m + 40} 312Z`, f, 6);
  const kerah = (m, f) => P(`M${m} 338L${m - 40} 314L${m - 48} 340L${m - 24} 360Z`, f, 6) + P(`M${m} 338L${m + 40} 314L${m + 48} 340L${m + 24} 360Z`, f, 6);
  const lapel = (m, f, y) => P(`M${m - 44} 306L${m - 60} 350L${m - 40} 356L${m} ${y}L${m - 34} 306Z`, f, 6) + P(`M${m + 44} 306L${m + 60} 350L${m + 40} 356L${m} ${y}L${m + 34} 306Z`, f, 6);

  // setiap baju: gambar badan, warna lengan, celana, sepatu
  const BAJU = {
    polos: { nama: 'Polos', warna: 'awan', celana: null, sepatu: null, g: () => '' },
    trench: { nama: 'Jas hujan detektif', warna: 'pasir', celana: '#4b4a5e', sepatu: '#6b4030',
      g: (g, c) => { const m = g.m + g.d, b = g.v === 'belakang';
        const sabuk = F('M100 382H420V404H100Z', gelap(c, .42)) + L('M100 382H420M100 404H420', O, 6);
        return kain(g, c, b ? L('M256 404V460') + P('M132 300H380V344Q256 372 132 344Z', terang(c, .14), 6) + sabuk
          : V(m, '#f6f1e7', 376) + dasi(m, '#b8483a') + L(`M${m} 376V460`, O, 6) + lapel(m, terang(c, .18), 378)
            + sabuk + R(m - 20, 376, 40, 34, 7, '#f0c65a', 6) + C(m + 30, 424, 6, O) + C(m - 30, 424, 6, O), { hem: 442, fl: 8, q: 20 }); } },
    kemeja: { nama: 'Kemeja dan dasi', warna: 'bata', celana: '#4b4a5e', sepatu: '#33293d', lengan: () => '#f6f1e7',
      g: (g, c) => { const m = g.m + g.d, s = '#f6f1e7', t = gelap(c, .3);
        return kain(g, s, g.v === 'belakang' ? L('M206 300L256 372L306 300M256 372V440', O, 24) + L('M206 300L256 372L306 300M256 372V440', t, 12)
          : [m - 66, m + 66].map(x => L(`M${x} 300V440`, O, 24) + L(`M${x} 300V440`, t, 12)).join('') + dasi(m, c) + kerah(m, '#ffffff')); } },
    penjelajah: { nama: 'Seragam penjelajah', warna: 'lumut', celana: '#8a6a45', sepatu: '#6b4030', pendek: true,
      g: (g, c) => { const m = g.m + g.d, syal = '#f0b93a';
        const selempang = (a, b) => L(a, O, 34) + L(a, '#f6f1e7', 22) + b;
        return kain(g, c, g.v === 'belakang' ? selempang('M370 306L170 440', '') + P('M190 300H322L256 372Z', syal, 6)
          : saku(m - 74, 366, 40, 34, terang(c, .16)) + selempang(`M${m + 96} 306L${m - 40} 446`, C(m + 46, 362, 8, '#b8483a') + C(m + 20, 388, 8, '#2f5d86') + C(m - 5, 414, 8, '#dba32c'))
            + P(`M${m - 72} 306Q${m} 340 ${m + 72} 306L${m + 8} 352H${m - 8}Z`, syal, 6) + P(`M${m} 350L${m - 26} 390L${m - 4} 384L${m} 372L${m + 4} 384L${m + 26} 390Z`, syal, 6) + C(m, 350, 11, '#b8483a', 6)); } },
    hoodie: { nama: 'Hoodie', warna: 'laut', celana: '#5d6b80', sepatu: '#f6f1e7',
      g: (g, c) => { const m = g.m + g.d;
        return kain(g, c, g.v === 'belakang' ? P('M172 300H340Q336 382 256 388Q176 382 172 300Z', gelap(c, .18), 7) + L('M208 318Q256 350 304 318', O, 6)
          : P(`M${m - 58} 440L${m - 42} 388H${m + 42}L${m + 58} 440Z`, terang(c, .14), 6)
            + P(`M${m - 88} 304Q${m} 336 ${m + 88} 304Q${m + 84} 350 ${m} 352Q${m - 84} 350 ${m - 88} 304Z`, gelap(c, .18), 7)
            + L(`M${m - 20} 348V376M${m + 20} 348V370`, '#f6f1e7', 7)); } },
    jas: { nama: 'Jas rapi', warna: 'arang', celana: null, sepatu: '#2f2838',
      g: (g, c) => { const m = g.m + g.d;
        return kain(g, c, g.v === 'belakang' ? L('M256 330V400') + L('M236 440V400H276V440', O, 6) + P('M196 300H316Q312 336 256 338Q200 336 196 300Z', terang(c, .14), 6)
          : V(m, '#f6f1e7') + P(`M${m - 11} 334h22l-4 14l9 26l-16 18l-16 -18l9 -26Z`, '#dba32c', 6) + L(`M${m} 394V440`, O, 5) + lapel(m, terang(c, .16), 396) + C(m, 412, 6, '#f0c65a')
            + P(`M${m - 88} 372l8 -14l9 9l9 -9l8 14Z`, '#f6f1e7', 5)); } },
    rajut: { nama: 'Sweater rajut', warna: 'mustar', celana: '#5a4a6b', sepatu: '#6b4030',
      g: (g, c) => { let z = 'M120 372'; for (let x = 120; x < 400; x += 20) z += `l10 ${'14'}l10 -14`;
        return kain(g, c, L(z.replace('M120 372', 'M120 360'), '#f6f1e7', 11) + L(z.replace('M120 372', 'M120 386'), gelap(c, .5), 11) + F('M100 416H420V440H100Z', gelap(c, .24)))
          + P(`M${g.l + 8} 304Q${g.m} 326 ${g.r - 8} 304Q${g.r + 4} 322 ${g.r - 6} 336Q${g.m} 354 ${g.l + 6} 336Q${g.l - 4} 322 ${g.l + 8} 304Z`, terang(c, .16), 8); } },
    varsity: { nama: 'Jaket varsity', warna: 'anggur', celana: '#2f5d86', sepatu: '#f6f1e7', lengan: () => '#f3e3c4',
      g: (g, c) => { const m = g.m + g.d, tepi = F('M100 408H420V440H100Z', '#f3e3c4') + L('M100 408H420', O, 6) + L('M100 420H420', c, 5);
        const tanya = (x, y, s) => G(`translate(${x} ${y}) scale(${s})`, L('M-11 -10Q-11 -22 0 -22Q12 -22 12 -10Q12 -2 0 4V9', '#f0c65a', 9) + C(0, 24, 5.5, '#f0c65a'));
        return kain(g, c, (g.v === 'belakang' ? tanya(256, 368, 1.35) : L(`M${m} 320V440`, O, 6) + [346, 370, 394].map(y => C(m + 13, y, 5, '#f3e3c4')).join('') + tanya(m - 48, 366, .9)) + tepi)
          + P(`M${g.l + 22} 308Q${g.m} 328 ${g.r - 22} 308L${g.r - 16} 326Q${g.m} 344 ${g.l + 16} 326Z`, '#f3e3c4', 7); } },
    overall: { nama: 'Baju kodok', warna: 'laut', celana: null, sepatu: '#b8483a', lengan: () => '#f0b93a',
      g: (g, c) => { const m = g.m + g.d, b = g.v === 'belakang';
        const tali = b ? 'M200 300L262 360M312 300L250 360' : `M${m - 50} 300V360M${m + 50} 300V360`;
        return kain(g, '#f0b93a', L(tali, O, 28) + L(tali, c, 16) + P(b ? 'M100 388H214V350H298V388H420V450H100Z' : `M80 390H${m - 64}V346H${m + 64}V390H440V450H80Z`, c, 6)
          + (b ? '' : C(m - 50, 358, 8, '#f6f1e7', 5) + C(m + 50, 358, 8, '#f6f1e7', 5) + saku(m - 26, 372, 52, 34, terang(c, .16)))); } }
  };

  function lengan(cfg, sudut, x, y, barang) {
    if (cfg.baju === 'polos') { const k = WARNA[cfg.warna][1], f = 'M-21 -8V46Q-21 70 0 70Q21 70 21 46V-8';
      return G(`translate(${x} ${y}) rotate(${sudut}) scale(1.12 1)`, (barang ? G(`translate(0 52) rotate(${-sudut})`, BARANG[barang].g()) : '') + F(f + 'Q21 -22 0 -22Q-21 -22 -21 -8Z', k) + F('M8 0H21V46Q21 70 0 70Q10 62 8 40Z', gelap(k, .16)) + L(f, O, SW)); }
    const b = BAJU[cfg.baju], c = kainWarna(cfg), s = b.lengan ? b.lengan(c) : c, k = WARNA[cfg.warna][1];
    const isi = (barang ? G(`translate(0 50) rotate(${-sudut})`, BARANG[barang].g()) : '') + C(0, 48, 24, k, SW)
      + potong('M-24 0Q-24 -24 0 -24Q24 -24 24 0V22Q24 34 12 34H-12Q-24 34 -24 22Z', s, F('M8 -30H30V40H8Z', gelap(s, .16)));
    return G(`translate(${x} ${y}) rotate(${sudut})`, isi);
  }
  function kaki(cfg, v, x, dy, r, jauh) {
    if (cfg.baju === 'polos') { const k = WARNA[cfg.warna][1];
      return G(`translate(${x} ${416 + dy}) rotate(${r})`, P(v === 'samping' ? 'M-25 -24V36Q-25 52 -10 52H26Q40 52 38 38Q36 24 23 22V-24Z' : 'M-28 -24V34Q-28 52 -12 52H12Q28 52 28 34V-24Z', v === 'belakang' ? gelap(k, .1) : jauh ? gelap(k, .16) : k)); }
    const b = BAJU[cfg.baju], k = WARNA[cfg.warna][1], c = b.celana || kainWarna(cfg);
    const sp = v === 'samping' ? 'M-27 52V30Q-27 18 -14 18H12Q20 18 24 26Q46 28 46 46V52Z' : 'M-34 52V38Q-34 18 -14 18H14Q34 18 34 38V52Z';
    return G(`translate(${x} ${416 + dy}) rotate(${r})`, (b.pendek ? R(-22, -10, 44, 40, 8, k, SW) + R(-29, -26, 58, 34, 8, c, SW) : R(-27, -22, 54, 50, 8, c, SW)) + P(sp, b.sepatu));
  }
  const kainWarna = cfg => (KAIN[cfg.warnaBaju] || KAIN[BAJU[cfg.baju].warna])[1];

  const MATA = {
    bulat: ['Bulat', () => E(0, 0, 14, 20, O) + C(5, -8, 6, '#fff')],
    melotot: ['Melotot', i => C(0, 0, 25, '#fff', 7) + C(i ? -4 : 4, 2, 9, O)],
    ngantuk: ['Mengantuk', () => C(0, 0, 23, '#fff', 7) + C(0, 7, 9, O) + `<path d="M-23 0A23 23 0 0 1 23 0Z" fill="var(--k)" stroke="${O}" stroke-width="7" stroke-linejoin="round"/>`],
    curiga: ['Curiga', i => E(0, 6, 12, 12, O) + C(4, 2, 4, '#fff') + L(i ? 'M22 -18L-18 -6' : 'M-22 -18L18 -6', O, 10)],
    senang: ['Senang', () => L('M-18 8Q0 -22 18 8', O, 10)],
    beda: ['Besar sebelah', i => i ? C(0, 0, 17, '#fff', 7) + C(0, 0, 7, O) : C(0, -4, 29, '#fff', 7) + C(3, -2, 9, O)],
    titik: ['Titik', () => C(0, 2, 9, O)]
  };
  const MULUT = {
    senyum: ['Senyum', () => L('M-18 -4Q0 16 18 -4', O, 8)],
    datar: ['Datar', () => L('M-16 2H16', O, 8)],
    tawa: ['Tertawa', () => potong('M-25 -10H25Q24 20 0 20Q-24 20 -25 -10Z', '#7b2438', E(0, 20, 16, 10, '#f2798c'))],
    kaget: ['Kaget', () => E(0, 3, 10, 13, '#7b2438', 7)],
    gigi: ['Meringis', () => P('M-26 -9H26Q28 14 14 14H-14Q-28 14 -26 -9Z', '#fff', 7) + L('M-9 -8V13M9 -8V13', O, 5)],
    miring: ['Miring', () => L('M-18 8Q4 8 18 -6', O, 8)],
    kumis: ['Berkumis', () => P('M0 -8Q-14 -16 -26 -4Q-34 4 -42 -2Q-36 18 -16 14Q-4 12 0 4Q4 12 16 14Q36 18 42 -2Q34 4 26 -4Q14 -16 0 -8Z', '#5b3a2e', 6)]
  };
  // a, b = titik tengah mata; s = lebar mata jauh pada tampak samping
  const KACAMATA = {
    tanpa: ['Tanpa', () => ''],
    bulat: ['Bulat', (a, b, s, t) => t + E(a, 248, 34, 34, '#ffffff55', 8) + E(b, 248, 34 * s, 34, '#ffffff55', 8) + L(`M${a + 34} 244Q${(a + b) / 2 + 3} 236 ${b - 34 * s} 244`, O, 8)],
    hitam: ['Hitam', (a, b, s, t) => t + P(`M${a - 38} 226H${b + 38 * s}V246Q${b + 34 * s} 276 ${b} 276Q${b - 28 * s} 276 ${b - 32 * s} 246H${a + 32}Q${a + 28} 276 ${a} 276Q${a - 34} 276 ${a - 38} 246Z`, '#3a3150') + L(`M${a - 20} 240L${a - 8} 262M${b - 14 * s} 240L${b - 4} 262`, '#8f86ad', 8)],
    kotak: ['Kotak', (a, b, s, t) => t + R(a - 34, 222, 68, 50, 12, '#ffffff55') + R(b - 34 * s, 222, 68 * s, 50, 12, '#ffffff55') + `<g fill="none" stroke="#b8483a" stroke-width="11"><rect x="${a - 34}" y="222" width="68" height="50" rx="12"/><rect x="${b - 34 * s}" y="222" width="${68 * s}" height="50" rx="12"/><path d="M${a + 34} 240H${b - 34 * s}"/></g>`],
    monokel: ['Monokel', (a, b, s) => E(b, 248, 34 * s, 34, '#ffffff66') + `<ellipse cx="${b}" cy="248" rx="${34 * s}" ry="34" fill="none" stroke="${O}" stroke-width="15"/><ellipse cx="${b}" cy="248" rx="${34 * s}" ry="34" fill="none" stroke="#f0c65a" stroke-width="7"/>` + L(`M${b + 20 * s} 278Q${b + 34 * s} 300 ${b + 14 * s} 322`, '#f0c65a', 5)],
    penutup: ['Penutup mata', (a, b, s, t, g) => L(`M${g.l + 3} 226L${b} 238L${g.r - 3} 214`, O, 9) + P(`M${b - 32 * s} 224H${b + 30 * s}Q${b + 32 * s} 272 ${b} 276Q${b - 32 * s} 272 ${b - 32 * s} 224Z`, '#3a3150', 7)]
  };

  const lidah = (v, w, c) => v === 'belakang' ? '' : v === 'samping' ? P(`M10 14Q${w - 10} -4 ${w + 50} 24Q${w + 40} 42 ${w - 10} 34Q50 28 10 32Z`, c) : P('M-88 14Q0 -10 88 14Q80 44 0 44Q-80 44 -88 14Z', c);
  // titik (0,0) topi = tengah tepi atas badan
  const TOPI = {
    tanpa: ['Tanpa', null, () => ''],
    fedora: ['Fedora', '#6b4a3a', (v, w, c) => potong('M-80 2L-66 -78Q-58 -102 -28 -92Q0 -78 28 -92Q58 -102 66 -78L80 2Z', c, F('M40 -110H90V20H52Z', gelap(c, .2)) + F('M-100 -34H100V4H-100Z', '#b8483a') + L('M-100 -34H100', O, 7))
      + P('M-154 6Q-140 -16 -82 -8Q0 8 82 -8Q140 -16 154 6Q90 40 0 40Q-90 40 -154 6Z', c)],
    pet: ['Topi pet', '#8c7a5c', (v, w, c) => potong(`M${-w - 12} 16Q${-w - 30} -62 -20 -66Q${w + 30} -66 ${w + 12} 16Q0 34 ${-w - 12} 16Z`, c, L('M0 -70V30M-60 -80Q-84 -20 -66 30M60 -80Q84 -20 66 30', gelap(c, .3), 6)) + C(0, -64, 9, c, 7) + lidah(v, w, gelap(c, .14))],
    detektif: ['Topi detektif', '#a9743f', (v, w, c) => { const k = gelap(c, .34);
      return potong(`M${-w - 6} 20Q${-w - 10} -76 0 -78Q${w + 10} -76 ${w + 6} 20Q0 34 ${-w - 6} 20Z`, c, L('M-150 -52H150M-150 -20H150M-150 12H150M-80 -90V40M-40 -90V40M0 -90V40M40 -90V40M80 -90V40', k, 5))
        + P(`M${-w - 4} 10Q${-w - 2} -58 -14 -72Q-40 -22 -58 14Z`, terang(c, .14)) + P(`M${w + 4} 10Q${w + 2} -58 14 -72Q40 -22 58 14Z`, terang(c, .14))
        + P('M0 -78L-30 -96V-62ZM0 -78L30 -96V-62Z', '#b8483a', 7) + lidah(v, w, c); }],
    kupluk: ['Kupluk', '#b8483a', (v, w, c) => C(0, -84, 24, '#f6f1e7', SW) + potong(`M${-w - 5} 24Q${-w - 5} -74 0 -76Q${w + 5} -74 ${w + 5} 24Z`, c, F('M-160 -34H160V-14H-160Z', '#f6f1e7'))
      + potong(`M${-w - 10} 14Q${-w - 10} 0 ${-w + 4} 0H${w - 4}Q${w + 10} 0 ${w + 10} 14V22Q${w + 10} 36 ${w - 4} 36H${-w + 4}Q${-w - 10} 36 ${-w - 10} 22Z`, c, [-90, -60, -30, 0, 30, 60, 90].map(x => L(`M${x} 4V32`, gelap(c, .32), 6)).join(''))],
    baret: ['Baret', '#7a3b62', (v, w, c) => L('M-14 -58L-20 -78', O, 13) + P(`M${-w - 2} 18Q${-w - 48} -44 -30 -60Q${w + 26} -74 ${w + 24} -16Q${w + 22} 10 ${w - 4} 18Q0 34 ${-w - 2} 18Z`, c) + L(`M${-w - 8} -16Q${-w + 10} -38 -40 -42`, terang(c, .35), 8)],
    ranger: ['Topi penjelajah', '#b98b52', (v, w, c) => E(0, 8, 162, 23, c, SW) + potong('M-76 8Q-90 -84 -34 -102Q0 -84 34 -102Q90 -84 76 8Q0 24 -76 8Z', c, F('M44 -110H100V30H52Z', gelap(c, .2)) + F('M-100 -20Q0 -4 100 -20V30H-100Z', '#66793f') + L('M-100 -20Q0 -4 100 -20', O, 7)) + (v === 'belakang' ? '' : C(v === 'samping' ? 34 : 0, -4, 11, '#f0c65a', 6))],
    ember: ['Topi ember', '#3fb3a6', (v, w, c) => P('M-90 0L-74 -64Q-70 -78 -54 -78H54Q70 -78 74 -64L90 0Z', c) + L('M-70 -44Q0 -32 70 -44', terang(c, .45), 7) + P(`M-88 -10Q0 6 88 -10L${w + 32} 28Q0 56 ${-w - 32} 28Z`, terang(c, .14))],
    headphone: ['Headphone', '#dba32c', (v, w, c) => v === 'samping' ? L('M-40 72V-10', O, 30) + L('M-40 72V-10', '#4b4a5e', 14) + R(-72, 54, 62, 74, 27, c, SW) + R(-57, 71, 32, 40, 14, gelap(c, .2))
      : L(`M${-w - 6} 70V20Q${-w - 6} -24 ${-w + 44} -24H${w - 44}Q${w + 6} -24 ${w + 6} 20V70`, O, 30) + L(`M${-w - 6} 70V20Q${-w - 6} -24 ${-w + 44} -24H${w - 44}Q${w + 6} -24 ${w + 6} 20V70`, '#4b4a5e', 14) + R(-w - 28, 48, 38, 78, 17, c, SW) + R(w - 10, 48, 38, 78, 17, c, SW)]
  };

  // titik (0,0) barang = genggaman tangan
  const BARANG = {
    kaca: { nama: 'Kaca pembesar', g: () => L('M0 26V-30', O, 24) + L('M0 26V-30', '#b8483a', 10) + C(0, -62, 33, '#d8f1fb', 19) + `<circle cx="0" cy="-62" r="33" fill="none" stroke="#f0c65a" stroke-width="8"/>` + L('M-14 -68Q-10 -80 2 -80', '#fff', 7) },
    senter: { nama: 'Senter', g: () => F('M58 -24L98 -46V46L58 24Z', '#fff1a8aa') + R(-30, -13, 66, 26, 7, '#4b4a5e', 8) + P('M34 -13L54 -24V24L34 13Z', '#b8483a', 8) + R(52, -27, 13, 54, 6, '#fff1a8', 8) },
    tali: { nama: 'Tali', g: () => [-14, 0, 14].map(y => `<ellipse cx="0" cy="${y - 34}" rx="34" ry="17" fill="none" stroke="${O}" stroke-width="22"/><ellipse cx="0" cy="${y - 34}" rx="34" ry="17" fill="none" stroke="#dcb271" stroke-width="8"/>`).join('') }
  };

  function pose(gerak, t, v) {
    const w = t * 2 * Math.PI, s = Math.sin(w), c = Math.cos(w), sp = v === 'samping';
    if (gerak !== 'jalan') { // idle: tarik napas, lengan menyusul sedikit terlambat
      const e = Math.sin(w - .7) * 4, h = (1 - c) / 2;
      return { kL: [0, 0], kR: [0, 0], aL: sp ? 4 + e : 17 + e, aR: sp ? -8 - e : -17 - e, naik: 0, miring: 0, sy: .982 + h * .036, muka: -h * 3 };
    }
    if (sp) { const kk = x => [-Math.max(0, c * x) * 24, -s * x * 14, s * x * 36], q = c * c;
      return { kL: kk(1), kR: kk(-1), aL: Math.sin(w - .3) * 40, aR: -Math.sin(w - .3) * 40, naik: -q * 12, miring: 3 + Math.sin(2 * w) * 1.2, sy: .968 + q * .052, muka: -Math.cos(2 * w - .8) * 2 }; }
    const q = s * s, l = Math.sin(w - .3);
    return { kL: [-Math.max(0, s) * 26, 0], kR: [-Math.max(0, -s) * 26, 0], aL: 18 + l * 20, aR: -18 + l * 20, naik: -q * 12, miring: s * 4, sy: .968 + q * .052, muka: Math.cos(2 * w - .8) * 2 };
  }

  const arahKe = a => a === 'kanan' || a === 'kiri' ? 'samping' : a;

  // daftar bagian dari paling belakang ke paling depan; grup 'kaki' tidak ikut memantul
  function bagian(cfg, o = {}) {
    const v = arahKe(o.arah || 'depan'), g = geo(v), k = WARNA[cfg.warna][1], p = pose(o.gerak, o.t || 0, v);
    const sp = v === 'samping', bl = v === 'belakang', jln = o.gerak === 'jalan', brg = o.barang && BARANG[o.barang] ? o.barang : null;
    const a = sp ? 258 : 212, b = sp ? 326 : 300, s = sp ? .78 : 1, mx = sp ? 294 : 256;
    const h = [];
    const add = (id, grup, svg) => svg && h.push({ id, grup, svg });
    const kananS = brg ? (sp ? (cfg.baju === 'polos' ? -98 : -62) : -64) : p.aR, kananL = () => sp ? lengan(cfg, kananS, cfg.baju === 'polos' ? 318 : 300, 344, brg) : lengan(cfg, kananS, 366, 344, brg);
    if (sp) add('lengan-kanan', 'atas', kananL());
    if (bl) { add('lengan-kiri', 'atas', lengan(cfg, p.aL, 146, 344)); add('lengan-kanan', 'atas', kananL()); }
    add('kaki-kanan', 'kaki', kaki(cfg, v, (sp ? (jln ? 262 : 280) : 304) + (p.kR[2] || 0), p.kR[0], p.kR[1], sp));
    add('kaki-kiri', 'kaki', kaki(cfg, v, (sp ? (jln ? 246 : 232) : 208) + (p.kL[2] || 0), p.kL[0], p.kL[1]));
    add('badan', 'atas', badan(g, k));
    add('baju', 'atas', BAJU[cfg.baju].g(g, kainWarna(cfg)) + (cfg.lencana && !bl ? P(`M${g.m + g.d + 46} 356l20 -8l20 8v18q-2 16 -20 24q-18 -8 -20 -24Z`, '#f0c65a', 6) + C(g.m + g.d + 66, 372, 6, '#2f5d86') : ''));
    if (!bl) {
      const M = MATA[cfg.mata][1], kedip = L('M-12 3Q0 9 12 3', O, 8);
      add('mata', 'atas', `<g style="--k:${gelap(k, .12)}">` + G(`translate(${a} ${246 + p.muka})`, o.kedip ? kedip : M(0)) + G(`translate(${b} ${246 + p.muka}) scale(${s} 1)`, o.kedip ? kedip : M(1)) + '</g>');
      add('mulut', 'atas', G(`translate(${mx} ${290 + p.muka}) scale(${sp ? .9 : 1} 1)`, MULUT[cfg.mulut][1]()));
      add('kacamata', 'atas', KACAMATA[cfg.kacamata][1](a, b, s, sp ? L(`M${g.l + 4} 240L${a - 30} 244`, O, 9) : L(`M${g.l + 4} 240H${a - 30}M${b + 30} 240H${g.r - 4}`, O, 9), g));
    } else if (cfg.kacamata === 'penutup') add('kacamata', 'atas', L(`M${g.l + 3} 214L${g.r - 3} 226`, O, 9));
    const T = TOPI[cfg.topi];
    add('topi', 'atas', T[1] ? G(`translate(256 ${ATAS})`, T[2](v, g.w, T[1])) : '');
    if (sp) add('lengan-kiri', 'atas', lengan(cfg, p.aL, cfg.baju === 'polos' ? 238 : 226, 346));
    if (!sp && !bl) { add('lengan-kiri', 'atas', lengan(cfg, p.aL, 146, 344)); add('lengan-kanan', 'atas', kananL()); }
    return { h, p };
  }

  const bungkus = (isi, atr = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${atr}>${isi}</svg>`;
  function isi(cfg, o = {}) {
    const { h, p } = bagian(cfg, o);
    const T = `translate(0 ${p.naik}) rotate(${p.miring} 256 440) translate(${256 * (1 - 1 / p.sy)} ${440 * (1 - p.sy)}) scale(${1 / p.sy} ${p.sy})`;
    const s = h.filter(b => !o.hanya || b.id === o.hanya).map(b => `<g data-bagian="${b.id}"${b.grup === 'atas' ? ` transform="${T}"` : ''}>${b.svg}</g>`).join('');
    const bay = o.bayangan === false ? '' : E(256, 470, 122, 17, '#1d142766');
    return bay + (o.arah === 'kiri' ? G('translate(512 0) scale(-1 1)', s) : s);
  }
  const svg = (cfg, o = {}) => bungkus(isi(cfg, o), o.atr);
  // korban/tersingkir: garis kapur dari siluet karakter (GDD 4.8)
  function kapur(cfg, atr) {
    const id = 'kp' + (++n);
    return bungkus(`<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="9" result="b"/><feComposite in="b" in2="SourceAlpha" operator="out" result="c"/><feFlood flood-color="#fff"/><feComposite in2="c" operator="in" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2"/><feDisplacementMap in="d" scale="7"/></filter><g filter="url(#${id})">${G('rotate(-78 256 290)', isi(cfg, { bayangan: false, gerak: 'jalan', t: .25 }))}</g>`, atr);
  }

  const dasar = { warna: 'tomat', mata: 'bulat', mulut: 'senyum', baju: 'trench', warnaBaju: 'pasir', topi: 'fedora', kacamata: 'tanpa' };
  root.Karakter = { WARNA, KAIN, BAJU, MATA, MULUT, KACAMATA, TOPI, BARANG, dasar, bagian, svg, kapur, bungkus };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
