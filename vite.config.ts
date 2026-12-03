import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// 版本号写进试玩记录：git 短提交号，有没提交的改动加 +
let build = 'dev';
try {
  build = execSync('git rev-parse --short HEAD').toString().trim();
  if (execSync("git status --porcelain -- . ':!play'").toString().trim()) build += '+'; // play/ 是打包产物，不算改动
} catch { /* 不在 git 里就用 dev */ }

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  build: {
    modulePreload: false,
    // 美术图全部内联，打包出来的 play/v10.html 是单文件，双击就能玩
    assetsInlineLimit: 100 * 1024 * 1024,
    rollupOptions: { input: { index: 'index.html', v9: 'v9.html' } },
  },
});
