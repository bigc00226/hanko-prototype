'use strict';
/* =========================================================
   SVGイラスト（写真の仮置き）
   images/ フォルダに同じIDの画像を置くと自動で差し替わります
   ========================================================= */
let UIDN = 0;
const uid = () => 'u' + (++UIDN);
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }

const MATG = {
  tsuge: { stops: [[0, '#a3732c'], [.2, '#d7ae63'], [.42, '#efd396'], [.68, '#cfa257'], [1, '#8f621f']], top: '#e6c682', edge: '#b88f46', side: '#9a6c28', tex: '#7a5320' },
  kuro: { stops: [[0, '#050505'], [.22, '#2d2d2d'], [.4, '#4d4d4d'], [.62, '#1a1a1a'], [1, '#000']], top: '#2a2a2a', edge: '#0d0d0d', side: '#0b0b0b', tex: '#666' },
  shima: { stops: [[0, '#c4ad83'], [.22, '#ecdfc2'], [.42, '#fbf4e3'], [.68, '#e4d2ae'], [1, '#b39b72']], top: '#efe3c8', edge: '#c9b48e', side: '#b39b72', tex: '#3f2f20' },
  shiro: { stops: [[0, '#cfb88a'], [.22, '#f0e2c4'], [.42, '#fffaf0'], [.68, '#ecdcbb'], [1, '#c3aa78']], top: '#f6ebd3', edge: '#d6c097', side: '#c4ad80', tex: '#b08a4a' }
};
const lg = (id, m, vert) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vert ? 0 : 1}" y2="${vert ? 1 : 0}">${MATG[m].stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

