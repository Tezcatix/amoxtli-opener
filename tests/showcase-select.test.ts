// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { CLICK_MAX_MS, CLICK_SLOP_PX, createShowcaseSelect, isClick } from '../src/render/showcase3d-select';

describe('isClick', () => {
  it('un toque corto y casi quieto es un clic', () => {
    expect(isClick(10, 10, 10, 10, 80)).toBe(true);
    expect(isClick(10, 10, 10 + CLICK_SLOP_PX, 10, CLICK_MAX_MS)).toBe(true);
  });

  it('arrastrar o dejar apretado mucho tiempo no es un clic', () => {
    expect(isClick(10, 10, 10 + CLICK_SLOP_PX + 1, 10, 80)).toBe(false);
    expect(isClick(0, 0, 4, 5, 80)).toBe(false);
    expect(isClick(10, 10, 10, 10, CLICK_MAX_MS + 1)).toBe(false);
    expect(isClick(10, 10, 10, 10, -5)).toBe(false);
  });
});

/** Un `THREE` mínimo: el rayo «acierta» según lo que diga `hit`. */
function fakeThree(hit: { value: boolean }): any {
  return {
    Raycaster: class {
      setFromCamera = vi.fn();
      intersectObject = (): unknown[] => (hit.value ? [{}] : []);
    },
    Vector2: class {
      set = vi.fn();
    },
  };
}

function press(canvas: HTMLCanvasElement, type: string, x: number, y: number, timeStamp: number): void {
  const event = new Event(type, { bubbles: true }) as Event & { clientX: number; clientY: number };
  Object.assign(event, { clientX: x, clientY: y });
  Object.defineProperty(event, 'timeStamp', { value: timeStamp });
  canvas.dispatchEvent(event);
}

function setup(hit: { value: boolean }, shown = true) {
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) });
  document.body.appendChild(canvas);
  const onSelect = vi.fn();
  const select = createShowcaseSelect(fakeThree(hit), canvas, {}, {}, () => shown, onSelect);
  return { canvas, onSelect, select };
}

describe('createShowcaseSelect', () => {
  it('avisa al tocar el objeto y no al tocar fuera de él', () => {
    const hit = { value: true };
    const { canvas, onSelect } = setup(hit);
    press(canvas, 'pointerdown', 50, 50, 0);
    press(canvas, 'pointerup', 51, 50, 100);
    expect(onSelect).toHaveBeenCalledTimes(1);

    hit.value = false;
    press(canvas, 'pointerdown', 50, 50, 200);
    press(canvas, 'pointerup', 50, 50, 300);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('un arrastre sobre el objeto no cuenta', () => {
    const { canvas, onSelect } = setup({ value: true });
    press(canvas, 'pointerdown', 50, 50, 0);
    press(canvas, 'pointerup', 120, 50, 100);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('no avisa si el objeto aún no se ve', () => {
    const { canvas, onSelect } = setup({ value: true }, false);
    press(canvas, 'pointerdown', 50, 50, 0);
    press(canvas, 'pointerup', 50, 50, 100);
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('con el teclado es un botón: Enter y espacio avisan', () => {
    const { canvas, onSelect } = setup({ value: false });
    expect(canvas.getAttribute('role')).toBe('button');
    expect(canvas.tabIndex).toBe(0);
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('con el dedo no hace falta el rayo de hover: el cursor no cambia', () => {
    const { canvas } = setup({ value: true });
    const event = new Event('pointermove', { bubbles: true }) as Event & { clientX: number; clientY: number; pointerType: string };
    Object.assign(event, { clientX: 50, clientY: 50, pointerType: 'touch' });
    canvas.dispatchEvent(event);
    expect(canvas.style.cursor).toBe('');
  });

  it('un toque cancelado (el navegador tomó el gesto) no deja un clic a medias', () => {
    const { canvas, onSelect } = setup({ value: true });
    press(canvas, 'pointerdown', 50, 50, 0);
    canvas.dispatchEvent(new Event('pointercancel', { bubbles: true }));
    press(canvas, 'pointerup', 50, 50, 100);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('el cursor es una mano solo sobre el objeto y dispose deja de escuchar', () => {
    const hit = { value: true };
    const { canvas, onSelect, select } = setup(hit);
    press(canvas, 'pointermove', 50, 50, 0);
    expect(canvas.style.cursor).toBe('pointer');
    hit.value = false;
    press(canvas, 'pointermove', 10, 10, 10);
    expect(canvas.style.cursor).toBe('');

    hit.value = true;
    select.dispose();
    press(canvas, 'pointerdown', 50, 50, 0);
    press(canvas, 'pointerup', 50, 50, 100);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
