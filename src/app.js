'use strict';
/* =========================================================
   基本ヘルパー
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yen = n => '¥' + Number(n || 0).toLocaleString('ja-JP');
const mm = n => Number(n).toFixed(1) + 'mm';
const clone = o => JSON.parse(JSON.stringify(o));
const NUM = ['①', '②', '③', '④'];
const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, path, v) { const ks = path.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; }
const ALL_SCENES = SCENES.concat([SCENE_CO]);

/* 商品データの初期化（単品はサイズを組み合わせ扱いにして処理を共通化） */
const P = {};
PRODUCTS.forEach(p => {
  p.cat = p.t[0]; p.isSet = p.seals.length > 1;
  if (!p.combos) { const s = SEAL[p.seals[0]]; p.combos = s.sizes.map(x => [x]); p.tags = s.tags; p.def = s.def; }
  else p.def = p.cat === 'p' ? 1 : 0;
  P[p.id] = p;
});
const PERSONAL_SINGLE = ['jitsuin', 'ginkou', 'mitome'], PERSONAL_SET = ['set-jg', 'set-gm', 'set-jm', 'set-jgm'];
const COMPANY_SINGLE = ['c-jitsuin', 'c-ginkou', 'c-kaku', 'c-mitome'], COMPANY_SET = ['c-set-jg', 'c-set-jk', 'c-set-jgk'];

/* =========================================================
   状態（ブラウザに保存）
   ========================================================= */
const KEY = 'inbo-proto-v1';
const S = { cart: [], orders: [], drafts: {}, prefs: { frame: null, dev: false, intro: false }, seq: 10024 };
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) { S.cart = d.cart || []; S.orders = d.orders || []; S.drafts = d.drafts || {}; Object.assign(S.prefs, d.prefs || {}); S.seq = d.seq || S.seq; }
  } catch (e) { /* 保存領域が使えない環境ではメモリのみ */ }
  if (!S.orders.length) S.orders = seedOrders();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* noop */ } }
let saveT; function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 300); }

/* =========================================================
   価格・表示用テキスト
   ========================================================= */
const sealPrice = (sk, m, size) => { const s = SEAL[sk]; return s.price[m][s.sizes.indexOf(size)]; };
const singlesSum = (p, m, ci) => p.seals.reduce((a, sk, i) => a + sealPrice(sk, m, p.combos[ci][i]), 0);
const basePrice = (p, m, ci) => { const s = singlesSum(p, m, ci); return p.isSet ? Math.floor(s * p.disc / 100) * 100 : s; };
const minPrice = p => Math.min(...MAT_ORDER.flatMap(m => p.combos.map((c, i) => basePrice(p, m, i))));
const maxPrice = p => Math.max(...MAT_ORDER.flatMap(m => p.combos.map((c, i) => basePrice(p, m, i))));
const caseList = p => CASES[p.cat];
const caseOf = (p, k) => caseList(p).find(c => c.key === k) || caseList(p)[0];
const shapeLabel = sk => SEAL[sk].shape === 'square' ? '角' : '丸';
const comboLabel = (p, ci) => p.combos[ci].map(mm).join('＋');
const comboDetail = (p, ci) => p.isSet ? p.seals.map((sk, i) => `${SEAL[sk].short}${mm(p.combos[ci][i])}`).join('・') : `${mm(p.combos[ci][0])}（${shapeLabel(p.seals[0])}）`;
const sealLabel = (p, i) => (p.isSet ? NUM[i] : '') + SEAL[p.seals[i]].short;
const relLabel = k => (RELATIONS.find(r => r[0] === k) || ['', ''])[1];
const dirLabel = k => (DIRS.find(r => r[0] === k) || ['', ''])[1];
const layoutLabel = k => (LAYOUTS.find(r => r[0] === k) || ['', ''])[1];
const centerText = s => s.center === 'その他' ? (s.centerFree || '') : (s.center || '');
const companyFull = c => !c.name ? '' : c.kaku.startsWith('その他') ? c.name : c.pos === 'pre' ? c.kaku + c.name : c.name + c.kaku;
const luckText = (s, p) => s.luckAuto ? '職人におまかせ' : s.luck.length ? s.luck.join('、') : (p && p.cat === 'c' ? '指定なし' : '未選択');
const caseText = (p, s) => { const c = caseOf(p, s.case); return c.name + (c.colors.length > 1 ? `（${s.caseColor}）` : ''); };
const engraveKey = s => { const S0 = SEAL[s.sk]; return S0.cat === 'p' ? s.text : S0.shape === 'square' ? s.face : `外側「${s.outer}」中央「${centerText(s)}」`; };
function engraveLine(s) {
  const S0 = SEAL[s.sk];
  if (S0.cat === 'p') return `${S0.short}に彫る文字：${s.text || '（未入力）'}`;
  if (S0.shape === 'square') return `${S0.short}に彫る文字：${s.face || '（未入力）'}`;
  return `${S0.short}に彫る文字：外側「${s.outer || '—'}」／中央「${centerText(s) || '—'}」`;
}
function priceLines(p, d) {
  const L = [[`${p.title}（${MAT[d.material].name}・${comboLabel(p, d.combo)}）`, basePrice(p, d.material, d.combo)]];
  d.seals.forEach((s, i) => { const c = caseOf(p, s.case); if (c.price) L.push([`${sealLabel(p, i)}のケース：${c.name}`, c.price]); });
  d.addons.forEach(k => { const a = ADDONS[p.cat].find(x => x.key === k); if (a) L.push([a.name, a.price]); });
  if (d.gift.on) { const w = WRAPS.find(x => x.key === d.gift.wrap); if (w && w.price) L.push([w.name, w.price]); if (d.gift.engrave) L.push(['桐箱へのメッセージ刻印', ENGRAVE_PRICE]); }
  return L;
}
const totalOf = (p, d) => priceLines(p, d).reduce((a, l) => a + l[1], 0);
function totals(items, pay) {
  const sub = items.reduce((a, it) => a + it.price, 0);
  const shipFee = !items.length || sub >= SHOP.freeShip ? 0 : SHOP.ship;
  const codFee = pay === 'cod' ? SHOP.cod : 0;
  return { sub, shipFee, codFee, total: sub + shipFee + codFee };
}
function fmtDate(iso) { const d = new Date(iso); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; }

/* 店舗の受注画面（Wixの注文詳細）に保存する名入れ情報テキスト */
function orderText(p, d) {
  const L = [];
  if (p.cat === 'p') L.push(`使う方：${d.user.sei} ${d.user.mei}（${d.user.seiKana} ${d.user.meiKana}）／ご購入者との関係：${relLabel(d.user.relation)}`);
  else { L.push(`会社名（正式名称）：${companyFull(d.company)}（${d.company.kana}）`); if (d.company.date) L.push(`ご利用予定日：${d.company.date}`); }
  d.seals.forEach((s, i) => {
    const S0 = SEAL[s.sk], size = p.combos[d.combo][i];
    L.push(`【${p.isSet ? (i + 1) + '本目 ' : ''}${S0.short}】${MAT[d.material].name} ${mm(size)}${shapeLabel(s.sk)}`);
    if (S0.cat === 'p') L.push(`　彫る文字：${s.text}（${dirLabel(s.dir)}／${s.font}）`);
    else if (S0.shape === 'square') L.push(`　印面の文字：${s.face}（配置：${layoutLabel(s.layout)}／${s.font}）`);
    else L.push(`　外側：${s.outer}／中央：${centerText(s)}（${s.font}）`);
    L.push(`　希望運気：${luckText(s, p)}`);
    L.push(`　ケース：${caseText(p, s)}`);
  });
  if (d.wish) L.push(`想い・願い：${d.wish}`);
  if (d.gaiji) L.push(`旧字体・外字・配置の希望：${d.gaiji}`);
  if (d.addons.length) L.push(`追加の付属品：${d.addons.map(k => ADDONS[p.cat].find(x => x.key === k).name).join('、')}`);
  if (d.gift.on) {
    const w = WRAPS.find(x => x.key === d.gift.wrap);
    let g = `ギフト：${w.name}`;
    if (d.gift.noshi !== 'なし') g += `／のし：${d.gift.noshi}${d.gift.noshiName ? `（${d.gift.noshiName}）` : ''}`;
    if (d.gift.card) g += `／カード：${d.gift.card}`;
    if (d.gift.engrave) g += `／桐箱刻印：${d.gift.engraveText}`;
    L.push(g);
  }
  L.push(`印影確認：${d.proof === 'yes' ? '希望する（メールで完成見本を送付）' : '希望しない（職人におまかせ・最短発送）'}`);
  return L.join('\n');
}

/* =========================================================
   名入れの下書き（商品ごとに保持 → 行き来しても入力が消えない）
   ========================================================= */
function sealDraft(sk) {
  const s = SEAL[sk];
  return { sk, text: '', mode: s.rec || 'full', dir: 'auto', font: FONTS[0], luck: [], luckAuto: false, case: 'std', caseColor: CASES[s.cat][0].colors[0],
    outer: '', outerCustom: false, center: s.centerDef || '', centerFree: '', face: '', faceCustom: false, suffix: '之印', layout: 'auto' };
}
function newDraft(p, scene) {
  const d = { pid: p.id, material: 'kuro', combo: p.def,
    user: { relation: 'self', sei: '', mei: '', seiKana: '', meiKana: '' },
    company: { kaku: '株式会社', pos: 'pre', name: '', kana: '', date: '' },
    seals: p.seals.map(sealDraft), wish: '', gaiji: '', addons: [],
    gift: { on: false, wrap: 'gift', noshi: 'なし', noshiName: '', card: '', engrave: false, engraveText: '' }, proof: 'yes', scene: '' };
  const sc = ALL_SCENES.find(x => x.key === scene);
  if (sc) {
    d.scene = sc.key; const pr = sc.preset;
    if (pr.relation) d.user.relation = pr.relation;
    if (pr.gift) Object.assign(d.gift, pr.gift);
    if (!p.isSet) { if (pr.mode) d.seals[0].mode = pr.mode; if (pr.dir) d.seals[0].dir = pr.dir; }
    else if (pr.dir) d.seals.forEach(s => { if (s.sk === 'ginkou') s.dir = pr.dir; });
  }
  return d;
}
function getDraft(p, scene) {
  let d = S.drafts[p.id];
  const blank = d && !d.user.sei && !d.user.mei && !d.company.name && !d.cartId;
  if (!d || (scene && d.scene !== scene && blank)) {
    const keep = d ? { material: d.material, combo: d.combo } : null;
    d = newDraft(p, scene); if (keep) Object.assign(d, keep);
    S.drafts[p.id] = d;
  }
  return d;
}
/* 名前・会社名から彫る文字を自動入力（手で書き換えた欄はそのまま） */
function syncAuto(p, d) {
  const u = d.user, cn = companyFull(d.company);
  d.seals.forEach(s => {
    const S0 = SEAL[s.sk];
    if (S0.cat === 'p') { if (s.mode !== 'custom') s.text = s.mode === 'full' ? (u.sei || '') + (u.mei || '') : s.mode === 'sei' ? (u.sei || '') : (u.mei || ''); }
    else { if (!s.outerCustom) s.outer = cn; if (!s.faceCustom) s.face = cn ? cn + (s.suffix === 'なし' ? '' : s.suffix) : ''; }
  });
  if (!d.gift.on || d.gift.wrap !== 'kiri') d.gift.engrave = false;
}

/* =========================================================
   共通部品
   ========================================================= */
/* 写真：src/images.js（IMGS）にある画像は <img> で表示。読み込み中は平均色＋ぼかし画像を敷く。
   ない画像は従来どおり仮のイラスト（SVG）を表示する */
const IMG_DIR = 'images/';
const LOADED = new Set();
const SZ = { card: '(max-width:640px) 50vw, 300px', full: '(max-width:960px) 100vw, 640px', half: '(max-width:640px) 100vw, 50vw', scene: '(max-width:640px) 100vw, 420px', screen: '100vw' };
const ALT = {
  'IMG-HERO': '職人の作業台に置かれた黒水牛と白水牛の印鑑、彫刻刀、朱色の印影', 'IMG-HERO-W': '職人の作業台に置かれた黒水牛と白水牛の印鑑、彫刻刀、朱色の印影',
  'IMG-CRAFTSMAN': '本柘の印材を彫る職人の手元', 'IMG-SCENE-BIRTH': '桐箱に納めた本柘の印鑑と、ベビーソックス・かすみ草',
  'IMG-SCENE-GRAD': '黒水牛の印鑑3本と名刺入れ・万年筆、桜の花びら', 'IMG-SCENE-WEDDING': '藍色の風呂敷の上の桐箱に納めた白水牛の印鑑と結婚指輪',
  'IMG-SCENE-COMPANY': '紺色の机に並ぶ会社印3本とペン', 'IMG-GIFT-KIRI': '藍色の風呂敷で包んだ桐箱', 'IMG-SHUNIKU': '漆塗りのふたの練朱肉',
  'IMG-MAT': '捺印マットと朱色の印影', 'IMG-P-GINKOU-2': '縞水牛の印鑑（模様違い）', 'IMG-C-KAKU-2': '本柘の角印（別の角度）'
};
function altOf(id) {
  if (ALT[id]) return ALT[id];
  const p = PRODUCTS.find(x => x.img === id); if (p) return `${p.title}（写真は${MAT[p.art].name}）`;
  const mk = MAT_ORDER.find(k => id.startsWith(MAT[k].img)); if (mk) return `${MAT[mk].name}の印材${id.endsWith('-T') ? 'の質感' : ''}`;
  const ck = Object.keys(CASE_IMG).find(k => CASE_IMG[k] === id); if (ck) return CASES.p.concat(CASES.c).find(c => c.key === ck)?.name || '';
  return '';
}
const imgURL = (id, big) => IMGS[id].d || `${IMG_DIR}${id}${big ? '' : '-s'}.webp`;
function imgTag(id, o = {}) {
  const m = IMGS[id];
  const set = m.d || o.small ? '' : ` srcset="${IMG_DIR}${id}-s.webp ${m.s}w, ${IMG_DIR}${id}.webp ${m.w}w" sizes="${o.sizes || SZ.card}"`;
  return `<img class="ph-img${LOADED.has(id) ? ' ld' : ''}" src="${imgURL(id, o.big)}"${set} width="${m.w}" height="${m.h}" alt="${esc(o.alt ?? altOf(id))}" loading="${o.eager ? 'eager' : 'lazy'}" decoding="async"${o.eager ? ' fetchpriority="high"' : ''} data-id="${id}">`;
}
function ph(id, svgStr, cls = '', o = {}) {
  const m = IMGS[id];
  if (!m) return `<div class="ph ${cls}" data-img="${id}">${svgStr}<span class="ph-id">${id}</span></div>`;
  return `<div class="ph has-img ${cls}" data-img="${id}" style="--c:${m.c};--q:url(${m.q})">${imgTag(id, o)}<span class="ph-id">${id}</span></div>`;
}
const thumb = (id, svgStr, cls = 'thumb-sm') => ph(id, svgStr, cls, { small: true, alt: '' });
/* 印影イメージ用：彫る文字が「姓＋名」のときは姓の文字数で2行に分ける */
function stampFor(d, s, size) {
  const u = d.user || {}, t = s.text || '';
  const split = u.sei && u.mei && t === u.sei + u.mei ? [...u.sei].length : 0;
  return stampSVG(t, { dir: s.dir, split, size });
}
const sampleText = sk => ({ full: '山田花子', sei: '山田', mei: '花子' }[SEAL[sk].rec]);
const chip = (label, on, attrs, cls = '') => `<button type="button" class="chip ${cls} ${on ? 'on' : ''}" ${attrs}>${label}</button>`;
const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const inp = (path, d, attrs = '') => `<input class="inp" data-b="${path}" value="${esc(getPath(d, path) ?? '')}" ${attrs}>`;
const inpEng = (path, d, attrs = '') => `<input class="inp inp-eng" data-b="${path}" value="${esc(getPath(d, path) ?? '')}" autocomplete="off" ${attrs}>`;
const ta = (path, d, attrs = '') => `<textarea class="inp" data-b="${path}" ${attrs}>${esc(getPath(d, path) ?? '')}</textarea>`;
const errP = path => `<p class="err" data-err-for="${path}"></p>`;
const lv = (k, p, d, i) => `<div data-live="${k}${i === undefined ? '' : ':' + i}">${LIVE[k](p, d, i)}</div>`;
const dev = t => `<div class="devnote">${t}</div>`;
const charBoxes = t => [...(t || '')].map(ch => `<span${ITAI_REV[ch] ? ' class="hl"' : ''}>${esc(ch)}</span>`).join('');
function itaiChips(path, t) {
  const seen = new Set(), out = [];
  for (const ch of (t || '')) { if (seen.has(ch)) continue; seen.add(ch); (ITAI[ch] || []).forEach(v => out.push([ch, v])); if (ITAI_REV[ch]) out.push([ch, ITAI_REV[ch]]); }
  if (!out.length) return '';
  return `<div class="itai"><p>旧字体・異体字の候補があります。ご希望の場合はタップしてください。</p><div class="chips">${out.map(([a, b]) => `<button type="button" class="chip" data-act="itai" data-path="${path}" data-from="${a}" data-to="${b}">${a} → <b>${b}</b>${ITAI_REV[b] === a ? '<small>旧字体</small>' : '<small>通常の字</small>'}</button>`).join('')}</div></div>`;
}
const stepsInd = cur => `<div class="steps-ind">${['素材・サイズ', '名入れ', '確認', 'カート'].map((l, i) => `<span class="${i + 1 === cur ? 'on' : i + 1 < cur ? 'done' : ''}">${i + 1 < cur ? '✓ ' : ''}${l}</span>`).join('')}</div>`;
const ckSteps = cur => `<div class="ck-steps">${['カート', 'ご注文手続き', '完了'].map((l, i) => `<span class="${i + 1 === cur ? 'on' : i + 1 < cur ? 'done' : ''}">${l}</span>`).join('')}</div>`;
function pcard(p) {
  return `<a class="pcard" href="#/p/${p.id}">${ph(p.img, art.product(p), '', { sizes: SZ.card })}${p.flag ? `<span class="flag">${p.flag}</span>` : ''}<div class="pcard-body"><h3>${esc(p.title)}</h3><p class="use">${esc(p.sub)}</p><p class="price">${yen(minPrice(p))}<small>〜（税込）</small></p></div></a>`;
}
const qi = (pid, label, sk) => `<a class="qi" href="#/p/${pid}">${art.mini(sk, P[pid].art)}<b>${label}</b><small>${yen(minPrice(P[pid]))}〜</small></a>`;
function faqHTML(list) { return `<div class="faq">${list.map(f => `<details><summary>${esc(f.q)}</summary><div class="a">${esc(f.a)}</div></details>`).join('')}</div>`; }
function matCompare() {
  const row = (label, fn) => `<tr><th>${label}</th>${MAT_ORDER.map(k => `<td>${fn(MAT[k])}</td>`).join('')}</tr>`;
  return `<div class="tbl-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th></th>${MAT_ORDER.map(k => `<th><span class="sw sw-${k}"></span>${MAT[k].name}</th>`).join('')}</tr></thead><tbody>
  ${row('見た目', m => m.look)}${row('耐久性', m => stars(m.dur))}${row('朱肉のなじみ', m => stars(m.ink))}${row('手ざわり', m => m.feel)}${row('価格帯', m => m.price)}${row('こんな方に', m => m.best)}
  </tbody></table></div><p class="hint">※天然素材のため、色味や模様は一本ずつ異なります。</p>`;
}

