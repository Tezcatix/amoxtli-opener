/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Piezas de la vitrina 3D que no guardan estado: textos de la placa, curva de las cuerdas, distancia de la cámara, texturas dibujadas en un
 * lienzo (placa, bandera, piso, fondo, brillo) y los shaders del cristal y del haz de luz. Reciben el espacio de nombres de three.js.
 */
import { CARD_H, CARD_RATIO, CARD_W, MIN_FREE, PRODUCT_MAX_H, PRODUCT_MAX_W, VIEW_H, VIEW_W } from './showcase3d-config';
import type { ThreeNamespace } from './carousel3d-parts';
import type { ResolvedShowcaseTheme } from './showcase3d-theme';
import { withAlpha } from './showcase3d-theme';

/** Líneas máximas y largo máximo de cada una en la placa: lo que sobre se corta, para que un texto largo no rompa el dibujo. */
const PLAQUE_MAX_LINES = 2;
const PLAQUE_MAX_CHARS = 60;

/** Normaliza el texto de la placa: acepta una cadena (con `\n`) o una lista; quita vacíos y recorta largo y cantidad de líneas. */
export function plaqueLines(plaque: string | readonly string[] | undefined | null): string[] {
  if (plaque === undefined || plaque === null) {
    return [];
  }
  const raw = typeof plaque === 'string' ? plaque.split('\n') : [...plaque];
  return raw
    .map((line) => (typeof line === 'string' ? line.trim() : ''))
    .filter((line) => line.length > 0)
    .slice(0, PLAQUE_MAX_LINES)
    .map((line) => (line.length > PLAQUE_MAX_CHARS ? `${line.slice(0, PLAQUE_MAX_CHARS - 1)}…` : line));
}

/** Qué es lo que se muestra: una carta (con marco y brillo) o un producto (un sobre, una caja…: su silueta tal cual, sin marco). */
export type ShowcaseKind = 'card' | 'product';

/** Tamaño del objeto en la escena. La carta siempre mide lo mismo; un producto cabe en una caja máxima según su proporción (ancho / alto). */
export function objectSize(kind: ShowcaseKind, ratio: number): { w: number; h: number } {
  if (kind === 'card') {
    return { w: CARD_W, h: CARD_H };
  }
  const r = Number.isFinite(ratio) && ratio > 0 ? Math.min(5, Math.max(0.2, ratio)) : CARD_RATIO;
  const h = Math.min(PRODUCT_MAX_H, PRODUCT_MAX_W / r);
  return { w: h * r, h };
}

/** Texto que describe el objeto a un lector de pantalla: su `label` o, si no, las líneas de la placa. */
export function describeObject(card: { label?: string; plaque?: string | readonly string[] }): string {
  const label = card.label?.trim();
  return label ? label : plaqueLines(card.plaque).join(' · ');
}

/**
 * Carga la imagen de un producto conservando su proporción natural (o la que se pida) y su transparencia, sin recortarla.
 * Devuelve la textura y la proporción que se usó.
 */
export function loadProduct(THREE: ThreeNamespace, src: string, ratio: number | undefined, maxAnisotropy: number, longSide = 768): Promise<{ texture: any; ratio: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const natural = image.naturalWidth > 0 && image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : CARD_RATIO;
      const used = ratio && ratio > 0 ? ratio : natural;
      const width = Math.round(used >= 1 ? longSide : longSide * used);
      const height = Math.round(used >= 1 ? longSide / used : longSide);
      const { canvas, ctx } = canvasOf(width, height);
      ctx?.drawImage(image, 0, 0, width, height);
      const texture = textureOf(THREE, canvas);
      texture.anisotropy = maxAnisotropy;
      resolve({ texture, ratio: used });
    };
    image.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    image.src = src;
  });
}

/** Puntos de una cuerda que cuelga entre dos postes: una parábola con la panza (`sag`) en el punto medio. */
export function ropePoints(from: readonly [number, number, number], to: readonly [number, number, number], sag: number, segments = 12): [number, number, number][] {
  const points: [number, number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    points.push([
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
      from[2] + (to[2] - from[2]) * t,
    ]);
  }
  return points;
}

/** A qué distancia poner la cámara para que se vea siempre el pedestal completo, también en pantallas angostas (el ancho manda). */
export function cameraDistance(aspect: number, fovDegrees: number, needH = VIEW_H, needW = VIEW_W): number {
  const half = Math.tan((fovDegrees * Math.PI) / 360);
  const safeAspect = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  return Math.max(needH / 2 / half, needW / safeAspect / 2 / half);
}

