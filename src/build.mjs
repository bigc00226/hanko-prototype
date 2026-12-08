// src/ の各ファイルを 1 枚の HTML にまとめる（node src/build.mjs）
//   index.html … 完成版。写真は images/ フォルダから読み込む。
//                Vercel などで公開するのは index.html と images/ フォルダ（設定は vercel.json / .vercelignore）
//   node src/build.mjs --standalone とすると、写真を埋め込んだ HTML 1 枚の版 index-standalone.html も作る
//                （オフラインで 1 ファイルだけ送りたいとき用。.gitignore / .vercelignore で公開対象から外してある）
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const args = process.argv.slice(2);
const read = f => readFileSync(join(here, f), 'utf8');
const css = read('style.css');
const imgs = existsSync(join(here, 'images.js')) ? read('images.js') : 'const IMGS = {};\n';
const page = js => {
  if (/<\/script/i.test(js)) throw new Error('JS contains </script>');
  return read('shell.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
};
const parts = [read('data.js'), imgs, read('art.js'), read('biz.js'), read('top.js'), read('app.js')];
const ids = [...imgs.matchAll(/"(IMG-[A-Z0-9-]+)":/g)].map(m => m[1]);

// 公開用の完成版
const html = page(parts.join('\n'));
writeFileSync(join(root, 'index.html'), html);
const missing = ids.filter(id => !existsSync(join(root, 'images', id + '.webp')) || !existsSync(join(root, 'images', id + '-s.webp')));
if (missing.length) console.warn('warning: images/ is missing', missing.join(', '));
let note = `(${ids.length} images)`;

// 写真を埋め込んだ版（--standalone のときだけ）：IMGS の各項目に d（data URI）を追加する
if (args.includes('--standalone')) {
  const embed = ids.filter(id => existsSync(join(root, 'images', id + '.webp')))
    .map(id => `IMGS[${JSON.stringify(id)}].d = 'data:image/webp;base64,${readFileSync(join(root, 'images', id + '.webp')).toString('base64')}';`).join('\n');
  const solo = page([parts[0], imgs, embed, ...parts.slice(2)].join('\n'));
  writeFileSync(join(root, 'index-standalone.html'), solo);
  note += ` + index-standalone.html ${(Buffer.byteLength(solo) / 1024 / 1024).toFixed(2)} MB`;
}

const bundle = args.find(a => !a.startsWith('--'));
if (bundle) writeFileSync(bundle, parts.join('\n')); // 構文チェック用（任意）
console.log('built index.html', (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB', note);