/* =========================================================
   画面：ショップトップ（兼 商品一覧）
   ========================================================= */
function vTop() {
  const sceneCard = s => `<article class="scene">${ph(s.img, art.scene(s.key), '', { sizes: SZ.scene })}<div class="scene-body"><p class="scene-tag">${s.title}</p><h3>${s.copy}</h3><p>${s.text}</p><div class="scene-links">${s.links.map((l, i) => `<a class="btn ${i === 0 ? 'btn-shu' : 'btn-line'} btn-sm" href="#/p/${l.p}?scene=${s.key}">${l.label}</a>`).join('')}</div></div></article>`;
  const wide = !isFrame() && window.innerWidth >= 640;
  return `
<section class="hero">${ph('IMG-HERO', art.hero(), 'hero-m', { eager: !wide, sizes: SZ.screen })}${IMGS['IMG-HERO-W'] ? ph('IMG-HERO-W', '', 'hero-w', { eager: wide, sizes: SZ.half }) : ''}
  <div class="hero-txt">
    <div class="hero-top">
      <p class="hero-eyebrow">一級印章彫刻技能士の印鑑専門店</p>
      <h1>一本ずつ、<br>名前を彫る。</h1>
    </div>
    <div class="hero-bottom">
    <p class="lead">お名前・会社名をひと文字ずつ確かめながら、職人が彫り上げます。はじめての方も、スマートフォンから安心してご注文いただけます。</p>
    <div class="hero-cta">
      <button class="btn btn-shu" data-act="scroll" data-to="personal">個人の印鑑を選ぶ<small>実印・銀行印・認印・セット</small></button>
      <button class="btn btn-ai" data-act="scroll" data-to="company">会社の印鑑を選ぶ<small>会社実印・銀行印・角印</small></button>
    </div>
    <ul class="hero-trust"><li>${ICON.check}完成見本（印影）を無料で確認</li><li>${ICON.check}税込${yen(SHOP.freeShip).slice(1)}円以上で送料無料</li></ul>
    </div>
  </div>
</section>
<section class="quick" aria-label="欲しい印鑑から選ぶ">
  <h2>欲しい印鑑が決まっている方</h2><p>用途をタップすると、商品ページへ直接進めます</p>
  <div class="quick-row"><span class="quick-lbl shu">個人</span><div class="quick-grid">
    ${qi('jitsuin', '実印', 'jitsuin')}${qi('ginkou', '銀行印', 'ginkou')}${qi('mitome', '認印', 'mitome')}
    <a class="qi" href="#/?s=personal-set">${art.mini('jitsuin', 'shiro')}<b>セット</b><small>2本・3本</small></a>
  </div></div>
  <div class="quick-row"><span class="quick-lbl ai">会社</span><div class="quick-grid">
    ${qi('c-jitsuin', '会社実印', 'c_jitsuin')}${qi('c-ginkou', '銀行印', 'c_ginkou')}${qi('c-kaku', '角印', 'c_kaku')}${qi('c-mitome', '認印', 'c_mitome')}
  </div></div>
  <a class="quick-more" href="#/?s=company-set">会社印のセット（設立準備に）${ICON.chevron}</a>
  ${dev('ショップトップはWixエディタで制作し、各ボタンを該当商品ページにリンクします。既存の紹介ページ（実印・会社印の説明ページ等）からも同じ商品ページへリンクを設定します。')}
</section>

<section class="sec" id="scene"><div class="wrap">
  <div class="sec-head"><span class="en">GIFT</span><h2>お祝いから選ぶ</h2><p>大切な方の節目に、名前を彫った一本を。<br>贈る場面に合わせて、ぴったりの印鑑をご案内します。</p></div>
  <div class="scenes">${SCENES.map(sceneCard).join('')}</div>
  <p class="gift-note">${ICON.gift}<span>すべての商品で、のし・メッセージカード・桐箱包装を承ります。</span></p>
  ${dev('「お祝いから選ぶ」のリンクは ?scene=birth のようにシーンを商品ページへ引き継ぎ、名入れフォームの初期値（ご関係・彫る文字・のし・包装）をVeloで自動設定します。')}
</div></section>

<section class="sec" id="personal"><div class="wrap">
  <div class="cat-head"><span class="cat-mark"></span><div><span class="en" style="text-align:left">FOR PERSONAL</span><h2>個人の印鑑を選ぶ</h2></div></div>
  <p class="cat-desc">ご自身用にも、贈り物にも。素材とサイズを比べて選べます。</p>
  <h3 class="sub-h">単品で選ぶ</h3>
  <div class="pgrid">${PERSONAL_SINGLE.map(id => pcard(P[id])).join('')}</div>
  <h3 class="sub-h" id="personal-set">セットで選ぶ<span>同じ素材でそろう・単品よりお得</span></h3>
  <div class="pgrid">${PERSONAL_SET.map(id => pcard(P[id])).join('')}</div>
</div></section>

<section class="sec" id="company"><div class="wrap">
  <div class="cat-head"><span class="cat-mark ai"></span><div><span class="en" style="text-align:left;color:var(--ai)">FOR BUSINESS</span><h2>会社の印鑑を選ぶ</h2></div></div>
  <p class="cat-desc">会社設立・法人口座の開設・日々の請求書に。会社名は一度の入力で、各印鑑に反映されます。</p>
  <a class="banner-co" href="#/p/c-set-jgk?scene=company">${ph(SCENE_CO.img, art.scene('company'), '', { sizes: SZ.full })}<div class="banner-co-txt"><p>${SCENE_CO.title}</p><h3>${SCENE_CO.copy}</h3><small>${SCENE_CO.text}</small><span>会社3本セットを見る ${ICON.arrow}</span></div></a>
  <h3 class="sub-h">単品で選ぶ</h3>
  <div class="pgrid">${COMPANY_SINGLE.map(id => pcard(P[id])).join('')}</div>
  <h3 class="sub-h" id="company-set">セットで選ぶ<span>設立準備に必要な印鑑をまとめて</span></h3>
  <div class="pgrid">${COMPANY_SET.map(id => pcard(P[id])).join('')}</div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="en">GUIDE</span><h2>はじめての方へ</h2><p>印鑑選びで大切な、3つのポイント</p></div>
  <div class="points">
    <div class="point"><p class="point-no">POINT 01</p><h3>用途で選ぶ</h3><p>印鑑は使う場面によって役割が異なります。用途ごとに分けて持つのが安心です。</p>
      <table class="mini-tbl"><tr><th>実印</th><td>役所に登録。不動産・車・相続など大切な契約に</td></tr><tr><th>銀行印</th><td>金融機関に届け出。口座やお金の手続きに</td></tr><tr><th>認印</th><td>受け取りや回覧板など、毎日の暮らしに</td></tr></table></div>
    <div class="point"><p class="point-no">POINT 02</p><h3>素材で選ぶ</h3><p>4つの天然素材をご用意。見た目や手ざわり、価格で選べます。</p>
      <div class="swatches">${MAT_ORDER.map(k => `<div>${ph(MAT[k].img + (IMGS[MAT[k].img + '-T'] ? '-T' : ''), art.material(k), '', { small: true })}<span>${MAT[k].name}</span></div>`).join('')}</div>
      <button type="button" class="link-btn" data-act="matCompare">4つの素材を比較する</button></div>
    <div class="point"><p class="point-no">POINT 03</p><h3>名前を正しく伝える</h3><p>「使う方のお名前」と「実際に彫る文字」を分けて入力。旧字体も候補から選べ、ご注文前に一字ずつ確認できます。</p>
      <div class="engrave eng-flex" style="margin-top:10px"><div class="stamp-wrap">${stampSVG('髙橋花子', { dir: 'tate', split: 2, size: 76 })}</div><div class="eng-main"><p class="engrave-line">実印に彫る文字：<b>髙橋花子</b></p><div class="charbox sm">${charBoxes('髙橋花子')}</div></div></div></div>
  </div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="en">CRAFTSMAN</span><h2>職人が、一本ずつ</h2></div>
  <div class="craft">${ph('IMG-CRAFTSMAN', art.scene('craft'), '', { sizes: SZ.half })}
    <div class="craft-txt"><p class="en" style="text-align:left">一級印章彫刻技能士</p><h3>同じ名前でも、最適な一本は違う</h3>
      <p>国家技能検定「印章彫刻」一級の職人が、お客さまのお名前を一本ずつ字入れし、彫り上げます。素材や大きさ、込める願いによって、ふさわしい字の配置は変わります。最後は必ず手で仕上げる。それが、一生使える印鑑をお届けするための当店の約束です。</p>
      <p class="craft-sign">店主・一級印章彫刻技能士　〇〇 〇〇</p></div>
  </div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="en">FLOW</span><h2>ご注文の流れ</h2></div>
  <ol class="flow">${[['選ぶ', '用途・素材・サイズを選びます'], ['名入れ', '使う方のお名前と、彫る文字を入力します'], ['確認', '文字を一字ずつ確認。直したい文字だけ修正できます'], ['ご注文', 'カートで一本ごとの内容を確かめて、お手続き'], ['完成見本', '職人が字入れした印影を、メールでお送りします'], ['彫刻・お届け', 'ご承認後に彫刻し、5〜7営業日で発送します']].map((s, i) => `<li><span class="no">STEP ${i + 1}</span><b>${s[0]}</b><span>${s[1]}</span></li>`).join('')}</ol>
</div></section>

<section class="sec"><div class="narrow">
  <div class="sec-head"><span class="en">FAQ</span><h2>よくあるご質問</h2></div>
  ${faqHTML([FAQ[0], FAQ[1], FAQ[4], FAQ[8]])}
  <p style="text-align:center;margin-top:16px"><a class="btn btn-line btn-sm" href="#/guide">ご利用ガイド・よくある質問をすべて見る</a></p>
</div></section>`;
}

/* =========================================================
   画面：商品ページ（4種類のテンプレートを共通化）
   ========================================================= */