const canvasOf = (width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
};

const textureOf = (THREE: ThreeNamespace, canvas: HTMLCanvasElement): any => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** Placa dorada con el texto grabado; el tamaño de letra se ajusta para que la línea más larga quepa. */
export function plaqueTexture(THREE: ThreeNamespace, lines: readonly string[], theme: ResolvedShowcaseTheme): any {
  const width = 1024;
  const height = 224;
  const { canvas, ctx } = canvasOf(width, height);
  if (ctx) {
    const gold = ctx.createLinearGradient(0, 0, 0, height);
    gold.addColorStop(0, theme.metalLight);
    gold.addColorStop(0.45, theme.metal);
    gold.addColorStop(1, theme.metalDark);
    ctx.fillStyle = gold;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.85);
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, width - 32, height - 32);
    ctx.strokeStyle = withAlpha(theme.plaqueText, 0.7);
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, width - 52, height - 52);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const count = Math.max(1, lines.length);
    const lineHeight = (height - 70) / count;
    let size = Math.min(78, lineHeight * 0.82);
    ctx.font = `700 ${size}px system-ui, "Segoe UI", sans-serif`;
    const widest = lines.reduce((max, line) => Math.max(max, ctx.measureText(line).width), 0);
    const room = width - 150;
    if (widest > room) {
      size *= room / widest;
    }
    ctx.font = `700 ${size}px system-ui, "Segoe UI", sans-serif`;
    lines.forEach((line, i) => {
      const y = 35 + lineHeight * (i + 0.5);
      ctx.fillStyle = withAlpha(theme.metalLight, 0.7);
      ctx.fillText(line, width / 2 + 1.5, y + 2);
      ctx.fillStyle = theme.plaqueText;
      ctx.fillText(line, width / 2, y);
    });
  }
  return textureOf(THREE, canvas);
}

/**
 * Dibuja una bandera colgante (con la punta en V abajo) en un lienzo de `w × h`: fondo morado, borde dorado y un emblema al centro. Con
 * `emblem` (una imagen ya cargada) pone esa imagen; sin ella, un anillo con estrella. Lo de fuera de la bandera queda transparente.
 */