function texture(m, w, h, u, clip) {
  const g = MATG[m], r = rng(parseInt(u.slice(1), 10) * 7919 + 13);
  let s = '';
  if (m === 'shima') {
    const n = 5 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const x = r() * w, a = (r() - .5) * w * .5, b = (r() - .5) * w * .5, c = (r() - .5) * w * .3;
      s += `<path d="M${x.toFixed(1)},0 C${(x + a).toFixed(1)},${(h * .33).toFixed(1)} ${(x + b).toFixed(1)},${(h * .66).toFixed(1)} ${(x + c).toFixed(1)},${h}" stroke="${g.tex}" stroke-width="${(1 + r() * w * .09).toFixed(1)}" opacity="${(.25 + r() * .45).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
    }
  } else if (m === 'tsuge' || m === 'shiro') {
    const n = m === 'tsuge' ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const x = (i + .5) / n * w + (r() - .5) * 6;
      s += `<path d="M${x.toFixed(1)},0 C${(x + 3).toFixed(1)},${h * .4} ${(x - 3).toFixed(1)},${h * .7} ${x.toFixed(1)},${h}" stroke="${g.tex}" stroke-width=".7" opacity="${m === 'tsuge' ? .16 : .1}" fill="none"/>`;
    }
  }
  return s ? `<g clip-path="url(#${clip})">${s}</g>` : '';
}

/* 立てた印鑑（丸） */
function cylinder(m, x, y, w, h) {
  const u = uid(), g = MATG[m], ry = w * .16;
  const body = `M0,${ry} L0,${h - ry} A${w / 2},${ry} 0 0 0 ${w},${h - ry} L${w},${ry} Z`;
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><defs>${lg('l' + u, m)}<clipPath id="c${u}"><path d="${body}"/></clipPath></defs>
  <path d="${body}" fill="url(#l${u})"/>${texture(m, w, h, u, 'c' + u)}
  <rect x="${(w * .2).toFixed(1)}" y="${ry}" width="${Math.max(2, w * .06).toFixed(1)}" height="${(h - 2 * ry).toFixed(1)}" fill="#fff" opacity="${m === 'kuro' ? .2 : .32}"/>
  <ellipse cx="${w / 2}" cy="${ry}" rx="${w / 2}" ry="${ry}" fill="${g.top}" stroke="${g.edge}" stroke-width=".8"/>
  <ellipse cx="${w / 2}" cy="${ry}" rx="${w * .38}" ry="${ry * .72}" fill="none" stroke="#fff" stroke-opacity=".18"/>
  <circle cx="${w / 2}" cy="${(ry * 2.7).toFixed(1)}" r="${Math.max(1.4, w * .03).toFixed(1)}" fill="${m === 'kuro' ? '#777' : 'rgba(80,50,20,.35)'}"/></g>`;
}
/* 立てた印鑑（角） */
function prism(m, x, y, w, h) {
  const u = uid(), g = MATG[m], d = w * .26;
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><defs>${lg('l' + u, m)}<clipPath id="c${u}"><rect x="0" y="${d}" width="${w}" height="${h - d}"/></clipPath></defs>
  <rect x="0" y="${d}" width="${w}" height="${h - d}" fill="url(#l${u})"/>${texture(m, w, h, u, 'c' + u)}
  <polygon points="${w},${d} ${w + d},0 ${w + d},${h - d} ${w},${h}" fill="${g.side}"/>
  <polygon points="0,${d} ${d},0 ${w + d},0 ${w},${d}" fill="${g.top}" stroke="${g.edge}" stroke-width=".8"/>
  <rect x="${(w * .16).toFixed(1)}" y="${d}" width="${Math.max(2, w * .06).toFixed(1)}" height="${h - d}" fill="#fff" opacity="${m === 'kuro' ? .18 : .3}"/></g>`;
}
/* 寝かせた印鑑 */
function lying(m, cx, cy, len, w, rot) {
  return `<g transform="rotate(${rot} ${cx} ${cy}) translate(${cx - w / 2} ${cy - len / 2})">${cylinder(m, 0, 0, w, len)}</g>`;
}
const shadow = (cx, cy, rx, op = .22) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${(rx * .22).toFixed(1)}" fill="#2a1d12" opacity="${op}"/>`;
const svg = (vb, inner, cls = '') => `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" class="${cls}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const bgGrad = (id, a, b, radial) => radial
  ? `<radialGradient id="${id}" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`
  : `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const art = {
  /* 商品画像の仮置き：印鑑を実寸比で並べる */
  product(p, m) {
    m = m || p.art;
    const u = uid(), W = 400, H = 400, single = !p.isSet;
    const ppm = single ? 5 : 3.4, L = single ? 236 : 200, gap = 26;
    const sizes = p.combos[Math.min(p.def, p.combos.length - 1)];
    const items = p.seals.map((sk, i) => { const sq = SEAL[sk].shape === 'square'; const w = sizes[i] * ppm; return { sq, w, h: sq ? L * .78 : L, ext: sq ? w * .26 : 0 }; });
    const tw = items.reduce((a, it) => a + it.w + it.ext, 0) + gap * (items.length - 1);
    let x = (W - tw) / 2; const base = 318;
    const co = p.cat === 'c';
    let s = `<defs>${bgGrad('b' + u, co ? '#eef2f5' : '#f8f2e7', co ? '#cfd9e2' : '#e6d8bf', true)}</defs><rect width="${W}" height="${H}" fill="url(#b${u})"/>`;
    s += `<circle cx="${co ? 300 : 292}" cy="118" r="62" fill="none" stroke="#b5382a" stroke-width="5" opacity=".1"/><circle cx="${co ? 300 : 292}" cy="118" r="48" fill="none" stroke="#b5382a" stroke-width="2" opacity=".08"/>`;
    s += `<rect x="0" y="${base + 6}" width="${W}" height="${H - base}" fill="${co ? '#b9c6d2' : '#d9c7a6'}" opacity=".45"/>`;
    items.forEach(it => { s += shadow(x + (it.w + it.ext) / 2, base + 2, (it.w + it.ext) * .62); s += it.sq ? prism(m, x, base - it.h, it.w, it.h) : cylinder(m, x, base - it.h, it.w, it.h); x += it.w + it.ext + gap; });
    return svg(`0 0 ${W} ${H}`, s);
  },
  /* 素材画像の仮置き */
  material(m) {
    const u = uid(), g = MATG[m];
    let s = `<defs>${bgGrad('b' + u, '#f6f1e7', '#e7dcc8', true)}<radialGradient id="f${u}" cx="40%" cy="38%" r="70%">${g.stops.map(([o, c], i) => `<stop offset="${[0, .3, .55, .8, 1][i]}" stop-color="${c}"/>`).join('')}</radialGradient><clipPath id="k${u}"><circle cx="330" cy="150" r="92"/></clipPath></defs>`;
    s += `<rect width="500" height="300" fill="url(#b${u})"/>`;
    s += shadow(150, 262, 46) + cylinder(m, 110, 40, 80, 222);
    s += shadow(330, 252, 92, .16) + `<circle cx="330" cy="150" r="92" fill="url(#f${u})" stroke="${g.edge}" stroke-width="2"/>`;
    if (m === 'shima') { const r = rng(m.length * 99 + 7); let t = ''; for (let i = 0; i < 7; i++) { const x = 240 + r() * 180; t += `<path d="M${x},40 C${x + 30},110 ${x - 30},190 ${x + 10},260" stroke="${g.tex}" stroke-width="${3 + r() * 9}" opacity="${.3 + r() * .4}" fill="none" stroke-linecap="round"/>`; } s += `<g clip-path="url(#k${u})">${t}</g>`; }
    if (m === 'tsuge') { let t = ''; for (let i = 0; i < 9; i++) t += `<circle cx="318" cy="160" r="${10 + i * 11}" fill="none" stroke="${g.tex}" stroke-width=".8" opacity=".18"/>`; s += `<g clip-path="url(#k${u})">${t}</g>`; }
    s += `<ellipse cx="300" cy="112" rx="34" ry="16" fill="#fff" opacity="${m === 'kuro' ? .14 : .3}" transform="rotate(-30 300 112)"/>`;
    return svg('0 0 500 300', s);
  },
  /* 大バナー（トップ） */
  hero() {
    const u = uid();
    let s = `<defs>${bgGrad('b' + u, '#3a2a1e', '#110b07')}<radialGradient id="l${u}" cx="28%" cy="18%" r="70%"><stop offset="0" stop-color="#ffe9c4" stop-opacity=".38"/><stop offset="1" stop-color="#ffe9c4" stop-opacity="0"/></radialGradient>${bgGrad('w' + u, '#6a4a2f', '#33231a')}</defs>`;
    s += `<rect width="800" height="900" fill="url(#b${u})"/><rect y="560" width="800" height="340" fill="url(#w${u})"/>`;
    for (let i = 0; i < 14; i++) s += `<path d="M0,${580 + i * 22} C200,${570 + i * 22} 500,${600 + i * 22} 800,${585 + i * 22}" stroke="#1f150e" stroke-width="1" opacity=".35" fill="none"/>`;
    s += `<g transform="rotate(-6 250 610)"><rect x="90" y="560" width="330" height="200" fill="#f4ecdc"/><rect x="90" y="560" width="330" height="200" fill="none" stroke="#d8ccb4"/>
      <circle cx="255" cy="655" r="54" fill="none" stroke="#b5382a" stroke-width="7" opacity=".85"/><circle cx="255" cy="655" r="40" fill="none" stroke="#b5382a" stroke-width="2.5" opacity=".7"/>
      <path d="M232,630 h46 M232,650 h46 M232,670 h46 M255,620 v70" stroke="#b5382a" stroke-width="5" opacity=".55"/></g>`;
    s += shadow(560, 600, 80, .45) + cylinder('kuro', 495, 220, 130, 384);
    s += shadow(660, 650, 70, .35) + lying('shiro', 650, 640, 260, 52, 72);
    s += `<g transform="rotate(-24 520 760)"><rect x="380" y="752" width="250" height="12" rx="4" fill="#8b6a46"/><polygon points="630,752 690,758 630,764" fill="#cfd4d8"/></g>`;
    s += `<rect width="800" height="900" fill="url(#l${u})"/>`;
    return svg('0 0 800 900', s);
  },
  /* お祝いシーン */
  scene(key) {
    const u = uid();
    const C = { birth: ['#fbe9e2', '#f1cfc3'], grad: ['#e3eaf0', '#c4d1dc'], wedding: ['#f8f3ea', '#eadfca'], company: ['#2d4458', '#18232e'], craft: ['#3a2a1e', '#140d08'] }[key] || ['#eee', '#ccc'];
    let s = `<defs>${bgGrad('b' + u, C[0], C[1], true)}</defs><rect width="640" height="360" fill="url(#b${u})"/>`;
    const box = (x, y, w, h) => `<rect x="${x + 6}" y="${y + 10}" width="${w}" height="${h}" rx="6" fill="#000" opacity=".12"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#ead6ad"/><rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" rx="4" fill="#f6ead0" stroke="#d5bb88"/>`;
    if (key === 'birth') {
      for (let i = 0; i < 9; i++) s += `<circle cx="${60 + i * 66}" cy="${60 + (i % 3) * 26}" r="${8 + (i % 4) * 4}" fill="#fff" opacity=".45"/>`;
      s += box(190, 150, 260, 150) + lying('tsuge', 320, 225, 170, 40, 90);
      s += `<path d="M190,225 h260" stroke="#e7a7a0" stroke-width="10" opacity=".7"/><circle cx="470" cy="120" r="34" fill="#fff" opacity=".7"/><circle cx="458" cy="114" r="4" fill="#d58c84"/><circle cx="482" cy="114" r="4" fill="#d58c84"/>`;
    } else if (key === 'grad') {
      s += `<g transform="rotate(-8 230 210)"><rect x="110" y="120" width="230" height="170" fill="#fff"/><path d="M135,160 h180 M135,185 h180 M135,210 h140 M135,235 h160" stroke="#c9d3dc" stroke-width="6"/></g>`;
      s += shadow(430, 300, 40) + cylinder('kuro', 400, 110, 60, 190) + shadow(510, 300, 30) + cylinder('kuro', 488, 150, 44, 150);
      for (let i = 0; i < 10; i++) s += `<ellipse cx="${80 + i * 58}" cy="${40 + (i % 4) * 28}" rx="7" ry="4.5" fill="#f2b8c6" opacity=".85" transform="rotate(${i * 37} ${80 + i * 58} ${40 + (i % 4) * 28})"/>`;
    } else if (key === 'wedding') {
      s += box(160, 140, 250, 150) + lying('shiro', 285, 215, 170, 40, 90);
      s += `<circle cx="470" cy="190" r="32" fill="none" stroke="#c9a24c" stroke-width="7"/><circle cx="505" cy="205" r="30" fill="none" stroke="#d9b968" stroke-width="6"/>`;
      for (let i = 0; i < 6; i++) s += `<circle cx="${110 + (i % 3) * 22}" cy="${110 + Math.floor(i / 3) * 22}" r="13" fill="#fff" stroke="#efe5d2"/>`;
      s += `<circle cx="132" cy="121" r="6" fill="#f2d98e"/>`;
    } else if (key === 'company') {
      s += `<rect x="70" y="80" width="260" height="210" fill="#f5f2ea" transform="rotate(-5 200 185)"/><g transform="rotate(-5 200 185)"><path d="M95,120 h200 M95,145 h200 M95,170 h160" stroke="#c8c2b4" stroke-width="6"/><rect x="230" y="220" width="70" height="46" fill="none" stroke="#b5382a" stroke-width="4"/></g>`;
      s += shadow(420, 300, 36, .4) + cylinder('kuro', 390, 100, 60, 200) + shadow(492, 300, 30, .4) + cylinder('kuro', 466, 130, 54, 170) + shadow(570, 300, 38, .4) + prism('kuro', 534, 150, 62, 150);
      s += `<path d="M0,330 H640" stroke="#c9a24c" stroke-width="2" opacity=".5"/>`;
    } else if (key === 'craft') {
      s += `<rect y="250" width="640" height="110" fill="#4a3322"/>` + shadow(300, 260, 40, .5) + cylinder('tsuge', 270, 90, 60, 170);
      s += `<g transform="rotate(-18 420 240)"><rect x="350" y="236" width="190" height="9" rx="3" fill="#8b6a46"/><polygon points="540,236 580,240 540,245" fill="#cfd4d8"/></g><circle cx="180" cy="220" r="44" fill="none" stroke="#cfd4d8" stroke-width="6"/><rect x="120" y="255" width="60" height="10" rx="4" fill="#cfd4d8" transform="rotate(35 150 260)"/>`;
      s += `<rect width="640" height="360" fill="url(#b${u})" opacity=".15"/>`;
    }
    return svg('0 0 640 360', s);
  },
  /* ケース・付属品 */
  caseArt(key) {
    const u = uid();
    const C = { std: ['#1e1e1e', '#3a3a3a', '#c9a24c'], leather: ['#5a3a24', '#7a5236', '#d7b58a'], chirimen: ['#d98c9a', '#efb3bf', '#fff'], kokutan: ['#2a1a10', '#4b3121', '#a8875a'] }[key] || ['#333', '#555', '#ccc'];
    let s = `<defs>${bgGrad('b' + u, '#f7f2e9', '#e8decd', true)}<linearGradient id="k${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C[1]}"/><stop offset="1" stop-color="${C[0]}"/></linearGradient></defs><rect width="200" height="200" fill="url(#b${u})"/>`;
    s += shadow(100, 150, 74, .2) + `<rect x="28" y="78" width="144" height="64" rx="${key === 'kokutan' ? 6 : 30}" fill="url(#k${u})"/><path d="M28,108 H172" stroke="${C[2]}" stroke-width="2" opacity=".8"/>`;
    if (key === 'leather') s += `<rect x="36" y="86" width="128" height="48" rx="24" fill="none" stroke="${C[2]}" stroke-dasharray="4 4" opacity=".7"/>`;
    if (key === 'chirimen') for (let i = 0; i < 8; i++) s += `<circle cx="${44 + i * 16}" cy="${92 + (i % 2) * 30}" r="4" fill="#fff" opacity=".8"/>`;
    if (key === 'kokutan') for (let i = 0; i < 5; i++) s += `<path d="M30,${84 + i * 12} C80,${80 + i * 12} 120,${90 + i * 12} 170,${84 + i * 12}" stroke="#1a0f08" opacity=".5" fill="none"/>`;
    return svg('0 0 200 200', s);
  },
  addonArt(key) {
    const u = uid();
    let s = `<defs>${bgGrad('b' + u, '#f7f2e9', '#e8decd', true)}</defs><rect width="200" height="200" fill="url(#b${u})"/>`;
    if (key === 'shuniku') s += shadow(100, 150, 64) + `<ellipse cx="100" cy="128" rx="62" ry="22" fill="#2a1a10"/><rect x="38" y="104" width="124" height="24" fill="#3b2516"/><ellipse cx="100" cy="104" rx="62" ry="22" fill="#4b3121"/><ellipse cx="100" cy="104" rx="48" ry="16" fill="#c0392b"/>`;
    else if (key === 'mat') s += shadow(100, 150, 70) + `<polygon points="30,130 110,150 172,112 92,94" fill="#1f1f1f"/><ellipse cx="102" cy="120" rx="18" ry="8" fill="none" stroke="#c0392b" stroke-width="3"/>`;
    else if (key === 'kiri') s += shadow(100, 150, 72) + `<rect x="40" y="86" width="120" height="60" rx="4" fill="#ead6ad"/><path d="M40,116 H160 M100,86 V146" stroke="#2c4a64" stroke-width="14"/><circle cx="100" cy="116" r="12" fill="#2c4a64"/>`;
    return svg('0 0 200 200', s);
  },
  /* 小さな印鑑アイコン */
  mini(sk, m = 'kuro') {
    const sq = SEAL[sk].shape === 'square';
    return `<svg viewBox="0 0 40 60" aria-hidden="true" class="mini-seal">${sq ? prism(m, 9, 12, 18, 40) : cylinder(m, 12, 6, 16, 50)}</svg>`;
  }
};

/* 会社印の配置図（図解）。実際の書体ではなく、外側・中央の文字の配置を示す */
function sealDiagram(sk, s, small) {
  const S0 = SEAL[sk], sz = small ? 132 : 200;
  const color = '#b5382a', font = 'Shippori Mincho, Yu Mincho, serif';
  if (S0.shape === 'square') {
    const chars = [...(s.face || '')];
    const n = chars.length || 1;
    const cols = s.layout === 'auto' ? Math.max(1, Math.ceil(n / Math.ceil(Math.sqrt(n)))) : +s.layout;
    const base = Math.floor(n / cols), extra = n % cols;
    const counts = Array.from({ length: cols }, (_, j) => base + (j < extra ? 1 : 0));
    const maxC = Math.max(...counts, 1), area = 146, cw = area / cols, fs = Math.min(cw, area / maxC) * .9;
    let t = '', k = 0;
    counts.forEach((c, j) => {
      const x = 100 + area / 2 - cw * (j + .5);
      for (let r = 0; r < c; r++) { const y = 100 - area / 2 + (area / c) * (r + .5); t += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${esc(chars[k++] || '')}</text>`; }
    });
    const v = uid();
    return `<svg viewBox="0 0 200 200" width="${sz}" height="${sz}" class="diag" aria-label="角印の配置図"><defs>${inkFilter(v)}</defs><rect x="10" y="10" width="180" height="180" rx="4" fill="#fff"/><g filter="url(#k${v})"><rect x="10" y="10" width="180" height="180" rx="4" fill="none" stroke="${color}" stroke-width="6"/><g fill="${color}" font-family="${font}" font-weight="700" font-size="${fs.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${t}</g></g></svg>`;
  }
  const u = uid(), R = 92, r = 52, rr = r + 6;
  const outer = s.outer || '';
  const n = [...outer].length || 1;
  const len = 2 * Math.PI * rr * .8;
  const fs = Math.min(R - r - 12, len / n * .86);
  const center = [...(s.center === 'その他' ? (s.centerFree || '') : (s.center || ''))];
  const m = center.length || 1;
  const cols = m <= 2 ? 1 : m <= 6 ? 2 : 3, rows = Math.ceil(m / cols);
  const area = 70, cell = Math.min(area / cols, area / rows), cfs = cell * .9;
  let ct = '';
  center.forEach((ch, i) => { const j = Math.floor(i / rows), k = i % rows; const x = 100 + (cols / 2 - j - .5) * cell, y = 100 + (k - rows / 2 + .5) * cell; ct += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${esc(ch)}</text>`; });
  return `<svg viewBox="0 0 200 200" width="${sz}" height="${sz}" class="diag" aria-label="丸印の配置図"><defs><path id="p${u}" d="M100,${100 + rr} A${rr},${rr} 0 1 1 100,${100 - rr} A${rr},${rr} 0 1 1 100,${100 + rr}"/>${inkFilter(u)}</defs>
  <circle cx="100" cy="100" r="${R}" fill="#fff"/><g filter="url(#k${u})"><circle cx="100" cy="100" r="${R}" fill="none" stroke="${color}" stroke-width="6"/><circle cx="100" cy="100" r="${r}" fill="none" stroke="${color}" stroke-width="2.6"/>
  <text fill="${color}" font-family="${font}" font-weight="700" font-size="${fs.toFixed(1)}"><textPath href="#p${u}" startOffset="50%" text-anchor="middle" textLength="${outer ? len.toFixed(1) : 0}" lengthAdjust="spacing">${esc(outer)}</textPath></text>
  <g fill="${color}" font-family="${font}" font-weight="700" font-size="${cfs.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${ct}</g></g></svg>`;
}

/* 朱肉で押したようなかすれ（ごく控えめ） */
const inkFilter = u => `<filter id="k${u}" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="1" seed="11" result="s"/><feColorMatrix in="s" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.4 0 0 0 1.6" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>`;

/* 個人印の印影イメージ。文字の並び（縦書き・横書き、姓と名の行分け）を確かめるための表示で、
   実際の字形は職人が手書きで字入れします（ここでは明朝体で代用）。
   o = { dir: 'tate' | 'yoko' | 'auto', split: 姓の文字数（2行に分けるときの区切り）, size: 表示px } */
function stampSVG(text, o = {}) {
  const chars = [...(text || '')].slice(0, 12), n = chars.length, u = uid();
  const sz = o.size || 104, col = '#c13a2a', Ri = 77, yoko = o.dir === 'yoko';
  let groups = [];
  if (n) {
    const k = n <= 3 ? 1 : n <= 6 ? 2 : 3;
    if (k === 1) groups = [chars];
    else if (k === 2) { const sp = o.split > 0 && o.split < n && Math.abs(o.split - n / 2) <= 1.5 ? o.split : Math.ceil(n / 2); groups = [chars.slice(0, sp), chars.slice(sp)]; }
    else { const per = Math.ceil(n / 3); groups = [chars.slice(0, per), chars.slice(per, per * 2), chars.slice(per * 2)]; }
  }
  const k = groups.length, g = k ? (2 * Ri * .86) / k : 0;
  const offs = groups.map((_, j) => ((k - 1) / 2 - j) * g);
  const lens = offs.map(off => 2 * Math.sqrt(Math.max(Ri * Ri - off * off, 0)) * .9);
  const fs = k ? Math.min(...groups.map((gr, j) => Math.min(g, lens[j] / gr.length))) * .9 : 0;
  let t = '';
  groups.forEach((gr, j) => {
    const step = lens[j] / gr.length;
    const along = Math.min(Math.max(step * .92 / fs, 1), 1.45), cross = Math.min(Math.max(g * .9 / fs, 1), 1.25);
    gr.forEach((ch, r) => {
      const a = -lens[j] / 2 + step * (r + .5);
      const x = yoko ? 100 - a : 100 + offs[j], y = yoko ? 100 - offs[j] : 100 + a;
      t += `<text transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(yoko ? along : cross).toFixed(2)} ${(yoko ? cross : along).toFixed(2)})">${esc(ch)}</text>`;
    });
  });
  return `<svg viewBox="0 0 200 200" width="${sz}" height="${sz}" class="stamp" role="img" aria-label="印影イメージ：${esc(text || '')}"><defs>${inkFilter(u)}</defs><circle cx="100" cy="100" r="95" fill="#fff"/>
    <g filter="url(#k${u})"><circle cx="100" cy="100" r="91" fill="none" stroke="${col}" stroke-width="6.5"/><g fill="${col}" font-family="Shippori Mincho, Yu Mincho, serif" font-weight="700" font-size="${fs.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${t}</g></g></svg>`;
}

const LOGO = `<svg viewBox="0 0 40 40" class="logo-mark" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="8" fill="#b5382a"/><rect x="5.5" y="5.5" width="29" height="29" rx="5.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/><text x="20" y="27.6" text-anchor="middle" font-family="Shippori Mincho, Yu Mincho, serif" font-size="19" font-weight="700" fill="#fff">印</text></svg>`;

const ICON = {
  cart: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.2l2.1 11h10.4l2-8H6.3"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  gift: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M2.5 9h19M12 9v11M12 9c-1.5-3.5-5-4-5-1.6C7 9 12 9 12 9zM12 9c1.5-3.5 5-4 5-1.6C17 9 12 9 12 9z"/></svg>',
  print: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 9V3.5h10V9M7 17H4.5V9.5h15V17H17"/><rect x="7" y="14" width="10" height="6.5"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  zoom: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M11 8.5v5M8.5 11h5"/></svg>'
};
