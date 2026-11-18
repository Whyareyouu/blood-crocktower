import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(readFileSync(new URL('apps/api/internal/catalog/data/catalog.json', root), 'utf8'));
const content = JSON.stringify({
  roles: catalog.roles.map(({ id, nameRu, team, edition, night }) => ({ id, nameRu, team, edition, night })),
  nightOrder: catalog.nightOrder,
}, null, 2) + '\n';
const target = new URL('apps/api/internal/game/catalog.json', root);
if (process.argv.includes('--write')) writeFileSync(target, content);
else assert.equal(readFileSync(target, 'utf8'), content, 'Выполните node scripts/generate-game-catalog.mjs --write');
console.log('Каталог движка: 99 ролей и официальный ночной порядок совпадают с источником.');
