import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadRules, validateCatalog, validateTraceability } from './check-rules.mjs';

const { catalog, reference } = await loadRules();
const traceability = await readFile(new URL('../docs/rule-traceability.md', import.meta.url), 'utf8');

test('Таблица покрытия содержит каждую роль, её источник и честный статус', () => {
  validateTraceability(catalog, traceability);
});

test('Таблица покрытия не может потерять требование или источник', () => {
  assert.throws(() => validateTraceability(catalog, traceability.replace('`ROLE-imp`', '`ROLE-unknown`')));
  assert.throws(() => validateTraceability(catalog, traceability.replaceAll('https://wiki.bloodontheclocktower.com/Imp', 'нет-источника')));
});

test('Снимки официальных данных подтверждают полный состав и ночной порядок', () => {
  assert.equal(validateCatalog(catalog, reference).traveller, 15);
});

test('В каталоге есть все 60 ролей расширения из предложения', () => {
  const expanded = catalog.roles.filter((role) => role.edition === 'carousel');
  assert.equal(expanded.length, 60);
  assert.equal(expanded.filter((role) => role.implementation.status === 'implemented').length, 60);
  assert.deepEqual(
    expanded.filter((role) => role.adaptationLevel === 'D').map((role) => role.id).sort(),
    ['amnesiac', 'atheist', 'harpy', 'highpriestess', 'mezepheles', 'pixie', 'yaggababble'],
  );
});

test('Готовность роли требует реализации и конкретного поведенческого теста', () => {
  const copy = structuredClone(catalog);
  const role = copy.roles.find((item) => item.id === 'imp');
  role.implementation = { status: 'implemented', path: 'apps/api/internal/game' };
  role.verification.behaviorStatus = 'verified';
  role.verification.behaviorTest = null;
  assert.throws(() => validateCatalog(copy, reference));
});

for (const [name, mutate] of [
  ['Пропущенный персонаж', (copy) => copy.roles.pop()],
  ['Дубликат вместо другой роли', (copy) => { copy.roles[0] = copy.roles[1]; }],
  ['Экспериментальная роль вместо базовой', (copy) => { copy.roles[0].id = 'alchemist'; }],
  ['Роль вне предложения вместо роли расширения', (copy) => { copy.roles.find((r) => r.id === 'ojo').id = 'leviathan'; }],
  ['Пропущенный уровень адаптации', (copy) => { delete copy.roles.find((r) => r.id === 'ojo').adaptationLevel; }],
  ['Пропущенный тип способности', (copy) => { delete copy.roles[0].abilityType; }],
  ['Неизвестный тип способности', (copy) => { copy.roles[0].abilityType = 'unknown'; }],
  ['Перестановка ночных действий', (copy) => copy.nightOrder.otherNight.reverse()],
  ['Неверная индивидуальная позиция', (copy) => { copy.roles.find((r) => r.id === 'imp').night.otherNight = 1; }],
  ['Утерянная повторная метка', (copy) => { copy.roles.find((r) => r.id === 'mathematician').reminders.pop(); }],
  ['Пропущенное исключение', (copy) => { copy.roles[0].exceptionsRu = []; }],
  ['Ложное утверждение о готовности механики', (copy) => { copy.roles[0].implementation.status = 'verified'; }],
  ['Пропущенное особое взаимодействие', (copy) => copy.baseJinxes.pop()],
  ['Потеря связи с источником', (copy) => { copy.roles[0].source.datasetCommit = 'main'; }],
]) {
  test(`Валидатор отвергает: ${name}`, () => {
    const copy = structuredClone(catalog);
    mutate(copy);
    assert.throws(() => validateCatalog(copy, reference));
  });
}
