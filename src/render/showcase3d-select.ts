/**
 * Tocar el objeto de la vitrina 3D (la carta o el producto, no la sala ni el cristal): `onSelect(index)` avisa al anfitrión, que suele abrir el
 * detalle del objeto. Es opcional (`onSelect` en las opciones). Un clic es un toque corto casi sin movimiento: arrastrar o inclinar con el puntero
 * no cuenta. El cursor pasa a «mano» solo cuando el puntero está sobre el objeto, y con el teclado el canvas es un botón (Enter o espacio).
 */
import type { ThreeNamespace } from './carousel3d-parts';

/** Movimiento máximo (px) entre apretar y soltar para que cuente como clic. */
export const CLICK_SLOP_PX = 6;
/** Tiempo máximo (ms) entre apretar y soltar para que cuente como clic. */
export const CLICK_MAX_MS = 600;

/** Un toque cuenta como clic si duró poco y se movió poco; si no, fue un arrastre. */
export function isClick(downX: number, downY: number, upX: number, upY: number, elapsedMs: number): boolean {
  return elapsedMs >= 0 && elapsedMs <= CLICK_MAX_MS && Math.hypot(upX - downX, upY - downY) <= CLICK_SLOP_PX;
}

export interface ShowcaseSelect {
  dispose(): void;
}

export function createShowcaseSelect(
  THREE: ThreeNamespace,
  canvas: HTMLCanvasElement,
  camera: any,
  target: any,
  /** El objeto está a la vista (no antes de la entrada ni mientras se hunde para cambiarlo). */
  isShown: () => boolean,
  onSelect: () => void,
): ShowcaseSelect {
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector2();

  const over = (event: PointerEvent): boolean => {
    const rect = canvas.getBoundingClientRect();
    if (!isShown() || rect.width <= 0 || rect.height <= 0) {
      return false;
    }
    point.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(point, camera);
    return raycaster.intersectObject(target, true).length > 0;
  };

  let down: { x: number; y: number; at: number } | null = null;
  const onDown = (event: PointerEvent): void => {
    down = { x: event.clientX, y: event.clientY, at: event.timeStamp };
  };
  const onUp = (event: PointerEvent): void => {
    const start = down;
    down = null;
    if (start && isClick(start.x, start.y, event.clientX, event.clientY, event.timeStamp - start.at) && over(event)) {
      onSelect();
    }
  };
  const onMove = (event: PointerEvent): void => {
    // Con el dedo no hay «pasar por encima»: se ahorra el rayo en cada movimiento.
    if (event.pointerType === 'touch') {
      return;
    }
    canvas.style.cursor = over(event) ? 'pointer' : '';
  };
  const onLeave = (): void => {
    canvas.style.cursor = '';
    down = null;
  };
  const onKey = (event: KeyboardEvent): void => {
    if ((event.key === 'Enter' || event.key === ' ') && isShown()) {
      event.preventDefault();
      onSelect();
    }
  };

  canvas.setAttribute('role', 'button');
  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointercancel', onLeave);
  canvas.addEventListener('keydown', onKey);

  return {
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointercancel', onLeave);
      canvas.removeEventListener('keydown', onKey);
      canvas.style.cursor = '';
    },
  };
}
