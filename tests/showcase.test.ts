// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createShowcase3D } from '../src';
import { cameraDistance, describeObject, objectSize, plaqueLines, resolveInset, ropePoints, sideFrame } from '../src/render/showcase3d-parts';
import { BAR_PX, CARD_H, CARD_W, PRODUCT_MAX_H, PRODUCT_MAX_W } from '../src/render/showcase3d-config';
import { MAX_DOTS, createShowcaseControls } from '../src/render/showcase3d-controls';
import { COMPACT_BELOW, createShowcaseList } from '../src/render/showcase3d-list';
import { fromHsl, mixColors, parseColor, resolveShow, resolveTheme, toHex, toHsl, withAlpha } from '../src/render/showcase3d-theme';

describe('plaqueLines', () => {
  it('acepta una cadena con saltos de línea o una lista', () => {
    expect(plaqueLines('Alakazam — Base Set\n#1/102 • Rare (Holo)')).toEqual(['Alakazam — Base Set', '#1/102 • Rare (Holo)']);
    expect(plaqueLines(['uno', 'dos'])).toEqual(['uno', 'dos']);
  });

  it('quita líneas vacías y espacios, y sin texto no hay placa', () => {
    expect(plaqueLines('  hola  \n\n   ')).toEqual(['hola']);
    expect(plaqueLines(undefined)).toEqual([]);
    expect(plaqueLines(null)).toEqual([]);
    expect(plaqueLines('')).toEqual([]);
  });

  it('limita a dos líneas y corta las muy largas', () => {
    expect(plaqueLines(['a', 'b', 'c'])).toEqual(['a', 'b']);
    const [long] = plaqueLines('x'.repeat(200));
    expect(long).toHaveLength(60);
    expect(long?.endsWith('…')).toBe(true);
  });

  it('ignora entradas que no son texto', () => {
    expect(plaqueLines([1, 'ok'] as unknown as string[])).toEqual(['ok']);
  });
});

describe('ropePoints', () => {
  it('une los dos postes y la panza queda en el medio', () => {
    const points = ropePoints([0, 1, 0], [2, 1, 4], 0.3, 10);
    expect(points).toHaveLength(11);
    expect(points[0]).toEqual([0, 1, 0]);
    expect(points[10]).toEqual([2, 1, 4]);
    const middle = points[5];
    expect(middle?.[0]).toBeCloseTo(1);
    expect(middle?.[2]).toBeCloseTo(2);
    expect(middle?.[1]).toBeCloseTo(0.7);
  });

  it('sin panza queda recta', () => {
    expect(ropePoints([0, 1, 0], [1, 1, 0], 0, 4).every((p) => p[1] === 1)).toBe(true);
  });
});

describe('cameraDistance', () => {
  it('en pantalla ancha manda el alto; en angosta, el ancho (se aleja)', () => {
    const wide = cameraDistance(16 / 9, 36);
    const narrow = cameraDistance(0.5, 36);
    expect(narrow).toBeGreaterThan(wide);
    expect(cameraDistance(16 / 9, 36, 6.6, 0)).toBeCloseTo(6.6 / 2 / Math.tan((36 * Math.PI) / 360));
  });

  it('un aspecto inválido no rompe la distancia', () => {
    expect(Number.isFinite(cameraDistance(0, 36))).toBe(true);
    expect(Number.isFinite(cameraDistance(Number.NaN, 36))).toBe(true);
  });
});

