import assert from 'node:assert/strict';
import test from 'node:test';
import { mountRoleAura, validAuraColor } from '../apps/web/src/features/gameplay/lib/role-aura.ts';

test('цвет ауры допускает только полный hex, без CSS и адресов ресурсов', () => {
  for (const color of ['#3f9d65', '#8341B4', '#000000']) assert.equal(validAuraColor(color), color);
  for (const color of [undefined, '', '#123', '#12345678', 'red', 'var(--evil)', 'url(secret)', '#123456; color:red']) {
    assert.equal(validAuraColor(color), undefined);
  }
});

test('аура останавливается при reduced motion, скрытии вкладки и размонтировании', (t) => {
  const frames = new Map();
  const listeners = new Map();
  const preference = new EventTarget();
  preference.matches = false;
  let disconnected = false;
  let strokes = 0;
  let particles = 0;
  let nextFrame = 0;
  const context = {
    setTransform: () => {}, clearRect: () => {}, beginPath: () => {}, moveTo: () => {},
    lineTo: () => {}, createLinearGradient: () => ({ addColorStop: () => {} }),
    stroke: () => strokes++, arc: () => particles++, fill: () => {},
  };
  const canvas = { getContext: () => context };
  const document = {
    hidden: false,
    addEventListener: (event, handler) => listeners.set(event, handler),
    removeEventListener: (event) => listeners.delete(event),
  };
  const names = ['requestAnimationFrame', 'cancelAnimationFrame', 'document', 'devicePixelRatio', 'matchMedia', 'ResizeObserver'];
  const originals = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  t.after(() => {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  globalThis.requestAnimationFrame = (callback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  };
  globalThis.cancelAnimationFrame = (frame) => frames.delete(frame);
  globalThis.document = document;
  globalThis.devicePixelRatio = 3;
  globalThis.matchMedia = () => preference;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() { disconnected = true; }
  };
  const dispose = mountRoleAura(canvas, { clientWidth: 600, clientHeight: 700 },
    { offsetLeft: 96, offsetTop: 48, offsetWidth: 408, offsetHeight: 604 },
    '#3f9d65', '#ebd5aa', false);
  assert.equal(frames.size, 1);
  assert.ok(strokes > 0);
  assert.ok(particles > 0);
  assert.equal(canvas.width, 1200, 'DPR ограничен двумя');
  preference.matches = true;
  const beforeParticles = particles;
  preference.dispatchEvent(new Event('change'));
  assert.equal(frames.size, 0, 'статичная аура не планирует кадры');
  assert.equal(particles, beforeParticles, 'reduced motion убирает частицы');
  preference.matches = false;
  preference.dispatchEvent(new Event('change'));
  assert.equal(frames.size, 1);
  document.hidden = true;
  listeners.get('visibilitychange')();
  assert.equal(frames.size, 0);
  document.hidden = false;
  listeners.get('visibilitychange')();
  assert.equal(frames.size, 1);
  dispose();
  assert.equal(frames.size, 0);
  assert.equal(listeners.size, 0);
  assert.ok(disconnected);
  preference.dispatchEvent(new Event('change'));
  assert.equal(frames.size, 0, 'подписка удалена после закрытия');
  const stillDispose = mountRoleAura(canvas, { clientWidth: 300, clientHeight: 400 },
    { offsetLeft: 24, offsetTop: 32, offsetWidth: 252, offsetHeight: 336 },
    '#8341b4', '#ebd5aa', true);
  assert.equal(frames.size, 0, 'личный выбор без движения также статичен');
  stillDispose();
});