function sampleSeal(sk) { const s = sealDraft(sk); s.outer = '株式会社山田商事'; s.face = '株式会社山田商事之印'; return s; }
function introBox(p) {
  const maxSave = p.isSet ? Math.round((1 - p.disc) * 100) : 0;
  const usesUl = sk => `<ul class="uses">${SEAL[sk].uses.map(u => `<li>${u}</li>`).join('')}</ul>`;
  if (p.t === 'p1') {
    const S0 = SEAL[p.seals[0]];
    return `<div class="box"><h3>${S0.name}とは</h3><p class="lead" style="font-size:13.5px">${S0.lead}</p>${usesUl(p.seals[0])}
      <div class="rec-stamp">${stampSVG(sampleText(p.seals[0]), { dir: 'tate', split: 2, size: 72 })}<div><b>彫る文字</b><span>${S0.recNote}</span><small>印影の例：「${sampleText(p.seals[0])}」</small></div></div>
      ${p.id === 'jitsuin' ? '<div class="kv-note"><b>登録サイズ</b><span>多くの市区町村で「8mm〜25mmの正方形に収まるもの」とされています。当店の実印はこの範囲でご用意しています。</span></div>' : ''}</div>`;
  }
  if (p.t === 'p2') {
    return `<div class="box"><h3>セット内容</h3><div class="set-rows">${p.seals.map((sk, i) => `<div class="set-row">${stampSVG(sampleText(sk), { dir: sk === 'ginkou' ? 'yoko' : 'tate', split: 2, size: 58 })}<div><b>${NUM[i]} ${SEAL[sk].name}</b><p>${SEAL[sk].lead}</p><span class="rec">おすすめの彫り方：${SEAL[sk].face}</span></div></div>`).join('')}</div>
      <ul class="merits"><li>${ICON.check}<span><b>同じ素材でそろう</b>ので、並べたときに統一感があります</span></li><li>${ICON.check}<span>単品でそろえるより<b>約${maxSave}%お得</b>です</span></li><li>${ICON.check}<span>お名前の入力は一度だけ。<b>彫る文字・希望運気・ケースは一本ずつ</b>指定できます（例：実印「山田花子」・銀行印「花子」・認印「山田」）</span></li></ul>
      <div class="kv-note"><b>大きさ</b><span>実印 ＞ 銀行印 ＞ 認印 の順に大きくすると、用途を取り違えにくく安心です。</span></div></div>`;
  }
  if (p.t === 'c1') {
    const sk = p.seals[0], S0 = SEAL[sk];
    const lines = S0.shape === 'square' ? '<b>印面</b>：会社名＋「之印」<br><span class="muted">例：株式会社山田商事之印</span>' : `<b>外側</b>：会社名（正式名称）<br><b>中央</b>：${sk === 'c_jitsuin' ? '役職名（代表取締役印など）' : sk === 'c_ginkou' ? '「銀行之印」' : '「之印」や部署名'}`;
    return `<div class="box"><h3>${S0.name}とは</h3><p class="lead" style="font-size:13.5px">${S0.lead}</p>${usesUl(sk)}
      <h3 style="margin-top:18px">印面の構成</h3><div class="co-preview">${sealDiagram(sk, sampleSeal(sk), true)}<div class="co-lines">${lines}</div></div>
      <p class="diag-note">配置の図解です（例：株式会社山田商事）。実際の書体・字形は職人が一本ずつ整えます。</p>
      ${sk === 'c_jitsuin' ? '<div class="kv-note"><b>登録規定</b><span>法務局に届け出る会社実印は「辺の長さが1cmを超え3cm以内の正方形に収まるもの」。当店の会社実印はすべて規定内です。</span></div>' : ''}</div>`;
  }
  return `<div class="box"><h3>セット内容と各印鑑の用途</h3>
    <div class="set-rows">${p.seals.map((sk, i) => `<div class="set-row">${sealDiagram(sk, sampleSeal(sk), true)}<div><b>${NUM[i]} ${SEAL[sk].name}</b><p>${SEAL[sk].lead}</p><span class="rec">印面：${SEAL[sk].face}</span></div></div>`).join('')}</div>
    <p class="diag-note">図は文字の配置のイメージです（例：株式会社山田商事）。</p>
    <div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>印鑑</th><th>届け出先</th><th>主な用途</th></tr></thead><tbody>${p.seals.map(sk => `<tr><th>${SEAL[sk].short}</th><td>${SEAL[sk].reg}</td><td>${SEAL[sk].uses.slice(0, 3).join('・')}</td></tr>`).join('')}</tbody></table></div>
    <ul class="merits"><li>${ICON.check}<span><b>会社名の入力は一度だけ</b>。外側・中央の文字は一本ずつ自動で組み立て、確認・修正できます</span></li><li>${ICON.check}<span>単品でそろえるより<b>約${maxSave}%お得</b>です</span></li><li>${ICON.check}<span>旧字体・外字・文字配置のご希望も承ります</span></li></ul></div>`;
}
function matCard(p, d, k) {
  const M = MAT[k], from = Math.min(...p.combos.map((c, i) => basePrice(p, k, i)));
  return `<button type="button" class="mat ${d.material === k ? 'on' : ''}" data-act="pickMat" data-p="${p.id}" data-v="${k}" aria-pressed="${d.material === k}">${ph(M.img, art.material(k), '', { sizes: SZ.card, alt: '' })}<span class="mat-body"><span class="mat-name">${M.name}</span><span class="mat-kana">${M.kana}</span><span class="mat-catch">${M.catch}</span><span class="mat-from">${yen(from)}〜</span></span></button>`;
}
function comboOpt(p, d, i) {
  const m = d.material, c = p.combos[i], price = basePrice(p, m, i), sum = singlesSum(p, m, i);
  const title = p.isSet ? c.map((x, j) => `${SEAL[p.seals[j]].short} ${mm(x)}`).join('<br>') : `${mm(c[0])}（${shapeLabel(p.seals[0])}）`;
  return `<button type="button" class="opt ${d.combo === i ? 'on' : ''}" data-act="pickCombo" data-p="${p.id}" data-v="${i}"><span class="radio"></span><span class="opt-main"><span class="opt-tag">${esc(p.tags[i] || '')}</span><span class="opt-title">${title}</span></span><span class="opt-price">${yen(price)}${p.isSet ? `<span class="save">単品合計より${yen(sum - price)}お得</span>` : ''}</span></button>`;
}
function sizeDiagram(p, d) {
  const k = 4.4, gap = 24;
  const items = p.isSet
    ? p.combos[d.combo].map((s, i) => ({ s, sq: SEAL[p.seals[i]].shape === 'square', top: SEAL[p.seals[i]].short, on: true }))
    : SEAL[p.seals[0]].sizes.map((s, i) => ({ s, sq: SEAL[p.seals[0]].shape === 'square', top: '', on: i === d.combo }));
  const maxD = Math.max(...items.map(i => i.s)) * k;
  let x = gap, g = '';
  items.forEach(it => {
    const w = it.s * k, cx = x + w / 2, cy = 10 + maxD / 2;
    const fill = it.on ? '#fbefec' : '#fff', stroke = it.on ? '#b5382a' : '#cfc5b3', tc = it.on ? '#8e2a1f' : '#8c8379';
    g += it.sq ? `<rect x="${x}" y="${(cy - w / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w / 2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    if (it.top) g += `<text x="${cx.toFixed(1)}" y="${(cy + maxD / 2 + 18).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="${tc}">${it.top}</text>`;
    g += `<text x="${cx.toFixed(1)}" y="${(cy + maxD / 2 + (it.top ? 33 : 19)).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${tc}">${mm(it.s)}</text>`;
    x += w + gap;
  });
  return `<div class="sizediag"><svg viewBox="0 0 ${x.toFixed(0)} ${(maxD + (p.isSet ? 48 : 34)).toFixed(0)}" preserveAspectRatio="xMidYMid meet" style="font-family:var(--sans)">${g}</svg><p class="hint">${p.isSet ? '選択中の組み合わせを実寸比で表示しています。' : '各サイズを実寸比で表示しています（赤色が選択中）。'}</p></div>`;
}
function matrix(p, d) {
  return `<div class="tbl-wrap matrix-wrap"><table class="matrix"><thead><tr><th>素材＼${p.isSet ? '組み合わせ' : 'サイズ'}</th>${p.combos.map((c, i) => `<th><span class="mx-tag">${esc(p.tags[i])}</span><br>${p.isSet ? c.map(x => x.toFixed(1)).join(' / ') : mm(c[0])}</th>`).join('')}</tr></thead>
  <tbody>${MAT_ORDER.map(k => `<tr><th><span class="sw sw-${k}"></span>${MAT[k].name}</th>${p.combos.map((c, i) => `<td><button type="button" class="${d.material === k && d.combo === i ? 'on' : ''}" data-act="pickCombo" data-p="${p.id}" data-v="${i}" data-m="${k}">${yen(basePrice(p, k, i))}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="hint">${p.isSet ? `サイズは${p.seals.map(sk => SEAL[sk].short).join('／')}の順（mm）。` : ''}金額をタップすると、その素材・サイズを選択します（税込）。</p>`;
}
/* 商品写真ギャラリー（横にスワイプ・サムネイル・タップで拡大） */
const ALT_SHOT = { ginkou: { id: 'IMG-P-GINKOU-2', cap: '縞水牛の模様は天然のもの。一本ずつ異なります' }, 'c-kaku': { id: 'IMG-C-KAKU-2', cap: '本柘の角印（別の角度から）' } };
let GAL = [];
function gallerySlides(p, m) {
  return [
    { id: p.img, cap: `写真は${MAT[p.art].name}です。素材は下の「STEP 1」で選べます` },
    ALT_SHOT[p.id],
    { id: MAT[m].img, cap: `選択中の素材：${MAT[m].name}（左：全体／右：質感のアップ）`, fit: 1 },
    { id: CASE_IMG.std, cap: `標準で付くケース：${caseList(p)[0].name}（朱肉付き）` },
    p.cat === 'p' ? { id: 'IMG-GIFT-KIRI', cap: '贈り物には、桐箱・風呂敷包みも承ります（有料）' } : null,
    { id: 'IMG-CRAFTSMAN', cap: '一級印章彫刻技能士が、一本ずつ彫り上げます' }
  ].filter(s => s && IMGS[s.id]);
}
function gallery(p, m) {
  const sl = gallerySlides(p, m); GAL = sl;
  if (!sl.length) return ph(p.img, art.product(p, m), 'p-ph');
  return `<div class="gal" data-gal>
    <div class="gal-track" tabindex="0" aria-label="商品写真（左右にスワイプ）">${sl.map((s, i) => `<figure class="gal-slide${s.fit ? ' fit' : ''}"><button type="button" class="gal-zoom" data-act="viewer" data-i="${i}" aria-label="写真を拡大する（${i + 1}枚目）">${ph(s.id, '', '', { sizes: SZ.full, eager: i < 2, big: !!s.fit })}</button><figcaption>${s.cap}</figcaption></figure>`).join('')}</div>
    <button type="button" class="gal-nav prev" data-act="galStep" data-d="-1" aria-label="前の写真">${ICON.chevron}</button><button type="button" class="gal-nav next" data-act="galStep" data-d="1" aria-label="次の写真">${ICON.chevron}</button>
    <span class="gal-count" aria-hidden="true"><b>1</b> / ${sl.length}</span><span class="gal-hint" aria-hidden="true">${ICON.zoom}タップで拡大</span>
  </div>
  <div class="gal-thumbs" role="tablist" aria-label="写真の一覧">${sl.map((s, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-act="galGo" data-i="${i}" aria-label="${i + 1}枚目の写真">${thumb(s.id, '', '')}</button>`).join('')}</div>`;
}
function pSpec(p, d) {
  const mats = MAT_ORDER.map(k => `<button type="button" class="${d.material === k ? 'on' : ''}" data-act="pickMat" data-p="${p.id}" data-v="${k}" aria-pressed="${d.material === k}">${IMGS[MAT[k].img + '-T'] ? thumb(MAT[k].img + '-T', '', '') : `<span class="sw sw-${k}"></span>`}${MAT[k].name}</button>`).join('');
  const sizes = p.isSet ? `${p.combos.length}通りの組み合わせ（${p.seals.map(sk => SEAL[sk].short).join('・')}）` : `${SEAL[p.seals[0]].sizes.map(x => x.toFixed(1)).join('／')}mm（${shapeLabel(p.seals[0])}）`;
  return `<dl class="p-spec"><dt>素材</dt><dd><div class="p-mats">${mats}</div></dd><dt>サイズ</dt><dd>${sizes}</dd><dt>付属</dt><dd>${caseList(p)[0].name}（朱肉付き）${p.isSet ? `×${p.seals.length}` : ''}・化粧箱</dd><dt>お届け</dt><dd>完成見本（印影）のご確認後、5〜7営業日で発送</dd></dl>`;
}
function vProduct(p, q) {
  const d = getDraft(p, q.scene), m = d.material;
  const sc = ALL_SCENES.find(s => s.key === (q.scene || d.scene));
  const catName = p.cat === 'p' ? '個人の印鑑' : '会社の印鑑';
  const related = (p.cat === 'p' ? PERSONAL_SINGLE.concat(PERSONAL_SET) : COMPANY_SINGLE.concat(COMPANY_SET)).filter(id => id !== p.id).slice(0, 4);
  const faqs = p.cat === 'p' ? [FAQ[2], FAQ[1], FAQ[3]] : [FAQ[12], FAQ[1], FAQ[5]];
  const nIn = p.seals.length;
  return `
<nav class="crumb"><a href="#/">ショップトップ</a> › <a href="#/?s=${p.cat === 'p' ? 'personal' : 'company'}">${catName}</a> › ${esc(p.title)}</nav>
${sc ? `<div class="scene-ribbon">${ICON.gift}<span><b>${sc.title}</b>のご案内：「${sc.copy}」</span></div>` : ''}
<section class="p-hero"><div class="p-media">${gallery(p, m)}</div>
  <div class="narrow p-hero-txt">
    <p class="eyebrow ${p.cat === 'c' ? 'ai' : ''}">${catName}｜${p.isSet ? 'セット' : '単品'}</p>
    <h1>${esc(p.title)}</h1><p class="lead">${esc(p.sub)}</p>
    <ul class="badges"><li>一級印章彫刻技能士が彫刻</li><li>完成見本（印影）を無料で確認</li><li>${p.isSet ? (p.cat === 'p' ? '一本ずつ違う文字を指定OK' : '会社名の入力は一度だけ') : 'ケース（朱肉付き）標準付属'}</li></ul>
    <p class="from">${yen(minPrice(p))}<small>〜 ${yen(maxPrice(p))}（税込）</small></p>
    ${pSpec(p, d)}
  </div>
</section>
<div class="narrow">
  ${dev('商品写真はWix Storesの商品メディアに複数枚登録します。写真を素材オプションに紐づけると、お客さまが素材を選んだときに写真が切り替わり、タップでの拡大表示もWix標準の商品ギャラリーで対応できます。')}
  ${introBox(p)}
  ${stepsInd(1)}
  <h2 class="step-h" id="sec-mat"><span class="no">STEP 1</span>素材を選ぶ</h2>
  <p class="step-desc">天然素材4種類。タップで選ぶと、下の価格とサイズが切り替わります。</p>
  <div class="mats">${MAT_ORDER.map(k => matCard(p, d, k)).join('')}</div>
  <div class="mat-desc">${IMGS[MAT[m].img + '-T'] ? thumb(MAT[m].img + '-T', '', 'mat-tex') : ''}<p><b>${MAT[m].name}</b>｜${MAT[m].desc}</p></div>
  <details class="acc"><summary>4つの素材を比較する</summary><div class="acc-b">${matCompare()}</div></details>
  ${dev('素材×サイズ（セットは素材×組み合わせ）は、Wix Storesの商品オプション2つ＝バリエーションとして登録し、価格はバリエーションごとに設定します。管理画面から店舗で変更できます。価格表・サイズ図は商品データから自動で表示します。')}
  <h2 class="step-h" id="sec-size"><span class="no">STEP 2</span>${p.isSet ? 'サイズの組み合わせを選ぶ' : 'サイズを選ぶ'}</h2>
  <p class="step-desc">${MAT[m].name}を選択中。${p.isSet ? '各印鑑のサイズは、使い分けやすい組み合わせでご用意しています。' : p.cat === 'p' ? 'タグを目安に、手の大きさや用途でお選びください。' : '登記・取引で使いやすい大きさをご用意しています。'}</p>
  <div class="opts">${p.combos.map((c, i) => comboOpt(p, d, i)).join('')}</div>
  ${sizeDiagram(p, d)}
  <details class="acc"><summary>価格表（素材 × ${p.isSet ? '組み合わせ' : 'サイズ'}）から選ぶ</summary><div class="acc-b">${matrix(p, d)}</div></details>
  <div class="included">
    <div class="inc inc-std"><h3>標準で付くもの（追加料金なし）</h3><ul><li>${caseList(p)[0].name}（朱肉付き）× ${nIn}本分</li><li>化粧箱</li><li>完成見本（印影）の事前確認</li></ul></div>
    <div class="inc inc-add"><h3>追加で選べるもの（名入れ画面で選択）</h3><ul><li>${p.cat === 'p' ? '本革・ちりめん和柄・黒檀調' : '本革・黒檀調'}のケース（${yen(Math.min(...caseList(p).filter(c => c.price).map(c => c.price)))}〜）${p.isSet ? '※一本ずつ選べます' : ''}</li><li>${ADDONS[p.cat].map(a => a.name).join('・')}</li><li>桐箱・風呂敷包み、のし、メッセージカード、桐箱への刻印</li></ul></div>
  </div>
  <h2 class="step-h"><span class="no">STEP 3</span>名入れ・付属品を選ぶ</h2>
  <p class="step-desc">次の画面で、${p.cat === 'p' ? '使う方のお名前と、実際に彫る文字' : '会社名と、一本ごとの彫刻内容'}を入力します。確認画面で文字を一字ずつ確かめてから、カートに入れられます。</p>
  <div class="miniflow"><span>名入れ入力</span><i>›</i><span class="hl">確認（文字だけ修正OK）</span><i>›</i><span>カート</span><i>›</i><span>ご注文</span><i>›</i><span>完成見本をメールで確認</span><i>›</i><span>彫刻・発送</span></div>
  <h2 class="step-h" style="font-size:17px">この商品についてのご質問</h2>
  ${faqHTML(faqs)}
  <h2 class="step-h" style="font-size:17px">あわせて選ばれている商品</h2>
  <div class="pgrid">${related.map(id => pcard(P[id])).join('')}</div>
</div>
<div class="buybar">
  <div class="buybar-info"><div class="buybar-sel">${MAT[m].name}｜${comboDetail(p, d.combo)}</div><div class="buybar-price">${yen(basePrice(p, m, d.combo))}<small>税込</small></div></div>
  <a class="btn btn-shu" href="#/form/${p.id}">名入れへ進む ${ICON.arrow}</a>
</div>`;
}

/* =========================================================
   画面：名入れフォーム
   ========================================================= */
function textField(p, d, i) {
  const S0 = SEAL[d.seals[i].sk], b = `seals.${i}`;
  return `<div class="field"><label class="label">${S0.short}に彫る文字<span class="req">必須</span></label>${lv('modes', p, d, i)}
    ${inpEng(b + '.text', d, `maxlength="12" placeholder="例：${S0.rec === 'full' ? '山田花子' : S0.rec === 'sei' ? '山田' : '花子'}"`)}
    <p class="hint">${S0.recNote}</p>${errP(b + '.text')}${lv('chars', p, d, i)}</div>`;
}
function coFields(p, d, i) {
  const s = d.seals[i], S0 = SEAL[s.sk], b = `seals.${i}`;
  if (S0.shape === 'square') {
    return `<div class="field"><label class="label">印面の文字<span class="req">必須</span></label>${inpEng(b + '.face', d, 'placeholder="例：株式会社山田商事之印"')}${errP(b + '.face')}<p class="hint">会社名から自動で入力されます。直接書き換えることもできます。</p></div>
      ${lv('cfmt', p, d, i)}${lv('cprev', p, d, i)}`;
  }
  return `<div class="field"><label class="label">外側の文字（会社名）<span class="req">必須</span></label>${inpEng(b + '.outer', d, 'placeholder="例：株式会社山田商事"')}${errP(b + '.outer')}<p class="hint">会社名から自動で入力されます。英字表記などにする場合は直接書き換えてください。</p></div>
    <div class="field"><label class="label">中央の文字<span class="req">必須</span></label><select class="inp" data-b="${b}.center">${S0.centerOpts.concat(['その他']).map(o => `<option value="${o}" ${s.center === o ? 'selected' : ''}>${o === 'その他' ? 'その他（自由入力）' : o}</option>`).join('')}</select>
      <div data-show="${b}.center=その他" style="margin-top:8px">${inp(b + '.centerFree', d, 'placeholder="例：代表取締役之印"')}</div>${errP(b + '.center')}</div>
    ${lv('cprev', p, d, i)}`;
}
function sealCard(p, d, i) {
  const sk = p.seals[i], S0 = SEAL[sk], size = p.combos[d.combo][i], b = `seals.${i}`;
  return `<div class="sealcard" id="seal-${i}"><div class="sealcard-h"><span class="sealno">${i + 1}</span><b>${S0.short}</b><span>${MAT[d.material].name}・${mm(size)}${shapeLabel(sk)}</span></div><div class="sealcard-b">
    ${S0.cat === 'p' ? textField(p, d, i) : coFields(p, d, i)}
    ${lv('fd', p, d, i)}
    <p class="sub-label">希望運気${S0.cat === 'p' ? '（8項目から最大3つ、または職人におまかせ）' : '（任意・最大3つ）'}</p>
    ${lv('luck', p, d, i)}${errP(b + '.luck')}
    <p class="sub-label">ケース</p>${lv('case', p, d, i)}
  </div></div>`;
}
function vForm(p) {
  const d = getDraft(p); syncAuto(p, d);
  const sc = ALL_SCENES.find(x => x.key === d.scene);
  let n = 0; const N = () => ++n;
  const H = (title, badge = '') => `<h2 class="fsec-h"><span class="n">${N()}</span>${title}${badge}</h2>`;
  const REQ = '<span class="req">必須</span>', OPT = '<span class="opt-badge">任意</span>';
  const secs = [];
  if (p.cat === 'p') {
    secs.push(`<section class="fsec" id="f-user">${H('印鑑を使う方')}
      <p class="fsec-desc">実際に印鑑を使う方のお名前です。贈り物の場合は、贈る相手のお名前をご入力ください。</p>
      <div class="field"><div class="label">ご購入者さまとのご関係</div>${lv('rel', p, d)}</div>
      <div class="field"><label class="label">お名前${REQ}</label><div class="row2"><div>${inp('user.sei', d, 'placeholder="姓（例：山田）" autocomplete="off"')}${errP('user.sei')}</div><div>${inp('user.mei', d, 'placeholder="名（例：花子）" autocomplete="off"')}${errP('user.mei')}</div></div></div>
      <div class="field"><label class="label">ふりがな${REQ}</label><div class="row2"><div>${inp('user.seiKana', d, 'placeholder="せい（例：やまだ）" autocomplete="off"')}${errP('user.seiKana')}</div><div>${inp('user.meiKana', d, 'placeholder="めい（例：はなこ）" autocomplete="off"')}${errP('user.meiKana')}</div></div><p class="hint">職人が読み方を確認し、字の配置に活かします。</p></div>
      <div class="buyer-note">${ICON.info}<span>ご購入者さま（ご連絡先・お届け先）の情報は、このあとの<b>ご注文手続き</b>で別に入力します。</span></div></section>`);
  } else {
    secs.push(`<section class="fsec" id="f-co">${H('会社の情報')}
      <p class="fsec-desc">法人格を含む正式な会社名は、ここで<b>一度だけ</b>入力します。各印鑑の彫刻内容に自動で反映されます。</p>
      <div class="field"><label class="label">法人格${REQ}</label><select class="inp" data-b="company.kaku">${KAKU.map(k => `<option ${d.company.kaku === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      ${lv('pos', p, d)}
      <div class="field"><label class="label">会社名（法人格を除く）${REQ}</label>${inp('company.name', d, 'placeholder="例：山田商事" autocomplete="organization"')}${errP('company.name')}</div>
      <div class="field"><label class="label">会社名のフリガナ${REQ}</label>${inp('company.kana', d, 'placeholder="例：ヤマダショウジ"')}${errP('company.kana')}</div>
      ${lv('cname', p, d)}
      <div class="field"><label class="label">ご利用予定日${OPT}</label><input type="date" class="inp" data-b="company.date" value="${esc(d.company.date)}"><p class="hint">登記申請日・口座開設日などがお決まりの場合にご入力ください。納期を調整します。</p></div>
      <div class="buyer-note">${ICON.info}<span>ご注文者さま（ご担当者・お届け先）の情報は、このあとの<b>ご注文手続き</b>で入力します。</span></div></section>`);
  }
  const gaijiP = `<div class="field"><label class="label">候補にない旧字体・外字のご希望${OPT}</label>${ta('gaiji', d, 'maxlength="300" placeholder="例：「﨑」の右上は「立」でお願いします。"')}<p class="hint">入力欄で表示できない文字は、ご注文後のメールで画像をお送りいただくこともできます。</p></div>`;
  if (!p.isSet) {
    const S0 = SEAL[p.seals[0]];
    if (p.cat === 'p') secs.push(`<section class="fsec" id="f-eng">${H('印鑑に彫る文字')}<p class="fsec-desc">上のお名前から自動で入ります。彫る文字だけを自由に変えることもできます。</p>${textField(p, d, 0)}${lv('fd', p, d, 0)}${gaijiP}</section>`);
    else secs.push(`<section class="fsec" id="f-eng">${H('印鑑に彫る内容')}<p class="fsec-desc">${S0.face}。会社名から自動で組み立てます。</p>${coFields(p, d, 0)}${lv('fd', p, d, 0)}</section>`);
  } else {
    secs.push(`<section class="fsec" id="f-seals">${H('一本ずつの指定')}
      <p class="fsec-desc">${p.cat === 'p' ? 'お名前は上で入力した内容が使われます。<b>彫る文字・書体・希望運気・ケースを一本ずつ</b>選べます。' : '会社名は上で入力した内容が使われます。<b>一本ごとの彫刻内容</b>・書体・ケースを確認・指定してください。'}</p>
      ${p.seals.map((sk, i) => sealCard(p, d, i)).join('')}
      <div class="inc-mini"><b>標準で付くもの：</b>${caseList(p)[0].name}（朱肉付き）× ${p.seals.length}本分・化粧箱。ケースは一本ずつ、有料のケースに変更できます。</div>
      ${p.cat === 'p' ? gaijiP : ''}</section>`);
  }
  if (p.cat === 'p') secs.push(`<section class="fsec">${H('印鑑に込める想い・願い', OPT)}<p class="fsec-desc">職人が字入れの参考にします。贈り物の場合は、贈る方へのお気持ちをお書きください。</p><div class="field">${ta('wish', d, 'maxlength="200" placeholder="例：春から社会人になる娘が、自分の名前に誇りをもって歩んでいけますように。"')}<p class="hint">200文字まで</p></div></section>`);
  else secs.push(`<section class="fsec">${H('旧字体・外字・文字配置のご希望', OPT)}<p class="fsec-desc">入力欄で表示できない旧字体・外字や、文字の配置（社名の始まりの位置、行の分け方など）のご希望をお書きください。ご注文後のメールで画像をお送りいただくこともできます。</p><div class="field">${ta('gaiji', d, 'maxlength="300" placeholder="例：「髙」ははしごだかで。社名は右回りで、文字の間隔を均等にお願いします。"')}</div></section>`);
  if (!p.isSet) {
    secs.push(`<section class="fsec" id="f-luck">${H('希望運気', p.cat === 'c' ? OPT : REQ)}<p class="fsec-desc">${p.cat === 'p' ? '8つの運気から<b>最大3つ</b>、または「職人におまかせ」を選べます。職人がお名前の画数と字の配置で願いを込めます。' : '会社の願いを最大3つまで選べます。'}</p>${lv('luck', p, d, 0)}${errP('seals.0.luck')}</section>`);
    secs.push(`<section class="fsec" id="f-case">${H('ケース・朱肉')}
      <div class="inc-mini"><b>標準で付くもの（無料）：</b>${caseList(p)[0].name}（朱肉付き）・化粧箱</div>
      <p class="sub-label" style="border:0;padding-top:0">ケース（別のケースに変更する場合は有料）</p>${lv('case', p, d, 0)}
      <p class="sub-label">追加で選べる付属品（有料）</p>${lv('addons', p, d)}</section>`);
  } else {
    secs.push(`<section class="fsec">${H('朱肉・付属品', OPT)}<p class="fsec-desc">各ケースには朱肉が付いています。ご自宅用の朱肉やマットが必要な方はお選びください。</p>${lv('addons', p, d)}</section>`);
  }
  secs.push(`<section class="fsec">${H('贈り物・包装', OPT)}${lv('gift', p, d)}
    <div data-show="gift.on">
      <div class="field"><label class="label">のし</label><select class="inp" data-b="gift.noshi">${NOSHI.map(x => `<option ${d.gift.noshi === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field" data-show="!gift.noshi=なし"><label class="label">のしの名入れ（贈り主のお名前）${OPT}</label>${inp('gift.noshiName', d, 'placeholder="例：父・母より／山田太郎"')}</div>
      <div class="field"><label class="label">メッセージカード<span class="opt-badge">無料・任意</span></label>${ta('gift.card', d, 'maxlength="100" placeholder="例：就職おめでとう。いつも応援しています。"')}<p class="hint">100文字まで。カードに印刷して同封します。</p></div>
      <div class="field" data-show="gift.engrave"><label class="label">桐箱に刻印する文字${REQ}</label>${inp('gift.engraveText', d, 'maxlength="20" placeholder="例：祝 ご就職 花子へ"')}<p class="hint">20文字まで</p>${errP('gift.engraveText')}</div>
    </div></section>`);
  secs.push(`<section class="fsec">${H('印影（完成見本）の確認')}<p class="fsec-desc">彫刻の前に、職人が字入れした印影の見本をメールでお送りします。</p>${lv('proof', p, d)}</section>`);
  return `<div class="narrow" data-form="${p.id}">
  ${stepsInd(2)}
  <div class="sel-sum">${thumb(p.img, art.product(p, d.material), '')}<div><b>${esc(p.title)}</b><span>${MAT[d.material].name}｜${comboDetail(p, d.combo)}</span><span class="pr">${yen(basePrice(p, d.material, d.combo))}</span></div><a class="btn btn-line btn-sm" href="#/p/${p.id}">変更</a></div>
  ${d.cartId ? '<div class="edit-note"><span>カートに入っている商品を編集しています。確認後「カートの内容を更新する」で反映されます。</span><button type="button" data-act="cancelEdit">編集をやめる</button></div>' : ''}
  ${sc && sc.note ? `<div class="scene-ribbon" style="border-radius:12px;margin-top:12px">${ICON.gift}<span>「${sc.title}」向けに、${sc.note}を選択済みです。すべて変更できます。</span></div>` : ''}
  <button type="button" class="demo-fill" data-act="demoFill">${ICON.pen} デモ用：入力例を自動で入れる</button>
  ${secs.join('')}
  <div class="fsec" id="f-price">${lv('price', p, d)}</div>
  ${dev('名入れフォームはVeloで商品ページに組み込みます。入力内容は一本ごとに見出しを付けたテキストにまとめ、カートに追加する際の名入れ情報（カスタムテキスト）として保存します。「印影イメージ」は入力された文字をVelo（カスタム要素）で図にして表示する、文字の並び（縦書き・横書き、姓と名の行分け）の確認用です。運気・ケース・のし等の選択肢はWixのCMS（データベース）で管理し、コードを触らずに追加・変更できる形にします。有料のケース・朱肉・包装は「付属品」商品として同時にカートへ追加し、どの印鑑用かを名入れ情報に明記します（方式は既存ストアの設定を確認のうえ確定）。')}
  <div class="buybar"><div class="buybar-info"><div class="buybar-sel">お見積り合計（税込）</div><div class="buybar-price" data-live="total">${LIVE.total(p, d)}</div></div><button type="button" class="btn btn-shu" data-act="confirm">入力内容を確認する</button></div>
</div>`;
}

/* フォーム内で入力に合わせて書き換える部分 */
const LIVE = {
  rel: (p, d) => `<div class="chips">${RELATIONS.map(([k, l]) => chip(l, d.user.relation === k, `data-act="set" data-path="user.relation" data-v="${k}"`)).join('')}</div>`,
  modes: (p, d, i) => { const s = d.seals[i]; return `<div class="chips modes">${[['full', 'フルネーム'], ['sei', '姓のみ'], ['mei', '名のみ']].map(([k, l]) => chip(l, s.mode === k, `data-act="mode" data-i="${i}" data-v="${k}"`)).join('')}${s.mode === 'custom' ? chip('自由入力', true, 'disabled') : ''}</div>`; },
  chars: (p, d, i) => {
    const s = d.seals[i], S0 = SEAL[s.sk], t = s.text || '';
    return `<div class="engrave"><div class="eng-grid"><p class="engrave-line">${S0.short}に彫る文字：${t ? `<b>${esc(t)}</b>` : '<span class="muted">（未入力）</span>'}</p>${t ? `<div class="stamp-wrap">${stampFor(d, s, 80)}<span>印影イメージ</span></div><div class="charbox">${charBoxes(t)}</div>` : ''}</div>${t ? '<p class="stamp-note">印影イメージは文字の並びの確認用です。実際の字形は、職人が書体に合わせて手書きで字入れします。</p>' : ''}${itaiChips(`seals.${i}.text`, t)}</div>`;
  },
  fd: (p, d, i) => {
    const s = d.seals[i], S0 = SEAL[s.sk];
    return `<div class="field"><div class="label">書体</div><div class="chips">${FONTS.map(f => chip(f, s.font === f, `data-act="set" data-path="seals.${i}.font" data-v="${f}"`)).join('')}</div></div>
      ${S0.cat === 'p' ? `<div class="field"><div class="label">文字の向き</div><div class="seg">${DIRS.map(([k, l]) => `<button type="button" class="${s.dir === k ? 'on' : ''}" data-act="set" data-path="seals.${i}.dir" data-v="${k}">${l}</button>`).join('')}</div></div>` : ''}`;
  },
  luck: (p, d, i) => {
    const s = d.seals[i], n = s.luck.length;
    return `<div class="chips">${LUCK[p.cat].map(v => chip(v, s.luck.includes(v), `data-act="luck" data-i="${i}" data-v="${v}"`, !s.luck.includes(v) && n >= 3 ? 'dis' : '')).join('')}</div>
      <div class="luck-or">または</div>${chip('職人におまかせ', s.luckAuto, `data-act="luck" data-i="${i}" data-v="auto"`, 'chip-shu auto')}
      <p class="luck-count">${s.luckAuto ? '職人がお名前に合わせて整えます' : n ? `選択中 <b>${n}</b>/3（あと${3 - n}つ選べます）` : '最大3つまで選べます'}</p>
      ${p.isSet && i > 0 ? `<button type="button" class="link-btn" data-act="luckCopy" data-i="${i}">①と同じ運気にする</button>` : ''}`;
  },
  case: (p, d, i) => {
    const s = d.seals[i], cur = caseOf(p, s.case);
    return `<div class="opts">${caseList(p).map(c => `<button type="button" class="opt ${s.case === c.key ? 'on' : ''}" data-act="caseSet" data-i="${i}" data-v="${c.key}"><span class="radio"></span>${thumb(CASE_IMG[c.key], art.caseArt(c.key))}<span class="opt-main"><span class="opt-title">${c.name}</span><span class="opt-sub">${c.note}</span></span><span class="opt-price">${c.price ? '+' + yen(c.price) : '<span class="std-tag">標準</span>'}</span></button>`).join('')}</div>
      ${cur.colors.length > 1 ? `<div class="field"><div class="label">ケースの色</div><div class="chips">${cur.colors.map(col => chip(col, s.caseColor === col, `data-act="set" data-path="seals.${i}.caseColor" data-v="${col}"`)).join('')}</div></div>` : ''}`;
  },
  addons: (p, d) => `<div class="opts">${ADDONS[p.cat].map(a => `<button type="button" class="opt ${d.addons.includes(a.key) ? 'on' : ''}" data-act="addon" data-v="${a.key}"><span class="check"></span>${thumb(a.img, art.addonArt(a.key))}<span class="opt-main"><span class="opt-title">${a.name}</span><span class="opt-sub">${a.note}</span></span><span class="opt-price">+${yen(a.price)}</span></button>`).join('')}</div>`,
  gift: (p, d) => {
    const g = d.gift;
    return `<button type="button" class="switch-row ${g.on ? 'on' : ''}" data-act="toggle" data-path="gift.on"><span class="switch"></span><span><b>贈り物として包装する</b><small>のし・メッセージカード・桐箱を選べます</small></span></button>
      ${g.on ? `<div class="field"><div class="label">包装</div><div class="opts">${WRAPS.map(w => `<button type="button" class="opt ${g.wrap === w.key ? 'on' : ''}" data-act="set" data-path="gift.wrap" data-v="${w.key}"><span class="radio"></span>${w.key === 'kiri' ? thumb('IMG-GIFT-KIRI', art.addonArt('kiri')) : ''}<span class="opt-main"><span class="opt-title">${w.name}</span></span><span class="opt-price">${w.price ? '+' + yen(w.price) : '無料'}</span></button>`).join('')}</div></div>
      ${g.wrap === 'kiri' ? `<div class="field"><button type="button" class="switch-row ${g.engrave ? 'on' : ''}" data-act="toggle" data-path="gift.engrave"><span class="switch"></span><span><b>桐箱のふたにメッセージを刻印する</b><small>+${yen(ENGRAVE_PRICE)}・20文字まで</small></span></button></div>` : ''}` : ''}`;
  },
  proof: (p, d) => `<div class="opts">${[['yes', '完成見本を確認してから彫刻する', '無料・ご注文後1〜2営業日でメール送付／ご承認後5〜7営業日で発送', 'おすすめ'], ['no', '確認せず、職人におまかせ', '最短3営業日で発送（お急ぎの方向け）', '']].map(([k, t, s, tag]) => `<button type="button" class="opt ${d.proof === k ? 'on' : ''}" data-act="set" data-path="proof" data-v="${k}"><span class="radio"></span><span class="opt-main">${tag ? `<span class="opt-tag">${tag}</span>` : ''}<span class="opt-title">${t}</span><span class="opt-sub">${s}</span></span></button>`).join('')}</div>`,
  pos: (p, d) => d.company.kaku.startsWith('その他')
    ? '<p class="hint" style="margin-top:8px">法人格を含めた名称を「会社名」欄にご入力ください。</p>'
    : `<div class="field"><div class="label">法人格の位置</div><div class="seg"><button type="button" class="${d.company.pos === 'pre' ? 'on' : ''}" data-act="set" data-path="company.pos" data-v="pre">前（${esc(d.company.kaku)}〇〇）</button><button type="button" class="${d.company.pos === 'post' ? 'on' : ''}" data-act="set" data-path="company.pos" data-v="post">後（〇〇${esc(d.company.kaku)}）</button></div></div>`,
  cname: (p, d) => { const cn = companyFull(d.company); return `<div class="engrave"><p class="engrave-line">正式名称：${cn ? `<b class="co-name">${esc(cn)}</b>` : '<span class="muted">（会社名を入力してください）</span>'}</p>${itaiChips('company.name', d.company.name || '')}</div>`; },
  cfmt: (p, d, i) => {
    const s = d.seals[i];
    return `<div class="field"><div class="label">会社名の後に付ける文字</div><div class="seg">${SUFFIX.map(x => `<button type="button" class="${s.suffix === x ? 'on' : ''}" data-act="set" data-path="seals.${i}.suffix" data-v="${x}">${x === 'なし' ? '付けない' : '「' + x + '」'}</button>`).join('')}</div></div>
      <div class="field"><div class="label">文字の配置（縦の行数）</div><div class="seg">${LAYOUTS.map(([k, l]) => `<button type="button" class="${s.layout === k ? 'on' : ''}" data-act="set" data-path="seals.${i}.layout" data-v="${k}">${l}</button>`).join('')}</div></div>`;
  },
  cprev: (p, d, i) => {
    const s = d.seals[i], S0 = SEAL[s.sk], sq = S0.shape === 'square';
    const lines = sq ? `<b>${esc(s.face || '—')}</b><br><span class="muted">配置：${layoutLabel(s.layout)}</span>` : `外側：<b>${esc(s.outer || '—')}</b><br>中央：<b>${esc(centerText(s) || '—')}</b>`;
    const custom = sq ? s.faceCustom : s.outerCustom;
    return `<div class="co-preview">${sealDiagram(s.sk, s, true)}<div class="co-lines"><span class="muted" style="font-size:11px">${S0.short}に彫る文字</span><br>${lines}${custom ? `<br><button type="button" class="link-btn" data-act="autoBack" data-i="${i}">会社名からの自動入力に戻す</button>` : ''}</div></div>
      <p class="diag-note">配置の図解です。実際の書体・字形・バランスは職人が整えます。</p>${itaiChips(sq ? `seals.${i}.face` : `seals.${i}.outer`, sq ? s.face : s.outer)}`;
  },
  price: (p, d) => `<div class="pricebox"><h3>お見積り</h3><dl>${priceLines(p, d).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${yen(v)}</dd>`).join('')}</dl><div class="price-total"><span>合計（税込）</span><b>${yen(totalOf(p, d))}</b></div><p class="hint">送料はカートで計算します（${yen(SHOP.freeShip)}以上で送料無料）。</p></div>`,
  total: (p, d) => yen(totalOf(p, d))
};

/* 入力チェック */
function validate(p, d) {
  const E = [];
  if (p.cat === 'p') {
    if (!d.user.sei.trim()) E.push({ path: 'user.sei', msg: '姓を入力してください' });
    if (!d.user.mei.trim()) E.push({ path: 'user.mei', msg: '名を入力してください' });
    ['seiKana', 'meiKana'].forEach(k => { const v = (d.user[k] || '').trim(); if (!v) E.push({ path: 'user.' + k, msg: 'ふりがなを入力してください' }); else if (!/^[ぁ-ゖー\s　]+$/.test(v)) E.push({ path: 'user.' + k, msg: 'ふりがなは、ひらがなで入力してください' }); });
  } else {
    if (!d.company.name.trim()) E.push({ path: 'company.name', msg: '会社名を入力してください' });
    const v = (d.company.kana || '').trim();
    if (!v) E.push({ path: 'company.kana', msg: 'フリガナを入力してください' });
    else if (!/^[ァ-ヶーぁ-ゖ\s　・A-Za-z0-9Ａ-Ｚａ-ｚ０-９]+$/.test(v)) E.push({ path: 'company.kana', msg: 'フリガナはカタカナで入力してください' });
  }
  d.seals.forEach((s, i) => {
    const S0 = SEAL[s.sk], b = `seals.${i}`;
    if (S0.cat === 'p') {
      if (!s.text.trim()) E.push({ path: b + '.text', msg: `${S0.short}に彫る文字を入力してください` });
      if (!s.luck.length && !s.luckAuto) E.push({ path: b + '.luck', msg: '希望運気を1つ以上選ぶか、「職人におまかせ」を選んでください' });
    } else if (S0.shape === 'square') { if (!s.face.trim()) E.push({ path: b + '.face', msg: '印面の文字を入力してください' }); }
    else {
      if (!s.outer.trim()) E.push({ path: b + '.outer', msg: '外側の文字を入力してください' });
      if (!centerText(s).trim()) E.push({ path: b + '.center', msg: '中央の文字を入力してください' });
    }
  });
  if (d.gift.engrave && !d.gift.engraveText.trim()) E.push({ path: 'gift.engraveText', msg: '刻印する文字を入力してください' });
  return E;
}
function showErrs(root, E) {
  $$('[data-err-for]', root).forEach(e => { e.textContent = ''; });
  $$('.err-on', root).forEach(e => e.classList.remove('err-on'));
  E.forEach(er => { const e = root.querySelector(`[data-err-for="${er.path}"]`); if (e) e.textContent = er.msg; const i = root.querySelector(`[data-b="${er.path}"]`); if (i) i.classList.add('err-on'); });
}
function revalidate(c) {
  if (!c.root.querySelector('.err:not(:empty)')) return;
  const bad = new Set(validate(c.p, c.d).map(e => e.path));
  $$('[data-err-for]', c.root).forEach(e => { if (e.textContent && !bad.has(e.dataset.errFor)) { e.textContent = ''; const i = c.root.querySelector(`[data-b="${e.dataset.errFor}"]`); if (i) i.classList.remove('err-on'); } });
}

/* =========================================================
   確認・カート・受注で共通の表示
   ========================================================= */
function whoBlock(p, d) {
  if (p.cat === 'p') { const u = d.user; return `<div class="who"><span class="k">使う方</span><b>${esc(u.sei)} ${esc(u.mei)}</b>（${esc(u.seiKana)} ${esc(u.meiKana)}）<br><span class="k">ご購入者さまとのご関係</span>${relLabel(u.relation)}</div>`; }
  const c = d.company;
  return `<div class="who"><span class="k">会社名（正式名称）</span><b>${esc(companyFull(c))}</b>（${esc(c.kana)}）${c.date ? `<br><span class="k">ご利用予定日</span>${esc(c.date)}` : ''}</div>`;
}
function kvSeal(p, d, i) {
  const s = d.seals[i], S0 = SEAL[s.sk], c = caseOf(p, s.case);
  return `<dl class="kv"><dt>書体</dt><dd>${esc(s.font)}</dd>${S0.cat === 'p' ? `<dt>文字の向き</dt><dd>${dirLabel(s.dir)}</dd>` : ''}${S0.shape === 'square' ? `<dt>文字の配置</dt><dd>${layoutLabel(s.layout)}</dd>` : ''}<dt>希望運気</dt><dd>${esc(luckText(s, p))}</dd><dt>ケース</dt><dd>${esc(caseText(p, s))} ${c.price ? `<span class="plus">+${yen(c.price)}</span>` : '<span class="std-tag">標準</span>'}</dd></dl>`;
}
function sealBlock(p, d, i) {
  const s = d.seals[i], S0 = SEAL[s.sk], size = p.combos[d.combo][i];
  const eng = S0.cat === 'p' ? [[`${S0.short}に彫る文字`, s.text]] : S0.shape === 'square' ? [['印面の文字', s.face]] : [['外側の文字', s.outer], ['中央の文字', centerText(s)]];
  return `<div class="sealblk"><div class="sealblk-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}<b>${esc(S0.short)}</b><span>${MAT[d.material].name}・${mm(size)}${shapeLabel(s.sk)}</span></div>
    <div class="engr-wrap"><div class="engr-list">${eng.map(([k, v]) => `<div class="engr"><span class="engr-k">${k}</span><span class="engr-v">${esc(v || '—')}</span></div>`).join('')}</div>${S0.cat === 'p' ? (s.text ? stampFor(d, s, 64) : '') : sealDiagram(s.sk, s, true)}</div>${kvSeal(p, d, i)}</div>`;
}
function extrasBlock(p, d) {
  const rows = [];
  if (d.wish) rows.push(['想い・願い', esc(d.wish)]);
  if (d.gaiji) rows.push(['旧字体・外字・配置', esc(d.gaiji)]);
  rows.push(['追加の付属品', d.addons.length ? d.addons.map(k => { const a = ADDONS[p.cat].find(x => x.key === k); return `${a.name} <span class="plus">+${yen(a.price)}</span>`; }).join('<br>') : 'なし']);
  if (d.gift.on) {
    const w = WRAPS.find(x => x.key === d.gift.wrap);
    let g = esc(w.name) + (w.price ? ` <span class="plus">+${yen(w.price)}</span>` : '');
    if (d.gift.noshi !== 'なし') g += `<br>のし：${esc(d.gift.noshi)}${d.gift.noshiName ? `（${esc(d.gift.noshiName)}）` : ''}`;
    if (d.gift.card) g += `<br>カード：${esc(d.gift.card)}`;
    if (d.gift.engrave) g += `<br>桐箱刻印：${esc(d.gift.engraveText)} <span class="plus">+${yen(ENGRAVE_PRICE)}</span>`;
    rows.push(['贈り物・包装', g]);
  } else rows.push(['贈り物・包装', 'なし（化粧箱）']);
  rows.push(['印影の確認', d.proof === 'yes' ? '完成見本を確認してから彫刻' : '確認なし（職人におまかせ・最短発送）']);
  return `<div class="extras"><dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
}
const histBlock = h => h && h.length ? `<div class="hist">${ICON.pen} お客さまによる文字の修正<br>${h.map(x => `${esc(x.label)}：<s>${esc(x.from)}</s> → <b>${esc(x.to)}</b>`).join('<br>')}</div>` : '';

/* 確認画面（モーダル） */
function cfSeal(p, d, i) {
  const s = d.seals[i], S0 = SEAL[s.sk], size = p.combos[d.combo][i];
  const f = S0.cat === 'p' ? 'text' : S0.shape === 'square' ? 'face' : 'outer';
  let eng;
  if (S0.cat === 'p') eng = `<div class="cf-eng eng-grid"><p class="engrave-line">${S0.short}に彫る文字：<b>${esc(s.text)}</b></p><div class="stamp-wrap">${stampFor(d, s, 88)}<span>印影イメージ</span></div><div class="charbox lg">${charBoxes(s.text)}</div></div>`;
  else if (S0.shape === 'square') eng = `<div class="cf-eng"><p class="engrave-line">${S0.short}に彫る文字：<b>${esc(s.face)}</b></p><div class="charbox sm">${charBoxes(s.face)}</div><p class="engrave-line" style="margin-top:6px;font-size:12px">配置：${layoutLabel(s.layout)}</p></div>`;
  else eng = `<div class="cf-eng"><p class="engrave-line">${S0.short}に彫る文字</p><p class="engrave-line">外側：<b>${esc(s.outer)}</b></p><div class="charbox sm">${charBoxes(s.outer)}</div><p class="engrave-line" style="margin-top:8px">中央：<b>${esc(centerText(s))}</b></p><div class="charbox sm">${charBoxes(centerText(s))}</div></div>`;
  return `<div class="cf-seal"><div class="sealblk-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}<b>${S0.short}</b><span>${MAT[d.material].name}・${mm(size)}${shapeLabel(s.sk)}</span></div>${eng}${kvSeal(p, d, i)}
    <button type="button" class="btn btn-line btn-sm btn-block" data-act="fixText" data-i="${i}" data-f="${f}">${ICON.pen} 文字だけ修正する<small>（素材・サイズ・ケースはそのまま）</small></button></div>`;
}
function openConfirm(p, d) {
  const body = `<p class="cf-lead">彫る文字は、入力いただいたとおりのテキストで表示しています。<b>旧字体・異体字</b>（黄色の文字）もこの表示でご確認ください。</p>
    ${whoBlock(p, d)}${d.seals.map((s, i) => cfSeal(p, d, i)).join('')}${extrasBlock(p, d)}<div class="box">${LIVE.price(p, d)}</div>
    ${dev('確認画面はVeloで表示します。「文字だけ修正」は入力欄へ戻るだけなので、素材・サイズ・ケースなどの選択状態はそのまま保持されます。')}`;
  openSheet('ご注文内容の確認', body, `<button type="button" class="btn btn-shu btn-block" data-act="addCart">${d.cartId ? 'カートの内容を更新する' : 'この内容でカートに入れる'}</button><button type="button" class="btn btn-ghost btn-block" data-act="close">入力画面に戻る</button>`);
}

/* =========================================================
   画面：カート
   ========================================================= */
function cartItem(it) {
  const p = P[it.pid], d = it.d;
  return `<article class="citem" data-item="${it.id}">
    <div class="citem-h">${thumb(p.img, art.product(p, d.material), '')}<div class="citem-t"><b>${esc(p.title)}</b><span>${MAT[d.material].name}｜${comboLabel(p, d.combo)}</span></div><b class="citem-p">${yen(it.price)}</b></div>
    ${whoBlock(p, d)}${d.seals.map((s, i) => sealBlock(p, d, i)).join('')}${extrasBlock(p, d)}${histBlock(it.history)}
    <div class="citem-act"><button type="button" class="btn btn-shu btn-sm" data-act="cartEditText" data-id="${it.id}">${ICON.pen} 彫刻文字を修正</button><button type="button" class="btn btn-line btn-sm" data-act="cartEditAll" data-id="${it.id}">その他の内容を変更</button><button type="button" class="btn-txt" data-act="cartRemove" data-id="${it.id}">削除</button></div>
    <details class="store-view"><summary>店舗にはこの内容で届きます（プロトタイプの説明）</summary><pre class="otext">${esc(orderText(p, d))}</pre></details>
  </article>`;
}
const totalsHTML = t => `<dl><dt>商品小計</dt><dd>${yen(t.sub)}</dd><dt>送料</dt><dd>${t.shipFee ? yen(t.shipFee) : '無料'}</dd>${t.codFee ? `<dt>代金引換手数料</dt><dd>${yen(t.codFee)}</dd>` : ''}<dt class="grand">合計（税込）</dt><dd class="grand">${yen(t.total)}</dd></dl>`;
function vCart() {
  if (!S.cart.length) {
    return `<div class="narrow">${ckSteps(1)}<div class="empty"><h1>カートは空です</h1><p>商品を選んで、名入れ内容を入力してください。</p><a class="btn btn-shu" href="#/">ショップトップへ</a><button type="button" class="btn btn-line" data-act="demoCart">デモ：サンプル注文をカートに入れる</button><p class="hint">個人3本セット（実印「山田花子」・銀行印「花子」・認印「山田」）と、会社2本セットが入ります。</p></div></div>`;
  }
  const t = totals(S.cart, 'card');
  return `<div class="narrow">${ckSteps(1)}<h1 class="page-h">カート<small>${S.cart.length}点</small></h1>
    <p class="step-desc">一本ごとの用途・素材・サイズ・彫刻内容・付属品をご確認ください。<b>彫刻文字は、選んだ素材やケースを保ったまま修正</b>できます。</p>
    ${S.cart.map(cartItem).join('')}
    <div class="box totals">${totalsHTML(t)}${t.sub < SHOP.freeShip ? `<p class="free-hint">あと${yen(SHOP.freeShip - t.sub)}で送料無料です</p>` : ''}</div>
    <p style="text-align:center"><a class="link" href="#/">お買い物を続ける</a></p>
    ${dev('Wix標準のカートページには行ごとの独自ボタンを追加しにくいため、この「名入れ内容の確認・修正」はカート前の確認ページ（Velo）として提供し、標準カートにも名入れ情報を表示します。修正時は同じ商品・同じ選択肢のまま、新しい名入れ内容のカート行に差し替えます。')}
    <div class="buybar"><div class="buybar-info"><div class="buybar-sel">お支払い合計（税込）</div><div class="buybar-price">${yen(t.total)}</div></div><a class="btn btn-shu" href="#/checkout">ご注文手続きへ ${ICON.arrow}</a></div></div>`;
}
let EDIT = null;
function openTextEdit(id) {
  const it = S.cart.find(x => x.id === id); if (!it) return;
  const p = P[it.pid]; EDIT = { id, pid: p.id, d: clone(it.d) }; const d = EDIT.d;
  const kept = `<div class="who"><span class="k">そのまま保持される内容</span><br>${MAT[d.material].name}・${comboDetail(p, d.combo)}<br>${d.seals.map((s, i) => `${sealLabel(p, i)}：${esc(caseText(p, s))}`).join('<br>')}</div>`;
  const body = `<div data-edit="1"><p class="cf-lead">彫刻する文字だけを修正できます。素材・サイズ・ケース・付属品などの選択は<b>変わりません</b>。</p>${kept}
    ${d.seals.map((s, i) => `<div class="sealblk"><div class="sealblk-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}<b>${SEAL[s.sk].short}</b><span>${MAT[d.material].name}・${mm(p.combos[d.combo][i])}</span></div>${SEAL[s.sk].cat === 'p' ? textField(p, d, i) : coFields(p, d, i)}</div>`).join('')}</div>`;
  openSheet('彫刻文字の修正', body, '<button type="button" class="btn btn-shu btn-block" data-act="editSave">この文字で更新する</button><button type="button" class="btn btn-ghost btn-block" data-act="close">キャンセル</button>');
  const root = $('[data-edit]'); if (root) live({ kind: 'edit', root, p, d });
}

/* =========================================================
   画面：ご注文手続き・完了
   ========================================================= */
function vCheckout() {
  if (!S.cart.length) return vCart();
  const t = totals(S.cart, 'card');
  const F = (name, label, attrs = '', req = true, hint = '') => `<div class="field"><label class="label">${label}${req ? '<span class="req">必須</span>' : '<span class="opt-badge">任意</span>'}</label><input class="inp" name="${name}" ${attrs}>${hint ? `<p class="hint">${hint}</p>` : ''}<p class="err" data-err-for="ck.${name}"></p></div>`;
  const days = []; const base = new Date(); base.setDate(base.getDate() + 9);
  for (let i = 0; i < 14; i++) { const x = new Date(base); x.setDate(base.getDate() + i); days.push(`${x.getMonth() + 1}/${x.getDate()}（${'日月火水木金土'[x.getDay()]}）`); }
  return `<div class="narrow">${ckSteps(2)}<h1 class="page-h">ご注文手続き</h1>
  <div class="proto-note">実際のサイトでは、この画面はWix標準のチェックアウトになります。入力項目と決済画面は、Wixの仕様と貴店の決済のご契約に合わせます。</div>
  <button type="button" class="demo-fill" data-act="ckFill">${ICON.pen} デモ用：入力例を自動で入れる</button>
  <form id="ckForm" novalidate onsubmit="return false">
    <section class="fsec"><h2 class="fsec-h"><span class="n">1</span>ご購入者さま</h2><p class="fsec-desc">ご注文者さまの情報です。印鑑を使う方と違っていてもかまいません。</p>
      ${F('name', 'お名前', 'placeholder="例：山田 太郎" autocomplete="name"')}${F('kana', 'ふりがな', 'placeholder="例：やまだ たろう"')}${F('email', 'メールアドレス', 'type="email" placeholder="例：taro@example.com" autocomplete="email"', true, '完成見本（印影）もこのアドレスにお送りします')}${F('tel', '電話番号', 'type="tel" placeholder="例：090-1234-5678" autocomplete="tel"')}${F('zip', '郵便番号', 'inputmode="numeric" placeholder="例：100-0001" autocomplete="postal-code"')}${F('addr', 'ご住所', 'placeholder="例：東京都千代田区〇〇1-2-3" autocomplete="street-address"')}</section>
    <section class="fsec"><h2 class="fsec-h"><span class="n">2</span>お届け先</h2>
      <label class="radio-row"><input type="radio" name="shipTo" value="same" checked> ご購入者さまと同じ</label>
      <label class="radio-row"><input type="radio" name="shipTo" value="other"> 別のお届け先（贈り先など）</label>
      <div id="shipOther" hidden>${F('sname', 'お届け先のお名前', 'placeholder="例：山田 花子"')}${F('stel', 'お届け先の電話番号', 'type="tel"', false)}${F('szip', '郵便番号', 'inputmode="numeric"')}${F('saddr', 'ご住所')}
        <label class="radio-row"><input type="checkbox" name="noPrice" checked> 金額のわかる明細書を同梱しない</label></div>
      <div class="field"><label class="label">お届け希望日<span class="opt-badge">任意</span></label><select class="inp" name="date"><option value="">指定なし（最短でお届け）</option>${days.map(x => `<option>${x}</option>`).join('')}</select><p class="hint">完成見本のご承認後、5〜7営業日で発送します。</p></div></section>
    <section class="fsec"><h2 class="fsec-h"><span class="n">3</span>お支払い方法</h2>
      ${Object.entries(PAY).map(([k, l], i) => `<label class="radio-row"><input type="radio" name="pay" value="${k}" ${i === 0 ? 'checked' : ''}> ${l}${k === 'cod' ? `<small>手数料 ${yen(SHOP.cod)}</small>` : ''}</label>`).join('')}</section>
    <section class="fsec"><h2 class="fsec-h"><span class="n">4</span>ご注文内容</h2>
      ${S.cart.map(it => { const p = P[it.pid]; return `<div class="ck-item"><b>${esc(p.title)}</b>（${MAT[it.d.material].name}・${comboLabel(p, it.d.combo)}）<span style="float:right;font-weight:700">${yen(it.price)}</span><ul>${it.d.seals.map(s => `<li>${esc(engraveLine(s))}</li>`).join('')}</ul></div>`; }).join('')}
      <div class="totals" id="ckTotals" style="margin-top:10px">${totalsHTML(t)}</div></section>
  </form>
  <div class="buybar"><div class="buybar-info"><div class="buybar-sel">お支払い合計（税込）</div><div class="buybar-price" id="ckTotal">${yen(t.total)}</div></div><button type="button" class="btn btn-shu" data-act="placeOrder">注文を確定する</button></div></div>`;
}
function vComplete(no) {
  const o = S.orders.find(x => String(x.no) === String(no));
  if (!o) return vNotFound();
  return `<div class="narrow done">${ckSteps(3)}<div style="height:24px"></div><div class="done-mark">${ICON.check}</div><h1>ご注文ありがとうございました</h1><p>ご注文番号 <b>#${o.no}</b>（テスト注文）</p>
    <div class="box"><h3>このあとの流れ</h3><ol class="flow-list"><li>ご注文確認メールをお送りします</li><li>1〜2営業日以内に、印影の完成見本をメールでお送りします</li><li>内容をご確認・ご承認いただいたら、職人が彫刻を始めます</li><li>ご承認後5〜7営業日で発送します</li></ol></div>
    <a class="btn btn-ink btn-block" href="#/admin/${o.no}">店舗側の受注画面で確認する（プロトタイプ）</a><a class="btn btn-line btn-block" href="#/">ショップトップへ戻る</a></div>`;
}

/* =========================================================
   画面：受注管理（店舗側）
   ========================================================= */
function admItem(o, it, k) {
  const p = P[it.pid], d = it.d;
  return `<div class="adm-item"><div class="adm-item-h"><span class="ix">商品 ${k + 1}</span><b>${esc(p.title)}</b><span class="pr">${yen(it.price)}</span><small>${MAT[d.material].name}・${comboDetail(p, d.combo)}</small></div>
    ${whoBlock(p, d)}
    <div class="adm-seals">${d.seals.map((s, i) => {
      const S0 = SEAL[s.sk], size = p.combos[d.combo][i];
      const eng = S0.cat === 'p' ? `<div class="adm-eng"><small>彫る文字</small>${esc(s.text)}</div>` : S0.shape === 'square' ? `<div class="adm-eng"><small>印面の文字</small>${esc(s.face)}</div>` : `<div class="adm-eng"><small>外側</small>${esc(s.outer)}</div><div class="adm-eng" style="font-size:18px"><small>中央</small>${esc(centerText(s))}</div>`;
      return `<div class="adm-seal"><div class="adm-seal-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}${S0.short}<span>${MAT[d.material].name}・${mm(size)}${shapeLabel(s.sk)}</span></div>${eng}${kvSeal(p, d, i)}</div>`;
    }).join('')}</div>
    ${extrasBlock(p, d)}${histBlock(it.history)}
    <details class="store-view" open><summary>名入れ情報（Wixの注文詳細に表示されるテキスト）</summary><pre class="otext">${esc(orderText(p, d))}</pre></details></div>`;
}
function vAdmin(no) {
  const o = S.orders.find(x => String(x.no) === String(no)) || S.orders[0];
  const shipTxt = x => x.ship.same ? 'ご購入者さまと同じ' : `${esc(x.ship.name)} 様<br>〒${esc(x.ship.zip)} ${esc(x.ship.addr)}${x.ship.tel ? '<br>' + esc(x.ship.tel) : ''}`;
  return `<div class="adm"><div class="adm-bar"><a href="#/">← ショップへ</a><b>受注管理</b><span class="adm-tag">店舗側の画面イメージ</span></div><div class="adm-in">
    <div class="proto-note" style="background:#fff">お客さまがカートで確認した内容が、店舗側でも<b>一本ごとに同じ組み合わせのまま</b>読み取れることを確認する画面です。実際はWixの「注文」管理画面の注文詳細に、各商品の下段の「名入れ情報」の形式で表示されます。</div>
    <div class="adm-list">${S.orders.map(x => `<a href="#/admin/${x.no}" class="adm-oi ${x === o ? 'on' : ''}"><b>#${x.no}${x.test ? ' <span class="new">テスト注文</span>' : ''}</b><span>${fmtDate(x.at)}</span><span>${esc(x.buyer.name)} 様</span><span>${x.items.map(i => P[i.pid].title).join('、')}</span><b>${yen(x.total)}</b></a>`).join('')}</div>
    ${o ? `<div class="adm-detail"><div class="adm-h"><h2>注文 #${o.no}</h2><span class="st">${esc(o.status)}</span><span class="st st-y">印影作成待ち</span><time>${fmtDate(o.at)}</time></div>
      <div class="adm-cards"><div class="adm-card"><h4>ご購入者</h4>${esc(o.buyer.name)}（${esc(o.buyer.kana)}）<br>${esc(o.buyer.email)}<br>${esc(o.buyer.tel)}<br>〒${esc(o.buyer.zip)} ${esc(o.buyer.addr)}</div>
      <div class="adm-card"><h4>お届け先</h4>${shipTxt(o)}${!o.ship.same && o.ship.noPrice ? '<br><span class="flag-s">金額のわかる明細書を同梱しない</span>' : ''}${o.date ? `<br>お届け希望日：${esc(o.date)}` : ''}</div>
      <div class="adm-card"><h4>お支払い・合計</h4>${PAY[o.pay]}<br>商品小計 ${yen(o.sub)}／送料 ${o.shipFee ? yen(o.shipFee) : '無料'}${o.codFee ? `／代引手数料 ${yen(o.codFee)}` : ''}<br>合計 <b>${yen(o.total)}</b></div></div>
      ${o.items.map((it, k) => admItem(o, it, k)).join('')}
      <div class="adm-actions"><button type="button" class="btn btn-ink btn-sm" data-act="adminPrint" data-no="${o.no}">${ICON.print} 彫刻作業指示書を印刷</button></div>
      ${dev('Wixの注文詳細画面には、商品行ごとに名入れ情報（テキスト）が表示されます。作業指示書の印刷ページは、必要に応じてVeloのダッシュボードページとして追加できます。')}</div>` : '<p>注文はまだありません。</p>'}
  </div></div>`;
}
function printSheet(o) {
  let h = `<div class="ps-head">彫刻作業指示書　注文 #${o.no}（${fmtDate(o.at)}）　ご購入者：${esc(o.buyer.name)} 様</div>`;
  o.items.forEach((it, k) => {
    const p = P[it.pid], d = it.d;
    d.seals.forEach((s, i) => {
      const S0 = SEAL[s.sk], size = p.combos[d.combo][i];
      const eng = S0.cat === 'p' ? esc(s.text) : S0.shape === 'square' ? esc(s.face) : `外側：${esc(s.outer)}<br>中央：${esc(centerText(s))}`;
      h += `<div class="ps"><h2>商品${k + 1}：${esc(p.title)}　${p.isSet ? `${i + 1}本目／全${d.seals.length}本　` : ''}${esc(S0.name)}</h2><div class="eng">${eng}</div>
        <table><tr><th>素材・サイズ</th><td>${MAT[d.material].name}・${mm(size)}${shapeLabel(s.sk)}</td></tr><tr><th>書体・向き</th><td>${esc(s.font)}${S0.cat === 'p' ? '／' + dirLabel(s.dir) : ''}${S0.shape === 'square' ? '／配置：' + layoutLabel(s.layout) : ''}</td></tr>
        <tr><th>${p.cat === 'p' ? '使う方' : '会社名'}</th><td>${p.cat === 'p' ? `${esc(d.user.sei)} ${esc(d.user.mei)}（${esc(d.user.seiKana)} ${esc(d.user.meiKana)}）` : `${esc(companyFull(d.company))}（${esc(d.company.kana)}）`}</td></tr>
        <tr><th>希望運気</th><td>${esc(luckText(s, p))}</td></tr><tr><th>ケース</th><td>${esc(caseText(p, s))}</td></tr>
        ${d.wish ? `<tr><th>想い・願い</th><td>${esc(d.wish)}</td></tr>` : ''}${d.gaiji ? `<tr><th>旧字体・外字・配置</th><td>${esc(d.gaiji)}</td></tr>` : ''}
        <tr><th>印影確認</th><td>${d.proof === 'yes' ? '完成見本をメールで確認' : '確認なし（おまかせ）'}</td></tr></table>
        <div class="chk">□ 字入れ　□ 完成見本送付　□ お客さま承認　□ 彫刻　□ 仕上げ　□ 検品</div></div>`;
    });
  });
  $('#printArea').innerHTML = h;
  window.print();
}

/* =========================================================
   画面：購入案内（3ページ）
   ========================================================= */
function vGuide() {
  const cats = [...new Set(FAQ.map(f => f.cat))];
  const sec = (id, t) => `<h2 id="${id}">${t}</h2>`;
  return `<div class="narrow doc"><nav class="crumb" style="padding-left:0"><a href="#/">ショップトップ</a> › ご利用ガイド・よくある質問</nav><h1>ご利用ガイド・よくある質問</h1>
  <div class="toc">${[['g-flow', 'ご注文の流れ'], ['g-name', '名入れについて'], ['g-opt', '付属品・ギフト'], ['g-pay', 'お支払い'], ['g-ship', '送料・納期'], ['g-faq', 'よくある質問']].map(([id, t]) => `<button type="button" data-act="scroll" data-to="${id}">${t}</button>`).join('')}</div>
  ${sec('g-flow', 'ご注文の流れ')}<ol class="flow-list"><li><b>商品を選ぶ</b>：用途（実印・銀行印など）を選び、素材とサイズを決めます。</li><li><b>名入れ</b>：使う方のお名前・ふりがなと、実際に彫る文字を入力します（会社印は正式な会社名を一度だけ入力）。</li><li><b>確認</b>：彫る文字を一字ずつ確認します。直したい文字だけを、素材・サイズ・ケースを保ったまま修正できます。</li><li><b>ご注文</b>：カートで一本ごとの内容を確かめ、ご注文手続きへ進みます。</li><li><b>完成見本の確認</b>：1〜2営業日以内に、職人が字入れした印影をメールでお送りします。</li><li><b>彫刻・発送</b>：ご承認後、職人が彫刻し、5〜7営業日で発送します。</li></ol>
  ${sec('g-name', '名入れについて')}<h3>彫る文字の目安</h3>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>印鑑</th><th>一般的な彫り方</th></tr></thead><tbody><tr><th>実印</th><td>フルネーム（縦書き）</td></tr><tr><th>銀行印</th><td>姓のみ、または名のみ（女性は名のみ・横書きも人気）</td></tr><tr><th>認印・仕事印</th><td>姓のみ</td></tr><tr><th>会社実印</th><td>外側に会社名、中央に役職名（代表取締役印など）</td></tr><tr><th>会社銀行印</th><td>外側に会社名、中央に「銀行之印」</td></tr><tr><th>会社角印</th><td>会社名＋「之印」を四角く配置</td></tr><tr><th>会社認印</th><td>外側に会社名、中央に「之印」や部署名</td></tr></tbody></table></div>
  <h3>旧字体・外字について</h3><p>入力欄で「髙」「﨑」などの候補を選べます。候補にない文字は「旧字体・外字のご希望」欄にご記入いただくか、ご注文後のメールで画像をお送りください。</p>
  <h3>印影（完成見本）の確認</h3><p>彫刻前に完成見本をメールでお送りし、ご承認いただいてから彫刻します（無料）。お急ぎの場合は「確認なし（職人におまかせ）」で最短3営業日発送も選べます。</p>
  ${sec('g-opt', '付属品・ギフト')}
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>項目</th><th>内容</th></tr></thead><tbody><tr><th>標準で付くもの</th><td>朱肉付きスタンダードケース（印鑑の本数分）・化粧箱・完成見本の確認</td></tr><tr><th>ケースの変更</th><td>本革 +${yen(2200)}／ちりめん和柄 +${yen(1650)}／黒檀調 +${yen(3300)}（会社印は本革 +${yen(2750)}／黒檀調 +${yen(3850)}）</td></tr><tr><th>朱肉・マット</th><td>高級練朱肉 +${yen(1980)}（会社用大型 +${yen(2750)}）／捺印マット +${yen(880)}</td></tr><tr><th>ギフト</th><td>ギフト包装（無料）／桐箱・風呂敷包み +${yen(2200)}／のし（名入れ可）／メッセージカード（無料）／桐箱への刻印 +${yen(ENGRAVE_PRICE)}</td></tr></tbody></table></div>
  <p class="hint">贈り先へ直接お届けする場合、金額のわかる明細書は同梱しません。</p>
  ${sec('g-pay', 'お支払い')}<ul class="dot"><li>クレジットカード</li><li>銀行振込（前払い）※振込手数料はお客さまのご負担です</li><li>代金引換（手数料${yen(SHOP.cod)}）</li></ul>
  ${sec('g-ship', '送料・納期')}<ul class="dot"><li>送料：全国一律${yen(SHOP.ship)}（税込）。商品合計${yen(SHOP.freeShip)}以上で送料無料</li><li>納期：完成見本のご承認後5〜7営業日で発送（確認なしの場合は最短3営業日）</li><li>会社印は「ご利用予定日」に合わせて調整します</li></ul>
  ${sec('g-faq', 'よくある質問')}${cats.map(c => `<h3 class="faq-cat">${c}</h3>${faqHTML(FAQ.filter(f => f.cat === c))}`).join('')}
  <div class="proto-note">文面はプロトタイプ用のサンプルです。貴店の実際の運用（納期・送料・決済・返品条件）に合わせて作成します。</div></div>`;
}
function vLaw() {
  const rows = [['販売業者', '［貴店の正式名称］'], ['運営統括責任者', '［代表者名］'], ['所在地', '［所在地］'], ['電話番号', '［電話番号］（受付時間 平日10:00〜17:00）'], ['メールアドレス', '［メールアドレス］'], ['販売価格', '各商品ページに税込価格で表示しています'], ['商品代金以外の必要料金', `送料：全国一律${yen(SHOP.ship)}（商品合計${yen(SHOP.freeShip)}以上で無料）／代金引換手数料：${yen(SHOP.cod)}／銀行振込手数料：お客さま負担`], ['お支払い方法', 'クレジットカード、銀行振込（前払い）、代金引換'], ['お支払い時期', 'クレジットカード：ご注文時／銀行振込：ご注文後7日以内／代金引換：商品お受け取り時'], ['商品の引渡時期', '完成見本（印影）のご承認後、5〜7営業日以内に発送します'], ['返品・交換', 'お名前を彫刻する受注生産品のため、お客さま都合による返品・交換はお受けできません。誤字・破損など当店の責任による不具合は、商品到着後10日以内にご連絡ください。無償で彫り直し・交換いたします。'], ['キャンセル', '彫刻開始前（完成見本のご承認前）まで承ります。彫刻開始後のキャンセルはお受けできません。'], ['注文内容の変更', '完成見本のご承認前まで承ります。金額が変わる場合は差額をご案内します。']];
  return `<div class="narrow doc"><nav class="crumb" style="padding-left:0"><a href="#/">ショップトップ</a> › 特定商取引法に基づく表記</nav><h1>特定商取引法に基づく表記<span class="sample">サンプル</span></h1>
    <div class="tbl-wrap" style="margin-top:14px"><table class="tbl law"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>
    <div class="proto-note">［ ］内は貴店の情報に差し替えます。返品・キャンセル条件は貴店の運用に合わせて確定します。</div></div>`;
}
function vPrivacy() {
  const secs = [['1. 取得する情報', '当店は、ご注文・お問い合わせの際に、お名前、ふりがな、ご住所、電話番号、メールアドレス、お届け先、印鑑に彫刻するお名前・会社名などの情報を取得します。'], ['2. 利用目的', 'ご注文商品の彫刻・発送、完成見本（印影）のご確認、ご注文に関するご連絡、お問い合わせへの回答、サービス向上のための分析に利用します。'], ['3. 第三者への提供', '法令に基づく場合を除き、ご本人の同意なく第三者に提供しません。ただし、商品の配送や決済のため、配送業者・決済代行会社に必要な範囲で提供します。'], ['4. 安全管理', '取得した情報は、漏えい・滅失・毀損の防止のため、適切な安全管理措置を講じます。彫刻データは、ご注文の対応に必要な期間に限り保管します。'], ['5. 開示・訂正・削除', 'ご本人からの開示・訂正・利用停止・削除のご請求には、ご本人であることを確認のうえ、速やかに対応します。'], ['6. Cookie・アクセス解析', '当サイトはWixのサービスを利用しており、利便性の向上やアクセス解析のためにCookieを使用する場合があります。'], ['7. お問い合わせ窓口', '［貴店名］［メールアドレス］［電話番号］'], ['8. 改定', '本ポリシーは必要に応じて改定し、改定後の内容は本ページに掲載した時点から効力を生じます。']];
  return `<div class="narrow doc"><nav class="crumb" style="padding-left:0"><a href="#/">ショップトップ</a> › プライバシーポリシー</nav><h1>プライバシーポリシー<span class="sample">サンプル</span></h1><p>［貴店名］（以下「当店」）は、お客さまの個人情報を次のとおり取り扱います。</p>
    ${secs.map(([t, b]) => `<h2>${t}</h2><p>${b}</p>`).join('')}<div class="proto-note">文面はサンプルです。貴店の運用に合わせて作成します。</div></div>`;
}

/* =========================================================
   画面：制作概要（構成図・購入フロー・バリエーション・実装方針）
   ========================================================= */
function vOverview(q) {
  const tab = q.tab || 'site';
  const tabs = [['site', 'サイト構成（18ページ）'], ['flow', '購入フロー'], ['var', 'バリエーション・オプション'], ['wix', 'Wix実装方針'], ['plan', '進め方']];
  let n = 1;
  const link = (id, label, ex) => `<li><a href="#/${id}"><span class="no">${n++}</span>${label}${ex ? `<em>${ex}</em>` : ''}</a></li>`;
  const prod = (ids, ex) => ids.map(id => link('p/' + id, (IMGS[P[id].img] ? thumb(P[id].img, '', 'tree-th') : '') + P[id].title, ex)).join('');
  const site = `<ul class="tree">
    <li><b><span class="tag tag-kin">1ページ</span>ショップトップ（兼 商品一覧）</b><ul>${link('', (IMGS['IMG-HERO'] ? thumb('IMG-HERO', '', 'tree-th') : '') + 'ショップトップ', '個人／会社の入口・お祝いから選ぶ')}</ul></li>
    <li><b><span class="tag tag-shu">3ページ</span>個人印の単品</b><ul>${prod(PERSONAL_SINGLE, 'テンプレートA')}</ul></li>
    <li><b><span class="tag tag-shu">4ページ</span>個人印のセット</b><ul>${prod(PERSONAL_SET, 'テンプレートB')}</ul></li>
    <li><b><span class="tag tag-ai">4ページ</span>会社印の単品</b><ul>${prod(COMPANY_SINGLE, 'テンプレートC')}</ul></li>
    <li><b><span class="tag tag-ai">3ページ</span>会社印のセット</b><ul>${prod(COMPANY_SET, 'テンプレートD')}</ul></li>
    <li><b><span class="tag tag-kin">3ページ</span>購入案内</b><ul>${link('guide', 'ご利用ガイド・よくある質問')}${link('tokushoho', '特定商取引法に基づく表記')}${link('privacy', 'プライバシーポリシー')}</ul></li>
    <li><b>共通機能（18ページに加えて制作）</b><ul><li><a href="#/form/set-jgm">名入れフォーム（4テンプレート共通）<em>各商品から</em></a></li><li><a href="#/cart">カート（彫刻文字の確認・修正）</a></li><li><a href="#/checkout">ご注文手続き（Wix標準）</a></li><li><a href="#/admin">受注画面（店舗側の表示イメージ）</a></li></ul></li></ul>
    <div class="box"><h3>既存の紹介ページからのリンク（例）</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>既存ページ</th><th>リンク先</th></tr></thead><tbody><tr><td>実印・銀行印などの紹介ページ</td><td>該当する個人印の商品ページ</td></tr><tr><td>会社印の紹介ページ</td><td>会社印の単品・セットの商品ページ</td></tr><tr><td>トップページ・メニュー</td><td>ショップトップ（個人／会社の入口）</td></tr></tbody></table></div><p class="hint">既存サイトのURLを拝見したうえで、リンク元・ボタン位置を確定します。</p></div>`;
  const fl = (title, items) => `<div class="flowcol"><h3>${title}</h3><ol class="fl">${items.map(([t, s, c]) => `<li class="${c || ''}"><b>${t}</b>${s || ''}</li>`).join('')}</ol></div>`;
  const flow = `<div class="flows">
    ${fl('個人印・単品', [['ショップトップ', '用途から／お祝いから'], ['商品ページ', '素材を選ぶ → サイズを選ぶ（価格表）'], ['名入れフォーム', '使う方 → 彫る文字（旧字体候補）→ 想い → 運気 → ケース・朱肉 → 贈り物 → 印影確認'], ['確認画面', '「文字だけ修正」で入力欄へ', 'key'], ['カート', '彫刻文字の修正・内容変更', 'key'], ['ご注文手続き', 'Wix標準'], ['受注画面', '一本ごとの名入れ情報', 'store']])}
    ${fl('個人印・セット', [['商品ページ', 'セット内容 → 素材 → サイズの組み合わせ'], ['使う方', '氏名・ふりがなは一度だけ'], ['一本ずつ', '彫る文字・書体・向き・運気・ケース', 'key'], ['想い・付属品・贈り物', ''], ['確認画面', '一本ずつ「文字だけ修正」', 'key'], ['カート', '一本ごとの用途・素材・サイズ・彫刻内容・付属品'], ['受注画面', '同じ組み合わせのまま表示', 'store']])}
    ${fl('会社印・セット', [['商品ページ', 'セット内容と各印鑑の用途 → 素材 → 組み合わせ'], ['会社の情報', '法人格・会社名・フリガナは一度だけ'], ['一本ずつ', '外側／中央の文字（角印は印面・配置）・書体・運気・ケース', 'key'], ['旧字体・外字・配置', '自由記入'], ['確認画面', '配置図とテキストで確認'], ['カート・ご注文', ''], ['受注画面', '一本ごとの彫刻内容', 'store']])}
    ${fl('文字だけを直す', [['確認画面', '「高橋」を「髙橋」に直したい'], ['「文字だけ修正」', '入力欄へ戻る（素材・サイズ・ケースは保持）', 'key'], ['旧字体の候補をタップ', '高 → 髙'], ['もう一度確認', ''], ['カートでも修正可', '「彫刻文字を修正」→ 文字欄だけ表示', 'key'], ['受注画面', '修正後の文字と修正履歴を表示', 'store']])}</div>`;
  const varRows = PRODUCTS.map((p, i) => `<tr><td>${i + 2}</td><th>${esc(p.title)}</th><td>${p.seals.map(sk => SEAL[sk].short).join('＋')}</td><td>4素材 × ${p.combos.length}${p.isSet ? '組み合わせ' : 'サイズ'}<br><b>${4 * p.combos.length}通り</b></td><td>${p.combos.map(c => c.map(x => x.toFixed(1)).join('/')).join('<br>')}</td><td>${yen(minPrice(p))}〜${yen(maxPrice(p))}</td></tr>`).join('');
  const totalVar = PRODUCTS.reduce((a, p) => a + 4 * p.combos.length, 0);
  const optRows = [
    ['名入れ', '使う方（個人印）', '氏名・ふりがな・ご購入者さまとのご関係（6択）', '商品ごとに1回'], ['名入れ', '彫る文字（個人印）', 'フルネーム／姓のみ／名のみ／自由入力＋旧字体・異体字の候補', '一本ごと'],
    ['名入れ', '書体', FONTS.join('／'), '一本ごと'], ['名入れ', '文字の向き（個人印）', '縦書き／横書き／おまかせ', '一本ごと'], ['名入れ', '想い・願い（個人印）', '自由記入（200字・任意）', '商品ごと'],
    ['名入れ', '希望運気', `個人：${LUCK.p.join('・')}<br>会社：${LUCK.c.join('・')}<br>最大3つ、または「職人におまかせ」`, '一本ごと'],
    ['会社印', '会社名', `法人格（${KAKU.length}種）×前／後＋会社名＋フリガナ`, '商品ごとに1回'], ['会社印', '外側／中央の文字', '外側＝会社名（自動・編集可）／中央＝役職名・銀行之印・之印など＋自由入力', '一本ごと'],
    ['会社印', '角印の印面', '会社名＋末尾（之印／印／なし）・配置（おまかせ／3行／4行）', '一本ごと'], ['会社印', '旧字体・外字・配置', '自由記入（300字・任意）', '商品ごと'], ['会社印', 'ご利用予定日', '日付（任意）', '商品ごと'],
    ['付属品', 'ケース', `標準（無料・朱肉付き）／本革／ちりめん和柄／黒檀調＋色選択`, '一本ごと'], ['付属品', '朱肉・マット', ADDONS.p.map(a => `${a.name} +${yen(a.price)}`).join('／'), '商品ごと'],
    ['ギフト', '包装', WRAPS.map(w => w.name + (w.price ? ` +${yen(w.price)}` : '')).join('／'), '商品ごと'], ['ギフト', 'のし', `${NOSHI.length}種＋名入れ`, '商品ごと'], ['ギフト', 'メッセージカード・桐箱刻印', `カード100字（無料）／刻印20字 +${yen(ENGRAVE_PRICE)}`, '商品ごと'],
    ['確認', '印影（完成見本）', '確認してから彫刻（無料）／確認なし・最短発送', '商品ごと']
  ].map(r => `<tr><td>${r[0]}</td><th>${r[1]}</th><td class="wrap">${r[2]}</td><td>${r[3]}</td></tr>`).join('');
  const vr = `<div class="box"><h3>商品とバリエーション（素材×サイズ）</h3><div class="tbl-wrap"><table class="tbl var-tbl" style="min-width:640px"><thead><tr><th>No.</th><th>商品</th><th>構成</th><th>バリエーション</th><th>サイズ（mm）</th><th>価格帯（サンプル）</th></tr></thead><tbody>${varRows}</tbody></table></div><p class="hint">14商品・合計${totalVar}通り。素材は全商品共通の4種類（本柘・黒水牛・縞水牛・白水牛）。</p></div>
    <div class="box"><h3>購入プロセスのオプション項目</h3><div class="tbl-wrap"><table class="tbl var-tbl" style="min-width:640px"><thead><tr><th>区分</th><th>項目</th><th>選択肢</th><th>指定の単位</th></tr></thead><tbody>${optRows}</tbody></table></div></div>`;
  const L = (c, t) => `<span class="lvl lvl-${c}">${t}</span>`;
  const implRows = [
    ['商品登録（14商品）・写真・説明文', L('std', 'Wix標準'), '◎ 管理画面で編集'], ['素材×サイズ（組み合わせ）と価格', L('std', 'Wix標準') + '<br>商品オプション→バリエーション', '◎ 価格・在庫も編集可'], ['カテゴリ（個人／会社・単品／セット）', L('std', 'Wix標準'), '◎'],
    ['ショップトップ・バナー・お祝いから選ぶ', L('ed', 'エディタ') + '<br>シーンはURLで商品ページへ引き継ぎ', '◎ 文言・写真・リンク先'], ['商品写真ギャラリー・拡大表示・素材ごとの写真', L('std', 'Wix標準') + '<br>商品メディア＋オプションへの写真の紐づけ', '◎ 写真の追加・差し替え'], ['印影イメージ（文字の並びの確認）', L('velo', 'Velo') + '<br>カスタム要素で図を表示', '—'], ['名入れフォーム（使う方／彫る文字／運気／ケース等）', L('velo', 'Velo') + '<br>商品ページに組み込み', '○ 選択肢はCMSで編集'],
    ['セットの一本ごとの指定', L('velo', 'Velo'), '○'], ['旧字体・異体字の候補、入力チェック', L('velo', 'Velo'), '○ 候補はCMSで追加'], ['確認画面・文字だけ修正', L('velo', 'Velo'), '—'],
    ['カートでの確認・修正', L('std', 'Wix標準') + '＋' + L('velo', 'Velo') + '<br>同じ選択肢のまま名入れ内容を差し替え', '—'], ['有料のケース・朱肉・包装', L('std', 'Wix標準') + '<br>付属品商品として同時にカート追加', '◎ 価格を編集可'],
    ['受注画面での一本ごとの表示', L('std', 'Wix標準') + '<br>注文詳細の名入れ情報（テキスト）', '◎ 閲覧・印刷'], ['作業指示書の印刷（任意）', L('velo', 'Velo') + '<br>ダッシュボードページ', '◎ 閲覧・印刷'],
    ['配送（送料・無料ライン）・決済', L('std', 'Wix標準'), '◎'], ['特商法・プライバシー・ガイド', L('ed', 'エディタ'), '◎'], ['追加アプリ', '原則なし', '必要な場合は事前に相談・費用を明示']
  ].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
  const wix = `<div class="box"><h3>Wix標準機能・独自コード（Velo）の使い分け</h3><div class="tbl-wrap"><table class="tbl impl" style="min-width:600px"><thead><tr><th>機能</th><th>実装方法</th><th>納品後に店舗で編集</th></tr></thead><tbody>${implRows}</tbody></table></div>
    <p class="hint">◎＝管理画面・エディタで自由に編集できる／○＝選択肢の追加・変更はCMS（データベース）で可能、画面の仕組みはコード。Wix Storesの仕様（テキスト欄の数・文字数の上限、カートページで変更できる範囲など）は既存ストアで確認し、名入れ情報の保存方式を確定します。</p></div>
    <div class="box"><h3>「一本ごとに違う彫刻文字」の保存形式（案）</h3><pre class="otext">【1本目 実印】黒水牛 15.0mm丸
　彫る文字：山田花子（縦書き／職人におまかせ）
　希望運気：仕事運、金運・財運
　ケース：本革ケース（黒）
【2本目 銀行印】黒水牛 13.5mm丸
　彫る文字：花子（横書き（右から）／職人におまかせ）
　…</pre><p class="hint">お客さまのカート・注文確認メール・店舗の注文詳細で、同じ文面がそのまま表示される形にします。</p></div>`;
  const plan = `<div class="box"><h3>公開までの進め方（目安）</h3><ol class="sched">${[['12/7〜9', '<b>①制作前</b>　既存サイト・商品資料の確認、スマートフォン画面案と構成図の確定（本プロトタイプを基に調整）'], ['12/10〜16', '商品登録（14商品・バリエーション）、18ページ制作、名入れフォーム・セット入力の実装'], ['12/17頃', '<b>②制作途中</b>　貴店のスマートフォンで、素材・サイズ選択→名入れ→カートでの確認・修正までをお試しいただく'], ['12/18〜21', 'ご意見の反映、配送・決済設定、既存紹介ページからのリンク設定'], ['12/22〜23', '<b>③公開前</b>　単品・2本・3本セットを含む個人印・会社印のテスト注文を一緒に確認'], ['12/24〜25', '<b>④納品</b>　公開、商品登録・写真と選択肢の変更・受注内容の確認方法の手順書（または動画）をお渡し']].map(([d, t]) => `<li><b>${d}</b><span>${t}</span></li>`).join('')}</ol>
    <p class="hint">単発の制作として、保守運用を前提とせず、店舗さまだけで商品更新・受注管理ができる状態で引き継ぎます。</p></div>`;
  const panes = { site, flow, var: vr, wix, plan };
  return `<div class="narrow doc" data-tabs><h1>制作概要・構成図</h1><p>18ページの構成、購入フロー、バリエーションとオプション項目、Wixでの実装方針をまとめています。</p>
    <div class="tabs">${tabs.map(([k, l]) => `<button type="button" class="${k === tab ? 'on' : ''}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}</div>
    ${tabs.map(([k]) => `<div class="tabpane" data-pane="${k}" ${k === tab ? '' : 'hidden'}>${panes[k]}</div>`).join('')}</div>`;
}
const vNotFound = () => '<div class="narrow empty"><h1>ページが見つかりません</h1><a class="btn btn-shu" href="#/">ショップトップへ</a></div>';

/* =========================================================
   モーダル・トースト・メニュー
   ========================================================= */
function openSheet(title, body, foot, cls = '') {
  $('#layer').innerHTML = `<div class="ovl ${cls}"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><h3>${title}</h3><button type="button" class="icon-btn" data-act="close" aria-label="閉じる">${ICON.x}</button></div><div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div></div>`;
  document.body.classList.add('modal-open');
}
function closeLayer() { $('#layer').innerHTML = ''; document.body.classList.remove('modal-open'); EDIT = null; }
let toastT, toastAt = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; toastAt = Date.now(); clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
function openDrawer() {
  const L = ids => ids.map(id => `<a href="#/p/${id}">${esc(P[id].title)}${ICON.chevron}</a>`).join('');
  openSheet('メニュー', `<nav class="drawer-nav"><a href="#/">ショップトップ${ICON.chevron}</a><a href="#/?s=scene">お祝いから選ぶ${ICON.chevron}</a><h4>個人の印鑑</h4>${L(PERSONAL_SINGLE.concat(PERSONAL_SET))}<h4>会社の印鑑</h4>${L(COMPANY_SINGLE.concat(COMPANY_SET))}<h4>ご案内</h4><a href="#/guide">ご利用ガイド・よくある質問${ICON.chevron}</a><a href="#/tokushoho">特定商取引法に基づく表記${ICON.chevron}</a><a href="#/privacy">プライバシーポリシー${ICON.chevron}</a><a href="#/cart">カート${ICON.chevron}</a></nav>`, '', 'drawer');
}

/* プロトタイプ用ナビ（PCでは左パネル、スマホでは右下ボタン） */
function protoNavHTML() {
  const cur = location.hash || '#/';
  let n = 1;
  const a = (href, label, ex) => `<a href="${href}" class="${cur === href || (href !== '#/' && cur.startsWith(href + '?')) || (href !== '#/' && cur.startsWith(href) && href.length > 3 && cur.split('?')[0] === href) ? 'on' : ''}"><span class="no">${ex ? '' : n++}</span>${label}${ex ? `<span class="ex">${ex}</span>` : ''}</a>`;
  const g = (title, items) => `<p class="pn-group">${title}</p>${items}`;
  return `<div class="pn-head"><span class="pn-badge">PROTOTYPE</span><h2>印鑑専門店 オンラインストア<br>スマートフォン画面案</h2><p>Wix Stores リニューアルのご提案用に作成した、実際に操作できる試作です。商品選び → 名入れ → 確認・修正 → カート → テスト注文 → 受注画面まで体験いただけます。</p></div>
  <div class="pn-sec"><h3>おすすめの確認手順</h3><ol class="pn-steps">
    <li><a href="#/?s=scene">ショップトップの「お祝いから選ぶ」</a>から、結婚祝いの銀行印へ</li>
    <li><a href="#/p/set-jgm">3本セット</a>で、実印「山田花子」・銀行印「花子」・認印「山田」を一本ずつ指定</li>
    <li>確認画面で、「高橋」→「髙橋」のように<b>文字だけ修正</b>（<a href="#/form/jitsuin">実印</a>の入力例でお試しいただけます）</li>
    <li><a href="#/cart">カート</a>で一本ごとの内容を確認し、彫刻文字を修正</li>
    <li>テスト注文 → <a href="#/admin">店舗側の受注画面</a>で同じ内容を確認</li></ol></div>
  <div class="pn-sec"><h3>制作する18ページ</h3><div class="pn-list">
    ${g('ショップトップ', a('#/', 'ショップトップ（兼 商品一覧）'))}
    ${g('個人印の単品', PERSONAL_SINGLE.map(id => a('#/p/' + id, P[id].title)).join(''))}
    ${g('個人印のセット', PERSONAL_SET.map(id => a('#/p/' + id, P[id].title)).join(''))}
    ${g('会社印の単品', COMPANY_SINGLE.map(id => a('#/p/' + id, P[id].title)).join(''))}
    ${g('会社印のセット', COMPANY_SET.map(id => a('#/p/' + id, P[id].title)).join(''))}
    ${g('購入案内', a('#/guide', 'ご利用ガイド・よくある質問') + a('#/tokushoho', '特定商取引法に基づく表記') + a('#/privacy', 'プライバシーポリシー'))}
    ${g('共通機能・店舗側', a('#/form/set-jgm', '名入れフォーム（3本セットの例）', '共通') + a('#/form/c-set-jg', '名入れフォーム（会社2本セットの例）', '共通') + a('#/cart', 'カート（文字の確認・修正）', '共通') + a('#/checkout', 'ご注文手続き', 'Wix標準') + a('#/admin', '受注画面（店舗側）', '店舗') + a('#/overview', '制作概要・構成図', '資料'))}
  </div></div>
  <div class="pn-sec pn-ctrl"><h3>表示の切り替え</h3>
    <button type="button" class="pn-btn" data-act="protoFrame">${ICON.phone} スマートフォン枠で表示<span class="st ${isFrame() ? 'on' : ''}">${isFrame() ? 'ON' : 'OFF'}</span></button>
    <button type="button" class="pn-btn" data-act="protoDev">Wix実装メモ・画像IDを表示<span class="st ${S.prefs.dev ? 'on' : ''}">${S.prefs.dev ? 'ON' : 'OFF'}</span></button>
    <button type="button" class="pn-btn" data-act="protoReset">入力・カート・テスト注文を初期化<span class="st">リセット</span></button></div>
  <p class="pn-foot">※店舗名・価格・文章は仮のものです。貴店の商品データ・既存サイトの配色に合わせて制作します。<br>※写真は画像生成AIで作成したイメージです。制作時に貴店の商品写真へ差し替えます。<br>※「印影イメージ」は文字の並びを確かめるための表示で、実際の字形は職人が字入れします。</p>`;
}
function renderProtoNav() { const el = $('#protoPanel'); if (el && isFrame()) el.innerHTML = protoNavHTML(); }
const isFrame = () => document.body.classList.contains('frame');
function applyFrame() {
  const want = S.prefs.frame == null ? window.innerWidth >= 1100 : S.prefs.frame;
  document.body.classList.toggle('frame', !!want && window.innerWidth >= 900);
}
function openIntro() {
  openSheet('このプロトタイプについて', `<p class="cf-lead">印鑑専門店さまのオンラインストア リニューアルに向けて作成した、<b>実際に操作できるスマートフォン画面案</b>です。</p>
    <ol class="flow-list" style="margin-top:12px"><li>ショップトップから、用途やお祝いの場面で商品を選ぶ</li><li>素材・サイズを比べて選び、名入れ（使う方・彫る文字・運気・ケース）を入力</li><li>確認画面とカートで、<b>素材やケースを保ったまま文字だけ</b>を修正</li><li>テスト注文をして、店舗側の受注画面で一本ごとの内容を確認</li></ol>
    <p class="hint">店舗名・価格・文章は仮のもので、写真は画像生成AIで作成したイメージです（制作時に貴店の商品写真へ差し替えます）。入力内容はこのブラウザ内にだけ保存されます。</p>`, '<button type="button" class="btn btn-shu btn-block" data-act="close">はじめる</button>');
}

/* =========================================================
   サンプルデータ（受注画面・デモ用カート）
   ========================================================= */
function sampleItem(kind) {
  const mk = (pid, fn) => { const p = P[pid], d = newDraft(p); fn(d); syncAuto(p, d); return { id: 'c' + Math.random().toString(36).slice(2, 9), pid, d, price: totalOf(p, d), history: [] }; };
  if (kind === 'set3') return mk('set-jgm', d => {
    Object.assign(d.user, { relation: 'child', sei: '山田', mei: '花子', seiKana: 'やまだ', meiKana: 'はなこ' });
    d.seals[0].luck = ['仕事運', '金運・財運']; d.seals[0].dir = 'tate'; d.seals[0].case = 'leather'; d.seals[0].caseColor = '黒';
    d.seals[1].luck = ['金運・財運']; d.seals[1].dir = 'yoko'; d.seals[1].case = 'chirimen'; d.seals[1].caseColor = '桜';
    d.seals[2].luckAuto = true;
    d.wish = '春から社会人になる娘へ。自分の名前に誇りをもって歩んでいけますように。'; d.addons = ['shuniku'];
    Object.assign(d.gift, { on: true, wrap: 'kiri', noshi: '御就職御祝', noshiName: '父・母より', card: '就職おめでとう。いつも応援しています。', engrave: true, engraveText: '祝 ご就職 花子へ' });
  });
  if (kind === 'coset') return mk('c-set-jg', d => {
    Object.assign(d.company, { kaku: '株式会社', pos: 'pre', name: '山田商事', kana: 'ヤマダショウジ', date: '2027-01-15' });
    d.seals[0].luck = ['商売繁盛', '事業発展']; d.seals[0].case = 'leather'; d.seals[0].caseColor = '黒'; d.seals[1].luck = ['金運・財運'];
    d.gaiji = '社名は右回りで、文字の間隔を均等にお願いします。'; d.addons = ['shuniku'];
  });
  return mk('jitsuin', d => {
    d.material = 'shiro'; d.combo = 0;
    Object.assign(d.user, { relation: 'self', sei: '髙橋', mei: '花子', seiKana: 'たかはし', meiKana: 'はなこ' });
    d.seals[0].luck = ['家庭運', '健康運', '金運・財運']; d.seals[0].dir = 'tate'; d.seals[0].font = '印相体（吉相体）';
  });
}
function seedOrders() {
  const a = sampleItem('set3'), b = sampleItem('coset'), c = sampleItem('single');
  c.history = [{ at: '2026-12-02T10:12:00', label: '実印', from: '高橋花子', to: '髙橋花子' }];
  const mk = (no, at, buyer, ship, pay, items) => Object.assign({ no, at, buyer, ship, pay, date: '', items, status: '新規' }, totals(items, pay));
  return [
    mk(10023, '2026-12-04T09:41:00', { name: '山田 太郎', kana: 'やまだ たろう', email: 'taro@example.com', tel: '090-0000-0000', zip: '100-0001', addr: '東京都千代田区〇〇1-2-3' }, { same: false, name: '山田 花子', zip: '530-0001', addr: '大阪府大阪市北区〇〇4-5-6', tel: '080-0000-0000', noPrice: true }, 'card', [a]),
    mk(10022, '2026-12-03T15:20:00', { name: '山田 一郎（株式会社山田商事）', kana: 'やまだ いちろう', email: 'info@example.co.jp', tel: '03-0000-0000', zip: '150-0001', addr: '東京都渋谷区〇〇7-8-9' }, { same: true }, 'bank', [b]),
    mk(10021, '2026-12-02T10:15:00', { name: '髙橋 花子', kana: 'たかはし はなこ', email: 'hanako@example.com', tel: '090-1111-1111', zip: '460-0001', addr: '愛知県名古屋市中区〇〇2-3-4' }, { same: true }, 'cod', [c])
  ];
}

/* =========================================================
   操作（クリック）
   ========================================================= */
let FLASH = null;
const formCtx = () => { const root = $('[data-form]'); if (!root) return null; const p = P[root.dataset.form]; return { kind: 'form', root, p, d: getDraft(p) }; };
function ctx(el) {
  let root = el.closest('[data-form]');
  if (root) { const p = P[root.dataset.form]; return { kind: 'form', root, p, d: getDraft(p) }; }
  root = el.closest('[data-edit]');
  if (root && EDIT) return { kind: 'edit', root, p: P[EDIT.pid], d: EDIT.d };
  return null;
}
function live(c) {
  const { root, p, d } = c;
  $$('[data-live]', root).forEach(el => { const [k, i] = el.dataset.live.split(':'); if (!LIVE[k]) return; const h = LIVE[k](p, d, i === undefined ? undefined : +i); if (el._h !== h) { el.innerHTML = h; el._h = h; } });
  $$('[data-b]', root).forEach(el => { if (el === document.activeElement) return; const v = getPath(d, el.dataset.b); if (el.type === 'checkbox') el.checked = !!v; else if (el.value !== String(v ?? '')) el.value = v ?? ''; });
  $$('[data-show]', root).forEach(el => { let ex = el.dataset.show; const neg = ex[0] === '!'; if (neg) ex = ex.slice(1); const [path, val] = ex.split('='); const v = getPath(d, path); let ok = val === undefined ? !!v : String(v) === val; if (neg) ok = !ok; el.hidden = !ok; });
}
function after(c) { syncAuto(c.p, c.d); live(c); revalidate(c); if (c.kind === 'form') saveSoon(); }
function markCustom(d, path) { const m = path.match(/^seals\.(\d+)\.(text|outer|face)$/); if (!m) return; const s = d.seals[+m[1]]; if (m[2] === 'text') s.mode = 'custom'; if (m[2] === 'outer') s.outerCustom = true; if (m[2] === 'face') s.faceCustom = true; }

const ACT = {
  viewer(t) { openViewer(+t.dataset.i); },
  vwStep(t) { vwStep(+t.dataset.d); },
  galStep(t) { galStep(+t.dataset.d); },
  galGo(t) { galGo(+t.dataset.i); },
  scroll(t) { const el = document.getElementById(t.dataset.to); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  close() { closeLayer(); },
  menu() { openDrawer(); },
  set(t) { const c = ctx(t); if (!c) return; const path = t.dataset.path; setPath(c.d, path, t.dataset.v); if (/\.suffix$/.test(path)) c.d.seals[+path.split('.')[1]].faceCustom = false; after(c); },
  toggle(t) { const c = ctx(t); if (!c) return; setPath(c.d, t.dataset.path, !getPath(c.d, t.dataset.path)); after(c); },
  mode(t) { const c = ctx(t); if (!c) return; c.d.seals[+t.dataset.i].mode = t.dataset.v; after(c); },
  luck(t) {
    const c = ctx(t); if (!c) return; const s = c.d.seals[+t.dataset.i], v = t.dataset.v;
    if (v === 'auto') { s.luckAuto = !s.luckAuto; if (s.luckAuto) s.luck = []; }
    else { s.luckAuto = false; const k = s.luck.indexOf(v); if (k >= 0) s.luck.splice(k, 1); else if (s.luck.length >= 3) { toast('希望運気は最大3つまで選べます'); return; } else s.luck.push(v); }
    after(c);
  },
  luckCopy(t) { const c = ctx(t); if (!c) return; const s = c.d.seals[+t.dataset.i], s0 = c.d.seals[0]; s.luck = s0.luck.slice(); s.luckAuto = s0.luckAuto; after(c); },
  caseSet(t) { const c = ctx(t); if (!c) return; const s = c.d.seals[+t.dataset.i]; s.case = t.dataset.v; s.caseColor = caseOf(c.p, s.case).colors[0]; after(c); },
  addon(t) { const c = ctx(t); if (!c) return; const a = c.d.addons, k = a.indexOf(t.dataset.v); if (k >= 0) a.splice(k, 1); else a.push(t.dataset.v); after(c); },
  itai(t) {
    const c = ctx(t); if (!c) return; const path = t.dataset.path;
    setPath(c.d, path, (getPath(c.d, path) || '').split(t.dataset.from).join(t.dataset.to)); markCustom(c.d, path); after(c);
    toast(`「${t.dataset.from}」を「${t.dataset.to}」に変更しました`);
  },
  autoBack(t) { const c = ctx(t); if (!c) return; const s = c.d.seals[+t.dataset.i]; s.outerCustom = false; s.faceCustom = false; after(c); },
  pickMat(t) { const p = P[t.dataset.p], d = getDraft(p); d.material = t.dataset.v; saveSoon(); render(true); },
  pickCombo(t) { const p = P[t.dataset.p], d = getDraft(p); d.combo = +t.dataset.v; if (t.dataset.m) d.material = t.dataset.m; saveSoon(); render(true); },
  matCompare() { openSheet('4つの素材の比較', matCompare() + `<div style="display:grid;gap:10px;margin-top:14px">${MAT_ORDER.map(k => `<p class="mat-desc" style="margin:0"><b>${MAT[k].name}</b>｜${MAT[k].desc}</p>`).join('')}</div>`, ''); },
  demoFill() {
    const c = formCtx(); if (!c) return; const { p, d } = c;
    if (p.cat === 'p') {
      Object.assign(d.user, p.isSet ? { sei: '山田', mei: '花子', seiKana: 'やまだ', meiKana: 'はなこ' } : { sei: '高橋', mei: '花子', seiKana: 'たかはし', meiKana: 'はなこ' });
      if (!d.scene) d.user.relation = 'child';
      d.seals.forEach((s, i) => { if (!d.scene || p.isSet) s.mode = SEAL[s.sk].rec; if (!s.luck.length && !s.luckAuto) { if (i === 2) s.luckAuto = true; else s.luck = i === 0 ? ['金運・財運', '健康運'] : ['金運・財運']; } });
      if (!d.wish) d.wish = '社会に出る娘が、自分の名前に自信をもって歩んでいけますように。';
    } else {
      Object.assign(d.company, { kaku: '株式会社', pos: 'pre', name: '山田商事', kana: 'ヤマダショウジ' });
      d.seals.forEach(s => { s.outerCustom = false; s.faceCustom = false; });
      if (!d.gaiji) d.gaiji = '社名は右回りで、文字の間隔を均等にお願いします。';
    }
    after(c);
    toast(p.cat === 'p' && !p.isSet ? '入力例を入れました。「高 → 髙」の候補もお試しください' : '入力例を入れました。「入力内容を確認する」へお進みください');
  },
  confirm() {
    const c = formCtx(); if (!c) return; syncAuto(c.p, c.d);
    const E = validate(c.p, c.d); showErrs(c.root, E);
    if (E.length) { toast(`入力が必要な項目が${E.length}件あります`); const el = c.root.querySelector(`[data-err-for="${E[0].path}"]`); (el && (el.closest('.field') || el.closest('.fsec')) || el)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    openConfirm(c.p, c.d);
  },
  fixText(t) {
    closeLayer();
    const el = $(`[data-form] [data-b="seals.${t.dataset.i}.${t.dataset.f}"]`); if (!el) return;
    const fld = el.closest('.field') || el;
    fld.scrollIntoView({ behavior: 'smooth', block: 'center' });
    fld.classList.remove('pulse'); void fld.offsetWidth; fld.classList.add('pulse');
    setTimeout(() => { try { el.focus({ preventScroll: true }); const L = el.value.length; el.setSelectionRange(L, L); } catch (e) { /* noop */ } }, 450);
    toast('文字を直したら「入力内容を確認する」へ。素材・サイズ・ケースはそのままです');
  },
  addCart() {
    const c = formCtx(); if (!c) return; const { p, d } = c; syncAuto(p, d);
    const old = d.cartId && S.cart.find(x => x.id === d.cartId);
    const item = { id: d.cartId || 'c' + Date.now().toString(36), pid: p.id, d: clone(d), price: totalOf(p, d), history: old ? (old.history || []).slice() : [] };
    delete item.d.cartId;
    if (old) { old.d.seals.forEach((s, i) => { const a = engraveKey(s), b = engraveKey(d.seals[i]); if (a !== b) item.history.push({ at: new Date().toISOString(), label: sealLabel(p, i), from: a, to: b }); }); S.cart[S.cart.indexOf(old)] = item; }
    else S.cart.push(item);
    delete S.drafts[p.id]; save(); closeLayer(); FLASH = item.id;
    toast(old ? 'カートの内容を更新しました' : 'カートに入れました'); location.hash = '#/cart';
  },
  cancelEdit() { const c = formCtx(); if (!c) return; delete S.drafts[c.p.id]; save(); render(); toast('編集をやめました（カートの内容はそのままです）'); },
  cartEditText(t) { openTextEdit(t.dataset.id); },
  cartEditAll(t) { const it = S.cart.find(x => x.id === t.dataset.id); if (!it) return; S.drafts[it.pid] = Object.assign(clone(it.d), { cartId: it.id }); save(); location.hash = '#/form/' + it.pid; },
  cartRemove(t) { S.cart = S.cart.filter(x => x.id !== t.dataset.id); save(); render(true); toast('カートから削除しました'); },
  editSave() {
    if (!EDIT) return; const it = S.cart.find(x => x.id === EDIT.id); if (!it) { closeLayer(); return; }
    const p = P[EDIT.pid], d = EDIT.d; syncAuto(p, d);
    const root = $('[data-edit]'); const E = validate(p, d).filter(e => /^seals\.\d+\.(text|face|outer|center)$/.test(e.path));
    if (E.length) { showErrs(root, E); toast('未入力の文字があります'); return; }
    const ch = []; it.d.seals.forEach((s, i) => { const a = engraveKey(s), b = engraveKey(d.seals[i]); if (a !== b) ch.push({ at: new Date().toISOString(), label: sealLabel(p, i), from: a, to: b }); });
    it.d = d; it.history = (it.history || []).concat(ch); it.price = totalOf(p, d); save(); closeLayer(); FLASH = it.id; render(true);
    toast(ch.length ? `彫刻文字を修正しました（${ch.map(x => `${x.label}：${x.from} → ${x.to}`).join('、')}）` : '変更はありませんでした');
  },
  demoCart() { S.cart.push(sampleItem('set3'), sampleItem('coset')); save(); render(); toast('サンプル注文をカートに入れました'); },
  ckFill() {
    const f = $('#ckForm'); if (!f) return;
    const v = { name: '山田 太郎', kana: 'やまだ たろう', email: 'taro@example.com', tel: '090-1234-5678', zip: '100-0001', addr: '東京都千代田区〇〇1-2-3', sname: '山田 花子', stel: '080-1234-5678', szip: '530-0001', saddr: '大阪府大阪市北区〇〇4-5-6' };
    Object.entries(v).forEach(([k, x]) => { const i = f.querySelector(`[name="${k}"]`); if (i) i.value = x; });
    if (S.cart.some(it => it.d.gift.on)) { f.querySelector('[name="shipTo"][value="other"]').checked = true; $('#shipOther').hidden = false; }
    $$('[data-err-for^="ck."]').forEach(e => { e.textContent = ''; }); $$('#ckForm .err-on').forEach(e => e.classList.remove('err-on'));
    toast('入力例を入れました');
  },
  placeOrder() {
    const f = $('#ckForm'); if (!f) return;
    const fd = Object.fromEntries(new FormData(f));
    const req = ['name', 'kana', 'email', 'tel', 'zip', 'addr']; if (fd.shipTo === 'other') req.push('sname', 'szip', 'saddr');
    $$('[data-err-for^="ck."]').forEach(e => { e.textContent = ''; }); $$('#ckForm .err-on').forEach(e => e.classList.remove('err-on'));
    const E = req.filter(k => !String(fd[k] || '').trim());
    if (E.length) { E.forEach(k => { const e = $(`[data-err-for="ck.${k}"]`); if (e) e.textContent = '入力してください'; const i = f.querySelector(`[name="${k}"]`); if (i) i.classList.add('err-on'); }); f.querySelector('.err-on')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(`未入力の項目が${E.length}件あります`); return; }
    const no = S.seq++;
    const order = Object.assign({ no, at: new Date().toISOString(), buyer: { name: fd.name, kana: fd.kana, email: fd.email, tel: fd.tel, zip: fd.zip, addr: fd.addr }, ship: fd.shipTo === 'other' ? { same: false, name: fd.sname, tel: fd.stel, zip: fd.szip, addr: fd.saddr, noPrice: !!fd.noPrice } : { same: true }, pay: fd.pay, date: fd.date || '', items: clone(S.cart), status: '新規', test: true }, totals(S.cart, fd.pay));
    S.orders.unshift(order); S.cart = []; save(); location.hash = '#/complete/' + no;
  },
  adminPrint(t) { const o = S.orders.find(x => String(x.no) === t.dataset.no); if (o) printSheet(o); },
  tab(t) { const root = t.closest('[data-tabs]'); $$('.tabs button', root).forEach(b => b.classList.toggle('on', b === t)); $$('.tabpane', root).forEach(x => { x.hidden = x.dataset.pane !== t.dataset.tab; }); },
  protoOpen() { openSheet('プロトタイプ案内', protoNavHTML(), ''); },
  protoFrame() { S.prefs.frame = !isFrame(); save(); applyFrame(); if (!isFrame() && S.prefs.frame) toast('画面幅が狭いため、スマートフォン枠は表示できません'); closeLayer(); render(true); },
  protoDev() { S.prefs.dev = !S.prefs.dev; save(); document.body.classList.toggle('dev', S.prefs.dev); renderProtoNav(); if ($('#layer .ovl')) $('#layer .sheet-b').innerHTML = protoNavHTML(); },
  protoReset() { if (!window.confirm('入力内容・カート・テスト注文を初期化します。よろしいですか？')) return; S.cart = []; S.drafts = {}; S.orders = seedOrders(); S.seq = 10024; save(); closeLayer(); location.hash = '#/'; render(); toast('初期化しました'); }
};

/* =========================================================
   入力・クリックの受け付け
   ========================================================= */
document.addEventListener('click', e => {
  if (e.target.classList && (e.target.classList.contains('ovl') || e.target.classList.contains('vw-slide'))) { closeLayer(); return; }
  const t = e.target.closest('[data-act]'); if (!t) return;
  const fn = ACT[t.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(t, e);
});
function onInput(e) {
  const el = e.target;
  if (el.name === 'shipTo') { $('#shipOther').hidden = el.value !== 'other'; return; }
  if (el.name === 'pay') { const t = totals(S.cart, el.value); $('#ckTotals').innerHTML = totalsHTML(t); $('#ckTotal').textContent = yen(t.total); return; }
  if (el.name && el.classList.contains('err-on')) el.classList.remove('err-on');
  const path = el.dataset.b; if (!path) return;
  const c = ctx(el); if (!c) return;
  setPath(c.d, path, el.type === 'checkbox' ? el.checked : el.value);
  markCustom(c.d, path);
  el.classList.remove('err-on'); const er = c.root.querySelector(`[data-err-for="${path}"]`); if (er) er.textContent = '';
  after(c);
}
document.addEventListener('input', onInput);
document.addEventListener('change', e => { if (e.target.tagName === 'SELECT' || e.target.type === 'radio' || e.target.type === 'checkbox' || e.target.type === 'date') onInput(e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#layer .ovl')) { closeLayer(); return; }
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const d = e.key === 'ArrowRight' ? 1 : -1;
  if ($('.viewer')) { e.preventDefault(); vwStep(d); return; }
  const a = document.activeElement;
  if (a && a.closest && a.closest('.gal, .gal-thumbs')) { e.preventDefault(); galStep(d); }
});

/* =========================================================
   写真の読み込み・ギャラリー・拡大表示
   ========================================================= */
document.addEventListener('load', e => { const t = e.target; if (t.classList && t.classList.contains('ph-img')) { t.classList.add('ld'); LOADED.add(t.dataset.id); } }, true);
document.addEventListener('error', e => {
  const t = e.target; if (!t.classList || !t.classList.contains('ph-img')) return;
  const box = t.closest('.ph'); if (box) box.classList.add('ph-miss');
  t.hidden = true;
}, true);
const galTrack = () => $('.gal-track');
function galSync(track) {
  const gal = track.closest('[data-gal]'); if (!gal) return;
  const n = track.children.length, i = Math.min(Math.round(track.scrollLeft / Math.max(track.clientWidth, 1)), n - 1);
  const c = gal.querySelector('.gal-count b'); if (c) c.textContent = i + 1;
  const th = gal.nextElementSibling;
  if (th && th.classList.contains('gal-thumbs')) $$('button', th).forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-current', j === i ? 'true' : 'false'); });
  gal.classList.toggle('at-start', i <= 0); gal.classList.toggle('at-end', i >= n - 1);
}
function galGo(i, smooth = true) { const t = galTrack(); if (t) t.scrollTo({ left: i * t.clientWidth, behavior: smooth ? 'smooth' : 'auto' }); }
function galStep(d) { const t = galTrack(); if (t) t.scrollBy({ left: d * t.clientWidth, behavior: 'smooth' }); }
function openViewer(i) {
  if (!GAL.length) return;
  $('#layer').innerHTML = `<div class="ovl viewer" role="dialog" aria-modal="true" aria-label="写真の拡大表示">
    <div class="vw-track">${GAL.map(s => `<figure class="vw-slide"><img src="${imgURL(s.id, true)}" alt="${esc(altOf(s.id))}" decoding="async"><figcaption>${s.cap}</figcaption></figure>`).join('')}</div>
    <button type="button" class="vw-btn vw-close" data-act="close" aria-label="閉じる">${ICON.x}</button>
    <button type="button" class="vw-btn vw-nav prev" data-act="vwStep" data-d="-1" aria-label="前の写真">${ICON.chevron}</button><button type="button" class="vw-btn vw-nav next" data-act="vwStep" data-d="1" aria-label="次の写真">${ICON.chevron}</button>
    <span class="vw-count"><b>${i + 1}</b> / ${GAL.length}</span></div>`;
  document.body.classList.add('modal-open');
  const t = $('.vw-track'); t.scrollLeft = i * t.clientWidth; vwSync(t);
  $('.vw-close').focus({ preventScroll: true });
}
function vwSync(t) {
  const n = t.children.length, i = Math.min(Math.round(t.scrollLeft / Math.max(t.clientWidth, 1)), n - 1);
  const c = $('.vw-count b'); if (c) c.textContent = i + 1;
  const v = $('.viewer'); if (v) { v.classList.toggle('at-start', i <= 0); v.classList.toggle('at-end', i >= n - 1); }
}
function vwStep(d) { const t = $('.vw-track'); if (t) t.scrollBy({ left: d * t.clientWidth, behavior: 'smooth' }); }
document.addEventListener('scroll', e => {
  const t = e.target; if (!t.classList) return;
  if (t.classList.contains('gal-track')) galSync(t);
  else if (t.classList.contains('vw-track')) vwSync(t);
}, true);

/* =========================================================
   ルーティング
   ========================================================= */
const scroller = () => isFrame() ? $('#scroller') : (document.scrollingElement || document.documentElement);
function route() { const raw = decodeURIComponent(location.hash.slice(1)) || '/'; const [path, qs = ''] = raw.split('?'); return { parts: path.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs)) }; }
function render(keep) {
  const r = route(), [a, b] = r.parts, sc = scroller(), top = keep ? sc.scrollTop : 0;
  let html, title;
  try {
    if (!a) { html = vTop(); title = 'ショップトップ'; }
    else if (a === 'p' && P[b]) { html = vProduct(P[b], r.q); title = P[b].title; }
    else if (a === 'form' && P[b]) { html = vForm(P[b]); title = '名入れ：' + P[b].title; }
    else if (a === 'cart') { html = vCart(); title = 'カート'; }
    else if (a === 'checkout') { html = vCheckout(); title = 'ご注文手続き'; }
    else if (a === 'complete') { html = vComplete(b); title = 'ご注文完了'; }
    else if (a === 'admin') { html = vAdmin(b); title = '受注管理（店舗側）'; }
    else if (a === 'guide') { html = vGuide(); title = 'ご利用ガイド・よくある質問'; }
    else if (a === 'tokushoho') { html = vLaw(); title = '特定商取引法に基づく表記'; }
    else if (a === 'privacy') { html = vPrivacy(); title = 'プライバシーポリシー'; }
    else if (a === 'overview') { html = vOverview(r.q); title = '制作概要・構成図'; }
    else { html = vNotFound(); title = 'ページが見つかりません'; }
  } catch (err) { console.error(err); html = `<div class="narrow empty"><h1>表示エラー</h1><p>${esc(err.message)}</p></div>`; title = 'エラー'; }
  $('#view').innerHTML = html;
  document.title = `${title}｜${SHOP.name} オンラインストア（プロトタイプ）`;
  document.body.dataset.page = a || 'top';
  const n = S.cart.length, badge = $('#cartBadge'); badge.textContent = n; badge.hidden = !n;
  const fc = formCtx(); if (fc) live(fc);
  renderProtoNav();
  const gt = galTrack(); if (gt) galSync(gt);
  sc.scrollTop = top;
  if (r.q.s) setTimeout(() => ACT.scroll({ dataset: { to: r.q.s } }), 80);
  if (FLASH) { const el = $(`[data-item="${FLASH}"]`); FLASH = null; if (el) { el.classList.add('flash'); setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); setTimeout(() => el.classList.remove('flash'), 2400); } }
}
window.addEventListener('hashchange', () => { closeLayer(); if (Date.now() - toastAt > 800) $('#toast').hidden = true; render(); });
window.addEventListener('resize', () => { const was = isFrame(); applyFrame(); if (was !== isFrame()) render(true); });
window.addEventListener('pagehide', save);

/* 起動 */
load();
document.body.classList.toggle('dev', !!S.prefs.dev);
applyFrame();
$('#shopName').textContent = SHOP.name; $('#shopSub').textContent = SHOP.sub;
$('#logoMark').innerHTML = LOGO; $('#logoMark2').innerHTML = LOGO; $('#icoCart').innerHTML = ICON.cart; $('#icoMenu').innerHTML = ICON.menu;
$$('.js-shopname').forEach(el => { el.textContent = SHOP.name; });
render();
if (!S.prefs.intro) { S.prefs.intro = true; save(); setTimeout(openIntro, 300); }
