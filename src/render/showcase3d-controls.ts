/**
 * Controles de la vitrina 3D: una barra (abajo, arriba o en ambos bordes) con «anterior», los puntos de paginación (o «n / total» si son muchos) y «siguiente», para que
 * se note que hay más objetos y se pueda pasar de uno a otro. Es DOM sobre el contenedor, con los colores del tema; opcional (`controls` en
 * las opciones) y se oculta sola si hay un solo objeto.
 */
import type { ResolvedShowcaseTheme } from './showcase3d-theme';
import { withAlpha } from './showcase3d-theme';
import { el } from './dom';
import { BAR_PX } from './showcase3d-config';

/** Textos de los controles (accesibilidad y contador); sin ellos, en inglés. */
export interface ShowcaseLabels {
  previous?: string;
  next?: string;
  /** Texto de «el objeto `index` (desde 1) de `total`»: el de cada punto para lectores de pantalla y el del contador. */
  position?(index: number, total: number): string;
}

/** Qué barras se dibujan: arriba, abajo o las dos. */
export interface ShowcaseControlEdges {
  top?: boolean;
  bottom?: boolean;
}

export interface ShowcaseControls {
  /** Cuál objeto se ve y cuántos hay (las barras se ocultan con uno solo). */
  setState(index: number, total: number): void;
  /** Sube la barra de abajo `px` píxeles (para no encimarse con la lista cuando esta va abajo). */
  setLift(px: number): void;
  /** Cuánto espacio (px) ocupan arriba y abajo con `total` objetos, para encuadrar la escena en lo que queda. */
  reserved(total: number): { top: number; bottom: number };
  dispose(): void;
}

/** Hasta cuántos objetos se dibujan como puntos; con más se muestra el contador «n / total». */
export const MAX_DOTS = 9;

const CHEVRON = (points: string): string =>
  `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="${points}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const css = (theme: ResolvedShowcaseTheme, reduced: boolean): string => `
.ao-showcase-controls{position:absolute;z-index:2;left:50%;translate:-50% 0;display:flex;align-items:center;gap:14px;padding:6px 8px;border-radius:999px;background:${withAlpha(theme.background, 0.55)};border:1px solid ${withAlpha(theme.metal, 0.28)};color:${theme.metalLight};font:600 13px/1 system-ui,sans-serif}
.ao-showcase-controls[hidden]{display:none}
.ao-showcase-controls[data-edge=bottom]{bottom:16px}
.ao-showcase-controls[data-edge=top]{top:16px}
.ao-showcase-controls__arrow{display:grid;place-items:center;width:34px;height:34px;padding:0;border-radius:50%;border:1.5px solid ${withAlpha(theme.metal, 0.6)};background:${withAlpha(theme.primary, 0.7)};color:inherit;cursor:pointer;${reduced ? '' : 'transition:background .2s,border-color .2s;'}}
.ao-showcase-controls__arrow:hover,.ao-showcase-controls__arrow:focus-visible{background:${withAlpha(theme.primary, 1)};border-color:${theme.metal};outline:none}
.ao-showcase-controls__dots{display:flex;align-items:center;gap:8px;min-width:40px;justify-content:center}
.ao-showcase-controls__dot{width:9px;height:9px;padding:0;border:0;border-radius:999px;background:${withAlpha(theme.metalLight, 0.35)};cursor:pointer;${reduced ? '' : 'transition:width .2s,background .2s;'}}
.ao-showcase-controls__dot:hover,.ao-showcase-controls__dot:focus-visible{background:${withAlpha(theme.metalLight, 0.7)};outline:none}
.ao-showcase-controls__dot[aria-current=true]{width:24px;background:${theme.metal}}
.ao-showcase-controls__count{min-width:56px;text-align:center;font-variant-numeric:tabular-nums}
`;

export function createShowcaseControls(
  mount: HTMLElement,
  edges: ShowcaseControlEdges,
  theme: ResolvedShowcaseTheme,
  reduced: boolean,
  labels: ShowcaseLabels,
  handlers: { previous(): void; next(): void; select(index: number): void },
): ShowcaseControls {
  const doc = mount.ownerDocument;
  const position = labels.position ?? ((index: number, total: number): string => `${index} / ${total}`);
  const style = doc.createElement('style');
  style.textContent = css(theme, reduced);
  mount.append(style);

  const build = (edge: 'top' | 'bottom'): { root: HTMLElement; middle: HTMLElement } => {
    const root = el(doc, 'div', 'ao-showcase-controls', { role: 'group', 'data-edge': edge });
    const previous = el(doc, 'button', 'ao-showcase-controls__arrow', { type: 'button', 'aria-label': labels.previous ?? 'Previous' });
    previous.innerHTML = CHEVRON('M15 5 8 12l7 7');
    const next = el(doc, 'button', 'ao-showcase-controls__arrow', { type: 'button', 'aria-label': labels.next ?? 'Next' });
    next.innerHTML = CHEVRON('m9 5 7 7-7 7');
    const middle = el(doc, 'div', 'ao-showcase-controls__dots');
    root.append(previous, middle, next);
    mount.append(root);
    previous.addEventListener('click', () => handlers.previous());
    next.addEventListener('click', () => handlers.next());
    return { root, middle };
  };
  const bars = (['top', 'bottom'] as const).filter((edge) => edges[edge]).map((edge) => ({ edge, ...build(edge) }));
  let several = false;

  const fill = (middle: HTMLElement, index: number, total: number): void => {
    middle.replaceChildren();
    if (total > MAX_DOTS) {
      const count = el(doc, 'span', 'ao-showcase-controls__count');
      count.textContent = `${index + 1} / ${total}`;
      count.setAttribute('aria-live', 'polite');
      count.setAttribute('aria-label', position(index + 1, total));
      middle.append(count);
      return;
    }
    for (let i = 0; i < total; i++) {
      const dot = el(doc, 'button', 'ao-showcase-controls__dot', { type: 'button', 'aria-label': position(i + 1, total) });
      dot.setAttribute('aria-current', String(i === index));
      dot.addEventListener('click', () => handlers.select(i));
      middle.append(dot);
    }
  };

  return {
    setState(index, total) {
      several = total > 1;
      const current = Math.max(0, Math.min(total - 1, index));
      bars.forEach(({ root, middle }) => {
        root.hidden = !several;
        if (several) {
          root.setAttribute('aria-label', position(current + 1, total));
          fill(middle, current, total);
        } else {
          middle.replaceChildren();
        }
      });
    },
    setLift(px) {
      bars.forEach(({ edge, root }) => {
        if (edge === 'bottom') {
          root.style.bottom = `${16 + Math.max(0, px)}px`;
        }
      });
    },
    reserved(total) {
      const shown = total > 1;
      return { top: shown && edges.top ? BAR_PX : 0, bottom: shown && edges.bottom ? BAR_PX : 0 };
    },
    dispose() {
      bars.forEach(({ root }) => root.remove());
      style.remove();
    },
  };
}
