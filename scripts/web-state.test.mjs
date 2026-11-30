import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createClientStore } from '../apps/web/src/shared/model/use-client-state.ts';
import { clearPrivateQueries } from '../apps/web/src/features/authentication/model/session-cache.ts';
import { isRoleImplemented } from '../apps/web/src/entities/role/model/catalog.ts';

const requireWeb = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { QueryClient } = requireWeb('@tanstack/react-query');

test('Zustand изолирует состояние экземпляров и поддерживает функциональные обновления', () => {
  const first = createClientStore(0);
  const second = createClientStore(0);
  first.getState().set((value) => value + 1);
  assert.equal(first.getState().value, 1);
  assert.equal(second.getState().value, 0);
  first.getState().set(5);
  assert.equal(first.getState().value, 5);
});

test('выход очищает комнаты, Гримуар и переписки из Query-кэша', () => {
  const client = new QueryClient();
  const keys = [
    ['lobby', 'alice', 'game'],
    ['lobby', 'alice', 'room'],
    ['lobby', 'alice', 'messages'],
    ['lobby', 'alice', 'account-rooms'],
    ['lobby', 'alice', 'account-history'],
    ['lobby', 'alice', 'profile'],
    ['chat', '/conversations/private/messages', 'history'],
  ];
  for (const key of keys) client.setQueryData(key, { secret: 'приватные сведения' });
  client.setQueryData(['auth', 'session'], null);
  clearPrivateQueries(client);
  for (const key of keys) assert.equal(client.getQueryData(key), undefined);
  assert.equal(client.getQueryData(['auth', 'session']), null);
  client.clear();
});

test('выбор ролей исключает справочные карточки и поддерживает старый каталог', () => {
  const roles = [
    { id: 'imp', edition: 'tb' },
    { id: 'fool', edition: 'bmr', implementationStatus: 'implemented' },
    { id: 'sage', edition: 'snv', implementationStatus: 'not_implemented' },
    { id: 'knight', edition: 'carousel', implementationStatus: 'not_implemented' },
    { id: 'steward', edition: 'carousel' },
  ];
  assert.deepEqual(roles.filter(isRoleImplemented).map(({ id }) => id), ['imp', 'fool']);
});
