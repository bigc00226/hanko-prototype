'use strict';
/* =========================================================
   基本ヘルパー
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yen = n => '¥' + Number(n || 0).toLocaleString('ja-JP');
const mm = n => (Number.isInteger(+n) ? String(+n) : Number(n).toFixed(1)) + 'mm';
const clone = o => JSON.parse(JSON.stringify(o));
const NUM = ['①', '②', '③', '④', '⑤'];
const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, path, v) { const ks = path.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; }
const ALL_SCENES = SCENES;

/* 商品データの初期化（単品はサイズを組み合わせ扱いにして処理を共通化） */
const P = {};
PRODUCTS.forEach(p => {
  p.cat = p.t[0]; p.isSet = p.seals.length > 1;
  if (!p.combos) { const s = SEAL[p.seals[0]]; Object.assign(p, { combos: s.sizes.map(x => [x]), tags: s.cls, men: s.men, women: s.women, how: s.how, def: s.def, shopRec: s.shopRec }); }
  else if (p.shopRec == null) p.shopRec = p.cat === 'c' ? p.def : -1;
  P[p.id] = p;
});
const PERSONAL_SINGLE = ['jitsuin', 'ginkou', 'mitome'], PERSONAL_SET = ['set-jgm', 'set-jg', 'set-jm', 'set-gm'];
const COMPANY_SINGLE = ['c-jitsuin', 'c-ginkou', 'c-mitome', 'c-kaku'];
const COMPANY_SET = ['c-set-jgk', 'c-set-jgm', 'c-set-jg', 'c-set-jk', 'c-set-jkr', 'c-set-jgr', 'c-set-jr', 'c-set-jgkr', 'c-set-5'];

/* =========================================================
   状態（ブラウザに保存）
   ========================================================= */
const KEY = 'inbo-proto-v2';
const S = { cart: [], orders: [], drafts: {}, prefs: { frame: null, dev: false, intro: false }, seq: 10024, ky: null, kyIn: { kind: 'p', basis: 'birth', y: 1990, m: 1, d: 20 }, cal: null };
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) { S.cart = d.cart || []; S.orders = d.orders || []; S.drafts = d.drafts || {}; Object.assign(S.prefs, d.prefs || {}); S.seq = d.seq || S.seq; S.ky = d.ky || null; Object.assign(S.kyIn, d.kyIn || {}); S.cal = d.cal || null; }
  } catch (e) { /* 保存領域が使えない環境ではメモリのみ */ }
  if (!S.orders.length) S.orders = seedOrders();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* noop */ } }
let saveT; function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 300); }

/* =========================================================
   価格・表示用テキスト
   ========================================================= */
const sealPrice = (sk, m, size) => { if (sk === 'gomu') return GOMU_PRICE; const s = SEAL[sk]; return s.price[m][s.sizes.indexOf(size)]; };
const singlesSum = (p, m, ci) => p.seals.reduce((a, sk, i) => a + sealPrice(sk, m, p.combos[ci][i]), 0);
/* セットは価格表のセット価格、単品はサイズごとの価格（いずれも税込） */
const basePrice = (p, m, ci) => p.isSet ? p.price[m][ci] : sealPrice(p.seals[0], m, p.combos[ci][0]);
const minPrice = p => Math.min(...MAT_ORDER.flatMap(m => p.combos.map((c, i) => basePrice(p, m, i))));
const maxPrice = p => Math.max(...MAT_ORDER.flatMap(m => p.combos.map((c, i) => basePrice(p, m, i))));
const caseList = () => CASES;
const caseOf = (p, k) => CASES.find(c => c.key === k) || CASES[0];
const shapeLabel = sk => SEAL[sk].shape === 'square' ? '角' : SEAL[sk].shape === 'gomu' ? '' : '丸';
const sizeTxt = (sk, size) => sk === 'gomu' ? 'ゴム印' : `${mm(size)}${SEAL[sk].shape === 'square' ? '角' : ''}`;
const sizeFull = (sk, size) => sk === 'gomu' ? 'ゴム印' : mm(size) + shapeLabel(sk);
const comboLabel = (p, ci) => p.isSet ? `${p.tags[ci]}（${setContents(p, ci)}）` : sizeTxt(p.seals[0], p.combos[ci][0]);
const comboDetail = (p, ci) => p.isSet ? setContents(p, ci) : sizeFull(p.seals[0], p.combos[ci][0]);
const sealLabel = (p, i) => (p.isSet ? NUM[i] : '') + SEAL[p.seals[i]].short;
const relLabel = k => (RELATIONS.find(r => r[0] === k) || ['', ''])[1];
const dirLabel = k => (DIRS.find(r => r[0] === k) || ['', ''])[1];
const layoutLabel = k => (LAYOUTS.find(r => r[0] === k) || ['', ''])[1];
const centerText = s => s.center === 'その他' ? (s.centerFree || '') : (s.center || '');
const companyFull = c => !c.name ? '' : c.kaku.startsWith('その他') ? c.name : c.pos === 'pre' ? c.kaku + c.name : c.name + c.kaku;
const luckText = s => s.luckAuto ? '職人にお任せ' : s.luck.length ? s.luck.join('、') : '未選択';
const caseText = (p, s) => `工芸品印鑑ケース（${caseOf(p, s.case).name}）`;
const shunikuText = d => (SHUNIKU.find(x => x[0] === d.shuniku) || SHUNIKU[0])[1];
/* 出荷予定日（cart：今日のご注文として計算／受注画面：ご注文日から計算） */
const shipOf = (d, at) => shipDate(at ? (() => { const x = new Date(at); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); })() : today0(), delivOf(d.delivery).days);
const shipLine = (d, at) => { const s = shipOf(d, at), [a, b] = arriveRange(s); return `${fmtMD(s)} 出荷予定（${fmtMDs(a)}〜${fmtMDs(b)} お届け予定）`; };
const engraveKey = s => { const S0 = SEAL[s.sk]; return S0.cat === 'p' ? s.text : S0.shape === 'square' ? s.face : `外側「${s.outer}」中央「${centerText(s)}」`; };
function engraveLine(s) {
  const S0 = SEAL[s.sk];
  if (S0.cat === 'p') return `${S0.short}に彫る文字：${s.text || '（未入力）'}`;
  if (S0.shape === 'square') return `${S0.short}に彫る文字：${s.face || '（未入力）'}`;
  return `${S0.short}に彫る文字：外側「${s.outer || '—'}」／中央「${centerText(s) || '—'}」`;
}
function priceLines(p, d) {
  const L = [[`${productName(p, d.material)}｜${comboLabel(p, d.combo)}`, basePrice(p, d.material, d.combo)]];
  const dl = delivOf(d.delivery);
  if (dl.fee) L.push([`${dl.name}（${dl.lead}）`, dl.fee]);
  return L;
}
const totalOf = (p, d) => priceLines(p, d).reduce((a, l) => a + l[1], 0);
/* 送料・決済は今のWixストアの設定をそのまま使うため、試作では商品代金のみ合計する */
function totals(items) {
  const sub = items.reduce((a, it) => a + it.price, 0);
  return { sub, shipFee: 0, codFee: 0, total: sub };
}
function fmtDate(iso) { const d = new Date(iso); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; }

/* 店舗の受注画面（Wixの注文詳細）に保存する名入れ情報テキスト */
function orderText(p, d, at) {
  const L = [], dl = delivOf(d.delivery);
  if (p.cat === 'p') L.push(`使う方：${d.user.sei} ${d.user.mei}（${d.user.seiKana} ${d.user.meiKana}）／ご購入者との関係：${relLabel(d.user.relation)}`);
  else { L.push(`会社名（正式名称）：${companyFull(d.company)}（${d.company.kana}）`); if (d.company.date) L.push(`ご利用予定日：${d.company.date}`); }
  if (d.ky) L.push(`九星（参考）：${kyText(d.ky)}`);
  d.seals.forEach((s, i) => {
    const S0 = SEAL[s.sk], size = p.combos[d.combo][i];
    L.push(`【${p.isSet ? (i + 1) + '本目 ' : ''}${S0.short}】${MAT[d.material].name} ${sizeFull(s.sk, size)}`);
    if (S0.cat === 'p') L.push(`　彫る文字：${s.text}（${dirLabel(s.dir)}）`);
    else if (S0.shape === 'square') L.push(`　印面の文字：${s.face}（配置：${layoutLabel(s.layout)}）`);
    else L.push(`　外側：${s.outer}／中央：${centerText(s)}`);
    L.push(`　特に良くする運気：${luckText(s)}`);
    L.push(`　ケース：${caseText(p, s)}`);
  });
  L.push(`書体：${FONT_FIXED}`);
  L.push(`朱肉：${shunikuText(d)}`);
  if (d.wish) L.push(`想い・願い：${d.wish}`);
  if (d.gaiji) L.push(`旧字体・外字・配置・備考：${d.gaiji}`);
  L.push(`納期：${dl.name}（${dl.lead}${dl.fee ? `・追加${yen(dl.fee).slice(1)}円` : ''}）／${shipLine(d, at)}`);
  return L.join('\n');
}

/* =========================================================
   名入れの下書き（商品ごとに保持 → 行き来しても入力が消えない）
   ========================================================= */
function sealDraft(sk) {
  const s = SEAL[sk];
  return { sk, text: '', mode: s.rec || 'full', dir: 'auto', luck: [], luckAuto: false, case: CASES[0].key,
    outer: '', outerCustom: false, center: s.centerDef || '', centerFree: '', face: '', faceCustom: false, suffix: '之印', layout: 'auto' };
}
function newDraft(p, scene) {
  const d = { pid: p.id, material: 'kuro', combo: p.def,
    user: { relation: 'self', sei: '', mei: '', seiKana: '', meiKana: '' },
    company: { kaku: '株式会社', pos: 'pre', name: '', kana: '', date: '' },
    seals: p.seals.map(sealDraft), wish: '', gaiji: '', shuniku: 'yes', delivery: 'normal', ky: S.ky ? clone(S.ky) : null, scene: '' };
  const sc = ALL_SCENES.find(x => x.key === scene);
  if (sc) {
    d.scene = sc.key; const pr = sc.preset;
    if (pr.relation) d.user.relation = pr.relation;
    if (!p.isSet) { if (pr.mode && SEAL[p.seals[0]].cat === 'p') d.seals[0].mode = pr.mode; if (pr.dir) d.seals[0].dir = pr.dir; }
    else if (pr.dir) d.seals.forEach(s => { if (s.sk === 'ginkou') s.dir = pr.dir; });
  }
  return d;
}
function getDraft(p, scene, m) {
  let d = S.drafts[p.id];
  const blank = d && !d.user.sei && !d.user.mei && !d.company.name && !d.cartId;
  if (!d || (scene && d.scene !== scene && blank)) {
    const keep = d ? { material: d.material, combo: d.combo, delivery: d.delivery } : null;
    d = newDraft(p, scene); if (keep) Object.assign(d, keep);
    S.drafts[p.id] = d;
  }
  if (m && MAT[m]) d.material = m;
  if (!d.ky && S.ky) d.ky = clone(S.ky);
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
  const ck = Object.keys(CASE_IMG).find(k => CASE_IMG[k] === id); if (ck) return CASES.find(c => c.key === ck)?.name || '';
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
  const row = (label, fn) => `<tr><th>${label}</th>${MAT_ORDER.map(k => `<td>${fn(MAT[k], k)}</td>`).join("")}</tr>`;
  return `<div class="tbl-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th></th>${MAT_ORDER.map(k => `<th><span class="sw sw-${k}"></span>${MAT[k].name}</th>`).join("")}</tr></thead><tbody>
  ${row("見た目", m => m.look)}${row("手ざわり", m => m.feel)}${row("こんな方に", m => m.best)}${row("実印の価格", (m, k) => `${yen(SEAL.jitsuin.price[k][0])}〜`)}
  </tbody></table></div><p class="hint">※天然素材のため、色味や模様は一本ずつ異なります。</p>`;
}

/* =========================================================
   画面：商品ページ（4種類のテンプレートを共通化）
   ========================================================= */
