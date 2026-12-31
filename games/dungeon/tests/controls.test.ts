import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Controls } from '../client/src/controls.ts';

let win: EventTarget, canvas: EventTarget, c: Controls;

function send(to: EventTarget, type: string, fields: object = {}): Event {
  const e = Object.assign(new Event(type, { cancelable: true }), fields);
  to.dispatchEvent(e);
  return e;
}

beforeEach(() => {
  win = new EventTarget(); canvas = new EventTarget();
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('innerWidth', 800);
  vi.stubGlobal('innerHeight', 600);
  c = new Controls(canvas as HTMLElement);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('Controls: chuột', () => {
  it('chặn kéo-thả của trình duyệt', () => {
    expect(send(win, 'dragstart').defaultPrevented).toBe(true);
  });

  it('pointercancel nhả chuột trái, phải nhưng giữ phím di chuyển', () => {
    send(win, 'keydown', { code: 'KeyW' });
    send(canvas, 'pointerdown', { button: 0 });
    send(canvas, 'pointerdown', { button: 2 });
    send(win, 'pointercancel');
    expect([c.lmb, c.rmb]).toEqual([false, false]);
    expect(c.down.has('KeyW')).toBe(true);
  });

  it('pointercancel nhả chuột giữa, thôi xoay camera', () => {
    send(canvas, 'pointerdown', { button: 1 });
    send(win, 'pointermove', { movementX: 5 });
    expect(c.takeDrag()).toBe(5);
    send(win, 'pointercancel');
    send(win, 'pointermove', { movementX: 5 });
    expect(c.takeDrag()).toBe(0);
  });

  it('giữ chuột trái khi rê, nhả khi pointerup', () => {
    send(canvas, 'pointerdown', { button: 0 });
    send(win, 'pointermove', { clientX: 10 });
    expect(c.lmb).toBe(true);
    send(win, 'pointerup', { button: 0 });
    expect(c.lmb).toBe(false);
  });
});