describe('createShowcase3D', () => {
  it('devuelve null y no deja nada en el contenedor si no hay WebGL', () => {
    document.body.innerHTML = '<div id="m"></div>';
    const mount = document.getElementById('m') as HTMLElement;
    class NoWebGL {
      constructor() {
        throw new Error('sin WebGL');
      }
    }
    expect(createShowcase3D({ WebGLRenderer: NoWebGL }, mount, { card: { image: 'a.png' } })).toBeNull();
    expect(mount.children).toHaveLength(0);
  });

  it('si algo falla al armar la escena libera el renderer, deja el contenedor limpio y avisa por onError', () => {
    document.body.innerHTML = '<div id="m"><p id="mio"></p></div>';
    const mount = document.getElementById('m') as HTMLElement;
    const calls: string[] = [];
    class FakeRenderer {
      domElement = document.createElement('canvas');
      outputColorSpace = '';
      setClearColor(): void {}
      dispose(): void {
        calls.push('dispose');
      }
      forceContextLoss(): void {
        calls.push('contexto');
      }
    }
    const errors: Error[] = [];
    // Sin Scene ni demás clases, armar la escena lanza.
    const result = createShowcase3D({ WebGLRenderer: FakeRenderer, SRGBColorSpace: 'srgb' }, mount, { card: { image: 'a.png' }, onError: (e) => errors.push(e) });
    expect(result).toBeNull();
    expect(calls).toEqual(['dispose', 'contexto']);
    expect(errors).toHaveLength(1);
    expect(Array.from(mount.children).map((c) => c.id)).toEqual(['mio']);
  });
});

