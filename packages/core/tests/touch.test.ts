// Bỏ một món của lớp cảm ứng giữa lúc đang giữ: chỉ món đó được nhả. DOM giả vừa đủ cho touch.ts.
import { expect, it, vi } from 'vitest';

class Node {
  kids: Node[] = []; on = new Map<string, ((e: object) => void)[]>(); hidden = false; className = ''; style = { setProperty() {} };
  classList = { add() {}, remove() {} };
  parent: Node | null = null;
  append(...k: Node[]) { for (const n of k) { this.kids.push(n); n.parent = this; } }
  remove() { this.parent!.kids.splice(this.parent!.kids.indexOf(this), 1); }
  addEventListener(t: string, f: (e: object) => void) { this.on.set(t, [...(this.on.get(t) ?? []), f]); }
  fire(t: string, pointerId: number) { for (const f of this.on.get(t) ?? []) f({ pointerId, pointerType: 'touch', clientX: 0, clientY: 0, timeStamp: 0, preventDefault() {} }); }
  setAttribute() {} setPointerCapture() {} hasPointerCapture() { return false; }
}

it('remove nhả đúng món bị bỏ, món khác vẫn giữ', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('document', { createElement: () => new Node(), addEventListener() {}, documentElement: { dataset: {} } });
  vi.stubGlobal('screen', {});
  const { createTouchLayer } = await import('../src/input/touch.ts');
  const layer = createTouchLayer(new Node() as unknown as HTMLElement), ups: string[] = [];
  layer.enable(true);
  const make = (n: string) => layer.button(n, { label: n, onUp: (cut) => ups.push(`${n}:${cut}`) });
  const a = make('a'), b = make('b');
  (a.el as unknown as Node).fire('pointerdown', 1); (b.el as unknown as Node).fire('pointerdown', 2);
  layer.remove(b);
  expect([a.held, b.held, ups]).toEqual([true, false, ['b:true']]);
  expect((layer.root as unknown as Node).kids).toEqual([a.el]);
  layer.release();
  expect(ups).toEqual(['b:true', 'a:true']);
  vi.unstubAllGlobals();
});
