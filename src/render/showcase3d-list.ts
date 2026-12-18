/**
 * Lista de miniaturas de la vitrina 3D: todos los objetos del lote en una columna al costado (o en una fila abajo si el contenedor es angosto),
 * con el que está en la vitrina marcado. Tocar uno lo muestra; con el teclado, las flechas cambian de objeto. Si no caben todas, aparecen
 * flechas en los extremos (solo del lado donde hay más) que además desplazan la lista. Es DOM sobre el contenedor,
 * con los colores del tema; es opcional (`list` en las opciones) y se oculta sola si hay un solo objeto.
 */
import type { ResolvedShowcaseTheme } from './showcase3d-theme';
import { withAlpha } from './showcase3d-theme';
import { el } from './dom';

export interface ShowcaseListItem {
  image: string;
  /** Miniatura más liviana que la imagen completa. */
  thumb?: string;
  /** Nombre del objeto: se usa como título y para lectores de pantalla. */
  label?: string;
}

export interface ShowcaseList {
  /** Marca cuál es el objeto que se ve en la vitrina. */
  setIndex(index: number): void;
  /** Reemplaza los objetos de la lista (otro lote). */
  setItems(items: readonly ShowcaseListItem[], index: number): void;
  /** El contenedor cambió de tamaño: pasa a fila abajo si es angosto. */
  setWidth(width: number): void;
  dispose(): void;
}

/** Ancho (px) del contenedor por debajo del cual la lista pasa de columna al costado a fila abajo. */
export const COMPACT_BELOW = 640;

const ARROW = (points: string): string =>
  `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="${points}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const css = (theme: ResolvedShowcaseTheme, reduced: boolean): string => `
