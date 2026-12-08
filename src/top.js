'use strict';
/* =========================================================
   画面：ショップトップ（/newstores の改修案。いただいた⑧のイメージを形にしたもの）
   九星・用途・場面の3つの入口 → 素材ごとの商品（今のWix Storesの商品ページ）へ
   ========================================================= */
const TOP = { use: null, hojinTab: 'single', who: 'all', calMonth: null, calSel: null };
const USES = [
  { key: 'jitsuin', name: '実印', sub: '住まいの購入や大切な契約に', pid: 'jitsuin', img: 'IMG-P-JITSUIN',
    text: '不動産の購入や相続の手続きに。成人や独立を迎えるお子さまへの贈り物にも。' },
  { key: 'ginkou', name: '銀行印', sub: 'お子さまの初めての口座に', pid: 'ginkou', img: 'IMG-P-GINKOU',
    text: '出生祝いに、お名前で作る銀行印を。ご結婚を機に、新しい姓で作りたい方にも。' },
  { key: 'mitome', name: '認印', sub: '就職のお祝い・日々のお仕事に', pid: 'mitome', img: 'IMG-P-MITOME',
    text: '職場の書類や、ご家庭での確認に。社会人になる方への贈り物にも。' },
  { key: 'hojin', name: '法人印鑑', sub: '会社設立・法人化のご準備に', img: 'IMG-C-SET-JGK',
    text: '代表者印・銀行印・角印の3本セットのほか、単品と2本〜5本のセットもご用意しています。' }
];
const KT = Object.fromEntries(KICHI_TYPES.map(k => [k.key, k]));
const KABBR = { t: '大', m: '万', s: '天', r: '寅' };
const range1 = n => Array.from({ length: n }, (_, i) => [i + 1, String(i + 1)]);

/* ---------- 商品名・価格（今の商品名の付け方：【実印】黒水牛（芯持ち）など） ---------- */
function productName(p, m) { return p.isSet ? `${p.title}：${MAT[m].name}` : `【${p.title}】${MAT[m].name}`; }
function priceRange(p, m) { const v = p.combos.map((c, i) => basePrice(p, m, i)); return [Math.min(...v), Math.max(...v)]; }
function sizeRange(p) {
  if (p.isSet) return `${p.combos.length}通りのサイズ（${p.tags.join('・')}）`;
  const s = SEAL[p.seals[0]];
  return `${mm(s.sizes[0])}〜${mm(s.sizes[s.sizes.length - 1])}${s.shape === 'square' ? '角' : ''}（${s.sizes.length}サイズ）`;
}
function sizeLabel(sk, size) { if (sk === 'gomu') return 'ゴム印付き'; const S0 = SEAL[sk]; return `${S0.short.replace('法人', '')}${mm(size)}${S0.shape === 'square' ? '角' : ''}`; }
const setContents = (p, ci) => p.seals.map((sk, i) => sizeLabel(sk, p.combos[ci][i])).join('・');
const draftNote = () => '<p class="t-draft-note">ゴム印を含む商品は、ゴム印の仕様（種類・書体・行数）のご確認後に公開します。現在は下書き（非公開）です。</p>';

