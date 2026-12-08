'use strict';
/* =========================================================
   日付・営業日・出荷予定日・九星（ショップトップ・商品ページ・カート・受注画面で共通）
   Wixでは同じ計算をVelo（フロントとバックエンドの共通モジュール）に置き、
   休業日・吉日・適合印材の表はCMS（データベース）から読み込む想定
   ========================================================= */
const pad2 = n => String(n).padStart(2, '0');
const isoD = dt => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (dt, n) => { const x = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()); x.setDate(x.getDate() + n); return x; };
const WD = '日月火水木金土';
const fmtMD = dt => `${dt.getMonth() + 1}月${dt.getDate()}日（${WD[dt.getDay()]}）`;
const fmtMDs = dt => `${dt.getMonth() + 1}/${dt.getDate()}（${WD[dt.getDay()]}）`;
const fmtYMD = dt => `${dt.getFullYear()}年${fmtMD(dt)}`;
const today0 = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };

/* 営業日カレンダー：店舗さまの設定（S.cal）があればそれを使う */
const calConf = () => (typeof S !== 'undefined' && S.cal) || CAL_DEFAULT;
function dayInfo(dt) {
  const c = calConf(), k = isoD(dt);
  if (c.open.includes(k)) return { biz: true, label: '臨時営業' };
  const cl = c.closed.find(x => x[0] === k);
  if (cl) return { biz: false, label: cl[1] };
  if (c.closedDow.includes(dt.getDay())) return { biz: false, label: '定休日' };
  return { biz: true, label: '' };
}
const isBiz = dt => dayInfo(dt).biz;
/* ご注文日の翌営業日を1日目として、days営業日目が出荷予定日（受付時刻による当日締切なし） */
function shipDate(orderDt, days) {
  let d = orderDt, n = 0, guard = 0;
  while (n < days && guard++ < 400) { d = addD(d, 1); if (isBiz(d)) n++; }
  return d;
}
const arriveRange = ship => [addD(ship, ARRIVE[0]), addD(ship, ARRIVE[1])];
const delivOf = k => DELIVERY.find(x => x.key === k) || DELIVERY[0];
/* 指定日までにお届けするための、最終のご注文日（お届けは余裕をみて出荷後3日で計算） */
function orderDeadline(target, days) {
  const limit = addD(target, -ARRIVE[1]);
  for (let d = addD(limit, -1), i = 0; i < 120; i++, d = addD(d, -1)) if (shipDate(d, days) <= limit) return d;
  return null;
}

/* ---------- 九星 ---------- */
const risshunDay = y => RISSHUN[y] || 4;
/* 立春より前（同日を除く）なら前年の星 */
const kyuYear = (y, m, d) => (m < 2 || (m === 2 && d < risshunDay(y)) ? y - 1 : y);
const kyuStar = y => { const s = (((1 - (y - 1990)) % 9) + 9) % 9; return s === 0 ? 9 : s; };
function wareki(y) {
  if (y >= 2019) return `令和${y === 2019 ? '元' : y - 2018}`;
  if (y >= 1989) return `平成${y === 1989 ? '元' : y - 1988}`;
  if (y >= 1926) return `昭和${y === 1926 ? '元' : y - 1925}`;
  if (y >= 1912) return `大正${y === 1912 ? '元' : y - 1911}`;
  return `明治${y - 1867}`;
}
const daysIn = (y, m) => new Date(y, m, 0).getDate();
function kyuJudge(inp) {
  const { y, m, d } = inp;
  if (!y || !m || !d || d > daysIn(y, m)) return null;
  const by = kyuYear(y, m, d), star = kyuStar(by), r = risshunDay(y);
  return { star, name: KYUSEI[star], fit: KYU_FIT[star], baseYear: by, risshun: r, onRisshun: m === 2 && d === r, before: by < y };
}
const kyBasisLabel = k => ({ birth: '生年月日', found: '会社の設立日（予定日）', rep: '代表者さまの生年月日' }[k] || '生年月日');
/* 現在の九星の判定結果（ショップトップ・商品ページで共通。ブラウザに保存して引き継ぐ） */
const kyNow = () => (typeof S !== 'undefined' && S.ky) || null;
const kyFit = m => { const k = kyNow(); return !!(k && k.fit.includes(m)); };
const kyText = k => k ? `${k.name}（${kyBasisLabel(k.basis)} ${k.y}年${k.m}月${k.d}日${k.before ? `・立春前のため${k.baseYear}年の星` : ''}）` : '';