export function drawBanner(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ResolvedShowcaseTheme, emblem?: CanvasImageSource | null): void {
  const notch = h * 0.12;
  const shape = (inset: number): void => {
    ctx.beginPath();
    ctx.moveTo(inset, inset);
    ctx.lineTo(w - inset, inset);
    ctx.lineTo(w - inset, h - notch - inset * 0.5);
    ctx.lineTo(w / 2, h - inset);
    ctx.lineTo(inset, h - notch - inset * 0.5);
    ctx.closePath();
  };
  ctx.clearRect(0, 0, w, h);
  const fill = ctx.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, theme.bannerTop);
  fill.addColorStop(1, theme.bannerBottom);
  shape(2);
  ctx.fillStyle = fill;
  ctx.fill();
  shape(w * 0.045);
  ctx.strokeStyle = theme.metal;
  ctx.lineWidth = w * 0.03;
  ctx.stroke();
  const cx = w / 2;
  const cy = h * 0.4;
  const r = w * 0.26;
  if (emblem) {
    ctx.globalAlpha = 0.9;
    ctx.drawImage(emblem, cx - r, cy - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
    return;
  }
  ctx.strokeStyle = withAlpha(theme.metal, 0.85);
  ctx.lineWidth = w * 0.035;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = withAlpha(theme.metal, 0.85);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r * 0.62 : r * 0.26;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

/** Textura de la bandera (se vuelve a dibujar con `drawBanner` cuando llega el emblema). */
export function bannerTexture(THREE: ThreeNamespace, theme: ResolvedShowcaseTheme, emblem?: CanvasImageSource | null): any {
  const { canvas, ctx } = canvasOf(256, 640);
  if (ctx) {
    drawBanner(ctx, 256, 640, theme, emblem);
  }
  return textureOf(THREE, canvas);
}

/** Piso: un resplandor morado al centro que se pierde en negro y dos anillos dorados alrededor del pedestal. */
export function floorTexture(THREE: ThreeNamespace, theme: ResolvedShowcaseTheme): any {
  const size = 512;
  const { canvas, ctx } = canvasOf(size, size);
  if (ctx) {
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, theme.floorCenter);
    g.addColorStop(0.45, theme.floorMid);
    g.addColorStop(1, theme.floorEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.lineWidth = 3;
    [0.3, 0.34, 0.5].forEach((ring, i) => {
      ctx.strokeStyle = withAlpha(theme.metal, i === 2 ? 0.18 : 0.55);
      ctx.beginPath();
      ctx.arc(half, half, half * ring, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  return textureOf(THREE, canvas);
}

/** Fondo de la sala: luz morada detrás del pedestal que se oscurece hacia los bordes. */
export function wallTexture(THREE: ThreeNamespace, theme: ResolvedShowcaseTheme): any {
  const { canvas, ctx } = canvasOf(512, 256);
  if (ctx) {
    const g = ctx.createRadialGradient(256, 150, 10, 256, 150, 300);
    g.addColorStop(0, theme.wallCenter);
    g.addColorStop(0.5, theme.wallMid);
    g.addColorStop(1, theme.wallEdge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  }
  return textureOf(THREE, canvas);
}

/** Banda de luz inclinada sobre fondo transparente: al desplazar su `offset.x` cruza la carta como un brillo de foil. */
export function sheenTexture(THREE: ThreeNamespace): any {
  const size = 256;
  const { canvas, ctx } = canvasOf(size, size);
  if (ctx) {
    const g = ctx.createLinearGradient(size * 0.3, 0, size * 0.7, size * 0.35);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return textureOf(THREE, canvas);
}

const SHAPE_VERTEX = `
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

export const GLASS_VERTEX = SHAPE_VERTEX;

/**
 * Cristal de la vitrina: casi transparente al centro y más claro hacia el borde (fresnel), con tiras de reflejo fijas en el frente
 * (`vUv.x` ≈ 0.92, 0.945 y 0.07 caen al frente del cilindro) y un destello (`uSweep`, 0..1) que lo cruza al encender la vitrina.
 */
export const GLASS_FRAGMENT = `
uniform vec3 uTint;
uniform float uOpacity;
uniform float uSweep;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main() {
  float facing = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
  float fres = pow(1.0 - facing, 2.2);
  float u = vUv.x;
  float strips = exp(-pow((u - 0.92) / 0.022, 2.0)) + exp(-pow((u - 0.945) / 0.007, 2.0)) * 0.8 + exp(-pow((u - 0.07) / 0.016, 2.0)) * 0.5;
  float fade = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
  float around = fract(u + 0.5) - 0.5;
  float sweep = uSweep > 0.0 && uSweep < 1.0 ? exp(-pow((around - mix(-0.3, 0.3, uSweep) - vUv.y * 0.06) / 0.03, 2.0)) : 0.0;
  float shine = clamp(strips * fade + sweep, 0.0, 1.5);
  float alpha = uOpacity * (0.02 + fres * 0.34 + shine * 0.4);
  vec3 color = mix(uTint, vec3(1.0), clamp(fres * 0.5 + shine, 0.0, 1.0));
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
}`;

export const BEAM_VERTEX = SHAPE_VERTEX;

/** Haz de luz que baja del techo sobre la vitrina: más fuerte arriba, se desvanece hacia abajo y en los bordes (cuando se ve de canto). */
export const BEAM_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main() {
  float facing = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
  float along = pow(clamp(vUv.y, 0.0, 1.0), 1.3);
  float a = uOpacity * along * pow(facing, 2.0);
  gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0));
}`;

/** Píxeles que tu interfaz tapa a los lados del contenedor (un panel encima de la vitrina, por ejemplo). */
export interface ShowcaseInset {
  left?: number;
  right?: number;
}

const sidePx = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);

/** Los píxeles tapados a cada lado: lo que no es un número positivo cuenta como 0. */
export function resolveInset(value: ShowcaseInset | null | undefined): { left: number; right: number } {
  return { left: sidePx(value?.left), right: sidePx(value?.right) };
}

/**
 * El ancho (px) que queda libre entre lo que se tapa a los lados (nunca menos de `MIN_FREE` del ancho, para que la escena no se vuelva diminuta) y
 * cuánto hay que correr el centro de la escena para que quede en ese espacio (+ es hacia la derecha).
 */
export function sideFrame(width: number, left: number, right: number): { free: number; offset: number } {
  const safe = width > 0 && Number.isFinite(width) ? width : 1;
  const free = Math.max(safe * MIN_FREE, safe - left - right);
  const reach = (safe - free) / 2;
  return { free, offset: Math.max(-reach, Math.min(reach, (left - right) / 2)) };
}
