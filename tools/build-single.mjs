// Сборка offline-версии прототипа в один HTML-файл (для запуска двойным кликом
// с флешки, без локального сервера). ES-модули инлайнятся в classic-script.
//
// Запуск:  node tools/build-single.mjs
// Результат: dist/LabTwin.html

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Порядок важен: зависимости идут раньше тех, кто их использует.
const MODULES = [
  'src/config/building.js',
  'src/config/equipment.js',
  'src/config/staff.js',
  'src/ui/safeHtml.js',
  'src/ui/employeeHub.js',
  'src/minigames/MiniGames.js',
  'src/minigames/SkillGames.js',
  'src/render/LabRenderer.js',
  'src/main.js'
];

function stripModuleSyntax(source, file) {
  return source
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(const|let|var|function|class|async)\b)/gm, '');
}

const bundle = MODULES.map((rel) => {
  const code = stripModuleSyntax(readFileSync(resolve(root, rel), 'utf8'), rel);
  return `\n/* ===== ${rel} ===== */\n${code}`;
}).join('\n');

const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const scriptTag = /<script\s+type="module"\s+src="\.\/src\/main\.js"\s*><\/script>/;
if (!scriptTag.test(html)) throw new Error('Не найден тег подключения src/main.js в index.html');

const safeBundle = bundle.replace(/<\/script/gi, '<\\/script');
const outHtml = html.replace(scriptTag, `<script>\n${safeBundle}\n</script>`);

mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist', 'LabTwin.html'), outHtml, 'utf8');
console.log(`OK: dist/LabTwin.html (${(outHtml.length / 1024).toFixed(0)} КБ)`);
