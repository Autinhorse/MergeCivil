// 打包试玩版单文件 play/v10.html：vite build 以后把 JS、CSS（含内联的美术图）塞进一个 HTML，双击就能玩。
// 用法：npm run play
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
execSync('npx vite build', { cwd: root, stdio: 'inherit' });
const dist = join(root, 'dist');
let html = readFileSync(join(dist, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, p) => `<style>${readFileSync(join(dist, p), 'utf8')}</style>`);
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, p) => {
  const js = readFileSync(join(dist, p), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
if (/src="\.\/assets|href="\.\/assets/.test(html)) throw new Error('还有没内联的文件：' + html.match(/(src|href)="\.\/assets[^"]+"/)[0]);
mkdirSync(join(root, 'play'), { recursive: true });
writeFileSync(join(root, 'play', 'v10.html'), html);
console.log(`play/v10.html  ${(html.length / 1024 / 1024).toFixed(2)} MB`);