function sampleSeal(sk) { const s = sealDraft(sk); s.outer = '株式会社山田商事'; s.face = '株式会社山田商事之印'; return s; }
function introBox(p) {
  const save = p.isSet ? maxSave(p) : 0;
  const usesUl = sk => `<ul class="uses">${SEAL[sk].uses.map(u => `<li>${u}</li>`).join('')}</ul>`;
  if (p.t === 'p1') {
    const S0 = SEAL[p.seals[0]];
    return `<div class="box"><h3>${S0.name}とは</h3><p class="lead" style="font-size:13.5px">${S0.lead}</p>${usesUl(p.seals[0])}
      <div class="rec-stamp">${stampSVG(sampleText(p.seals[0]), { dir: 'tate', split: 2, size: 72 })}<div><b>彫る文字</b><span>${S0.recNote}</span><small>印影の例：「${sampleText(p.seals[0])}」</small></div></div>
      ${p.id === 'jitsuin' ? '<div class="kv-note"><b>登録サイズ</b><span>多くの市区町村で「8mm〜25mmの正方形に収まるもの」とされています。当店の実印はこの範囲でご用意しています。</span></div>' : ''}</div>`;
  }
  if (p.t === 'p2') {
    return `<div class="box"><h3>セット内容</h3><div class="set-rows">${p.seals.map((sk, i) => `<div class="set-row">${stampSVG(sampleText(sk), { dir: sk === 'ginkou' ? 'yoko' : 'tate', split: 2, size: 58 })}<div><b>${NUM[i]} ${SEAL[sk].name}</b><p>${SEAL[sk].lead}</p><span class="rec">おすすめの彫り方：${SEAL[sk].face}</span></div></div>`).join('')}</div>
      <ul class="merits"><li>${ICON.check}<span><b>同じ素材でそろう</b>ので、並べたときに統一感があります</span></li><li>${ICON.check}<span>単品でそろえるより<b>最大${yen(save).slice(1)}円お得</b>です（素材・サイズごとの金額は下の選択欄に表示）</span></li><li>${ICON.check}<span>お名前の入力は一度だけ。<b>彫る文字・運気・ケースは一本ずつ</b>指定できます（例：実印「山田花子」・銀行印「花子」・認印「山田」）</span></li></ul>
      <div class="kv-note"><b>大きさ</b><span>実印 ＞ 銀行印 ＞ 認印 の順に大きくすると、用途を取り違えにくく安心です。</span></div></div>`;
  }
  if (p.t === 'c1') {
    const sk = p.seals[0], S0 = SEAL[sk];
    const lines = S0.shape === 'square' ? '<b>印面</b>：会社名＋「之印」<br><span class="muted">例：株式会社山田商事之印</span>' : `<b>外側</b>：会社名（正式名称）<br><b>中央</b>：${sk === 'c_jitsuin' ? '役職名（代表取締役印など）' : sk === 'c_ginkou' ? '「銀行之印」' : '「之印」や部署名'}`;
    return `<div class="box"><h3>${S0.name}とは</h3><p class="lead" style="font-size:13.5px">${S0.lead}</p>${usesUl(sk)}
      <h3 style="margin-top:18px">印面の構成</h3><div class="co-preview">${sealDiagram(sk, sampleSeal(sk), true)}<div class="co-lines">${lines}</div></div>
      <p class="diag-note">配置の図解です（例：株式会社山田商事）。実際の書体・字形は職人が一本ずつ整えます。</p>
      ${sk === 'c_jitsuin' ? '<div class="kv-note"><b>登録規定</b><span>法務局に届け出る会社実印は「辺の長さが1cmを超え3cm以内の正方形に収まるもの」。当店の法人実印（16.5〜24mm）はすべて規定内です。</span></div>' : ''}</div>`;
  }
  return `<div class="box"><h3>セット内容と各印鑑の用途</h3>
    <div class="set-rows">${p.seals.map((sk, i) => sk === 'gomu' ? `<div class="set-row"><div class="gomu-ph">ゴム印</div><div><b>${NUM[i]} ゴム印</b><p>${SEAL.gomu.lead}</p><span class="rec">準備中：種類・書体・行数を確認中です</span></div></div>` : `<div class="set-row">${sealDiagram(sk, sampleSeal(sk), true)}<div><b>${NUM[i]} ${SEAL[sk].name}</b><p>${SEAL[sk].lead}</p><span class="rec">印面：${SEAL[sk].face}</span></div></div>`).join('')}</div>
    <p class="diag-note">図は文字の配置のイメージです（例：株式会社山田商事）。</p>
    <div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>印鑑</th><th>届け出先</th><th>主な用途</th></tr></thead><tbody>${p.seals.filter(sk => sk !== 'gomu').map(sk => `<tr><th>${SEAL[sk].short}</th><td>${SEAL[sk].reg}</td><td>${SEAL[sk].uses.slice(0, 3).join('・')}</td></tr>`).join('')}</tbody></table></div>
    <ul class="merits"><li>${ICON.check}<span><b>会社名の入力は一度だけ</b>。外側・中央の文字は一本ずつ自動で組み立て、確認・修正できます</span></li><li>${ICON.check}<span>単品でそろえるより<b>最大${yen(save).slice(1)}円お得</b>です</span></li><li>${ICON.check}<span>法人実印は中文（代表取締役印など）を選べます。旧字体・外字・文字配置のご希望も承ります</span></li></ul></div>`;
}
function matCard(p, d, k) {
  const M = MAT[k], [lo] = priceRange(p, k), fit = kyFit(k);
  return `<button type="button" class="mat ${d.material === k ? 'on' : ''}${fit ? ' fit' : ''}" data-act="pickMat" data-p="${p.id}" data-v="${k}" aria-pressed="${d.material === k}">${ph(M.img, art.material(k), '', { sizes: SZ.card, alt: '' })}${fit ? '<span class="mat-fit">九星 適合</span>' : ''}<span class="mat-body"><span class="mat-name">${M.name}</span><span class="mat-catch">${M.catch}</span><span class="mat-from">${yen(lo)}〜</span></span></button>`;
}
/* 男女別の推奨サイズ・当店おすすめの印 */
function recBadges(p, i) {
  const b = [];
  if (p.shopRec === i) b.push('<span class="rb rb-shop">当店おすすめ</span>');
  if (p.men) { if (p.men[i] === 'rec') b.push('<span class="rb rb-m">男性におすすめ</span>'); else if (p.men[i] === 'ok') b.push('<span class="rb rb-m2">男性 推奨範囲</span>'); }
  if (p.women) { if (p.women[i] === 'rec') b.push('<span class="rb rb-w">女性におすすめ</span>'); else if (p.women[i] === 'ok') b.push('<span class="rb rb-w2">女性 推奨範囲</span>'); }
  return b.join('');
}
function comboOpt(p, d, i) {
  const m = d.material, c = p.combos[i], price = basePrice(p, m, i), sum = singlesSum(p, m, i);
  const title = p.isSet ? setContents(p, i) : `${sizeTxt(p.seals[0], c[0])}`;
  const tag = p.tags[i] && p.tags[i] !== '当店おすすめ' ? p.tags[i] : '';
  return `<button type="button" class="opt opt-size ${d.combo === i ? 'on' : ''}" data-act="pickCombo" data-p="${p.id}" data-v="${i}"><span class="radio"></span><span class="opt-main">${tag ? `<span class="opt-tag">${esc(tag)}</span>` : ''}<span class="opt-title">${title}</span><span class="rbs">${recBadges(p, i)}</span></span><span class="opt-price">${yen(price)}${p.isSet ? `<span class="save">単品でそろえるより${yen(sum - price)}お得</span>` : ''}</span></button>`;
}
function sizeHow(p, d) {
  const h = p.how && p.how[d.combo];
  const legend = p.men ? '<p class="hint">「おすすめ」「推奨範囲」は、価格表の男性・女性の推奨サイズにもとづいて表示しています。</p>' : '';
  return `${h ? `<div class="size-how"><b>サイズの選び方</b><span>${esc(h)}</span></div>` : ''}${legend}`;
}
function sizeDiagram(p, d) {
  const k = 4.4, gap = 24;
  const items = p.isSet
    ? p.combos[d.combo].map((s, i) => ({ s, sk: p.seals[i], sq: SEAL[p.seals[i]].shape === 'square', top: SEAL[p.seals[i]].short.replace('法人', ''), on: true })).filter(it => it.sk !== 'gomu')
    : SEAL[p.seals[0]].sizes.map((s, i) => ({ s, sq: SEAL[p.seals[0]].shape === 'square', top: '', on: i === d.combo }));
  const maxD = Math.max(...items.map(i => i.s)) * k;
  let x = gap, g = '';
  items.forEach(it => {
    const w = it.s * k, cx = x + w / 2, cy = 10 + maxD / 2;
    const fill = it.on ? '#f9ecea' : '#fff', stroke = it.on ? '#a3161f' : '#cfc5b3', tc = it.on ? '#7f0f17' : '#8c8379';
    g += it.sq ? `<rect x="${x}" y="${(cy - w / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w / 2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    if (it.top) g += `<text x="${cx.toFixed(1)}" y="${(cy + maxD / 2 + 18).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="${tc}">${it.top}</text>`;
    g += `<text x="${cx.toFixed(1)}" y="${(cy + maxD / 2 + (it.top ? 33 : 19)).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${tc}">${mm(it.s)}</text>`;
    x += w + gap;
  });
  return `<div class="sizediag"><svg viewBox="0 0 ${x.toFixed(0)} ${(maxD + (p.isSet ? 48 : 34)).toFixed(0)}" preserveAspectRatio="xMidYMid meet" style="font-family:var(--sans)">${g}</svg><p class="hint">${p.isSet ? '選択中のサイズを実寸比で表示しています。' : '各サイズを実寸比で表示しています（赤色が選択中）。'}</p></div>`;
}
function matrix(p, d) {
  const head = (c, i) => p.isSet ? c.filter((x, j) => p.seals[j] !== 'gomu').map(x => +x).join(' / ') : mm(c[0]);
  return `<div class="tbl-wrap matrix-wrap"><table class="matrix"><thead><tr><th>素材＼${p.isSet ? 'セット' : 'サイズ'}</th>${p.combos.map((c, i) => `<th><span class="mx-tag">${esc(p.tags[i] || '')}</span><br>${head(c, i)}</th>`).join('')}</tr></thead>
  <tbody>${MAT_ORDER.map(k => `<tr><th><span class="sw sw-${k}"></span>${MAT[k].short}${kyFit(k) ? '<i class="mx-fit">適合</i>' : ''}</th>${p.combos.map((c, i) => `<td><button type="button" class="${d.material === k && d.combo === i ? 'on' : ''}" data-act="pickCombo" data-p="${p.id}" data-v="${i}" data-m="${k}">${yen(basePrice(p, k, i))}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="hint">${p.isSet ? `サイズは${p.seals.filter(sk => sk !== 'gomu').map(sk => SEAL[sk].short.replace('法人', '')).join('／')}の順（mm）。` : ''}金額を押すと、その素材・サイズを選択します（税込・価格表のとおり）。</p>`;
}
/* 商品写真ギャラリー（横にスワイプ・サムネイル・タップで拡大） */
const ALT_SHOT = { ginkou: { id: 'IMG-P-GINKOU-2', cap: '縞水牛の模様は天然のもの。一本ずつ異なります' }, 'c-kaku': { id: 'IMG-C-KAKU-2', cap: '本つげの角印（別の角度から）' } };
let GAL = [];
function gallerySlides(p, m) {
  return [
    { id: p.img, cap: `写真はイメージです。素材は下の「STEP 1」で選べます` },
    ALT_SHOT[p.id],
    { id: MAT[m].img, cap: `選択中の素材：${MAT[m].name}`, fit: 1 },
    { id: CASE_IMG.momi, cap: '工芸品印鑑ケース（黒もみ柄・鶴亀・金菊から選べます）' },
    { id: 'IMG-GIFT-KIRI', cap: 'すべての商品を、水引の贈答包装でお届けします' },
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
  const mats = MAT_ORDER.map(k => `<button type="button" class="${d.material === k ? 'on' : ''}" data-act="pickMat" data-p="${p.id}" data-v="${k}" aria-pressed="${d.material === k}">${IMGS[MAT[k].img + '-T'] ? thumb(MAT[k].img + '-T', '', '') : `<span class="sw sw-${k}"></span>`}${MAT[k].short}${kyFit(k) ? '<i class="mx-fit">適合</i>' : ''}</button>`).join('');
  return `<dl class="p-spec"><dt>素材</dt><dd><div class="p-mats">${mats}</div><p class="hint" style="margin-top:4px">素材ごとに今の商品ページがあり、押すとその素材の商品ページに切り替わります。</p></dd><dt>サイズ</dt><dd>${sizeRange(p)}</dd><dt>書体</dt><dd>${FONT_FIXED}（全商品共通）</dd><dt>お届け</dt><dd>化粧箱と巾着・姓名画数鑑定書・10年保証書・水引の贈答包装</dd></dl>`;
}
/* 納期（3つから1つ）：出荷予定日をその場で計算 */
function delivOpts(p, d, act) {
  const t = today0();
  return `<div class="opts deliv">${DELIVERY.map(dl => {
    const sd = shipDate(t, dl.days), [a, b] = arriveRange(sd);
    return `<button type="button" class="opt ${d.delivery === dl.key ? 'on' : ''}" data-act="${act}" data-p="${p.id}" data-path="delivery" data-v="${dl.key}"><span class="radio"></span><span class="opt-main"><span class="opt-title">${dl.name}<small>${dl.lead}</small></span><span class="opt-sub">本日ご注文の場合：<b>${fmtMD(sd)}</b> 出荷予定（${fmtMDs(a)}〜${fmtMDs(b)} お届け予定）</span></span><span class="opt-price">${dl.fee ? '+' + yen(dl.fee) : '<span class="std-tag">追加料金なし</span>'}</span></button>`;
  }).join('')}</div>
  ${d.delivery === 'proof' ? `<p class="deliv-note">${PROOF_NOTE}</p>` : ''}
  <p class="hint">特急便と印影確認は併用できません。営業日は、ご注文日の翌営業日を1日目として数えます（定休日：水・日、年末年始・夏季などの休業日を除く）。</p>`;
}
/* 九星（商品ページ・名入れで共通の小さな欄） */
function kyBox(where) {
  const K = kyNow();
  return `<details class="kybox"${K ? '' : ' open'}><summary>${K ? `<span class="kybox-k">九星</span><b>${K.name}</b><span class="kybox-f">適合：${MAT_ORDER.filter(m => K.fit.includes(m)).map(m => MAT[m].short).join('・')}</span><span class="kybox-c">変更</span>` : '<span class="kybox-k">九星</span>生年月日から適合印材を調べる<span class="kybox-c">開く</span>'}</summary><div class="kybox-b">${kyWidget(where)}</div></details>`;
}
function vProduct(p, q) {
  const d = getDraft(p, q.scene, q.m), m = d.material;
  const sc = ALL_SCENES.find(s => s.key === (q.scene || d.scene));
  const catName = p.cat === 'p' ? '個人の印鑑' : '法人印鑑';
  const related = (p.cat === 'p' ? PERSONAL_SINGLE.concat(PERSONAL_SET) : COMPANY_SINGLE.concat(COMPANY_SET.filter(id => !P[id].draft))).filter(id => id !== p.id).slice(0, 4);
  const faqs = p.cat === 'p' ? [FAQ[2], FAQ[1], FAQ[3]] : [FAQ[2], FAQ[1], FAQ[6]];
  const dl = delivOf(d.delivery), price = basePrice(p, m, d.combo);
  return `
<nav class="crumb"><a href="#/">ショップトップ</a> › <a href="#/?s=use">${catName}</a> › ${esc(productName(p, m))}</nav>
${sc ? `<div class="scene-ribbon">${ICON.gift}<span><b>${sc.cat}</b>のご案内：「${sc.title.replace(/<br>/g, '')}」${sc.note ? `　${sc.note}を名入れ欄に入れておきます。` : ''}</span></div>` : ''}
${p.draft ? '<div class="proto-note" style="margin:12px 16px">この商品はゴム印を含むため、ゴム印の仕様（種類・書体・行数）のご確認後に公開します。価格は価格表のとおり表示しています。</div>' : ''}
<section class="p-hero"><div class="p-media">${gallery(p, m)}</div>
  <div class="narrow p-hero-txt">
    <p class="eyebrow ${p.cat === 'c' ? 'ai' : ''}">${catName}｜${p.isSet ? 'セット' : '単品'}${p.exist ? '｜今の商品ページ' : '｜追加する商品'}</p>
    <h1>${esc(productName(p, m))}</h1><p class="lead">${esc(p.sub)}</p>
    <ul class="badges"><li>一級印章彫刻技能士が彫刻</li><li>書体はすべて${FONT_FIXED}</li><li>鑑定書・10年保証</li></ul>
    <p class="from">${yen(priceRange(p, m)[0])}<small>〜 ${yen(priceRange(p, m)[1])}（税込・${MAT[m].short}）</small></p>
    ${pSpec(p, d)}
  </div>
</section>
<div class="narrow">
  ${dev('今のWix Storesの商品ページ（素材ごとに1商品）を使い、価格・サイズ（セットは特大〜標準）は商品オプション＝バリエーションとして価格表どおりに登録します。九星・男女別の推奨サイズ・納期の出荷予定日・名入れはVeloで商品ページに追加します。')}
  ${introBox(p)}
  ${stepsInd(1)}
  <h2 class="step-h" id="sec-mat"><span class="no">STEP 1</span>素材を選ぶ</h2>
  <p class="step-desc">天然素材4種類。九星の判定結果があると、適合する素材に印が付きます。</p>
  ${kyBox('prod')}
  <div class="mats">${MAT_ORDER.map(k => matCard(p, d, k)).join('')}</div>
  <div class="mat-desc">${IMGS[MAT[m].img + '-T'] ? thumb(MAT[m].img + '-T', '', 'mat-tex') : ''}<p><b>${MAT[m].name}</b>｜${MAT[m].desc}</p></div>
  <details class="acc"><summary>4つの素材を比較する</summary><div class="acc-b">${matCompare()}</div></details>
  <h2 class="step-h" id="sec-size"><span class="no">STEP 2</span>サイズを選ぶ</h2>
  <p class="step-desc">${MAT[m].name}を選択中。${p.isSet ? 'セット内容とサイズの組み合わせは価格表のとおりです。' : p.cat === 'p' ? '男性・女性の推奨サイズと「サイズの選び方」を目安にお選びください。' : '当店おすすめのサイズに印を付けています。'}</p>
  <div class="opts">${p.combos.map((c, i) => comboOpt(p, d, i)).join('')}</div>
  ${sizeHow(p, d)}
  ${sizeDiagram(p, d)}
  <details class="acc"><summary>価格表（素材 × ${p.isSet ? 'セットのサイズ' : 'サイズ'}）から選ぶ</summary><div class="acc-b">${matrix(p, d)}</div></details>
  <h2 class="step-h" id="sec-deliv"><span class="no">STEP 3</span>納期を選ぶ</h2>
  <p class="step-desc">「通常／通常＋印影確認／特急便」から1つを選べます。出荷予定日は営業日カレンダーから自動で計算しています。</p>
  ${delivOpts(p, d, 'pickDeliv')}
  ${dev('出荷予定日は、ご注文日の翌営業日を1日目として計算します（当日締切なし）。休業日は店舗さまが管理画面のカレンダーで設定し、商品ページ・カート・受注画面のすべてに反映されます。')}
  <div class="included">
    <div class="inc inc-std"><h3>お届けするセット一式</h3><ul><li>工芸品印鑑ケース（黒もみ柄・鶴亀・金菊から選択）× ${p.seals.length}本分</li><li>化粧箱と巾着・カタログ冊子</li><li>姓名画数鑑定書・10年保証書</li><li>水引の贈答包装</li></ul></div>
    <div class="inc inc-add"><h3>次の画面（名入れ）で選ぶもの</h3><ul><li>${p.cat === 'p' ? '使う方のお名前と、実際に彫る文字' : '会社名と、一本ごとの彫刻内容（法人実印は中文を選択）'}</li><li>特に良くする運気（最大3つ、または職人にお任せ）${p.isSet ? '※一本ずつ' : ''}</li><li>ケースの柄・朱肉・備考（旧字体・外字・文字の配置）</li></ul></div>
  </div>
  <h2 class="step-h"><span class="no">STEP 4</span>名入れへ進む</h2>
  <p class="step-desc">次の画面で、${p.cat === 'p' ? '使う方のお名前と、実際に彫る文字' : '会社名と、一本ごとの彫刻内容'}を入力します。確認画面で文字を一字ずつ確かめてから、カートに入れられます。</p>
  <div class="miniflow"><span>名入れ入力</span><i>›</i><span class="hl">確認（文字だけ修正OK）</span><i>›</i><span>カート</span><i>›</i><span>ご注文</span><i>›</i><span>${dl.key === 'proof' ? '印影見本の確認' : '彫刻'}</span><i>›</i><span>出荷</span></div>
  <h2 class="step-h" style="font-size:17px">この商品についてのご質問</h2>
  ${faqHTML(faqs)}
  <h2 class="step-h" style="font-size:17px">あわせて選ばれている商品</h2>
  <div class="pgrid">${related.map(id => pcard(P[id])).join('')}</div>
</div>
<div class="buybar">
  <div class="buybar-info"><div class="buybar-sel">${MAT[m].short}｜${comboDetail(p, d.combo)}｜${dl.name}</div><div class="buybar-price">${yen(price + dl.fee)}<small>税込${dl.fee ? `（${dl.name} +${yen(dl.fee).slice(1)}円を含む）` : ''}</small></div></div>
  ${p.draft ? '<span class="btn btn-ghost">準備中</span>' : `<a class="btn btn-shu" href="#/form/${p.id}">名入れへ進む ${ICON.arrow}</a>`}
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
  if (S0.shape === 'gomu') return `<div class="sealcard" id="seal-${i}"><div class="sealcard-h"><span class="sealno">${i + 1}</span><b>ゴム印</b><span>仕様の確認中</span></div><div class="sealcard-b"><p class="hint">ゴム印の種類・書体・行数が決まりしだい、入力欄を追加します。この商品は現在、下書き（非公開）です。</p></div></div>`;
  return `<div class="sealcard" id="seal-${i}"><div class="sealcard-h"><span class="sealno">${i + 1}</span><b>${S0.short}</b><span>${MAT[d.material].short}・${sizeFull(sk, size)}</span></div><div class="sealcard-b">
    ${S0.cat === 'p' ? textField(p, d, i) : coFields(p, d, i)}
    ${lv('fd', p, d, i)}
    <p class="sub-label">特に良くする運気（8項目から最大3つ、または職人にお任せ）</p>
    ${lv('luck', p, d, i)}${errP(b + '.luck')}
    <p class="sub-label">工芸品印鑑ケースの柄</p>${lv('case', p, d, i)}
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
      <div class="field"><label class="label">ふりがな${REQ}</label><div class="row2"><div>${inp('user.seiKana', d, 'placeholder="せい（例：やまだ）" autocomplete="off"')}${errP('user.seiKana')}</div><div>${inp('user.meiKana', d, 'placeholder="めい（例：はなこ）" autocomplete="off"')}${errP('user.meiKana')}</div></div><p class="hint">姓名鑑定と字の配置に活かします。</p></div>
      <div class="buyer-note">${ICON.info}<span>ご購入者さま（ご連絡先・お届け先）の情報は、このあとの<b>ご注文手続き</b>で別に入力します。</span></div></section>`);
  } else {
    secs.push(`<section class="fsec" id="f-co">${H('会社の情報')}
      <p class="fsec-desc">法人格を含む正式な会社名は、ここで<b>一度だけ</b>入力します。各印鑑の彫刻内容に自動で反映されます。</p>
      <div class="field"><label class="label">法人格${REQ}</label><select class="inp" data-b="company.kaku">${KAKU.map(k => `<option ${d.company.kaku === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      ${lv('pos', p, d)}
      <div class="field"><label class="label">会社名（法人格を除く）${REQ}</label>${inp('company.name', d, 'placeholder="例：山田商事" autocomplete="organization"')}${errP('company.name')}</div>
      <div class="field"><label class="label">会社名のフリガナ${REQ}</label>${inp('company.kana', d, 'placeholder="例：ヤマダショウジ"')}${errP('company.kana')}</div>
      ${lv('cname', p, d)}
      <div class="field"><label class="label">ご利用予定日${OPT}</label><input type="date" class="inp" data-b="company.date" value="${esc(d.company.date)}"><p class="hint">登記申請日・口座開設日などがお決まりの場合にご入力ください。納期の選択の目安になります。</p></div>
      <div class="buyer-note">${ICON.info}<span>ご注文者さま（ご担当者・お届け先）の情報は、このあとの<b>ご注文手続き</b>で入力します。</span></div></section>`);
  }
  secs.push(`<section class="fsec" id="f-ky">${H('九星（参考）', OPT)}<p class="fsec-desc">${p.cat === 'p' ? '使う方の生年月日' : '会社の設立日（予定日）または代表者さまの生年月日'}から本命星を判定し、注文の名入れ情報に「九星（参考）」として保存します。職人が字入れの参考にします。</p>${lv('kyref', p, d)}</section>`);
  const gaijiP = `<div class="field"><label class="label">旧字体・外字、文字の配置、その他のご希望・備考${OPT}</label>${ta('gaiji', d, 'maxlength="500" placeholder="例：「﨑」の右上は「立」でお願いします。"')}<p class="hint">500文字まで。入力欄で表示できない文字は、ご注文後のメールで画像をお送りいただくこともできます。</p></div>`;
  if (!p.isSet) {
    const S0 = SEAL[p.seals[0]];
    if (p.cat === 'p') secs.push(`<section class="fsec" id="f-eng">${H('印鑑に彫る文字')}<p class="fsec-desc">上のお名前から自動で入ります。彫る文字だけを自由に変えることもできます。書体はすべて${FONT_FIXED}です。</p>${textField(p, d, 0)}${lv('fd', p, d, 0)}${gaijiP}</section>`);
    else secs.push(`<section class="fsec" id="f-eng">${H('印鑑に彫る内容')}<p class="fsec-desc">${S0.face}。会社名から自動で組み立てます。書体はすべて${FONT_FIXED}です。</p>${coFields(p, d, 0)}${lv('fd', p, d, 0)}${gaijiP}</section>`);
    secs.push(`<section class="fsec" id="f-luck">${H('特に良くする運気', REQ)}<p class="fsec-desc">八方位の8つの運気から<b>最大3つ</b>、または「職人にお任せ」を選べます。お名前の画数と字の配置で願いを込めます。</p>${lv('luck', p, d, 0)}${errP('seals.0.luck')}</section>`);
    secs.push(`<section class="fsec" id="f-case">${H('ケース・朱肉')}<p class="sub-label" style="border:0;padding-top:0">工芸品印鑑ケースの柄</p>${lv('case', p, d, 0)}<p class="sub-label">朱肉</p>${lv('shuniku', p, d)}</section>`);
  } else {
    secs.push(`<section class="fsec" id="f-seals">${H('一本ずつの指定')}
      <p class="fsec-desc">${p.cat === 'p' ? 'お名前は上で入力した内容が使われます。<b>彫る文字・運気・ケースの柄を一本ずつ</b>選べます。' : '会社名は上で入力した内容が使われます。<b>一本ごとの彫刻内容</b>・運気・ケースの柄を確認・指定してください。'}書体はすべて${FONT_FIXED}です。</p>
      ${p.seals.map((sk, i) => sealCard(p, d, i)).join('')}${gaijiP}</section>`);
    secs.push(`<section class="fsec">${H('朱肉')}${lv('shuniku', p, d)}</section>`);
  }
  if (p.cat === 'p') secs.push(`<section class="fsec">${H('印鑑に込める想い・願い', OPT)}<p class="fsec-desc">職人が字入れの参考にします。贈り物の場合は、贈る方へのお気持ちをお書きください。</p><div class="field">${ta('wish', d, 'maxlength="200" placeholder="例：春から社会人になる娘が、自分の名前に誇りをもって歩んでいけますように。"')}<p class="hint">200文字まで</p></div></section>`);
  secs.push(`<section class="fsec" id="f-deliv">${H('納期')}<p class="fsec-desc">商品ページで選んだ納期です。ここで変更することもできます。</p>${lv('deliv', p, d)}</section>`);
  return `<div class="narrow" data-form="${p.id}">
  ${stepsInd(2)}
  <div class="sel-sum">${thumb(p.img, art.product(p, d.material), '')}<div><b>${esc(productName(p, d.material))}</b><span>${comboLabel(p, d.combo)}</span><span class="pr">${yen(basePrice(p, d.material, d.combo))}</span></div><a class="btn btn-line btn-sm" href="#/p/${p.id}?m=${d.material}">変更</a></div>
  ${d.cartId ? '<div class="edit-note"><span>カートに入っている商品を編集しています。確認後「カートの内容を更新する」で反映されます。</span><button type="button" data-act="cancelEdit">編集をやめる</button></div>' : ''}
  ${sc && sc.note ? `<div class="scene-ribbon" style="border-radius:12px;margin-top:12px">${ICON.gift}<span>「${sc.cat}」向けに、${sc.note}を入れています。すべて変更できます。</span></div>` : ''}
  <button type="button" class="demo-fill" data-act="demoFill">${ICON.pen} デモ用：入力例を自動で入れる</button>
  ${secs.join('')}
  <div class="fsec" id="f-price">${lv('price', p, d)}</div>
  ${dev('名入れフォームはVeloで商品ページに組み込みます。入力内容は一本ごとに見出しを付けたテキストにまとめ、カートに追加する際の名入れ情報（カスタムテキスト）として保存します。九星・運気・納期・出荷予定日も同じテキストに入るため、今のカート・注文確認メール・受注画面でそのまま確認できます。運気・ケースの柄などの選択肢はCMSで管理します。')}
  <div class="buybar"><div class="buybar-info"><div class="buybar-sel">お見積り合計（税込）</div><div class="buybar-price" data-live="total">${LIVE.total(p, d)}</div></div><button type="button" class="btn btn-shu" data-act="confirm">入力内容を確認する</button></div>
</div>`;
}

/* フォーム内で入力に合わせて書き換える部分 */
const LIVE = {
  rel: (p, d) => `<div class="chips">${RELATIONS.map(([k, l]) => chip(l, d.user.relation === k, `data-act="set" data-path="user.relation" data-v="${k}"`)).join('')}</div>`,
  modes: (p, d, i) => { const s = d.seals[i]; return `<div class="chips modes">${[['full', 'フルネーム'], ['sei', '姓のみ'], ['mei', '名のみ']].map(([k, l]) => chip(l, s.mode === k, `data-act="mode" data-i="${i}" data-v="${k}"`)).join('')}${s.mode === 'custom' ? chip('自由入力', true, 'disabled') : ''}</div>`; },
  chars: (p, d, i) => {
    const s = d.seals[i], S0 = SEAL[s.sk], t = s.text || '';
    return `<div class="engrave"><div class="eng-grid"><p class="engrave-line">${S0.short}に彫る文字：${t ? `<b>${esc(t)}</b>` : '<span class="muted">（未入力）</span>'}</p>${t ? `<div class="stamp-wrap">${stampFor(d, s, 80)}<span>印影イメージ</span></div><div class="charbox">${charBoxes(t)}</div>` : ''}</div>${t ? '<p class="stamp-note">印影イメージは文字の並びの確認用です。実際の字形は、職人が吉相書体で字入れします。</p>' : ''}${itaiChips(`seals.${i}.text`, t)}</div>`;
  },
  fd: (p, d, i) => {
    const s = d.seals[i], S0 = SEAL[s.sk];
    return S0.cat === 'p' ? `<div class="field"><div class="label">文字の向き</div><div class="seg">${DIRS.map(([k, l]) => `<button type="button" class="${s.dir === k ? 'on' : ''}" data-act="set" data-path="seals.${i}.dir" data-v="${k}">${l}</button>`).join('')}</div></div>` : '';
  },
  luck: (p, d, i) => {
    const s = d.seals[i], n = s.luck.length;
    return `<div class="chips">${LUCK[p.cat].map(v => chip(v, s.luck.includes(v), `data-act="luck" data-i="${i}" data-v="${v}"`, !s.luck.includes(v) && n >= 3 ? 'dis' : '')).join('')}</div>
      <div class="luck-or">または</div>${chip('職人にお任せ', s.luckAuto, `data-act="luck" data-i="${i}" data-v="auto"`, 'chip-shu auto')}
      <p class="luck-count">${s.luckAuto ? '職人がお名前に合わせて整えます' : n ? `選択中 <b>${n}</b>/3（あと${3 - n}つ選べます）` : '最大3つまで選べます'}</p>
      ${p.isSet && i > 0 ? `<button type="button" class="link-btn" data-act="luckCopy" data-i="${i}">①と同じ運気にする</button>` : ''}`;
  },
  case: (p, d, i) => {
    const s = d.seals[i];
    return `<div class="opts opts-case">${CASES.map(c => `<button type="button" class="opt ${s.case === c.key ? 'on' : ''}" data-act="caseSet" data-i="${i}" data-v="${c.key}"><span class="radio"></span>${thumb(CASE_IMG[c.key], art.caseArt('std'))}<span class="opt-main"><span class="opt-title">${c.name}</span><span class="opt-sub">${c.note}</span></span></button>`).join('')}</div>`;
  },
  shuniku: (p, d) => `<div class="seg">${SHUNIKU.map(([k, l]) => `<button type="button" class="${d.shuniku === k ? 'on' : ''}" data-act="set" data-path="shuniku" data-v="${k}">${l}</button>`).join('')}</div><p class="hint">ケース・朱肉の選択肢と価格は、今の商品ページの設定をそのまま引き継ぎます。</p>`,
  deliv: (p, d) => delivOpts(p, d, 'set'),
  kyref: (p, d) => {
    const K = d.ky;
    return `${K ? `<div class="ky-ref"><span class="kybox-k">九星（参考）</span><b>${K.name}</b><small>${kyBasisLabel(K.basis)} ${K.y}年${K.m}月${K.d}日${K.before ? `（立春前のため${K.baseYear}年の星）` : ''}</small><span class="ky-ref-f">適合：${MAT_ORDER.filter(m => K.fit.includes(m)).map(m => MAT[m].short).join('・')}${K.fit.includes(d.material) ? '' : `<em>選択中の${MAT[d.material].short}は適合外です</em>`}</span></div>` : '<p class="hint">まだ判定していません（任意）。</p>'}
      <details class="kybox kybox-in"><summary><span class="kybox-c">${K ? '判定に使う日付を変更する' : '生年月日から判定する'}</span></summary><div class="kybox-b">${kyWidget('form')}</div></details>`;
  },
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
      <p class="diag-note">配置の図解です。実際の字形・バランスは職人が吉相書体で整えます。</p>${itaiChips(sq ? `seals.${i}.face` : `seals.${i}.outer`, sq ? s.face : s.outer)}`;
  },
  price: (p, d) => `<div class="pricebox"><h3>お見積り</h3><dl>${priceLines(p, d).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${yen(v)}</dd>`).join('')}</dl><div class="price-total"><span>合計（税込）</span><b>${yen(totalOf(p, d))}</b></div><p class="hint">${esc(shipLine(d))}（本日ご注文の場合）。送料は今のストアの設定のとおりです。</p></div>`,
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
    } else if (S0.shape === 'square') { if (!s.face.trim()) E.push({ path: b + '.face', msg: '印面の文字を入力してください' }); }
    else if (S0.shape !== 'gomu') {
      if (!s.outer.trim()) E.push({ path: b + '.outer', msg: '外側の文字を入力してください' });
      if (!centerText(s).trim()) E.push({ path: b + '.center', msg: '中央の文字を入力してください' });
    }
    if (S0.shape !== 'gomu' && !s.luck.length && !s.luckAuto) E.push({ path: b + '.luck', msg: '運気を1つ以上選ぶか、「職人にお任せ」を選んでください' });
  });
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
  const s = d.seals[i], S0 = SEAL[s.sk];
  if (S0.shape === 'gomu') return '<dl class="kv"><dt>ゴム印</dt><dd>仕様の確定後にご案内します</dd></dl>';
  return `<dl class="kv"><dt>書体</dt><dd>${FONT_FIXED}</dd>${S0.cat === 'p' ? `<dt>文字の向き</dt><dd>${dirLabel(s.dir)}</dd>` : ''}${S0.shape === 'square' ? `<dt>文字の配置</dt><dd>${layoutLabel(s.layout)}</dd>` : ''}<dt>特に良くする運気</dt><dd>${esc(luckText(s))}</dd><dt>ケース</dt><dd>${esc(caseText(p, s))}</dd></dl>`;
}
function sealBlock(p, d, i) {
  const s = d.seals[i], S0 = SEAL[s.sk], size = p.combos[d.combo][i];
  const eng = S0.cat === 'p' ? [[`${S0.short}に彫る文字`, s.text]] : S0.shape === 'square' ? [['印面の文字', s.face]] : [['外側の文字', s.outer], ['中央の文字', centerText(s)]];
  return `<div class="sealblk"><div class="sealblk-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}<b>${esc(S0.short)}</b><span>${MAT[d.material].name}・${sizeFull(s.sk, size)}</span></div>
    <div class="engr-wrap"><div class="engr-list">${eng.map(([k, v]) => `<div class="engr"><span class="engr-k">${k}</span><span class="engr-v">${esc(v || '—')}</span></div>`).join('')}</div>${S0.cat === 'p' ? (s.text ? stampFor(d, s, 64) : '') : sealDiagram(s.sk, s, true)}</div>${kvSeal(p, d, i)}</div>`;
}
function extrasBlock(p, d, at) {
  const dl = delivOf(d.delivery), rows = [];
  if (d.ky) rows.push(['九星（参考）', esc(kyText(d.ky))]);
  if (d.wish) rows.push(['想い・願い', esc(d.wish)]);
  if (d.gaiji) rows.push(['旧字体・外字・備考', esc(d.gaiji)]);
  rows.push(['朱肉', esc(shunikuText(d))]);
  rows.push(['納期', `${esc(dl.name)}（${esc(dl.lead)}）${dl.fee ? ` <span class="plus">+${yen(dl.fee)}</span>` : ''}<br><span class="ship-d">${esc(shipLine(d, at))}</span>`]);
  rows.push(['お届け', 'お届けセット一式（化粧箱と巾着・鑑定書・10年保証書・水引の贈答包装）']);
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
  return `<div class="cf-seal"><div class="sealblk-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}<b>${S0.short}</b><span>${MAT[d.material].name}・${sizeFull(s.sk, size)}</span></div>${eng}${kvSeal(p, d, i)}
    <button type="button" class="btn btn-line btn-sm btn-block" data-act="fixText" data-i="${i}" data-f="${f}">${ICON.pen} 文字だけ修正する<small>（素材・サイズ・ケース・納期はそのまま）</small></button></div>`;
}
function openConfirm(p, d) {
  const body = `<p class="cf-lead">彫る文字は、入力いただいたとおりのテキストで表示しています。<b>旧字体・異体字</b>（黄色の文字）もこの表示でご確認ください。</p>
    ${whoBlock(p, d)}${d.seals.map((s, i) => cfSeal(p, d, i)).join('')}${extrasBlock(p, d)}<div class="box">${LIVE.price(p, d)}</div>
    ${dev('確認画面はVeloで表示します。「文字だけ修正」は入力欄へ戻るだけなので、素材・サイズ・ケース・納期の選択はそのまま保持されます。')}`;
  openSheet('ご注文内容の確認', body, `<button type="button" class="btn btn-shu btn-block" data-act="addCart">${d.cartId ? 'カートの内容を更新する' : 'この内容でカートに入れる'}</button><button type="button" class="btn btn-ghost btn-block" data-act="close">入力画面に戻る</button>`);
}

/* =========================================================
   画面：カート
   ========================================================= */
function cartItem(it) {
  const p = P[it.pid], d = it.d;
  return `<article class="citem" data-item="${it.id}">
    <div class="citem-h">${thumb(p.img, art.product(p, d.material), '')}<div class="citem-t"><b>${esc(productName(p, d.material))}</b><span>${esc(comboLabel(p, d.combo))}｜${esc(delivOf(d.delivery).name)}</span></div><b class="citem-p">${yen(it.price)}</b></div>
    ${whoBlock(p, d)}${d.seals.map((s, i) => sealBlock(p, d, i)).join('')}${extrasBlock(p, d)}${histBlock(it.history)}
    <div class="citem-act"><button type="button" class="btn btn-shu btn-sm" data-act="cartEditText" data-id="${it.id}">${ICON.pen} 彫刻文字を修正</button><button type="button" class="btn btn-line btn-sm" data-act="cartEditAll" data-id="${it.id}">その他の内容を変更</button><button type="button" class="btn-txt" data-act="cartRemove" data-id="${it.id}">削除</button></div>
    <details class="store-view"><summary>店舗にはこの内容で届きます（プロトタイプの説明）</summary><pre class="otext">${esc(orderText(p, d))}</pre></details>
  </article>`;
}
const totalsHTML = t => `<dl><dt>商品小計（納期の追加料金を含む）</dt><dd>${yen(t.sub)}</dd><dt>送料</dt><dd class="muted">今のストアの設定どおり</dd><dt class="grand">合計（税込・送料別）</dt><dd class="grand">${yen(t.total)}</dd></dl>`;
function vCart() {
  if (!S.cart.length) {
    return `<div class="narrow">${ckSteps(1)}<div class="empty"><h1>カートは空です</h1><p>商品を選んで、名入れ内容を入力してください。</p><a class="btn btn-shu" href="#/">ショップトップへ</a><button type="button" class="btn btn-line" data-act="demoCart">デモ：サンプル注文をカートに入れる</button><p class="hint">個人3本セット（実印「山田花子」・銀行印「花子」・認印「山田」／印影確認あり）と、法人2本セット（特急便）が入ります。</p></div></div>`;
  }
  const t = totals(S.cart);
  return `<div class="narrow">${ckSteps(1)}<h1 class="page-h">カート<small>${S.cart.length}点</small></h1>
    <p class="step-desc">一本ごとの用途・素材・サイズ・彫刻内容・納期をご確認ください。<b>彫刻文字は、選んだ素材やケースを保ったまま修正</b>できます。</p>
    ${S.cart.map(cartItem).join('')}
    <div class="box totals">${totalsHTML(t)}</div>
    <p style="text-align:center"><a class="link" href="#/">お買い物を続ける</a></p>
    ${dev('Wix標準のカートページには行ごとの独自ボタンを追加しにくいため、この「名入れ内容の確認・修正」はカート前の確認ページ（Velo）として提供し、標準カートにも名入れ情報を表示します。修正時は同じ商品・同じ選択肢のまま、新しい名入れ内容のカート行に差し替えます。送料・決済は今のストアの設定をそのまま使います。')}
    <div class="buybar"><div class="buybar-info"><div class="buybar-sel">お支払い合計（税込・送料別）</div><div class="buybar-price">${yen(t.total)}</div></div><a class="btn btn-shu" href="#/checkout">ご注文手続きへ ${ICON.arrow}</a></div></div>`;
}
let EDIT = null;
function openTextEdit(id) {
  const it = S.cart.find(x => x.id === id); if (!it) return;
  const p = P[it.pid]; EDIT = { id, pid: p.id, d: clone(it.d) }; const d = EDIT.d;
  const kept = `<div class="who"><span class="k">そのまま保持される内容</span><br>${MAT[d.material].name}・${comboDetail(p, d.combo)}<br>${d.seals.map((s, i) => `${sealLabel(p, i)}：${esc(caseText(p, s))}`).join('<br>')}<br>納期：${esc(delivOf(d.delivery).name)}</div>`;
  const body = `<div data-edit="1"><p class="cf-lead">彫刻する文字だけを修正できます。素材・サイズ・ケース・納期などの選択は<b>変わりません</b>。</p>${kept}
    ${d.seals.map((s, i) => `<div class="sealblk"><div class="sealblk-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}<b>${SEAL[s.sk].short}</b><span>${MAT[d.material].name}・${sizeFull(s.sk, p.combos[d.combo][i])}</span></div>${SEAL[s.sk].cat === 'p' ? textField(p, d, i) : coFields(p, d, i)}</div>`).join('')}</div>`;
  openSheet('彫刻文字の修正', body, '<button type="button" class="btn btn-shu btn-block" data-act="editSave">この文字で更新する</button><button type="button" class="btn btn-ghost btn-block" data-act="close">キャンセル</button>');
  const root = $('[data-edit]'); if (root) live({ kind: 'edit', root, p, d });
}

/* =========================================================
   画面：ご注文手続き・完了
   ========================================================= */
function vCheckout() {
  if (!S.cart.length) return vCart();
  const t = totals(S.cart), anyProof = S.cart.some(it => it.d.delivery === 'proof');
  const F = (name, label, attrs = '', req = true, hint = '') => `<div class="field"><label class="label">${label}${req ? '<span class="req">必須</span>' : '<span class="opt-badge">任意</span>'}</label><input class="inp" name="${name}" ${attrs}>${hint ? `<p class="hint">${hint}</p>` : ''}<p class="err" data-err-for="ck.${name}"></p></div>`;
  return `<div class="narrow">${ckSteps(2)}<h1 class="page-h">ご注文手続き</h1>
  <div class="proto-note">実際のサイトでは、この画面はWix標準のチェックアウトです。入力項目・送料・決済は、今のストアの設定をそのまま使います。</div>
  <button type="button" class="demo-fill" data-act="ckFill">${ICON.pen} デモ用：入力例を自動で入れる</button>
  <form id="ckForm" novalidate onsubmit="return false">
    <section class="fsec"><h2 class="fsec-h"><span class="n">1</span>ご購入者さま</h2><p class="fsec-desc">ご注文者さまの情報です。印鑑を使う方と違っていてもかまいません。</p>
      ${F('name', 'お名前', 'placeholder="例：山田 太郎" autocomplete="name"')}${F('kana', 'ふりがな', 'placeholder="例：やまだ たろう"')}${F('email', 'メールアドレス', 'type="email" placeholder="例：taro@example.com" autocomplete="email"', true, anyProof ? 'ご注文確認メールと、印影確認の印影をこのアドレスにお送りします' : 'ご注文確認メールをお送りします')}${F('tel', '電話番号', 'type="tel" placeholder="例：090-1234-5678" autocomplete="tel"')}${F('zip', '郵便番号', 'inputmode="numeric" placeholder="例：100-0001" autocomplete="postal-code"')}${F('addr', 'ご住所', 'placeholder="例：東京都千代田区〇〇1-2-3" autocomplete="street-address"')}</section>
    <section class="fsec"><h2 class="fsec-h"><span class="n">2</span>お届け先</h2>
      <label class="radio-row"><input type="radio" name="shipTo" value="same" checked> ご購入者さまと同じ</label>
      <label class="radio-row"><input type="radio" name="shipTo" value="other"> 別のお届け先（贈り先など）</label>
      <div id="shipOther" hidden>${F('sname', 'お届け先のお名前', 'placeholder="例：山田 花子"')}${F('stel', 'お届け先の電話番号', 'type="tel"', false)}${F('szip', '郵便番号', 'inputmode="numeric"')}${F('saddr', 'ご住所')}</div>
      <div class="ck-ship"><b>出荷予定</b>${S.cart.map(it => `<span>${esc(P[it.pid].title)}：${esc(delivOf(it.d.delivery).name)}｜${esc(shipLine(it.d))}</span>`).join('')}<small>ご注文日の翌営業日を1日目として数えます（定休日：水・日、休業日を除く）。</small></div></section>
    <section class="fsec"><h2 class="fsec-h"><span class="n">3</span>お支払い方法</h2>
      ${Object.entries(PAY).map(([k, l], i) => `<label class="radio-row"><input type="radio" name="pay" value="${k}" ${i === 0 ? 'checked' : ''}> ${l}</label>`).join('')}<p class="hint">お支払い方法は今のストアの設定に合わせます。</p></section>
    <section class="fsec"><h2 class="fsec-h"><span class="n">4</span>ご注文内容</h2>
      ${S.cart.map(it => { const p = P[it.pid]; return `<div class="ck-item"><b>${esc(productName(p, it.d.material))}</b>（${esc(comboLabel(p, it.d.combo))}）<span style="float:right;font-weight:700">${yen(it.price)}</span><ul>${it.d.seals.map(s => `<li>${esc(engraveLine(s))}</li>`).join('')}</ul></div>`; }).join('')}
      <div class="totals" id="ckTotals" style="margin-top:10px">${totalsHTML(t)}</div></section>
  </form>
  <div class="buybar"><div class="buybar-info"><div class="buybar-sel">お支払い合計（税込・送料別）</div><div class="buybar-price" id="ckTotal">${yen(t.total)}</div></div><button type="button" class="btn btn-shu" data-act="placeOrder">注文を確定する</button></div></div>`;
}
function vComplete(no) {
  const o = S.orders.find(x => String(x.no) === String(no));
  if (!o) return vNotFound();
  const anyProof = o.items.some(it => it.d.delivery === 'proof');
  return `<div class="narrow done">${ckSteps(3)}<div style="height:24px"></div><div class="done-mark">${ICON.check}</div><h1>ご注文ありがとうございました</h1><p>ご注文番号 <b>#${o.no}</b>（テスト注文）</p>
    <div class="box"><h3>このあとの流れ</h3><ol class="flow-list"><li>ご注文確認メールをお送りします</li>${anyProof ? '<li>印影確認をお選びの商品は、職人が字入れした印影をメールでお送りします。ご確認後に彫刻を始めます</li>' : ''}<li>職人が吉相書体で彫刻し、仕上げます</li><li>出荷予定日：${o.items.map(it => `<br><b>${esc(P[it.pid].title)}</b>　${esc(shipLine(it.d, o.at))}`).join('')}</li></ol></div>
    <a class="btn btn-ink btn-block" href="#/admin/${o.no}">店舗側の受注画面で確認する（プロトタイプ）</a><a class="btn btn-line btn-block" href="#/">ショップトップへ戻る</a></div>`;
}

/* =========================================================
   画面：受注管理（店舗側）
   ========================================================= */
function admItem(o, it, k) {
  const p = P[it.pid], d = it.d, dl = delivOf(d.delivery);
  return `<div class="adm-item"><div class="adm-item-h"><span class="ix">商品 ${k + 1}</span><b>${esc(productName(p, d.material))}</b><span class="pr">${yen(it.price)}</span><small>${comboDetail(p, d.combo)}</small></div>
    <div class="adm-ship${d.delivery === 'express' ? ' ex' : ''}"><b>${esc(dl.name)}</b>${esc(shipLine(d, o.at))}</div>
    ${whoBlock(p, d)}
    <div class="adm-seals">${d.seals.map((s, i) => {
      const S0 = SEAL[s.sk], size = p.combos[d.combo][i];
      const eng = S0.cat === 'p' ? `<div class="adm-eng"><small>彫る文字</small>${esc(s.text)}</div>` : S0.shape === 'square' ? `<div class="adm-eng"><small>印面の文字</small>${esc(s.face)}</div>` : `<div class="adm-eng"><small>外側</small>${esc(s.outer)}</div><div class="adm-eng" style="font-size:18px"><small>中央</small>${esc(centerText(s))}</div>`;
      return `<div class="adm-seal"><div class="adm-seal-h">${p.isSet ? `<span class="sealno">${i + 1}</span>` : ''}${S0.short}<span>${MAT[d.material].name}・${sizeFull(s.sk, size)}</span></div>${eng}${kvSeal(p, d, i)}</div>`;
    }).join('')}</div>
    ${extrasBlock(p, d, o.at)}${histBlock(it.history)}
    <details class="store-view" open><summary>名入れ情報（Wixの注文詳細に表示されるテキスト）</summary><pre class="otext">${esc(orderText(p, d, o.at))}</pre></details></div>`;
}
const admBar = cur => `<div class="adm-bar"><a href="#/">← ショップへ</a><b>店舗の管理画面</b><nav class="adm-nav"><a href="#/admin" class="${cur === 'orders' ? 'on' : ''}">受注管理</a><a href="#/admin/cal" class="${cur === 'cal' ? 'on' : ''}">休業日の設定</a></nav><span class="adm-tag">店舗側の画面イメージ</span></div>`;
function vAdmin(no) {
  const o = S.orders.find(x => String(x.no) === String(no)) || S.orders[0];
  const shipTxt = x => x.ship.same ? 'ご購入者さまと同じ' : `${esc(x.ship.name)} 様<br>〒${esc(x.ship.zip)} ${esc(x.ship.addr)}${x.ship.tel ? '<br>' + esc(x.ship.tel) : ''}`;
  const st = x => x.items.some(it => it.d.delivery === 'proof') ? '<span class="st st-y">印影確認</span>' : x.items.some(it => it.d.delivery === 'express') ? '<span class="st st-r">特急便</span>' : '';
  return `<div class="adm">${admBar('orders')}<div class="adm-in">
    <div class="proto-note" style="background:#fff">お客さまがカートで確認した内容が、店舗側でも<b>一本ごとに同じ組み合わせのまま</b>読み取れることを確認する画面です。実際はWixの「注文」管理画面の注文詳細に、各商品の下段の「名入れ情報」の形式で表示されます。出荷予定日はご注文日と<a class="link" href="#/admin/cal">休業日の設定</a>から計算します。</div>
    <div class="adm-list">${S.orders.map(x => `<a href="#/admin/${x.no}" class="adm-oi ${x === o ? 'on' : ''}"><b>#${x.no}${x.test ? ' <span class="new">テスト注文</span>' : ''}</b><span>${fmtDate(x.at)}</span><span>${esc(x.buyer.name)} 様</span><span>${x.items.map(i => P[i.pid].title).join('、')}</span><span>${st(x)}</span><b>${yen(x.total)}</b></a>`).join('')}</div>
    ${o ? `<div class="adm-detail"><div class="adm-h"><h2>注文 #${o.no}</h2><span class="st">${esc(o.status)}</span>${st(o)}<time>${fmtDate(o.at)}</time></div>
      <div class="adm-cards"><div class="adm-card"><h4>ご購入者</h4>${esc(o.buyer.name)}（${esc(o.buyer.kana)}）<br>${esc(o.buyer.email)}<br>${esc(o.buyer.tel)}<br>〒${esc(o.buyer.zip)} ${esc(o.buyer.addr)}</div>
      <div class="adm-card"><h4>お届け先</h4>${shipTxt(o)}</div>
      <div class="adm-card"><h4>お支払い・合計</h4>${PAY[o.pay] || esc(o.pay)}<br>商品合計 ${yen(o.sub)}（納期の追加料金を含む）<br>送料：今のストアの設定<br>合計 <b>${yen(o.total)}</b>＋送料</div></div>
      ${o.items.map((it, k) => admItem(o, it, k)).join('')}
      <div class="adm-actions"><button type="button" class="btn btn-ink btn-sm" data-act="adminPrint" data-no="${o.no}">${ICON.print} 彫刻作業指示書を印刷</button></div>
      ${dev('Wixの注文詳細画面には、商品行ごとに名入れ情報（テキスト）が表示されます。作業指示書の印刷ページは、必要に応じてVeloのダッシュボードページとして追加できます。')}</div>` : '<p>注文はまだありません。</p>'}
  </div></div>`;
}
/* 休業日の設定（店舗側）：CMSに登録する想定。ここで変えると、商品ページ・カートの出荷予定日と吉日カレンダーのご注文期限がすぐに変わる */
const ADMCAL = { month: null, label: '臨時休業' };
const CAL_LABELS = ['臨時休業', '不定休', '年末年始', '夏季休業'];
function vAdminCal() {
  const c = calConf(), t = today0(), tIso = isoD(t);
  const mk = ADMCAL.month || tIso.slice(0, 7);
  const [Y, M] = mk.split('-').map(Number);
  const month = (y, m) => {
    let cells = '<span class="b"></span>'.repeat(new Date(y, m - 1, 1).getDay());
    for (let d = 1; d <= daysIn(y, m); d++) {
      const dt = new Date(y, m - 1, d), k = isoD(dt), inf = dayInfo(dt), past = k < tIso;
      const cls = inf.biz ? (c.open.includes(k) ? 'op' : '') : (c.closed.some(x => x[0] === k) ? 'cx' : 'cl');
      cells += `<button type="button" class="d ${cls}${past ? ' past' : ''}${k === tIso ? ' today' : ''}" ${past ? 'disabled' : `data-act="calToggle" data-v="${k}"`} title="${inf.label || '営業日'}"><span class="n">${d}</span>${inf.label ? `<span class="lb">${inf.label}</span>` : ''}</button>`;
    }
    return `<div class="ac-month"><h4>${y}年${m}月</h4><div class="ac-grid">${[...WD].map((w, i) => `<span class="w${i === 0 ? ' su' : i === 6 ? ' sa' : ''}">${w}</span>`).join('')}${cells}</div></div>`;
  };
  const n2 = new Date(Y, M, 1);
  const list = c.closed.filter(x => x[0] >= tIso).map(x => `<li><b>${fmtMD(parseD(x[0]))}</b>${esc(x[1])}</li>`).join('') || '<li>登録はありません</li>';
  const opens = c.open.filter(x => x >= tIso).map(x => `<li><b>${fmtMD(parseD(x))}</b>臨時営業</li>`).join('');
  return `<div class="adm">${admBar('cal')}<div class="adm-in">
    <div class="proto-note" style="background:#fff">定休日（曜日）と、年末年始・夏季休業・不定休などの休業日を登録します。<b>ここで変えると、商品ページ・カートの出荷予定日と、吉日カレンダーのご注文期限がすぐに変わります。</b>実際のサイトでは、Wixの管理画面（CMS）の「休業日」の表に日付を追加する形です。祝日は、休業日として登録しない限り営業日として数えます。</div>
    <div class="ac-wrap"><div class="ac-main">
      <div class="ac-dow"><b>定休日（毎週）</b>${[...WD].map((w, i) => `<button type="button" class="${c.closedDow.includes(i) ? 'on' : ''}" data-act="calDow" data-v="${i}">${w}</button>`).join('')}</div>
      <div class="ac-tools"><label>日付を押したときに登録する名前 <select name="calLabel">${CAL_LABELS.map(l => `<option ${l === ADMCAL.label ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <span class="ac-nav"><button type="button" data-act="admCalMove" data-d="-1" ${mk > tIso.slice(0, 7) ? '' : 'disabled'}>‹ 前の月</button><button type="button" data-act="admCalMove" data-d="1">次の月 ›</button></span></div>
      <div class="ac-months">${month(Y, M)}${month(n2.getFullYear(), n2.getMonth() + 1)}</div>
      <p class="ac-legend"><span><i class="cl"></i>定休日</span><span><i class="cx"></i>休業日（登録）</span><span><i class="op"></i>臨時営業</span>営業日を押すと休業日に、定休日を押すと臨時営業になります。もう一度押すと元に戻ります。</p>
    </div><aside class="ac-side">
      <div class="adm-card"><h4>本日ご注文の場合の出荷予定</h4>${DELIVERY.map(dl => { const sd = shipDate(t, dl.days); return `<p class="ac-ship"><b>${dl.name}</b>${fmtMD(sd)} 出荷</p>`; }).join('')}</div>
      <div class="adm-card"><h4>登録済みの休業日</h4><ul class="ac-list">${list}${opens}</ul></div>
      <button type="button" class="btn btn-line btn-sm btn-block" data-act="calReset">初期値（例）に戻す</button>
    </aside></div>
    ${dev('休業日・吉日・九星の適合印材の表・立春の日付は、CMS（データベース）に登録し、店舗さまが管理画面で追加・変更できます。吉日は年ごとにまとめて登録します（試作では2026年11月〜2028年1月を計算済み）。')}
  </div></div>`;
}
function printSheet(o) {
  let h = `<div class="ps-head">彫刻作業指示書　注文 #${o.no}（${fmtDate(o.at)}）　ご購入者：${esc(o.buyer.name)} 様</div>`;
  o.items.forEach((it, k) => {
    const p = P[it.pid], d = it.d, dl = delivOf(d.delivery);
    d.seals.forEach((s, i) => {
      const S0 = SEAL[s.sk], size = p.combos[d.combo][i];
      const eng = S0.cat === 'p' ? esc(s.text) : S0.shape === 'square' ? esc(s.face) : `外側：${esc(s.outer)}<br>中央：${esc(centerText(s))}`;
      h += `<div class="ps"><h2>商品${k + 1}：${esc(productName(p, d.material))}　${p.isSet ? `${i + 1}本目／全${d.seals.length}本　` : ''}${esc(S0.name)}</h2><div class="eng">${eng}</div>
        <table><tr><th>素材・サイズ</th><td>${MAT[d.material].name}・${sizeFull(s.sk, size)}</td></tr><tr><th>書体・向き</th><td>${FONT_FIXED}${S0.cat === 'p' ? '／' + dirLabel(s.dir) : ''}${S0.shape === 'square' ? '／配置：' + layoutLabel(s.layout) : ''}</td></tr>
        <tr><th>${p.cat === 'p' ? '使う方' : '会社名'}</th><td>${p.cat === 'p' ? `${esc(d.user.sei)} ${esc(d.user.mei)}（${esc(d.user.seiKana)} ${esc(d.user.meiKana)}）` : `${esc(companyFull(d.company))}（${esc(d.company.kana)}）`}</td></tr>
        <tr><th>特に良くする運気</th><td>${esc(luckText(s))}</td></tr><tr><th>ケース・朱肉</th><td>${esc(caseText(p, s))}／${esc(shunikuText(d))}</td></tr>
        ${d.ky ? `<tr><th>九星（参考）</th><td>${esc(kyText(d.ky))}</td></tr>` : ''}${d.wish ? `<tr><th>想い・願い</th><td>${esc(d.wish)}</td></tr>` : ''}${d.gaiji ? `<tr><th>旧字体・外字・備考</th><td>${esc(d.gaiji)}</td></tr>` : ''}
        <tr><th>納期</th><td>${esc(dl.name)}／${esc(shipLine(d, o.at))}</td></tr></table>
        <div class="chk">${d.delivery === 'proof' ? '□ 字入れ　□ 印影送付　□ お客さま確認　□ 彫刻　□ 仕上げ　□ 検品' : '□ 字入れ　□ 彫刻　□ 仕上げ　□ 検品　□ 出荷'}</div></div>`;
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
  const D = k => delivOf(k);
  return `<div class="narrow doc"><nav class="crumb" style="padding-left:0"><a href="#/">ショップトップ</a> › ご利用ガイド・よくある質問</nav><h1>ご利用ガイド・よくある質問</h1>
  <div class="toc">${[['g-flow', 'ご注文の流れ'], ['g-name', '名入れについて'], ['g-opt', 'お届けするもの'], ['g-pay', 'お支払い'], ['g-ship', '納期・送料'], ['g-faq', 'よくある質問']].map(([id, t]) => `<button type="button" data-act="scroll" data-to="${id}">${t}</button>`).join('')}</div>
  ${sec('g-flow', 'ご注文の流れ')}<ol class="flow-list"><li><b>商品を選ぶ</b>：九星・用途・場面から選び、素材ごとの商品ページでサイズと納期を決めます。</li><li><b>名入れ</b>：使う方のお名前・ふりがなと、実際に彫る文字、特に良くする運気を入力します（会社印は正式な会社名を一度だけ入力）。</li><li><b>確認</b>：彫る文字を一字ずつ確認します。直したい文字だけを、素材・サイズ・ケースを保ったまま修正できます。</li><li><b>ご注文</b>：カートで一本ごとの内容を確かめ、ご注文手続きへ進みます。</li><li><b>彫刻・発送</b>：職人が吉相書体で彫刻し、選んだ納期で出荷します。印影確認をお選びの場合は、彫刻の前に印影をメールでお送りします。</li></ol>
  ${sec('g-name', '名入れについて')}<h3>彫る文字の目安</h3>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>印鑑</th><th>一般的な彫り方</th></tr></thead><tbody><tr><th>実印</th><td>フルネーム（縦書き）</td></tr><tr><th>銀行印</th><td>姓のみ、または名のみ（女性は名のみ・横書きも人気）</td></tr><tr><th>認印</th><td>姓のみ</td></tr><tr><th>法人実印</th><td>外側に会社名、中央に「代表取締役印」など</td></tr><tr><th>法人銀行印</th><td>外側に会社名、中央に「銀行之印」</td></tr><tr><th>角印</th><td>会社名＋「之印」を四角く配置</td></tr><tr><th>法人認印</th><td>外側に会社名、中央に「之印」や部署名</td></tr></tbody></table></div>
  <h3>旧字体・外字について</h3><p>入力欄で「髙」「﨑」などの候補を選べます。候補にない文字は備考欄にご記入いただくか、ご注文後のメールで画像をお送りください。</p>
  <h3>印影の確認（追加${yen(D('proof').fee)}）</h3><p>${PROOF_NOTE}</p>
  ${sec('g-opt', 'お届けするもの')}
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>項目</th><th>内容</th></tr></thead><tbody>${SET_ITEMS.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}<tr><th>工芸品印鑑ケース</th><td>${CASES.map(c => c.name).join('・')}から選べます（印鑑の本数分）</td></tr><tr><th>朱肉</th><td>付ける／不要から選べます</td></tr><tr><th>書体</th><td>${FONT_FIXED}（全商品共通）</td></tr></tbody></table></div>
  ${sec('g-pay', 'お支払い')}<ul class="dot">${Object.values(PAY).map(l => `<li>${l}</li>`).join('')}</ul><p class="hint">お支払い方法は今のストアの設定に合わせます。</p>
  ${sec('g-ship', '納期・送料')}
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>納期</th><th>追加料金</th><th>出荷の目安</th></tr></thead><tbody>${DELIVERY.map(dl => `<tr><th>${dl.name}</th><td>${dl.fee ? yen(dl.fee) : 'なし'}</td><td>${dl.lead}</td></tr>`).join('')}</tbody></table></div>
  <ul class="dot"><li>ご注文日の翌営業日を1日目として数えます。定休日（水・日）と、年末年始・夏季などの休業日は含みません</li><li>出荷後1〜3日でお届けします（ヤマト宅急便）</li><li>特急便と印影確認は併用できません</li><li>送料は今のストアの設定どおりです</li></ul>
  ${sec('g-faq', 'よくある質問')}${cats.map(c => `<h3 class="faq-cat">${c}</h3>${faqHTML(FAQ.filter(f => f.cat === c))}`).join('')}
  <div class="proto-note">文面はプロトタイプ用のサンプルです。貴店の実際の運用（送料・決済・返品条件）に合わせて作成します。</div></div>`;
}
function vLaw() {
  const fee = k => yen(delivOf(k).fee);
  const rows = [['販売業者', '［貴店の正式名称］'], ['運営統括責任者', '［代表者名］'], ['所在地', '［所在地］'], ['電話番号', `［電話番号］（受付時間 ${SHOP.hours}）`], ['メールアドレス', '［メールアドレス］'], ['販売価格', '各商品ページに税込価格で表示しています'], ['商品代金以外の必要料金', `送料：［今のストアの設定］／特急便 ${fee('express')}・印影確認 ${fee('proof')}（お選びの場合）／銀行振込手数料：お客さま負担`], ['お支払い方法', Object.values(PAY).join('、')], ['お支払い時期', 'クレジットカード：ご注文時／銀行振込：ご注文後7日以内'], ['商品の引渡時期', 'ご注文日の翌営業日を1日目として、通常は14営業日で出荷します。印影確認ありは約17営業日、特急便は最短3営業日で出荷します。'], ['返品・交換', 'お名前を彫刻する受注生産品のため、お客さま都合による返品・交換はお受けできません。誤字・破損など当店の責任による不具合は、商品到着後10日以内にご連絡ください。無償で彫り直し・交換いたします。'], ['キャンセル', '彫刻開始前まで承ります。彫刻開始後のキャンセルはお受けできません。'], ['注文内容の変更', '彫刻開始前まで承ります。金額が変わる場合は差額をご案内します。']];
  return `<div class="narrow doc"><nav class="crumb" style="padding-left:0"><a href="#/">ショップトップ</a> › 特定商取引法に基づく表記</nav><h1>特定商取引法に基づく表記<span class="sample">サンプル</span></h1>
    <div class="tbl-wrap" style="margin-top:14px"><table class="tbl law"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>
    <div class="proto-note">［ ］内は貴店の情報に差し替えます。今のページがある場合は、その内容を引き継ぎます。</div></div>`;
}
function vPrivacy() {
  const secs = [['1. 取得する情報', '当店は、ご注文・お問い合わせの際に、お名前、ふりがな、ご住所、電話番号、メールアドレス、お届け先、印鑑に彫刻するお名前・会社名、九星の判定に使う生年月日・設立日などの情報を取得します。'], ['2. 利用目的', 'ご注文商品の彫刻・発送、印影のご確認、ご注文に関するご連絡、お問い合わせへの回答、サービス向上のための分析に利用します。'], ['3. 第三者への提供', '法令に基づく場合を除き、ご本人の同意なく第三者に提供しません。ただし、商品の配送や決済のため、配送業者・決済代行会社に必要な範囲で提供します。'], ['4. 安全管理', '取得した情報は、漏えい・滅失・毀損の防止のため、適切な安全管理措置を講じます。彫刻データは、ご注文の対応に必要な期間に限り保管します。'], ['5. 開示・訂正・削除', 'ご本人からの開示・訂正・利用停止・削除のご請求には、ご本人であることを確認のうえ、速やかに対応します。'], ['6. Cookie・アクセス解析', '当サイトはWixのサービスを利用しており、利便性の向上やアクセス解析のためにCookieを使用する場合があります。'], ['7. お問い合わせ窓口', '［貴店名］［メールアドレス］［電話番号］'], ['8. 改定', '本ポリシーは必要に応じて改定し、改定後の内容は本ページに掲載した時点から効力を生じます。']];
  return `<div class="narrow doc"><nav class="crumb" style="padding-left:0"><a href="#/">ショップトップ</a> › プライバシーポリシー</nav><h1>プライバシーポリシー<span class="sample">サンプル</span></h1><p>［貴店名］（以下「当店」）は、お客さまの個人情報を次のとおり取り扱います。</p>
    ${secs.map(([t, b]) => `<h2>${t}</h2><p>${b}</p>`).join('')}<div class="proto-note">文面はサンプルです。今のページがある場合は、その内容を引き継ぎます。</div></div>`;
}

/* =========================================================
   画面：制作概要（構成・購入フロー・商品と選択肢・実装方針・進め方）
   ========================================================= */
function vOverview(q) {
  const tab = q.tab || 'site';
  const nExist = PRODUCTS.filter(p => p.exist).length * 4, nDraft = PRODUCTS.filter(p => p.draft).length * 4 + GOMU_ITEMS.length;
  const nAll = PRODUCTS.length * 4 + GOMU_ITEMS.length, nNew = nAll - nExist;
  const tabs = [['site', 'サイトの構成'], ['flow', '購入フロー'], ['var', '商品と選択肢'], ['wix', 'Wix実装方針'], ['plan', '進め方']];
  const link = (href, label, ex) => `<li><a href="${href}">${label}${ex ? `<em>${ex}</em>` : ''}</a></li>`;
  const prod = ids => ids.map(id => link('#/p/' + id, esc(P[id].title), P[id].exist ? '今の商品ページ' : P[id].draft ? '下書き（ゴム印の仕様確認後）' : '新規')).join('');
  const site = `<ul class="tree">
    <li><b><span class="tag tag-kin">改修</span>ショップトップ（/newstores）</b><ul>${link('#/', 'ショップトップ（いただいた⑧のデザイン）', '九星・用途・場面の3つの入口／お届けの目安・吉日カレンダー')}</ul></li>
    <li><b><span class="tag tag-shu">${nExist}商品</span>今の商品ページ（そのまま使い、名入れ・九星・納期を追加）</b><ul>${prod(PRODUCTS.filter(p => p.exist).map(p => p.id))}</ul></li>
    <li><b><span class="tag tag-ai">${nNew}商品</span>新しく登録する商品（素材ごとに1商品）</b><ul>${prod(PERSONAL_SET)}${prod(COMPANY_SINGLE)}${prod(COMPANY_SET.filter(id => !P[id].exist))}${GOMU_ITEMS.map(g => `<li><span class="tree-na">${esc(g.title)}<em>下書き（ゴム印の仕様確認後）</em></span></li>`).join('')}</ul></li>
    <li><b><span class="tag tag-kin">確認</span>購入案内</b><ul>${link('#/guide', 'ご利用ガイド・よくある質問')}${link('#/tokushoho', '特定商取引法に基づく表記')}${link('#/privacy', 'プライバシーポリシー')}</ul></li>
    <li><b>共通の仕組み・店舗側</b><ul>${link('#/form/set-jgm', '名入れ（商品ページに組み込み）')}${link('#/cart', 'カート（彫刻文字の確認・修正）')}${link('#/checkout', 'ご注文手続き', 'Wix標準・今の設定のまま')}${link('#/admin', '受注画面（店舗側の表示イメージ）')}${link('#/admin/cal', '休業日の設定（CMS）')}</ul></li></ul>
    <div class="box"><h3>商品数のまとめ</h3><p>全${nAll}商品＝今の商品ページ${nExist}＋新規${nNew}（うちゴム印を含む${nDraft}商品は、仕様のご確認まで下書き）。素材ごとに1商品とする今の登録方法に合わせています。</p></div>`;
  const fl = (title, items) => `<div class="flowcol"><h3>${title}</h3><ol class="fl">${items.map(([t, s, c]) => `<li class="${c || ''}"><b>${t}</b>${s || ''}</li>`).join('')}</ol></div>`;
  const flow = `<div class="flows">
    ${fl('個人の印鑑', [['ショップトップ', '九星から／用途から／場面から'], ['素材ごとの商品ページ', 'サイズ（男性・女性の推奨）→ 納期（出荷予定日）', 'key'], ['名入れ', '使う方 → 九星（参考）→ 彫る文字 → 運気 → ケース・朱肉 → 想い → 納期'], ['確認画面', '「文字だけ修正」で入力欄へ', 'key'], ['カート', '彫刻文字の修正・内容変更', 'key'], ['ご注文手続き', 'Wix標準'], ['受注画面', '一本ごとの名入れ情報・出荷予定日', 'store']])}
    ${fl('個人のセット', [['商品ページ', 'セット内容 → サイズの組み合わせ（単品合計との差額）'], ['使う方', '氏名・ふりがなは一度だけ'], ['一本ずつ', '彫る文字・向き・運気・ケース', 'key'], ['想い・朱肉・納期', ''], ['確認画面', '一本ずつ「文字だけ修正」', 'key'], ['カート', '一本ごとの用途・素材・サイズ・彫刻内容'], ['受注画面', '同じ組み合わせのまま表示', 'store']])}
    ${fl('法人印鑑', [['ショップトップ', '法人印鑑 → 単品／セット'], ['商品ページ', 'サイズ（標準・大判・特大）→ 納期'], ['会社の情報', '法人格・会社名・フリガナは一度だけ'], ['一本ずつ', '外側／中央の文字（角印は印面・配置）・運気・ケース', 'key'], ['九星（参考）', '設立日、または代表者さまの生年月日'], ['確認画面・カート', ''], ['受注画面', '一本ごとの彫刻内容', 'store']])}
    ${fl('吉日に合わせて注文', [['吉日カレンダー', '大安・一粒万倍日・天赦日・寅の日'], ['日付を選ぶ', '納期ごとのご注文期限を表示', 'key'], ['商品ページ', '納期を選ぶと出荷予定日を表示'], ['休業日の設定', '店舗さまが登録すると、すぐ反映', 'store']])}</div>`;
  const varRows = PRODUCTS.map((p, i) => `<tr class="${p.draft ? 'draft' : ''}"><td>${i + 1}</td><th>${esc(p.title)}</th><td>${p.exist ? '今の商品' : p.draft ? '下書き' : '新規'}</td><td>4素材 × ${p.combos.length}${p.isSet ? '組み合わせ' : 'サイズ'}</td><td>${p.isSet ? p.combos.map((c, ci) => `${p.tags[ci]}：${setContents(p, ci)}`).join('<br>') : sizeRange(p)}</td><td>${yen(minPrice(p))}〜${yen(maxPrice(p))}</td></tr>`).join('');
  const optRows = [
    ['商品', '素材', MAT_ORDER.map(k => MAT[k].name).join('／') + '（素材ごとに1商品）', '商品ページ'], ['商品', 'サイズ', '商品ごと（個人は男性・女性の推奨、法人は標準・大判・特大）', '商品ページ'],
    ['商品', '納期', DELIVERY.map(dl => `${dl.name}${dl.fee ? ` +${yen(dl.fee)}` : ''}（${dl.lead}）`).join('<br>'), '商品ページ'],
    ['参考', '九星', '生年月日（会社は設立日または代表者さまの生年月日）→ 本命星と適合印材を表示。注文メモに記録', '任意'],
    ['名入れ', '使う方（個人）', `氏名・ふりがな・ご購入者さまとのご関係（${RELATIONS.length}択）`, '商品ごとに1回'], ['名入れ', '彫る文字（個人）', 'フルネーム／姓のみ／名のみ／自由入力＋旧字体・異体字の候補', '一本ごと'],
    ['名入れ', '書体', `${FONT_FIXED}（固定・選択なし）`, '—'], ['名入れ', '文字の向き（個人）', DIRS.map(x => x[1]).join('／'), '一本ごと'],
    ['名入れ', '特に良くする運気', `${LUCK8.join('・')}<br>最大3つ、または「職人にお任せ」（必須）`, '一本ごと'],
    ['法人', '会社名', `法人格（${KAKU.length}種）×前／後＋会社名＋フリガナ`, '商品ごとに1回'], ['法人', '外側／中央の文字', '外側＝会社名（自動・編集可）／中央＝代表取締役印・銀行之印など＋自由入力', '一本ごと'], ['法人', '角印の印面', '会社名＋末尾（之印／印／なし）・配置', '一本ごと'],
    ['付属', 'ケース', CASES.map(c => c.name).join('／'), '一本ごと'], ['付属', '朱肉', SHUNIKU.map(x => x[1]).join('／'), '商品ごと'],
    ['自由記入', '想い・願い／備考', '想い（任意）／旧字体・外字・配置などの備考（500字・任意）', '商品ごと']
  ].map(r => `<tr><td>${r[0]}</td><th>${r[1]}</th><td class="wrap">${r[2]}</td><td>${r[3]}</td></tr>`).join('');
  const vr = `<div class="box"><h3>商品（素材ごとに1商品 × 4素材）</h3><div class="tbl-wrap"><table class="tbl var-tbl" style="min-width:680px"><thead><tr><th>No.</th><th>商品</th><th>区分</th><th>バリエーション</th><th>サイズ</th><th>価格帯</th></tr></thead><tbody>${varRows}</tbody></table></div><p class="hint">${PRODUCTS.length}種類 × 4素材＝${PRODUCTS.length * 4}商品＋ゴム印単品${GOMU_ITEMS.length}商品＝全${nAll}商品。価格・サイズはいただいた価格表のとおりです。</p></div>
    <div class="box"><h3>購入時の選択肢</h3><div class="tbl-wrap"><table class="tbl var-tbl" style="min-width:640px"><thead><tr><th>区分</th><th>項目</th><th>選択肢</th><th>指定の単位</th></tr></thead><tbody>${optRows}</tbody></table></div></div>`;
  const L = (c, t) => `<span class="lvl lvl-${c}">${t}</span>`;
  const implRows = [
    [`今の商品ページ（${nExist}商品）`, L('std', 'Wix標準') + '＋' + L('velo', 'Velo') + '<br>ページはそのまま、名入れ・九星・出荷予定日を追加', '◎ 写真・説明・価格'],
    [`新規の商品（${nNew}商品）`, L('std', 'Wix標準') + '<br>価格表から一括登録し、管理画面で確認', '◎ 写真・説明・価格'],
    ['サイズ×納期と価格', L('std', 'Wix標準') + '<br>商品オプション（バリエーションごとの価格）', '◎ 価格を編集可'],
    ['ショップトップ（⑧）', L('ed', 'エディタ') + '＋' + L('velo', 'Velo') + '<br>九星の判定・用途の一覧・吉日カレンダー', '◎ 文言・写真'],
    ['場面（12）・吉日・休業日・適合印材の表・立春の日付', L('cms', 'CMS'), '◎ 管理画面で追加・変更'],
    ['九星の判定（立春前は前年の星）', L('velo', 'Velo'), '○ 表はCMSで編集'],
    ['出荷予定日・吉日のご注文期限', L('velo', 'Velo') + '<br>休業日（CMS）を参照して計算', '○ 休業日を登録するだけ'],
    ['名入れ（使う方／彫る文字／運気／ケース・朱肉）', L('velo', 'Velo') + '<br>商品ページに組み込み', '○ 選択肢はCMSで編集'],
    ['確認画面・文字だけ修正・カートでの修正', L('velo', 'Velo'), '—'],
    ['受注画面での一本ごとの表示', L('std', 'Wix標準') + '<br>注文詳細の名入れ情報（テキスト）', '◎ 閲覧・印刷'],
    ['送料・決済', L('std', 'Wix標準') + '<br>今の設定のまま', '◎'], ['追加アプリ', '原則なし', '必要な場合は事前に相談・費用を明示']
  ].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
  const sample = sampleItem('set3');
  const wix = `<div class="box"><h3>Wix標準機能・CMS・独自コード（Velo）の使い分け</h3><div class="tbl-wrap"><table class="tbl impl" style="min-width:600px"><thead><tr><th>機能</th><th>実装方法</th><th>納品後に店舗で編集</th></tr></thead><tbody>${implRows}</tbody></table></div>
    <p class="hint">◎＝管理画面・エディタで自由に編集できる／○＝選択肢や日付の追加・変更はCMSで可能、計算の仕組みはコード。</p></div>
    <div class="box"><h3>注文に保存する名入れ情報（例）</h3><pre class="otext">${esc(orderText(P[sample.pid], sample.d))}</pre><p class="hint">お客さまのカート・注文確認メール・店舗の注文詳細で、同じ文面がそのまま表示される形にします。</p></div>`;
  const plan = `<div class="box"><h3>公開までの進め方（目安）</h3><ol class="sched">${[['12/10〜11', '<b>①制作前</b>　価格表・休業日・ゴム印の仕様の最終確認、商品データ（全' + nAll + '商品）の作成'], ['12/12〜17', 'ショップトップ（⑧）の制作、新規商品の登録、名入れ・九星・納期の実装、今の商品ページへの組み込み'], ['12/18頃', '<b>②制作途中</b>　貴店のPC・スマートフォンで、商品選び→名入れ→カートでの確認・修正までをお試しいただく'], ['12/19〜22', 'ご意見の反映、休業日・吉日・場面のCMS登録、既存ページからのリンク設定'], ['12/23〜24', '<b>③公開前</b>　単品・セット、個人・法人、3つの納期を含むテスト注文を一緒に確認'], ['12/25', '<b>④納品</b>　公開、商品・休業日・吉日の更新方法と受注内容の確認方法の手順書をお渡し']].map(([d, t]) => `<li><b>${d}</b><span>${t}</span></li>`).join('')}</ol>
    <p class="hint">単発の制作として、保守運用を前提とせず、店舗さまだけで商品・休業日の更新と受注管理ができる状態で引き継ぎます。</p></div>`;
  const panes = { site, flow, var: vr, wix, plan };
  return `<div class="narrow doc" data-tabs><h1>制作概要・構成図</h1><p>サイトの構成、購入フロー、商品と選択肢、Wixでの実装方針、進め方をまとめています。</p>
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
  const L = ids => ids.filter(id => !P[id].draft).map(id => `<a href="#/p/${id}">${esc(P[id].title)}${ICON.chevron}</a>`).join('');
  openSheet('メニュー', `<nav class="drawer-nav"><a href="#/">ショップトップ${ICON.chevron}</a><a href="#/?s=kyusei">九星から選ぶ${ICON.chevron}</a><a href="#/?s=use">用途から選ぶ${ICON.chevron}</a><a href="#/?s=scene">場面・贈る相手から選ぶ${ICON.chevron}</a><a href="#/?s=ship">お届けの目安・吉日カレンダー${ICON.chevron}</a><h4>個人の印鑑</h4>${L(PERSONAL_SINGLE.concat(PERSONAL_SET))}<h4>法人印鑑</h4>${L(COMPANY_SINGLE.concat(COMPANY_SET))}<h4>ご案内</h4><a href="#/guide">ご利用ガイド・よくある質問${ICON.chevron}</a><a href="#/tokushoho">特定商取引法に基づく表記${ICON.chevron}</a><a href="#/privacy">プライバシーポリシー${ICON.chevron}</a><a href="#/cart">カート${ICON.chevron}</a></nav>`, '', 'drawer');
}

/* プロトタイプ用ナビ（スマートフォン枠のときは左パネル、それ以外は右下ボタン） */
function protoNavHTML() {
  const cur = location.hash || '#/';
  let n = 1;
  const a = (href, label, ex) => `<a href="${href}" class="${cur === href || (href !== '#/' && cur.split('?')[0] === href) ? 'on' : ''}"><span class="no">${ex ? '' : n++}</span>${label}${ex ? `<span class="ex">${ex}</span>` : ''}</a>`;
  const g = (title, items) => `<p class="pn-group">${title}</p>${items}`;
  return `<div class="pn-head"><span class="pn-badge">PROTOTYPE</span><h2>オンラインストア リニューアル<br>PC・スマートフォン画面案</h2><p>いただいた⑧のイメージと、これまでに決まった仕様（価格・サイズ・九星・吉日・納期）を反映した、実際に操作できる試作です。</p></div>
  <div class="pn-sec"><h3>おすすめの確認手順</h3><ol class="pn-steps">
    <li><a href="#/?s=kyusei">九星から選ぶ</a>で生年月日を入れ、本命星と適合印材を確認</li>
    <li><a href="#/?s=use">用途から選ぶ</a>→ 実印 → 素材を選び、商品ページで<b>男性・女性の推奨サイズ</b>と<b>納期・出荷予定日</b>を確認</li>
    <li><a href="#/?s=ship">吉日カレンダー</a>で日付を選び、納期ごとのご注文期限を確認</li>
    <li>名入れ → 確認画面で<b>文字だけ修正</b> → <a href="#/cart">カート</a> → テスト注文</li>
    <li>店舗側：<a href="#/admin">受注画面</a>と<a href="#/admin/cal">休業日の設定</a>（休業日を変えると出荷予定日が変わります）</li></ol></div>
  <div class="pn-sec"><h3>画面の一覧</h3><div class="pn-list">
    ${g('ショップトップ', a('#/', 'ショップトップ（⑧）'))}
    ${g('今の商品ページ（名入れ・九星・納期を追加）', PRODUCTS.filter(p => p.exist).map(p => a('#/p/' + p.id, p.title)).join(''))}
    ${g('新しく登録する商品（例）', ['set-jgm', 'set-jg', 'c-jitsuin', 'c-kaku', 'c-set-jg', 'c-set-jgm'].map(id => a('#/p/' + id, P[id].title)).join(''))}
    ${g('購入案内', a('#/guide', 'ご利用ガイド・よくある質問') + a('#/tokushoho', '特定商取引法に基づく表記') + a('#/privacy', 'プライバシーポリシー'))}
    ${g('共通の仕組み・店舗側', a('#/form/set-jgm', '名入れ（3本セットの例）', '共通') + a('#/form/c-set-jgk', '名入れ（法人3本セットの例）', '共通') + a('#/cart', 'カート（文字の確認・修正）', '共通') + a('#/checkout', 'ご注文手続き', 'Wix標準') + a('#/admin', '受注画面', '店舗') + a('#/admin/cal', '休業日の設定', '店舗') + a('#/overview', '制作概要・構成図', '資料'))}
  </div></div>
  <div class="pn-sec pn-ctrl"><h3>表示の切り替え</h3>
    <button type="button" class="pn-btn" data-act="protoFrame">${ICON.phone} スマートフォン枠で表示<span class="st ${isFrame() ? 'on' : ''}">${isFrame() ? 'ON' : 'OFF'}</span></button>
    <button type="button" class="pn-btn" data-act="protoDev">Wix実装メモを表示<span class="st ${S.prefs.dev ? 'on' : ''}">${S.prefs.dev ? 'ON' : 'OFF'}</span></button>
    <button type="button" class="pn-btn" data-act="protoReset">入力・カート・テスト注文・休業日を初期化<span class="st">リセット</span></button></div>
  <p class="pn-foot">※店舗名・写真・電話番号は仮のものです。価格・サイズはいただいた価格表のとおりで、写真は制作時に貴店の商品写真へ差し替えます。<br>※「印影イメージ」は文字の並びを確かめるための表示で、実際の字形は職人が吉相書体で字入れします。</p>`;
}
function renderProtoNav() { const el = $('#protoPanel'); if (el && isFrame()) el.innerHTML = protoNavHTML(); }
const isFrame = () => document.body.classList.contains('frame');
function applyFrame() {
  const want = S.prefs.frame == null ? false : S.prefs.frame;
  document.body.classList.toggle('frame', !!want && window.innerWidth >= 900);
}
function openIntro() {
  openSheet('このプロトタイプについて', `<p class="cf-lead">いただいた⑧のイメージと、これまでに決まった仕様を反映した<b>PC・スマートフォン画面案</b>です。実際に操作してご確認いただけます。</p>
    <ol class="flow-list" style="margin-top:12px"><li>ショップトップ：九星・用途・場面の3つの入口と、お届けの目安・吉日カレンダー</li><li>商品ページ：素材ごとの今の商品ページに、推奨サイズ・九星の適合・納期と出荷予定日を追加</li><li>名入れ → 確認 → カートで、<b>素材やケースを保ったまま文字だけ</b>を修正</li><li>テスト注文 → 店舗側の受注画面・休業日の設定</li></ol>
    <p class="hint">店舗名・写真・電話番号は仮のものです。入力内容はこのブラウザ内にだけ保存されます。</p>`, '<button type="button" class="btn btn-shu btn-block" data-act="close">はじめる</button>');
}

/* =========================================================
   サンプルデータ（受注画面・デモ用カート）
   ========================================================= */
const mkKy = (kind, basis, y, m, d) => Object.assign(kyuJudge({ y, m, d }), { kind, basis, y, m, d });
function sampleItem(kind) {
  const mk = (pid, fn) => { const p = P[pid], d = newDraft(p); fn(d); syncAuto(p, d); return { id: 'c' + Math.random().toString(36).slice(2, 9), pid, d, price: totalOf(p, d), history: [] }; };
  if (kind === 'set3') return mk('set-jgm', d => {
    Object.assign(d.user, { relation: 'child', sei: '山田', mei: '花子', seiKana: 'やまだ', meiKana: 'はなこ' });
    d.seals[0].luck = ['成功・名声', '蓄財・健康']; d.seals[0].dir = 'tate'; d.seals[0].case = 'tsurukame';
    d.seals[1].luck = ['蓄財・健康']; d.seals[1].dir = 'yoko'; d.seals[1].case = 'kingiku';
    d.seals[2].luckAuto = true;
    d.wish = '春から社会人になる娘へ。自分の名前に誇りをもって歩んでいけますように。';
    d.delivery = 'proof'; d.ky = mkKy('p', 'birth', 2003, 5, 14);
  });
  if (kind === 'coset') return mk('c-set-jg', d => {
    Object.assign(d.company, { kaku: '株式会社', pos: 'pre', name: '山田商事', kana: 'ヤマダショウジ', date: '2027-01-15' });
    d.seals[0].luck = ['希望・事業', '才能・金運']; d.seals[1].luck = ['蓄財・健康'];
    d.gaiji = '社名は右回りで、文字の間隔を均等にお願いします。';
    d.delivery = 'express'; d.ky = mkKy('c', 'found', 2027, 1, 15);
  });
  return mk('jitsuin', d => {
    d.material = 'shiro'; d.combo = 1;
    Object.assign(d.user, { relation: 'self', sei: '髙橋', mei: '花子', seiKana: 'たかはし', meiKana: 'はなこ' });
    d.seals[0].luck = ['家族・家内安全', '蓄財・健康', '愛情・厄除']; d.seals[0].dir = 'tate';
  });
}
function seedOrders() {
  const a = sampleItem('set3'), b = sampleItem('coset'), c = sampleItem('single');
  c.history = [{ at: '2026-12-02T10:12:00', label: '実印', from: '高橋花子', to: '髙橋花子' }];
  const mk = (no, at, buyer, ship, pay, items) => Object.assign({ no, at, buyer, ship, pay, items, status: '新規' }, totals(items));
  return [
    mk(10023, '2026-12-04T09:41:00', { name: '山田 太郎', kana: 'やまだ たろう', email: 'taro@example.com', tel: '090-0000-0000', zip: '100-0001', addr: '東京都千代田区〇〇1-2-3' }, { same: false, name: '山田 花子', zip: '530-0001', addr: '大阪府大阪市北区〇〇4-5-6', tel: '080-0000-0000' }, 'card', [a]),
    mk(10022, '2026-12-03T15:20:00', { name: '山田 一郎（株式会社山田商事）', kana: 'やまだ いちろう', email: 'info@example.co.jp', tel: '03-0000-0000', zip: '150-0001', addr: '東京都渋谷区〇〇7-8-9' }, { same: true }, 'bank', [b]),
    mk(10021, '2026-12-02T10:15:00', { name: '髙橋 花子', kana: 'たかはし はなこ', email: 'hanako@example.com', tel: '090-1111-1111', zip: '460-0001', addr: '愛知県名古屋市中区〇〇2-3-4' }, { same: true }, 'card', [c])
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
/* 九星の欄だけを描き直す（開いている折りたたみを閉じないように） */
function kyRefresh(t) { const box = t.closest('.ky'); if (!box) return; const m = box.className.match(/ky-(top|prod|form)/); box.outerHTML = kyWidget(m ? m[1] : 'top'); }
const refreshCal = () => { const box = $('#kichi'); if (box) box.outerHTML = kichiBox(); };
const curPid = () => { const r = route(); return (r.parts[0] === 'p' || r.parts[0] === 'form') && P[r.parts[1]] ? r.parts[1] : null; };
function calEdit() { if (!S.cal) S.cal = clone(CAL_DEFAULT); return S.cal; }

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
    else { s.luckAuto = false; const k = s.luck.indexOf(v); if (k >= 0) s.luck.splice(k, 1); else if (s.luck.length >= 3) { toast('運気は最大3つまで選べます'); return; } else s.luck.push(v); }
    after(c);
  },
  luckCopy(t) { const c = ctx(t); if (!c) return; const s = c.d.seals[+t.dataset.i], s0 = c.d.seals[0]; s.luck = s0.luck.slice(); s.luckAuto = s0.luckAuto; after(c); },
  caseSet(t) { const c = ctx(t); if (!c) return; c.d.seals[+t.dataset.i].case = t.dataset.v; after(c); },
  itai(t) {
    const c = ctx(t); if (!c) return; const path = t.dataset.path;
    setPath(c.d, path, (getPath(c.d, path) || '').split(t.dataset.from).join(t.dataset.to)); markCustom(c.d, path); after(c);
    toast(`「${t.dataset.from}」を「${t.dataset.to}」に変更しました`);
  },
  autoBack(t) { const c = ctx(t); if (!c) return; const s = c.d.seals[+t.dataset.i]; s.outerCustom = false; s.faceCustom = false; after(c); },
  /* 素材を選ぶ＝その素材の商品ページ（今のWix Storesでは素材ごとに別の商品）に切り替える */
  pickMat(t) {
    const p = P[t.dataset.p], d = getDraft(p); d.material = t.dataset.v; saveSoon();
    const r = route();
    if (r.parts[0] === 'p') { r.q.m = t.dataset.v; history.replaceState(null, '', `#/p/${p.id}?${new URLSearchParams(r.q)}`); }
    render(true);
  },
  pickCombo(t) { const p = P[t.dataset.p], d = getDraft(p); d.combo = +t.dataset.v; if (t.dataset.m) d.material = t.dataset.m; saveSoon(); render(true); },
  pickDeliv(t) { const p = P[t.dataset.p], d = getDraft(p); d.delivery = t.dataset.v; saveSoon(); render(true); },
  matCompare() { openSheet('4つの素材の比較', matCompare() + `<div style="display:grid;gap:10px;margin-top:14px">${MAT_ORDER.map(k => `<p class="mat-desc" style="margin:0"><b>${MAT[k].name}</b>｜${MAT[k].desc}</p>`).join('')}</div>`, ''); },
  /* 九星 */
  kyKind(t) { S.kyIn.kind = t.dataset.v; S.kyIn.basis = t.dataset.v === 'p' ? 'birth' : (S.kyIn.basis === 'birth' ? 'found' : S.kyIn.basis); saveSoon(); kyRefresh(t); },
  kyBasis(t) { S.kyIn.basis = t.dataset.v; saveSoon(); kyRefresh(t); },
  kyGo(t) {
    const I = S.kyIn, K = kyuJudge(I);
    if (!K) { toast('日付をご確認ください（その月にない日付です）'); return; }
    S.ky = Object.assign(K, { kind: I.kind, basis: I.kind === 'p' ? 'birth' : I.basis, y: I.y, m: I.m, d: I.d });
    Object.values(S.drafts).forEach(d => { d.ky = clone(S.ky); });
    save(); render(true);
    if (t.dataset.where === 'top') setTimeout(() => { const el = $('#kyRes'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60);
    toast(`本命星は${S.ky.name}です。適合印材に「適合」の印を付けました`);
  },
  /* ショップトップ */
  useOpen(t) { TOP.use = t.dataset.v || null; render(true); if (TOP.use) setTimeout(() => { const el = $('#usePanel'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60); },
  hojinTab(t) { TOP.hojinTab = t.dataset.v; render(true); },
  who(t) { TOP.who = t.dataset.v; render(true); },
  sceneOpen(t) {
    const s = SCENES.find(x => x.key === t.dataset.scene), pid = t.dataset.pid, p = P[pid]; if (!s || !p) return;
    openSheet(`${s.title.replace(/<br>/g, '')}｜${esc(p.title)}`, `<p class="cf-lead">素材を選ぶと、その素材の商品ページへ進みます。${s.note ? `名入れ欄には「${esc(s.note)}」を入れておきます。` : ''}</p>${matGrid(pid, s.key)}`, '', 'sheet-wide');
  },
  calSel(t) { TOP.calSel = t.dataset.v; refreshCal(); },
  calMove(t) {
    const mk = TOP.calMonth || (TOP.calSel || defaultKichiSel()).slice(0, 7), [Y, M] = mk.split('-').map(Number);
    TOP.calMonth = isoD(new Date(Y, M - 1 + +t.dataset.d, 1)).slice(0, 7); refreshCal();
  },
  /* 休業日の設定（店舗側） */
  calToggle(t) {
    const c = calEdit(), k = t.dataset.v, dt = parseD(k);
    const oi = c.open.indexOf(k), ci = c.closed.findIndex(x => x[0] === k);
    if (oi >= 0) c.open.splice(oi, 1);
    else if (ci >= 0) c.closed.splice(ci, 1);
    else if (c.closedDow.includes(dt.getDay())) c.open.push(k);
    else c.closed.push([k, ADMCAL.label]);
    c.closed.sort((a, b) => (a[0] < b[0] ? -1 : 1)); c.open.sort();
    save(); render(true);
  },
  calDow(t) { const c = calEdit(), v = +t.dataset.v, i = c.closedDow.indexOf(v); if (i >= 0) c.closedDow.splice(i, 1); else c.closedDow.push(v); save(); render(true); },
  admCalMove(t) { const mk = ADMCAL.month || isoD(today0()).slice(0, 7), [Y, M] = mk.split('-').map(Number); ADMCAL.month = isoD(new Date(Y, M - 1 + +t.dataset.d, 1)).slice(0, 7); render(true); },
  calReset() { S.cal = null; save(); render(true); toast('休業日を初期値（例）に戻しました'); },
  demoFill() {
    const c = formCtx(); if (!c) return; const { p, d } = c;
    if (p.cat === 'p') {
      Object.assign(d.user, p.isSet ? { sei: '山田', mei: '花子', seiKana: 'やまだ', meiKana: 'はなこ' } : { sei: '高橋', mei: '花子', seiKana: 'たかはし', meiKana: 'はなこ' });
      if (!d.scene) d.user.relation = 'child';
      d.seals.forEach((s, i) => { if (!d.scene || p.isSet) s.mode = SEAL[s.sk].rec; });
      if (!d.wish) d.wish = '社会に出る娘が、自分の名前に自信をもって歩んでいけますように。';
    } else {
      Object.assign(d.company, { kaku: '株式会社', pos: 'pre', name: '山田商事', kana: 'ヤマダショウジ' });
      d.seals.forEach(s => { s.outerCustom = false; s.faceCustom = false; });
      if (!d.gaiji) d.gaiji = '社名は右回りで、文字の間隔を均等にお願いします。';
    }
    d.seals.forEach((s, i) => { if (s.sk !== 'gomu' && !s.luck.length && !s.luckAuto) { if (i === 2) s.luckAuto = true; else s.luck = p.cat === 'c' ? (i === 0 ? ['希望・事業', '才能・金運'] : ['蓄財・健康']) : (i === 0 ? ['成功・名声', '蓄財・健康'] : ['蓄財・健康']); } });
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
    const order = Object.assign({ no, at: new Date().toISOString(), buyer: { name: fd.name, kana: fd.kana, email: fd.email, tel: fd.tel, zip: fd.zip, addr: fd.addr }, ship: fd.shipTo === 'other' ? { same: false, name: fd.sname, tel: fd.stel, zip: fd.szip, addr: fd.saddr } : { same: true }, pay: fd.pay, items: clone(S.cart), status: '新規', test: true }, totals(S.cart));
    S.orders.unshift(order); S.cart = []; save(); location.hash = '#/complete/' + no;
  },
  adminPrint(t) { const o = S.orders.find(x => String(x.no) === t.dataset.no); if (o) printSheet(o); },
  tab(t) { const root = t.closest('[data-tabs]'); $$('.tabs button', root).forEach(b => b.classList.toggle('on', b === t)); $$('.tabpane', root).forEach(x => { x.hidden = x.dataset.pane !== t.dataset.tab; }); },
  protoOpen() { openSheet('プロトタイプ案内', protoNavHTML(), ''); },
  protoFrame() { S.prefs.frame = !isFrame(); save(); applyFrame(); if (!isFrame() && S.prefs.frame) toast('画面幅が狭いため、スマートフォン枠は表示できません'); closeLayer(); render(true); },
  protoDev() { S.prefs.dev = !S.prefs.dev; save(); document.body.classList.toggle('dev', S.prefs.dev); renderProtoNav(); if ($('#layer .ovl')) $('#layer .sheet-b').innerHTML = protoNavHTML(); },
  protoReset() { if (!window.confirm('入力内容・カート・テスト注文・九星・休業日の設定を初期化します。よろしいですか？')) return; S.cart = []; S.drafts = {}; S.orders = seedOrders(); S.seq = 10024; S.ky = null; S.cal = null; Object.assign(TOP, { use: null, hojinTab: 'single', who: 'all', calMonth: null, calSel: null }); save(); closeLayer(); location.hash = '#/'; render(); toast('初期化しました'); }
};

/* =========================================================
   入力・クリックの受け付け
   ========================================================= */
document.addEventListener('click', e => {
  if (e.target.classList && (e.target.classList.contains('ovl') || e.target.classList.contains('vw-slide'))) { closeLayer(); return; }
  const sa = e.target.closest('a[href^="#/?s="]');
  if (sa && location.hash === sa.getAttribute('href')) { e.preventDefault(); ACT.scroll({ dataset: { to: sa.getAttribute('href').split('s=')[1] } }); return; }
  const t = e.target.closest('[data-act]'); if (!t) return;
  const fn = ACT[t.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(t, e);
});
function onInput(e) {
  const el = e.target;
  if (el.name === 'shipTo') { $('#shipOther').hidden = el.value !== 'other'; return; }
  if (el.name === 'pay') return;
  if (el.name === 'calLabel') { ADMCAL.label = el.value; return; }
  if (el.dataset.ky) { S.kyIn[el.dataset.ky] = +el.value; saveSoon(); return; }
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
    else if (a === 'admin' && b === 'cal') { html = vAdminCal(); title = '休業日の設定（店舗側）'; }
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
  const n = S.cart.length; ['#cartBadge', '#cartBadge2'].forEach(id => { const bd = $(id); if (bd) { bd.textContent = n; bd.hidden = !n; } });
  const fc = formCtx(); if (fc) live(fc);
  renderProtoNav();
  const gt = galTrack(); if (gt) galSync(gt);
  sc.scrollTop = top;
  if (r.q.s && !keep) setTimeout(() => ACT.scroll({ dataset: { to: r.q.s } }), 80);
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
$('#shTel').textContent = 'TEL ' + SHOP.tel; $('#icoCart').innerHTML = ICON.cart; $('#icoMenu').innerHTML = ICON.menu;
$$('.js-shopname').forEach(el => { el.textContent = SHOP.name; });
render();
if (!S.prefs.intro) { S.prefs.intro = true; save(); setTimeout(openIntro, 300); }
