import { readFile, writeFile } from 'node:fs/promises';

const catalog = JSON.parse(
  await readFile(
    new URL('../../../../../apps/api/internal/catalog/data/catalog.json', import.meta.url),
    'utf8',
  ),
);
const roles = catalog.roles.map(
  ({ id, nameRu, nameEn, edition, team, abilityRu, exceptionsRu, source }) => ({
    id,
    nameRu,
    nameEn,
    edition,
    team,
    abilityRu,
    exceptionsRu,
    url: source.url,
  }),
);

await writeFile(new URL('roles.json', import.meta.url), `${JSON.stringify(roles, null, 2)}\n`);
console.log(`Из каталога проекта экспортировано персонажей: ${roles.length}`);
