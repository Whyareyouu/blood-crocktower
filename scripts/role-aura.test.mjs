import assert from 'node:assert/strict';
import test from 'node:test';
import { validAuraColor } from '../apps/web/src/features/gameplay/lib/role-aura.ts';

test('цвет ауры допускает только полный hex, без CSS и адресов ресурсов', () => {
  for (const color of ['#3f9d65', '#8341B4', '#000000']) assert.equal(validAuraColor(color), color);
  for (const color of [undefined, '', '#123', '#12345678', 'red', 'var(--evil)', 'url(secret)', '#123456; color:red']) {
    assert.equal(validAuraColor(color), undefined);
  }
});