describe('tema de la vitrina', () => {
  it('sin tema da la vitrina morada y dorada por defecto', () => {
    const theme = resolveTheme();
    expect(theme.primary).toBe('#4a2b86');
    expect(theme.metal).toBe('#e0b04a');
    expect(theme.rope).toBe('#8f1d2c');
    expect(theme.light).toBe('#fff1cf');
    expect(theme.background).toMatch(/^#[0-9a-f]{6}$/);
    expect(resolveTheme(null)).toEqual(theme);
    expect(resolveTheme({})).toEqual(theme);
  });

  it('con un solo color principal se derivan los demás, más oscuros o claros según su papel', () => {
    const theme = resolveTheme({ primary: '#1f6f4a' });
    const luminance = (hex: string): number => {
      const rgb = parseColor(hex) ?? [0, 0, 0];
      return (rgb[0] + rgb[1] + rgb[2]) / 3;
    };
    expect(theme.primary).toBe('#1f6f4a');
    expect(luminance(theme.background)).toBeLessThan(luminance(theme.wallCenter));
    expect(luminance(theme.wallCenter)).toBeLessThan(luminance(theme.glass));
    expect(luminance(theme.bannerBottom)).toBeLessThan(luminance(theme.bannerTop));
    expect(theme.metal).toBe('#e0b04a');
    expect(theme.wallCenter).not.toBe(resolveTheme().wallCenter);
  });

  it('respeta cada color propio y descarta los inválidos', () => {
    const theme = resolveTheme({ metal: '#c0c0c0', rope: '#0a0', glass: '#ffffff', banner: '#123456', glow: '#ff00ff', light: 'red', primary: 'nope' });
    expect(theme.metal).toBe('#c0c0c0');
    expect(theme.rope).toBe('#00aa00');
    expect(theme.glass).toBe('#ffffff');
    expect(theme.bannerTop).toBe('#123456');
    expect(theme.glow).toBe('#ff00ff');
    expect(theme.light).toBe('#fff1cf');
    expect(theme.primary).toBe('#4a2b86');
  });

  it('un fondo propio manda sobre la pared y el piso', () => {
    const theme = resolveTheme({ background: '#202020' });
    expect(theme.background).toBe('#202020');
    expect(theme.wallEdge).not.toBe(resolveTheme().wallEdge);
    expect(theme.floorCenter).not.toBe(resolveTheme().floorCenter);
  });

  it('parseColor acepta #rgb y #rrggbb y nada más', () => {
    expect(parseColor('#fff')).toEqual([255, 255, 255]);
    expect(parseColor(' #0A141e ')).toEqual([10, 20, 30]);
    expect(parseColor('rgb(1,2,3)')).toBeNull();
    expect(parseColor('#ggg')).toBeNull();
    expect(parseColor(42)).toBeNull();
    expect(parseColor(undefined)).toBeNull();
  });

  it('withAlpha arma el rgba para el lienzo y usa blanco si el color no se lee', () => {
    expect(withAlpha('#ff8000', 0.5)).toBe('rgba(255,128,0,0.5)');
    expect(withAlpha('x', 1)).toBe('rgba(255,255,255,1)');
  });

  it('hsl y mezcla son coherentes', () => {
    expect(toHex(mixColors([0, 0, 0], [255, 255, 255], 0.5))).toBe('#808080');
    expect(toHex(fromHsl(...toHsl([200, 100, 50])))).toBe('#c86432');
  });
});

describe('lista de miniaturas', () => {
  const items = [
    { image: 'a.png', label: 'Alfa' },
    { image: 'b.png', thumb: 'b-small.png' },
    { image: 'c.png', label: 'Gamma' },
  ];
  const setup = (selected = 0) => {
    document.body.innerHTML = '<div id="m"></div>';
    const mount = document.getElementById('m') as HTMLElement;
    const picked: number[] = [];
    const list = createShowcaseList(mount, 'right', resolveTheme(), true, (i) => picked.push(i));
    list.setItems(items, selected);
    const root = mount.querySelector('.ao-showcase-list') as HTMLElement;
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('.ao-showcase-list__item')];
    return { mount, list, root, buttons, picked };
  };

  it('pinta una miniatura por objeto, con la miniatura propia si la hay, y marca el que se ve', () => {
    const { buttons, root } = setup(1);
    expect(root.getAttribute('data-side')).toBe('right');
    expect(buttons).toHaveLength(3);
    expect(buttons.map((b) => b.querySelector('img')?.getAttribute('src'))).toEqual(['a.png', 'b-small.png', 'c.png']);
    expect(buttons.map((b) => b.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect(buttons.map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('el nombre del objeto es su título y su etiqueta; sin nombre, su posición', () => {
    const { buttons } = setup();
    expect(buttons[0]?.getAttribute('aria-label')).toBe('Alfa');
    expect(buttons[0]?.title).toBe('Alfa');
    expect(buttons[1]?.getAttribute('aria-label')).toBe('#2');
  });

  it('tocar una miniatura avisa cuál; setIndex mueve la marca sin avisar', () => {
    const { buttons, list, picked } = setup();
    buttons[2]?.click();
    expect(picked).toEqual([2]);
    list.setIndex(2);
    expect(buttons.map((b) => b.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true']);
    list.setIndex(9);
    list.setIndex(-1);
    expect(picked).toEqual([2]);
    expect(buttons[2]?.getAttribute('aria-selected')).toBe('true');
  });

  it('las flechas del teclado cambian de objeto y dan la vuelta', () => {
    const { root, picked } = setup(2);
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(picked).toEqual([0, 1]);
  });

  it('con un solo objeto (o ninguno) la lista se oculta', () => {
    const { list, root } = setup();
    list.setItems([items[0]!], 0);
    expect(root.hidden).toBe(true);
    list.setItems([], 0);
    expect(root.hidden).toBe(true);
    list.setItems(items, 0);
    expect(root.hidden).toBe(false);
  });

  it('pasa a fila abajo si el contenedor es angosto, y dispose la quita', () => {
    const { list, root, mount } = setup();
    list.setWidth(COMPACT_BELOW - 1);
    expect(root.hasAttribute('data-compact')).toBe(true);
    expect(root.getAttribute('aria-orientation')).toBe('horizontal');
    list.setWidth(COMPACT_BELOW);
    expect(root.hasAttribute('data-compact')).toBe(false);
    list.dispose();
    expect(mount.querySelector('.ao-showcase-list')).toBeNull();
  });

  /** Simula las medidas de la lista (happy-dom no hace layout). */
  const measure = (scroller: HTMLElement, m: { client: number; total: number; at: number }): void => {
    Object.defineProperty(scroller, 'clientHeight', { value: m.client, configurable: true });
    Object.defineProperty(scroller, 'scrollHeight', { value: m.total, configurable: true });
    Object.defineProperty(scroller, 'scrollTop', { value: m.at, configurable: true, writable: true });
    scroller.dispatchEvent(new Event('scroll'));
  };

  it('muestra una flecha solo del lado donde hay más miniaturas', () => {
    const { root } = setup();
    const scroller = root.querySelector('.ao-showcase-list__scroll') as HTMLElement;
    const up = root.querySelector('[data-dir=previous]') as HTMLElement;
    const down = root.querySelector('[data-dir=next]') as HTMLElement;
    measure(scroller, { client: 300, total: 300, at: 0 });
    expect(root.hasAttribute('data-overflow')).toBe(false);
    measure(scroller, { client: 300, total: 900, at: 0 });
    expect(root.hasAttribute('data-overflow')).toBe(true);
    expect(up.hasAttribute('data-off')).toBe(true);
    expect(down.hasAttribute('data-off')).toBe(false);
    measure(scroller, { client: 300, total: 900, at: 300 });
    expect(up.hasAttribute('data-off')).toBe(false);
    expect(down.hasAttribute('data-off')).toBe(false);
    measure(scroller, { client: 300, total: 900, at: 600 });
    expect(up.hasAttribute('data-off')).toBe(false);
    expect(down.hasAttribute('data-off')).toBe(true);
  });

  it('las flechas desplazan la lista casi una página', () => {
    const { root } = setup();
    const scroller = root.querySelector('.ao-showcase-list__scroll') as HTMLElement;
    const calls: unknown[] = [];
    scroller.scrollBy = ((options: unknown) => calls.push(options)) as typeof scroller.scrollBy;
    measure(scroller, { client: 300, total: 900, at: 300 });
    (root.querySelector('[data-dir=next]') as HTMLElement).click();
    (root.querySelector('[data-dir=previous]') as HTMLElement).click();
    expect(calls).toEqual([
      { top: 240, behavior: 'auto' },
      { top: -240, behavior: 'auto' },
    ]);
  });

  it('las flechas no son paradas de teclado ni se leen (el teclado y los lectores usan las miniaturas)', () => {
    const { root } = setup();
    const arrows = [...root.querySelectorAll<HTMLElement>('.ao-showcase-list__more')];
    expect(arrows).toHaveLength(2);
    arrows.forEach((arrow) => {
      expect(arrow.getAttribute('tabindex')).toBe('-1');
      expect(arrow.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('un lote nuevo reemplaza las miniaturas y respeta el índice', () => {
    const { list, root } = setup();
    list.setItems([{ image: 'x.png' }, { image: 'y.png' }], 5);
    const buttons = [...root.querySelectorAll('.ao-showcase-list__item')];
    expect(buttons).toHaveLength(2);
    expect(buttons[1]?.getAttribute('aria-selected')).toBe('true');
  });
});

describe('barra de controles', () => {
  const setup = (edge: 'top' | 'bottom' = 'bottom', labels = {}) => {
    document.body.innerHTML = '<div id="m"></div>';
    const mount = document.getElementById('m') as HTMLElement;
    const calls: string[] = [];
    const controls = createShowcaseControls(mount, { [edge]: true }, resolveTheme(), true, labels, {
      previous: () => calls.push('prev'),
      next: () => calls.push('next'),
      select: (i) => calls.push(`select${i}`),
    });
    const root = mount.querySelector('.ao-showcase-controls') as HTMLElement;
    return { mount, controls, root, calls };
  };

  it('dibuja un punto por objeto y marca el actual', () => {
    const { controls, root } = setup();
    controls.setState(2, 4);
    const dots = [...root.querySelectorAll('.ao-showcase-controls__dot')];
    expect(dots).toHaveLength(4);
    expect(dots.map((d) => d.getAttribute('aria-current'))).toEqual(['false', 'false', 'true', 'false']);
    expect(root.querySelector('.ao-showcase-controls__count')).toBeNull();
  });

  it('con más de MAX_DOTS objetos muestra el contador en vez de los puntos', () => {
    const { controls, root } = setup();
    controls.setState(24, MAX_DOTS + 41);
    expect(root.querySelectorAll('.ao-showcase-controls__dot')).toHaveLength(0);
    expect(root.querySelector('.ao-showcase-controls__count')?.textContent).toBe(`25 / ${MAX_DOTS + 41}`);
    controls.setState(0, MAX_DOTS);
    expect(root.querySelectorAll('.ao-showcase-controls__dot')).toHaveLength(MAX_DOTS);
  });

  it('las flechas y los puntos avisan', () => {
    const { controls, root, calls } = setup();
    controls.setState(0, 3);
    const [previous, next] = root.querySelectorAll<HTMLButtonElement>('.ao-showcase-controls__arrow');
    previous?.click();
    next?.click();
    root.querySelectorAll<HTMLButtonElement>('.ao-showcase-controls__dot')[2]?.click();
    expect(calls).toEqual(['prev', 'next', 'select2']);
  });

  it('se oculta con uno o ningún objeto y vuelve con más', () => {
    const { controls, root } = setup();
    controls.setState(0, 1);
    expect(root.hidden).toBe(true);
    controls.setState(0, 0);
    expect(root.hidden).toBe(true);
    controls.setState(0, 2);
    expect(root.hidden).toBe(false);
  });

  it('usa los textos del anfitrión y, sin ellos, los de reserva en inglés', () => {
    const custom = setup('bottom', { previous: 'Anterior', next: 'Siguiente', position: (i: number, n: number) => `Objeto ${i} de ${n}` });
    custom.controls.setState(1, 3);
    const arrows = [...custom.root.querySelectorAll('.ao-showcase-controls__arrow')];
    expect(arrows.map((a) => a.getAttribute('aria-label'))).toEqual(['Anterior', 'Siguiente']);
    expect(custom.root.querySelectorAll('.ao-showcase-controls__dot')[1]?.getAttribute('aria-label')).toBe('Objeto 2 de 3');
    const plain = setup();
    plain.controls.setState(0, 3);
    expect([...plain.root.querySelectorAll('.ao-showcase-controls__arrow')].map((a) => a.getAttribute('aria-label'))).toEqual(['Previous', 'Next']);
    expect(plain.root.querySelector('.ao-showcase-controls__dot')?.getAttribute('aria-label')).toBe('1 / 3');
  });

  it('con las dos barras (arriba y abajo) se dibujan ambas, sincronizadas y con un solo <style>', () => {
    document.body.innerHTML = '<div id="m"></div>';
    const mount = document.getElementById('m') as HTMLElement;
    const controls = createShowcaseControls(mount, { top: true, bottom: true }, resolveTheme(), true, {}, { previous: () => undefined, next: () => undefined, select: () => undefined });
    controls.setState(1, 3);
    const bars = [...mount.querySelectorAll('.ao-showcase-controls')];
    expect(bars.map((b) => b.getAttribute('data-edge'))).toEqual(['top', 'bottom']);
    bars.forEach((bar) => expect(bar.querySelectorAll('.ao-showcase-controls__dot')[1]?.getAttribute('aria-current')).toBe('true'));
    expect(mount.querySelectorAll('style')).toHaveLength(1);
    controls.dispose();
    expect(mount.children).toHaveLength(0);
  });

  it('sin barras no dibuja nada y reserva espacio solo de las que hay y con más de un objeto', () => {
    document.body.innerHTML = '<div id="m"></div>';
    const mount = document.getElementById('m') as HTMLElement;
    const none = createShowcaseControls(mount, {}, resolveTheme(), true, {}, { previous: () => undefined, next: () => undefined, select: () => undefined });
    none.setState(0, 5);
    expect(mount.querySelector('.ao-showcase-controls')).toBeNull();
    expect(none.reserved(5)).toEqual({ top: 0, bottom: 0 });
    const both = createShowcaseControls(mount, { top: true, bottom: true }, resolveTheme(), true, {}, { previous: () => undefined, next: () => undefined, select: () => undefined });
    expect(both.reserved(5)).toEqual({ top: BAR_PX, bottom: BAR_PX });
    expect(both.reserved(1)).toEqual({ top: 0, bottom: 0 });
    const bottomOnly = createShowcaseControls(mount, { bottom: true }, resolveTheme(), true, {}, { previous: () => undefined, next: () => undefined, select: () => undefined });
    expect(bottomOnly.reserved(5)).toEqual({ top: 0, bottom: BAR_PX });
  });

  it('la de abajo se sube con setLift y la de arriba lo ignora; dispose la quita', () => {
    const bottom = setup('bottom');
    bottom.controls.setLift(86);
    expect(bottom.root.style.bottom).toBe('102px');
    bottom.controls.setLift(-5);
    expect(bottom.root.style.bottom).toBe('16px');
    bottom.controls.dispose();
    expect(bottom.mount.querySelector('.ao-showcase-controls')).toBeNull();
    const top = setup('top');
    top.controls.setLift(86);
    expect(top.root.style.bottom).toBe('');
    expect(top.root.getAttribute('data-edge')).toBe('top');
  });
});

describe('objetos que no son cartas', () => {
  it('la carta siempre mide lo mismo, sea cual sea la proporción', () => {
    expect(objectSize('card', 3)).toEqual({ w: CARD_W, h: CARD_H });
  });

  it('un producto cabe en la caja máxima conservando su proporción', () => {
    for (const ratio of [0.5, 1, 1.6, 4]) {
      const { w, h } = objectSize('product', ratio);
      expect(w).toBeLessThanOrEqual(PRODUCT_MAX_W + 1e-9);
      expect(h).toBeLessThanOrEqual(PRODUCT_MAX_H + 1e-9);
      expect(w / h).toBeCloseTo(ratio, 6);
    }
  });

  it('una proporción inválida o extrema se acota', () => {
    expect(objectSize('product', 0)).toEqual(objectSize('product', 63 / 88));
    expect(objectSize('product', Number.NaN).w).toBeGreaterThan(0);
    const wide = objectSize('product', 99);
    expect(wide.w / wide.h).toBeCloseTo(5, 6);
  });

  it('describeObject usa el label y, si no, la placa', () => {
    expect(describeObject({ label: ' Booster Bundle ', plaque: 'x' })).toBe('Booster Bundle');
    expect(describeObject({ plaque: 'Alakazam\nBase Set' })).toBe('Alakazam · Base Set');
    expect(describeObject({})).toBe('');
  });
});

describe('modo mínimo (show.room)', () => {
  it('por defecto se dibuja todo', () => {
    expect(resolveShow(undefined)).toEqual({ room: true, banners: true, ropes: true, beam: true, dust: true });
  });

  it('sin sala no hay banderas ni cuerdas aunque se pidan', () => {
    const show = resolveShow({ room: false, banners: true, ropes: true });
    expect(show.room).toBe(false);
    expect(show.banners).toBe(false);
    expect(show.ropes).toBe(false);
    expect(show.beam).toBe(true);
  });

  it('low apaga el polvo y cada elemento se apaga solo', () => {
    expect(resolveShow(undefined, true).dust).toBe(false);
    expect(resolveShow({ beam: false }).beam).toBe(false);
    expect(resolveShow({ banners: false }).ropes).toBe(true);
  });
});

describe('resolveInset y sideFrame', () => {
  it('lo que no es un número positivo cuenta como 0', () => {
    expect(resolveInset({ left: 40, right: 360 })).toEqual({ left: 40, right: 360 });
    expect(resolveInset({ left: -5, right: Number.NaN })).toEqual({ left: 0, right: 0 });
    expect(resolveInset(undefined)).toEqual({ left: 0, right: 0 });
    expect(resolveInset({ left: '40' as unknown as number })).toEqual({ left: 0, right: 0 });
  });

  it('el espacio libre baja lo tapado y el centro se corre hacia él', () => {
    expect(sideFrame(1000, 0, 0)).toEqual({ free: 1000, offset: 0 });
    expect(sideFrame(1000, 0, 360)).toEqual({ free: 640, offset: -180 });
    expect(sideFrame(1000, 100, 0)).toEqual({ free: 900, offset: 50 });
    expect(sideFrame(1000, 100, 360)).toEqual({ free: 540, offset: -130 });
  });

  it('nunca deja menos del 40 % del ancho y el corrimiento no se sale de lo tapado', () => {
    const { free, offset } = sideFrame(1000, 0, 900);
    expect(free).toBe(400);
    expect(offset).toBe(-300);
    expect(sideFrame(0, 10, 10).free).toBeGreaterThan(0);
  });
});
