// 画像の変換：元画像（PNG/JPG）→ images/ID.webp（大）・images/ID-s.webp（小）・src/images.js（一覧）
//
// 使い方
//   1. sharp を入れる（どこでも可）：npm i sharp
//   2. node tools/images.mjs <元画像のフォルダ>
//      sharp を別の場所に入れた場合：SHARP_PATH=<…/node_modules/sharp> node tools/images.mjs <フォルダ>
//   3. node src/build.mjs で index.html を作り直す
//
// 元画像と ID の対応は tools/image-map.json に書きます。
// 対応表にないファイルでも、ファイル名が ID そのもの（例：IMG-HERO.png）なら自動で使います。
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require(process.env.SHARP_PATH || 'sharp');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SRC = process.argv[2];
if (!SRC || !existsSync(SRC)) { console.error('元画像のフォルダを指定してください：node tools/images.mjs <フォルダ>'); process.exit(1); }
const OUT = join(root, 'images');
mkdirSync(OUT, { recursive: true });

// ID → 元ファイル名
const map = JSON.parse(readFileSync(join(here, 'image-map.json'), 'utf8'));
for (const f of readdirSync(SRC)) { const id = basename(f, extname(f)); if (/^IMG-[A-Z0-9-]+$/.test(id)) map[id] = f; }

// 元画像から切り出して作る画像（素材のアップ：左右2枚組の右半分）
const DERIVED = Object.fromEntries(['TSUGE', 'KURO', 'SHIMA', 'SHIRO'].map(k => [`IMG-MAT-${k}-T`, { from: `IMG-MAT-${k}`, crop: [0.5, 0.25, 0.5, 0.75], L: 640, S: 320 }]));

// 書き出す幅：横長 1280/640、縦長 1024/600、正方形に近いもの 1080/540
const widths = (w, h) => { const a = w / h; return a > 1.2 ? [1280, 640] : a < 0.8 ? [1024, 600] : [1080, 540]; };
const hex = v => Math.round(v).toString(16).padStart(2, '0');

async function emit(id, pipeline, Lw, Sw) {
  const base = await pipeline.toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = base.info;
  const L = Math.min(Lw, W), S = Math.min(Sw, W);
  const big = await sharp(base.data).resize({ width: L }).webp({ quality: 80, effort: 6, smartSubsample: true }).toBuffer({ resolveWithObject: true });
  const small = await sharp(base.data).resize({ width: S }).webp({ quality: 76, effort: 6, smartSubsample: true }).toBuffer();
  writeFileSync(join(OUT, `${id}.webp`), big.data);
  writeFileSync(join(OUT, `${id}-s.webp`), small);
  const st = await sharp(base.data).stats();
  const c = '#' + st.channels.slice(0, 3).map(ch => hex(ch.mean)).join('');
  const lq = await sharp(base.data).resize({ width: 24 }).webp({ quality: 40 }).toBuffer();
  console.log(id.padEnd(20), `${big.info.width}×${big.info.height}`.padEnd(11), (big.data.length / 1024).toFixed(0).padStart(4) + ' KB', '/', (small.length / 1024).toFixed(0).padStart(3) + ' KB');
  return { w: big.info.width, h: big.info.height, s: S, c, q: 'data:image/webp;base64,' + lq.toString('base64'), kb: big.data.length + small.length };
}

const manifest = {};
let total = 0;
for (const [id, file] of Object.entries(map)) {
  const p = join(SRC, file);
  if (!existsSync(p)) { console.warn('見つかりません：', id, file); continue; }
  const meta = await sharp(p).metadata();
  const [Lw, Sw] = widths(meta.width, meta.height);
  manifest[id] = await emit(id, sharp(p).rotate(), Lw, Sw);
  total += manifest[id].kb;
}
for (const [id, d] of Object.entries(DERIVED)) {
  const file = map[d.from]; if (!file) continue;
  const p = join(SRC, file), meta = await sharp(p).metadata();
  const [x, y, w, h] = d.crop;
  const region = { left: Math.round(meta.width * x), top: Math.round(meta.height * y), width: Math.round(meta.width * w), height: Math.round(meta.height * h) };
  manifest[id] = await emit(id, sharp(p).extract(region), d.L, d.S);
  total += manifest[id].kb;
}

const body = Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))
  .map(([id, m]) => `  ${JSON.stringify(id)}: { w: ${m.w}, h: ${m.h}, s: ${m.s}, c: '${m.c}', q: '${m.q}' }`).join(',\n');
writeFileSync(join(root, 'src', 'images.js'), `/* 自動生成ファイル（node tools/images.mjs）。手で編集しないでください。
   ID: { w・h = 大きい画像の寸法, s = 小さい画像の幅, c = 平均色, q = 読み込み中に表示するぼかし用の極小画像 } */
const IMGS = {
${body}
};
`);
console.log(`\n${Object.keys(manifest).length} images, ${(total / 1024 / 1024).toFixed(2)} MB → images/, src/images.js`);
