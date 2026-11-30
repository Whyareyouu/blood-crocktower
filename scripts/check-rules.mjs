import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const rulesRoot = new URL('../', import.meta.url);
const phases = ['firstNight', 'otherNight'];
const systemSteps = new Set(['dusk', 'minioninfo', 'demoninfo', 'dawn']);
const baseEditions = new Set(['tb', 'bmr', 'snv', 'fabled']);
const ordinaryTeams = ['townsfolk', 'outsider', 'minion', 'demon'];
const excludedDemons = new Set(['alhadikhia', 'legion', 'leviathan', 'lleech', 'lordoftyphon', 'riot']);
const abilityTypes = new Set(['active', 'passive', 'mixed']);
const adaptationLevels = new Set(['A', 'B', 'C', 'D']);

export async function loadRules() {
  const catalog = JSON.parse(await readFile(new URL('apps/api/internal/catalog/data/catalog.json', rulesRoot), 'utf8'));
  const reference = {};
  for (const filename of ['roles.json', 'nightsheet.json', 'jinxes.json']) {
    const raw = await readFile(new URL(`apps/api/internal/catalog/data/upstream/${filename}`, rulesRoot));
    const source = catalog.upstream.files.find((file) => file.path === `resources/data/${filename}`);
    assert.ok(source, `Нет источника ${filename}`);
    assert.equal(createHash('sha256').update(raw).digest('hex'), source.sha256, `Изменён снимок ${filename}`);
    assert.equal(source.url, `https://raw.githubusercontent.com/ThePandemoniumInstitute/botc-release/${catalog.upstream.commit}/${source.path}`);
    reference[filename.replace('.json', '')] = JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, ''));
  }
  return { catalog, reference };
}

function russianText(value, label) {
  assert.ok(typeof value === 'string' && /[А-Яа-яЁё]/u.test(value) && value.trim().length > 0, label);
}