.ao-showcase-list{box-sizing:border-box;position:absolute;z-index:2;top:50%;translate:0 -50%;display:flex;flex-direction:column;gap:4px;max-height:78%;padding:6px 8px;border-radius:14px;background:${withAlpha(theme.background, 0.55)};border:1px solid ${withAlpha(theme.metal, 0.28)};touch-action:pan-y}
.ao-showcase-list[hidden]{display:none}
.ao-showcase-list[data-side=left]{left:14px}
.ao-showcase-list[data-side=right]{right:14px}
.ao-showcase-list[data-compact]{top:auto;bottom:12px;left:12px;right:12px;translate:none;flex-direction:row;max-height:none;max-width:calc(100% - 24px);margin-inline:auto;width:fit-content}
.ao-showcase-list__scroll{position:relative;display:flex;flex-direction:column;gap:10px;flex:1 1 auto;min-height:0;padding:3px;overflow:auto;scrollbar-width:none;overscroll-behavior:contain}
.ao-showcase-list__scroll::-webkit-scrollbar{display:none}
.ao-showcase-list[data-compact] .ao-showcase-list__scroll{flex-direction:row;overflow-x:auto;overflow-y:hidden;min-width:0}
.ao-showcase-list__more{flex:none;display:grid;place-items:center;height:22px;padding:0;border:0;border-radius:8px;background:transparent;color:${theme.metalLight};cursor:pointer;${reduced ? '' : 'transition:opacity .2s,background .2s;'}}
.ao-showcase-list__more:hover,.ao-showcase-list__more:focus-visible{background:${withAlpha(theme.primary, 0.9)};outline:none}
.ao-showcase-list__more[data-off]{visibility:hidden;pointer-events:none}
.ao-showcase-list:not([data-overflow]) .ao-showcase-list__more{display:none}
.ao-showcase-list[data-compact] .ao-showcase-list__more{height:auto;width:22px}
.ao-showcase-list[data-compact] .ao-showcase-list__more svg{rotate:-90deg}
.ao-showcase-list__item{flex:none;width:58px;aspect-ratio:63/88;padding:0;border:2px solid ${withAlpha(theme.metal, 0.3)};border-radius:8px;overflow:hidden;background:${theme.primary};cursor:pointer;opacity:.72;${reduced ? '' : 'transition:opacity .2s,transform .2s,border-color .2s,box-shadow .2s;'}}
.ao-showcase-list[data-compact] .ao-showcase-list__item{width:46px}
.ao-showcase-list__item:hover,.ao-showcase-list__item:focus-visible{opacity:1;outline:none}
.ao-showcase-list__item:focus-visible{border-color:${theme.metalLight}}
.ao-showcase-list__item[aria-selected=true]{opacity:1;border-color:${theme.metal};transform:scale(1.08);box-shadow:0 0 0 2px ${withAlpha(theme.metal, 0.35)},0 0 16px ${withAlpha(theme.glow, 0.55)}}
.ao-showcase-list__item img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
`;

export function createShowcaseList(
  mount: HTMLElement,
  side: 'left' | 'right',
  theme: ResolvedShowcaseTheme,
  reduced: boolean,
  onSelect: (index: number) => void,
): ShowcaseList {
  const doc = mount.ownerDocument;
  const root = el(doc, 'div', 'ao-showcase-list', { role: 'listbox', 'aria-orientation': 'vertical', 'data-side': side });
  const style = doc.createElement('style');
  style.textContent = css(theme, reduced);
  const scroller = el(doc, 'div', 'ao-showcase-list__scroll');
  const more = (direction: -1 | 1): HTMLButtonElement => {
    const button = el(doc, 'button', 'ao-showcase-list__more', { type: 'button', tabindex: '-1', 'aria-hidden': 'true', 'data-dir': direction < 0 ? 'previous' : 'next' });
    button.innerHTML = ARROW(direction < 0 ? 'm5 15 7-7 7 7' : 'm5 9 7 7 7-7');
    return button;
  };
  const toStart = more(-1);
  const toEnd = more(1);
  root.append(style, toStart, scroller, toEnd);
  mount.append(root);
  let buttons: HTMLButtonElement[] = [];
  let selected = 0;

  /** Muestra cada flecha solo si hay más miniaturas de ese lado (y las dos se quitan si todas caben). */
  const updateMore = (): void => {
    const horizontal = root.hasAttribute('data-compact');
    const size = horizontal ? scroller.clientWidth : scroller.clientHeight;
    const total = horizontal ? scroller.scrollWidth : scroller.scrollHeight;
    const at = horizontal ? scroller.scrollLeft : scroller.scrollTop;
    root.toggleAttribute('data-overflow', total > size + 1);
    toStart.toggleAttribute('data-off', at <= 1);
    toEnd.toggleAttribute('data-off', at + size >= total - 1);
  };
  const page = (direction: -1 | 1): void => {
    const horizontal = root.hasAttribute('data-compact');
    const amount = direction * (horizontal ? scroller.clientWidth : scroller.clientHeight) * 0.8;
    scroller.scrollBy({ [horizontal ? 'left' : 'top']: amount, behavior: reduced ? 'auto' : 'smooth' });
  };
  toStart.addEventListener('click', () => page(-1));
  toEnd.addEventListener('click', () => page(1));
  scroller.addEventListener('scroll', updateMore, { passive: true });

  /** Desplaza solo la lista (no la página) lo justo para que la miniatura quede a la vista. */
  const keepVisible = (button: HTMLElement): void => {
    const horizontal = root.hasAttribute('data-compact');
    const start = horizontal ? button.offsetLeft : button.offsetTop;
    const length = horizontal ? button.offsetWidth : button.offsetHeight;
    const size = horizontal ? scroller.clientWidth : scroller.clientHeight;
    const at = horizontal ? scroller.scrollLeft : scroller.scrollTop;
    const margin = 12;
    let target = at;
    if (start - margin < at) {
      target = start - margin;
    } else if (start + length + margin > at + size) {
      target = start + length + margin - size;
    }
    if (target !== at && typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ [horizontal ? 'left' : 'top']: Math.max(0, target), behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  const paint = (): void => {
    buttons.forEach((button, i) => {
      const on = i === selected;
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
    });
    const current = buttons[selected];
    if (current) {
      keepVisible(current);
    }
  };

  const onKey = (event: KeyboardEvent): void => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0 || buttons.length < 2) {
      return;
    }
    event.preventDefault();
    const next = (selected + step + buttons.length) % buttons.length;
    onSelect(next);
    buttons[next]?.focus();
  };
  root.addEventListener('keydown', onKey);

  const api: ShowcaseList = {
    setItems(items, index) {
      buttons.forEach((button) => button.remove());
      buttons = items.map((item, i) => {
        const button = el(doc, 'button', 'ao-showcase-list__item', { type: 'button', role: 'option' });
        const name = item.label?.trim();
        button.title = name ?? '';
        button.setAttribute('aria-label', name || `#${i + 1}`);
        const img = el(doc, 'img', undefined, { src: item.thumb ?? item.image, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' });
        button.append(img);
        button.addEventListener('click', () => onSelect(i));
        scroller.append(button);
        return button;
      });
      selected = Math.max(0, Math.min(buttons.length - 1, index));
      // Con un solo objeto no hay nada que elegir.
      root.hidden = buttons.length < 2;
      paint();
      updateMore();
    },
    setIndex(index) {
      if (index >= 0 && index < buttons.length && index !== selected) {
        selected = index;
        paint();
      }
    },
    setWidth(width) {
      const compact = width > 0 && width < COMPACT_BELOW;
      root.toggleAttribute('data-compact', compact);
      root.setAttribute('aria-orientation', compact ? 'horizontal' : 'vertical');
      updateMore();
    },
    dispose() {
      root.removeEventListener('keydown', onKey);
      scroller.removeEventListener('scroll', updateMore);
      root.remove();
      buttons = [];
    },
  };
  return api;
}