/* 素材ごとの商品（＝今のWix Storesの商品ページ）を4枚のカードで */
function matGrid(pid, scene) {
  const p = P[pid];
  if (p.draft) return draftNote();
  return `<div class="t-mgrid">${MAT_ORDER.map(m => {
    const [lo, hi] = priceRange(p, m), fit = kyFit(m);
    return `<a class="t-mcard${fit ? ' fit' : ''}" href="#/p/${pid}?m=${m}${scene ? '&scene=' + scene : ''}">${ph(MAT[m].img + '-T', art.material(m), 't-mcard-ph', { small: true, alt: '' })}${fit ? '<span class="t-fit">適合</span>' : ''}
      <span class="t-mcard-b"><span class="t-mcard-n">${esc(productName(p, m))}</span><span class="t-mcard-p">${yen(lo).slice(1)}<small>円〜${yen(hi).slice(1)}円</small></span><span class="t-mcard-s">${sizeRange(p)}</span><span class="t-mcard-go">商品ページへ</span></span></a>`;
  }).join('')}</div>`;
}
/* 用途ごとに1行（セット・法人の一覧用） */
function typeRow(pid, scene) {
  const p = P[pid];
  const info = p.isSet ? `${setContents(p, p.def)}（${p.tags[p.def]}${p.cat === 'c' ? '・当店おすすめ' : ''}）ほか${p.combos.length}通り` : sizeRange(p);
  const chips = MAT_ORDER.map(m => {
    const [lo] = priceRange(p, m), fit = kyFit(m);
    const inner = `<span class="sw sw-${m}"></span><span class="t-mchip-n">${MAT[m].short}</span><b>${yen(lo).slice(1)}円〜</b>${fit && !p.draft ? '<i>適合</i>' : ''}`;
    return p.draft ? `<span class="t-mchip dis">${inner}</span>` : `<a class="t-mchip${fit ? ' fit' : ''}" href="#/p/${pid}?m=${m}${scene ? '&scene=' + scene : ''}">${inner}</a>`;
  }).join('');
  return `<div class="t-trow${p.draft ? ' draft' : ''}">${thumb(p.img, art.product(p), 't-trow-ph')}<div class="t-trow-i"><b>${esc(p.title)}</b><small>${info}</small>${p.isSet && !p.draft ? `<span class="t-save">単品でそろえるより 最大${yen(maxSave(p)).slice(1)}円お得</span>` : ''}${p.draft ? '<span class="t-draft">準備中｜ゴム印の仕様確認後に公開</span>' : ''}</div><div class="t-trow-m">${chips}</div></div>`;
}
const maxSave = p => Math.max(...MAT_ORDER.flatMap(m => p.combos.map((c, i) => singlesSum(p, m, i) - basePrice(p, m, i))));