export function validateCatalog(catalog, reference) {
  assert.equal(catalog.schemaVersion, 1);
  assert.match(catalog.upstream.commit, /^[a-f0-9]{40}$/u);
  const baseRoles = reference.roles.filter((role) => baseEditions.has(role.edition));
  const expansion = reference.roles.filter((role) => role.edition === 'carousel' && ordinaryTeams.includes(role.team) && !excludedDemons.has(role.id));
  assert.equal(baseRoles.length, 99, 'Официальный состав базовой коробки: 99 уникальных ролей');
  assert.equal(expansion.length, 60, 'Состав расширения из предложения: 60 уникальных ролей');
  const baseIds = new Set(baseRoles.map((role) => role.id));
  const expected = new Map([...baseRoles, ...expansion].map((role) => [role.id, role]));
  assert.deepEqual(catalog.roles.map((role) => role.id).sort(), [...expected.keys()].sort(), 'Неполный состав, дубликат или дополнительная роль');
  const counts = Object.fromEntries([...ordinaryTeams, 'traveller', 'fabled'].map((team) => [team, catalog.roles.filter((role) => role.team === team).length]));
  assert.deepEqual(counts, { townsfolk: 69, outsider: 23, minion: 27, demon: 13, traveller: 15, fabled: 12 });
  for (const phase of phases) {
    assert.deepEqual(catalog.nightOrder[phase], reference.nightsheet[phase].filter((id) => expected.has(id) || systemSteps.has(id)), `Изменён официальный порядок ${phase}`);
  }
  for (const role of catalog.roles) {
    const source = expected.get(role.id);
    for (const key of ['nameEn', 'edition', 'team', 'setup']) {
      assert.equal(role[key], source[key === 'nameEn' ? 'name' : key], `${role.id}: ${key}`);
    }
    for (const key of ['nameRu', 'abilityRu']) russianText(role[key], `${role.id}: ${key}`);
    assert.ok(abilityTypes.has(role.abilityType), `${role.id}: неверный тип способности`);
    if (source.edition === 'carousel') {
      assert.ok(adaptationLevels.has(role.adaptationLevel), `${role.id}: неверный уровень адаптации`);
    }
    assert.ok(Array.isArray(role.exceptionsRu) && role.exceptionsRu.length > 0, `${role.id}: нет исключений`);
    role.exceptionsRu.forEach((text) => russianText(text, `${role.id}: исключение`));
    assert.deepEqual(role.reminders.map((item) => item.key), source.reminders ?? [], `${role.id}: изменены метки или их количество`);
    role.reminders.forEach((item) => russianText(item.labelRu, `${role.id}: перевод метки`));
    for (const phase of phases) {
      const position = catalog.nightOrder[phase].indexOf(role.id);
      assert.equal(role.night[phase], position < 0 ? null : position + 1, `${role.id}: позиция ${phase}`);
    }
    assert.equal(role.source.url, `https://wiki.bloodontheclocktower.com/${source.name.replaceAll(' ', '_')}`);
    assert.equal(role.source.datasetCommit, catalog.upstream.commit);
    assert.equal(role.requirementId, `ROLE-${role.id}`);
    // Готовность подтверждается ссылкой на конкретный поведенческий тест.
    if (role.implementation.status === 'implemented') {
      assert.deepEqual(role.implementation, { status: 'implemented', path: 'apps/api/internal/game' });
      assert.equal(role.verification.behaviorStatus, 'verified');
      assert.match(role.verification.behaviorTest ?? '', /^apps\/api\/internal\/game\/[a-z_]+_test\.go#Test[A-Za-z0-9_]+$/u);
    } else {
      assert.deepEqual(role.implementation, { status: 'not_implemented', path: null });
      assert.equal(role.verification.behaviorStatus, 'pending');
      assert.equal(role.verification.behaviorTest, null);
    }
    assert.equal(role.verification.catalog, 'node scripts/check-rules.mjs');
  }
  const pairs = reference.jinxes.flatMap((row) => baseIds.has(row.id) ? row.jinx.filter((jinx) => baseIds.has(jinx.id)).map((jinx) => [row.id, jinx.id]) : []);
  assert.deepEqual(catalog.baseJinxes.map((jinx) => jinx.characters), pairs, 'Неполный набор особых взаимодействий базовых ролей');
  catalog.baseJinxes.forEach((jinx) => russianText(jinx.reasonRu, `${jinx.characters.join('/')}: исключение совместимости`));
  return counts;
}

export function validateTraceability(catalog, markdown) {
  const recorded = [...markdown.matchAll(/`(ROLE-[a-z0-9]+)`/gu)].map((match) => match[1]).sort();
  assert.deepEqual(recorded, catalog.roles.map((role) => role.requirementId).sort(), 'Таблица покрытия не соответствует каталогу');
  for (const role of catalog.roles) {
    const row = markdown.split('\n').find((line) => line.includes(`\`${role.requirementId}\``));
    assert.ok(row.includes(role.source.url) && row.includes(role.abilityRu), `${role.id}: таблица потеряла источник или требование`);
    if (role.implementation.status === 'implemented') {
      assert.ok(row.includes(role.implementation.path) && row.includes(role.verification.behaviorTest), `${role.id}: нет реализации или теста в таблице`);
    } else {
      assert.ok(row.includes('Движок не реализован') && row.includes('поведенческий тест ожидается'), `${role.id}: неверный статус покрытия`);
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const { catalog, reference } = await loadRules();
    validateCatalog(catalog, reference);
    validateTraceability(catalog, await readFile(new URL('docs/rule-traceability.md', rulesRoot), 'utf8'));
    for (const role of catalog.roles.filter((item) => item.implementation.status === 'implemented')) {
      const [path, name] = role.verification.behaviorTest.split('#');
      const source = await readFile(new URL(`${path}`, rulesRoot), 'utf8');
      assert.ok(source.includes(`func ${name}(`), `${role.id}: поведенческий тест не найден`);
    }
    const implemented = catalog.roles.filter((role) => role.implementation.status === 'implemented').length;
    console.log(`Каталог проверен: ${catalog.roles.length} ролей, ${catalog.baseJinxes.length} базовых особых взаимодействий, состав, ночной порядок, метки и SHA-256; реализовано ${implemented} ролей. Поведение проверяется отдельными Go-тестами.`);
  } catch (error) {
    console.error(`Проверка правил не пройдена: ${error.message}`);
    process.exitCode = 1;
  }
}
