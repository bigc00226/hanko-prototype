// src/ の各ファイルを 1 枚の index.html にまとめる（node src/build.mjs）
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(join(here, f), 'utf8');
const css = read('style.css');
const js = ['data.js', 'art.js', 'app.js'].map(read).join('\n');
if (/<\/script/i.test(js)) throw new Error('JS contains </script>');
const html = read('shell.html')
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js);
writeFileSync(join(here, '..', 'index.html'), html);
if (process.argv[2]) writeFileSync(process.argv[2], js); // 構文チェック用（任意）
console.log('built index.html', (html.length / 1024).toFixed(1) + ' KB');