/* ---------- 九星の判定欄（ショップトップ・商品ページ・名入れで共通） ---------- */
function kyWidget(where) {
  const I = S.kyIn, K = kyNow(), isC = I.kind === 'c', found = isC && I.basis === 'found';
  const yMin = found ? 1950 : 1925, yMax = found ? 2028 : today0().getFullYear();
  const ys = []; for (let y = yMax; y >= yMin; y--) ys.push([y, `${y}（${wareki(y)}）`]);
  const sel = (k, opts, cur, lab) => `<select data-ky="${k}" aria-label="${lab}">${opts.map(o => `<option value="${o[0]}" ${+o[0] === +cur ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
  return `<div class="ky ky-${where}">
    <div class="ky-tabs" role="tablist">${[['p', '個人の印鑑'], ['c', '会社の印鑑']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${I.kind === k}" class="${I.kind === k ? 'on' : ''}" data-act="kyKind" data-v="${k}">${l}</button>`).join('')}</div>
    ${isC ? `<div class="ky-basis">${[['found', '設立日（予定日）'], ['rep', '代表者さまの生年月日']].map(([k, l]) => `<button type="button" class="${I.basis === k ? 'on' : ''}" data-act="kyBasis" data-v="${k}">${l}</button>`).join('')}</div>` : ''}
    <div class="ky-date">${sel('y', ys, I.y, '年')}<span>年</span>${sel('m', range1(12), I.m, '月')}<span>月</span>${sel('d', range1(31), I.d, '日')}<span>日</span></div>
    <p class="ky-note">その年の立春より前に${found ? '設立の場合' : 'お生まれの方'}は、前年の星で自動判定します。</p>
    <button type="button" class="t-btn t-btn-block" data-act="kyGo" data-where="${where}">本命星と印材を見る</button>
    ${K ? kyResult(K, where) : ''}
    <details class="ky-tbl"><summary>適合印材の表（本命星をご存じの方）</summary>${kyTable(K)}</details>
  </div>`;
}
function kyResult(K, where) {
  const why = K.before ? `立春（${K.y}年2月${K.risshun}日）より前のため、${K.baseYear}年の星で判定しました。`
    : K.onRisshun ? '立春当日のため、その年の星で判定しました。お生まれの時刻によっては前年の星となる場合があります。'
      : `${K.y}年の立春は2月${K.risshun}日です。`;
  return `<div class="ky-res" id="kyRes"><div class="ky-res-h"><small>本命星</small><b>${K.name}</b></div>
    <div class="ky-res-fit"><small>適合印材</small><span>${MAT_ORDER.filter(m => K.fit.includes(m)).map(m => `<i class="ky-mat"><span class="sw sw-${m}"></span>${MAT[m].short}</i>`).join('')}</span></div>
    <p class="ky-res-why">${kyBasisLabel(K.basis)} ${K.y}年${K.m}月${K.d}日。${why}</p>
    ${where === 'top' ? '<button type="button" class="ky-next" data-act="scroll" data-to="use">この結果で用途を選ぶ ↓</button>' : ''}</div>`;
}
function kyTable(K) {
  return `<table class="ky-t"><thead><tr><th>本命星</th>${MAT_ORDER.map(m => `<th>${MAT[m].short}</th>`).join('')}</tr></thead><tbody>${KYUSEI.slice(1).map((n, i) => `<tr class="${K && K.star === i + 1 ? 'on' : ''}"><th>${n}</th>${MAT_ORDER.map(m => `<td>${KYU_FIT[i + 1].includes(m) ? '○' : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="ky-t-n">その年の立春より前にお生まれの方は、前年の星の欄をご覧ください。</p>`;
}

/* ---------- お届けの目安・吉日カレンダー ---------- */
function shipBox() {
  const t = today0();
  return `<div class="t-ship"><p class="t-en">SHIPPING</p><h3>お届けの目安</h3>
    <table class="t-shiptbl"><tbody>${DELIVERY.map(dl => {
      const sd = shipDate(t, dl.days);
      return `<tr><th>${dl.name}<small>${dl.fee ? '追加' + yen(dl.fee).slice(1) + '円' : '追加料金なし'}</small></th><td><span class="t-big">${dl.key === 'express' ? '最短' : ''}<b>${dl.days}</b>営業日</span>${dl.key === 'proof' ? 'が目安' : dl.key === 'express' ? '後に出荷' : 'で出荷'}<small>本日ご注文の場合 → ${fmtMD(sd)} 出荷予定</small></td></tr>`;
    }).join('')}<tr><th>お届け</th><td>出荷後1〜3日で到着予定<small>ヤマト宅急便・全国一律</small></td></tr></tbody></table>
    <p class="t-ship-note">ご注文日の翌営業日を1日目として数えます。定休日（水・日）と、年末年始・夏季などの休業日は含みません。特急便と印影確認は併用できません。</p>
    <details class="t-cal-about"><summary>印影確認をご希望の場合</summary><p>${PROOF_NOTE}</p></details></div>`;
}
function defaultKichiSel() {
  const t = today0();
  for (let i = 28; i < 120; i++) { const d = addD(t, i), k = KICHI[isoD(d)]; if (k && (k.includes('t') || k.includes('s')) && isoD(d) <= KICHI_RANGE[1]) return isoD(d); }
  return isoD(addD(t, 30));
}
function kichiBox() {
  const t = today0(), tIso = isoD(t);
  const sel = TOP.calSel || defaultKichiSel();
  const mk = TOP.calMonth || sel.slice(0, 7);
  const [Y, M] = mk.split('-').map(Number);
  const lead = new Date(Y, M - 1, 1).getDay();
  let cells = '<span class="b"></span>'.repeat(lead);
  for (let d = 1; d <= daysIn(Y, M); d++) {
    const dt = new Date(Y, M - 1, d), k = isoD(dt), ks = KICHI[k] || [], inf = dayInfo(dt), past = k < tIso;
    cells += `<button type="button" class="d${inf.biz ? '' : ' cl'}${past ? ' past' : ''}${k === tIso ? ' today' : ''}${k === sel ? ' on' : ''}" ${past ? 'disabled' : `data-act="calSel" data-v="${k}"`} aria-label="${M}月${d}日${ks.map(x => KT[x].name).join('・')}${inf.biz ? '' : '（' + inf.label + '）'}"><span class="n">${d}</span><span class="k">${ks.map(x => `<i style="background:${KT[x].color}">${KABBR[x]}</i>`).join('')}</span>${inf.biz ? '' : '<span class="c">休</span>'}</button>`;
  }
  const canPrev = `${Y}-${pad2(M)}` > tIso.slice(0, 7) && `${Y}-${pad2(M)}` > KICHI_RANGE[0].slice(0, 7);
  const canNext = `${Y}-${pad2(M)}` < KICHI_RANGE[1].slice(0, 7);
  return `<div class="t-cal" id="kichi"><p class="t-en">CALENDAR</p><h3>吉日カレンダー</h3>
    <p class="t-cal-lead">印鑑を贈る日・使い始める日の目安に。日付を選ぶと、その日にお届けするためのご注文期限がわかります。</p>
    <div class="t-cal-nav"><button type="button" data-act="calMove" data-d="-1" ${canPrev ? '' : 'disabled'} aria-label="前の月">‹</button><b>${Y}年${M}月</b><button type="button" data-act="calMove" data-d="1" ${canNext ? '' : 'disabled'} aria-label="次の月">›</button></div>
    <div class="t-cal-grid">${[...WD].map((w, i) => `<span class="w${i === 0 ? ' su' : i === 6 ? ' sa' : ''}">${w}</span>`).join('')}${cells}</div>
    <div class="t-cal-legend">${KICHI_TYPES.map(k => `<span><i style="background:${k.color}">${KABBR[k.key]}</i>${k.name}</span>`).join('')}<span><i class="cl">休</i>休業日</span></div>
    ${calSelPanel(sel)}
    <details class="t-cal-about"><summary>4つの吉日について</summary>${KICHI_TYPES.map(k => `<p><b style="color:${k.color}">${k.name}（${k.kana}）｜${k.scene}</b><br>${k.text}</p>`).join('')}</details></div>`;
}
function calSelPanel(iso) {
  const dt = parseD(iso), ks = (KICHI[iso] || []).map(k => KT[k]), t = today0();
  const rows = DELIVERY.map(dl => {
    const dd = orderDeadline(dt, dl.days), ok = dd && dd >= t;
    return `<tr class="${ok ? '' : 'ng'}"><th>${dl.name}${dl.fee ? `<small>追加${yen(dl.fee).slice(1)}円</small>` : ''}</th><td>${ok ? `<b>${fmtMD(dd)}</b>までにご注文` : 'この日のお届けには間に合いません'}</td></tr>`;
  }).join('');
  return `<div class="t-cal-sel"><p class="t-cal-day"><b>${fmtYMD(dt)}</b>${ks.map(k => `<i style="background:${k.color}">${k.name}</i>`).join('')}</p>
    <p class="t-cal-q">この日にお届けするための、ご注文期限</p><table>${rows}</table><p class="t-cal-n">お届けは余裕をみて、出荷後3日で計算しています。</p></div>`;
}

/* ---------- 八方位運の図 ---------- */
function hoppoSVG() {
  const cx = 170, cy = 170, R = 128;
  let g = `<circle cx="${cx}" cy="${cy}" r="150" fill="#fff" stroke="#e3ddd2"/><polygon points="${Array.from({ length: 8 }, (_, i) => { const a = (Math.PI / 4) * i - Math.PI / 2 + Math.PI / 8; return `${(cx + 98 * Math.cos(a)).toFixed(1)},${(cy + 98 * Math.sin(a)).toFixed(1)}`; }).join(' ')}" fill="none" stroke="#cdbf9f" stroke-width="1.2"/>`;
  for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i - Math.PI / 2 + Math.PI / 8; g += `<line x1="${cx}" y1="${cy}" x2="${(cx + 98 * Math.cos(a)).toFixed(1)}" y2="${(cy + 98 * Math.sin(a)).toFixed(1)}" stroke="#e6dccb" stroke-width="1"/>`; }
  LUCK8.forEach((l, i) => { const a = (Math.PI / 4) * i - Math.PI / 2; const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a); const [a1, a2] = l.split('・'); g += `<text x="${x.toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="600" fill="#2a2420">${a1}</text><text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="600" fill="#2a2420">${a2 || ''}</text>`; });
  g += `<circle cx="${cx}" cy="${cy}" r="44" fill="#fff" stroke="#a3161f" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="37" fill="none" stroke="#a3161f" stroke-width="1.4"/><text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="30" font-weight="700" fill="#a3161f">印</text>`;
  return `<svg viewBox="0 0 340 340" class="t-hoppo" role="img" aria-label="八方位運の図" style="font-family:var(--serif)">${g}</svg>`;
}

/* ---------- 画面本体 ---------- */
function vTop() {
  const K = kyNow();
  const useCard = u => {
    const open = TOP.use === u.key;
    const price = u.key === 'hojin' ? `<span class="t-ucard-p"><small>法人3本セット</small>${yen(minPrice(P['c-set-jgk'])).slice(1)}<small>円〜</small></span>` : `<span class="t-ucard-p">${yen(minPrice(P[u.pid])).slice(1)}<small>円〜</small></span>`;
    return `<article class="t-ucard${open ? ' open' : ''}">${ph(u.img, art.product(u.pid ? P[u.pid] : P['c-set-jgk']), 't-ucard-ph', { sizes: SZ.card })}<div class="t-ucard-b"><h3>${u.name}</h3><p class="t-ucard-sub">${u.sub}</p><p class="t-ucard-t">${u.text}</p>${price}
      <button type="button" class="t-btn" data-act="useOpen" data-v="${open ? '' : u.key}" aria-expanded="${open}">${open ? '閉じる' : u.name + 'を見る'}</button></div></article>`;
  };
  const panel = key => {
    if (key === 'pset') return `<div class="t-panel" id="usePanel"><div class="t-panel-h"><div><h3>個人のセット（2本・3本）</h3><p>同じ素材でそろい、単品でそろえるよりお得です。素材を押すと、今の商品ページ（素材ごと）へ進みます。</p></div><button type="button" class="t-x" data-act="useOpen" data-v="">閉じる</button></div>${PERSONAL_SET.map(id => typeRow(id)).join('')}</div>`;
    if (key === 'hojin') {
      const tab = TOP.hojinTab;
      return `<div class="t-panel" id="usePanel"><div class="t-panel-h"><div><h3>法人印鑑｜単品・セット</h3><p>素材を押すと、商品ページ（素材ごと）へ進みます。法人実印は中文（代表取締役印など）を選べます。</p></div><button type="button" class="t-x" data-act="useOpen" data-v="">閉じる</button></div>
        <div class="t-ptabs">${[['single', '単品（4種類）'], ['set', 'セット（2本〜5本・9種類）'], ['gomu', 'ゴム印']].map(([k, l]) => `<button type="button" class="${tab === k ? 'on' : ''}" data-act="hojinTab" data-v="${k}">${l}</button>`).join('')}</div>
        ${tab === 'single' ? COMPANY_SINGLE.map(id => typeRow(id)).join('') : tab === 'set' ? COMPANY_SET.map(id => typeRow(id)).join('') + draftNote()
          : `${GOMU_ITEMS.map(g => `<div class="t-trow draft"><div class="t-trow-i"><b>${g.title}</b><small>${g.note}</small><span class="t-draft">準備中｜予定価格 ${yen(GOMU_PRICE).slice(1)}円（税込）・仕様確認中</span></div></div>`).join('')}${draftNote()}`}</div>`;
    }
    const u = USES.find(x => x.key === key);
    return `<div class="t-panel" id="usePanel"><div class="t-panel-h"><div><h3>${u.name}｜素材を選ぶ</h3><p>今の商品ページ（素材ごと）へ進みます。サイズは商品ページで、男性・女性の推奨サイズを見ながら選べます。${K ? `<b class="t-panel-ky">${K.name}の適合印材に「適合」の印を付けています。</b>` : ''}</p></div><button type="button" class="t-x" data-act="useOpen" data-v="">閉じる</button></div>${matGrid(u.pid)}
      <p class="t-panel-f">実印・銀行印・認印をそろえるなら <button type="button" class="link-btn" data-act="useOpen" data-v="pset">個人のセット（2本・3本）</button></p></div>`;
  };
  const sceneCard = s => {
    const multi = s.recs.length > 1;
    const btn = ([pid, l]) => `<button type="button" data-act="sceneOpen" data-scene="${s.key}" data-pid="${pid}">${l}</button>`;
    return `<article class="t-scene">${ph(s.img, art.scene(s.key === 'company' || s.key === 'account' || s.key === 'kakuin' ? 'company' : s.key === 'birth' ? 'birth' : s.key === 'wedding' ? 'wedding' : 'grad'), 't-scene-ph', { sizes: SZ.card })}
      <div class="t-scene-b"><p class="t-scene-cat">${s.cat}</p><h3>${s.title}</h3><p class="t-scene-rec"><small>おすすめ</small>${s.rec}</p>
      <div class="t-scene-f"><span class="t-tags">${s.who.map(w => `<i>${WHO_LABEL[w]}</i>`).join('')}</span>${multi ? '' : `<button type="button" class="t-see" data-act="sceneOpen" data-scene="${s.key}" data-pid="${s.recs[0][0]}">見る</button>`}</div>
      ${multi ? `<div class="t-scene-btns">${s.recs.map(btn).join('')}</div>` : ''}</div></article>`;
  };
  const scenes = SCENES.filter(s => TOP.who === 'all' || s.who.includes(TOP.who));
  return `<div class="t-page">
<section class="t-hero" id="kyusei">${ph('IMG-HERO-W', art.hero(), 't-hero-bg', { eager: true, sizes: SZ.screen, big: true })}
  <div class="t-hero-in">
    <div class="t-hero-copy"><p class="t-eyebrow">ONLINE LIMITED</p><h1>人生の節目に寄り添う、<br>お守りとしての印鑑</h1>
      <p class="t-lead">神社でご祈祷した印材に、<br>一級印章彫刻技能士が一本ずつ彫刻します。<br>オンライン限定・数量限定で承ります。</p>
      <ul class="t-hero-tags"><li>神社でご祈祷</li><li>八方位の印影設計</li><li>鑑定書・10年保証</li></ul></div>
    <div class="t-kycard"><p class="t-en">FIND YOUR SEAL</p><h2>九星から印材を選ぶ</h2><p class="t-kydesc">生年月日を入れると本命星を判定し、相性の良い印材をご案内します。</p>${kyWidget('top')}</div>
  </div>
</section>
<nav class="t-entry" aria-label="3つの入口">
  <button type="button" data-act="scroll" data-to="kyusei"><b>九星から選ぶ</b><small>生年月日・会社の設立日から、相性の良い印材を</small></button>
  <button type="button" data-act="scroll" data-to="use"><b>用途から選ぶ</b><small>実印・銀行印・認印・法人印鑑の4種類から</small></button>
  <button type="button" data-act="scroll" data-to="scene"><b>場面・贈る相手から選ぶ</b><small>出産から会社設立まで、12の場面から</small></button>
</nav>

<section class="t-sec" id="use"><div class="t-wrap">
  <div class="t-head"><p class="t-en">SELECT BY USE</p><h2>用途から選ぶ</h2><p>印材4種（薩摩本つげ・黒水牛・縞水牛・白水牛）からお選びいただけます</p></div>
  ${K ? `<div class="t-kyline"><span>九星</span><b>${K.name}</b>の適合印材：${MAT_ORDER.filter(m => K.fit.includes(m)).map(m => MAT[m].short).join('・')}<button type="button" class="link-btn" data-act="scroll" data-to="kyusei">変更</button></div>` : ''}
  <div class="t-uses">${USES.map(useCard).join('')}</div>
  ${TOP.use && TOP.use !== 'pset' ? panel(TOP.use) : ''}
  <button type="button" class="t-setband${TOP.use === 'pset' ? ' open' : ''}" data-act="useOpen" data-v="${TOP.use === 'pset' ? '' : 'pset'}"><span class="t-setband-t"><b>個人のセット（2本・3本）</b><small>実印・銀行印・認印を同じ素材でそろえる／単品でそろえるよりお得</small></span><span class="t-setband-p">${yen(Math.min(...PERSONAL_SET.map(id => minPrice(P[id])))).slice(1)}円〜</span><span class="t-setband-go">${TOP.use === 'pset' ? '閉じる' : 'セットを見る'}</span></button>
  ${TOP.use === 'pset' ? panel('pset') : ''}
  ${dev('各カードの「〜を見る」は同じページ内で素材ごとの商品（今のWix Storesの商品ページ）を開きます。価格・サイズはWix Storesの商品データから表示し、九星の結果があれば適合する素材に印を付けます。')}
</div></section>

<section class="t-sec t-peach" id="scene"><div class="t-wrap">
  <div class="t-head"><p class="t-en">SELECT BY SCENE</p><h2>場面・贈る相手から選ぶ</h2><p>人生の節目ごとに、おすすめの印鑑とサイズの目安をご案内します</p></div>
  <div class="t-who"><span>どなたの印鑑ですか</span>${WHO.map(([k, l]) => `<button type="button" class="${TOP.who === k ? 'on' : ''}" data-act="who" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="t-scenes">${scenes.map(sceneCard).join('')}</div>
  <div class="t-kyband"><div><p class="t-en">FIND YOUR SEAL</p><h3>贈る相手の九星から選ぶ</h3><p>生年月日がわかれば、相手の星に合う印材をご案内します。</p></div><button type="button" class="t-btn" data-act="scroll" data-to="kyusei">九星から選ぶ</button></div>
  ${dev('12場面（名称・対象・おすすめ・写真・名入れの初期値）はWixのCMSで管理し、店舗さまで追加・変更できます。追加5場面（入籍・還暦退職・新調・法人口座・角印）の写真は仮のものです。')}
</div></section>

<section class="t-sec" id="kodawari"><div class="t-wrap">
  <div class="t-head"><p class="t-en">WHY US</p><h2>選ばれる理由</h2></div>
  <div class="t-why">${[['IMG-MAT-SHIRO', '神社でご祈祷した印材', '人生の節目に寄り添う、お守りとしての印鑑をお届けします。'], ['IMG-HERO', '姓名画数と八方位から制作する開運印', '姓名判断・画数・八方位をもとに、願いを込めた印影をお作りします。'], ['IMG-CRAFTSMAN', '受け継がれる一級技能士の技', '国家検定一級印章彫刻技能士が、一本ずつ丁寧に彫刻します。'], ['IMG-GIFT-KIRI', '水引の贈答包装・鑑定書と10年保証', '化粧箱と巾着、姓名画数鑑定書、10年保証書を添えてお届けします。']].map(([img, h, t], i) => `<div class="t-why-i">${ph(img, art.scene('craft'), 't-why-ph', { sizes: SZ.card })}<p class="t-why-no">0${i + 1}</p><h3>${h}</h3><p>${t}</p></div>`).join('')}</div>
  <div class="t-koda">
    <div class="t-koda-t"><p class="t-en">KICHISOU SHOTAI</p><h3>書体はすべて「吉相書体」</h3><p>縁起の良い吉相書体で、一本ずつ彫刻します。お名前の文字や画数、ご希望の運気を踏まえ、文字の配置や線のつながりを丁寧に整えます。</p>
      <h3 style="margin-top:22px">八方位運とは</h3><p>印面を八つの方位に分け、それぞれに人生の願いを重ねる、伝統的な印相の考え方です。ご注文時に「特に良くする運気」を最大3つ、または「職人にお任せ」でお選びいただけます。</p></div>
    <div class="t-koda-f">${hoppoSVG()}</div>
  </div>
</div></section>

<section class="t-sec t-sec-tight" id="set"><div class="t-wrap">
  <div class="t-head"><p class="t-en">GIFT SET</p><h2>お届けするセット一式</h2><p>すべての商品を、贈答用の包装でお届けします</p></div>
  <ol class="t-setitems">${SET_ITEMS.map(([h, t], i) => `<li><span class="t-setno">${i + 1}</span><b>${h}</b><small>${t}</small></li>`).join('')}</ol>
</div></section>

<section class="t-sec" id="ship"><div class="t-wrap t-two">
  ${shipBox()}${kichiBox()}
</div>
<div class="t-wrap">${dev('出荷予定日は「ご注文日の翌営業日を1日目」として自動計算します。定休日（水・日）に加え、年末年始・夏季・不定休の休業日は、店舗さまが管理画面のカレンダーで登録・変更できます（試作では店舗側の「休業日の設定」でお試しいただけます）。吉日のデータもCMSで追加・修正できます。')}</div></section>

<section class="t-sec" id="faq"><div class="t-wrap t-narrow">
  <div class="t-head"><p class="t-en">FAQ</p><h2>よくあるご質問</h2></div>
  ${faqHTML([FAQ[0], FAQ[4], FAQ[5], FAQ[1], FAQ[2], FAQ[3]])}
  <p class="t-more"><a class="link" href="#/guide">ご利用ガイド・よくある質問をすべて見る</a></p>
  <div class="proto-note">お客様の声・お問い合わせ・ご予約優先制のご案内は、今のページの内容をそのまま引き継ぎます（試作では省略しています）。</div>
</div></section>
</div>`;
}
