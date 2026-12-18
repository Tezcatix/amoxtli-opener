/**
 * Tema de la vitrina 3D: lo que quien la usa puede cambiar (colores, emblema, imágenes propias y qué elementos se muestran) y cómo se
 * completa lo que no pase. Con un solo color (`primary`) se derivan la sala, el pedestal, las banderas, el cristal y las luces; el resto
 * de colores y recursos solo se pasa si se quiere algo distinto. Sin DOM ni three.js: se prueba solo.
 */

/**
 * Qué elementos se dibujan. `room: false` es el modo mínimo: sin pared, piso, banderas ni cuerdas, y con el fondo transparente, para que la
 * cúpula flote sobre el fondo de la página del anfitrión. Todo lo demás es `true` por defecto.
 */
export interface ShowcaseShow {
  room?: boolean;
  banners?: boolean;
  ropes?: boolean;
  beam?: boolean;
  dust?: boolean;
}

/** Lo que se dibuja de verdad, ya resuelto: sin sala no hay banderas ni cuerdas, y con `low` no hay polvo. */
export interface ResolvedShowcaseShow {
  room: boolean;
  banners: boolean;
  ropes: boolean;
  beam: boolean;
  dust: boolean;
}

export function resolveShow(show: ShowcaseShow | undefined, low = false): ResolvedShowcaseShow {
  const room = show?.room !== false;
  return {
    room,
    banners: room && show?.banners !== false,
    ropes: room && show?.ropes !== false,
    beam: show?.beam !== false,
    dust: show?.dust !== false && !low,
  };
}

export interface ShowcaseTheme {
  /** Color principal de la sala: pedestal, fondo, piso, banderas, cristal y luz de contorno se derivan de él. Def. '#4a2b86'. Solo se aceptan colores `#rgb` o `#rrggbb`. */
  primary?: string;
  /** Metal de los adornos: aros, tapas, postes, marco de la carta y placa. Def. dorado '#e0b04a'. */
  metal?: string;
  /** Cuerda de terciopelo. Def. '#8f1d2c'. */
  rope?: string;
  /** Color de la luz (haz y focos). Def. '#fff1cf'. */
  light?: string;
  /** Tinte del cristal. Def. se deriva de `primary`. */
  glass?: string;
  /** Color de fondo: pared, piso y niebla. Def. se deriva de `primary`, muy oscuro. */
  background?: string;
  /** Color de las banderas. Def. se deriva de `primary`. */
  banner?: string;
  /** Resplandor detrás de la carta cuando esta no trae `accent`. Def. se deriva de `metal`. */
  glow?: string;
  /** Imagen del emblema de las banderas (se dibuja en un círculo). Sin ella, un anillo con estrella del color del metal. */
  emblem?: string;
  /**
   * Imágenes propias que reemplazan las que la librería genera con los colores de arriba. La de la bandera puede tener forma propia
   * (lo transparente se recorta); `wall` es el fondo (proporción 2:1) y `floor` el piso (cuadrada, con el pedestal al centro).
   */
  images?: { wall?: string; floor?: string; banner?: string };
  /** Qué elementos de la sala se dibujan; todos por defecto (`dust` además se apaga solo con `low`). */
  show?: ShowcaseShow;
}

/** Colores ya completos que usa la escena. */
export interface ResolvedShowcaseTheme {
  primary: string;
  background: string;
  marble: string;
  wallCenter: string;
  wallMid: string;
  wallEdge: string;
  floorCenter: string;
  floorMid: string;
  floorEdge: string;
  bannerTop: string;
  bannerBottom: string;
  metal: string;
  metalLight: string;
  metalDark: string;
  plaqueText: string;
  rope: string;
  light: string;
  innerLight: string;
  glass: string;
  rim: string;
  ambient: string;
  hemiGround: string;
  glow: string;
  dust: string;
}

export const DEFAULT_PRIMARY = '#4a2b86';
export const DEFAULT_METAL = '#e0b04a';
export const DEFAULT_ROPE = '#8f1d2c';
export const DEFAULT_LIGHT = '#fff1cf';

type Rgb = readonly [number, number, number];

/** `#rgb` o `#rrggbb` a componentes 0..255; cualquier otra cosa (o un valor que no es texto) da `null`. */
export function parseColor(input: unknown): Rgb | null {
  if (typeof input !== 'string') {
    return null;
  }
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim());
  if (!match) {
    return null;
  }
  let hex = match[1] ?? '';
  if (hex.length === 3) {
    hex = [...hex].map((c) => c + c).join('');
  }
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

const clamp255 = (value: number): number => Math.max(0, Math.min(255, Math.round(value)));

export const toHex = (rgb: Rgb): string => `#${rgb.map((c) => clamp255(c).toString(16).padStart(2, '0')).join('')}`;

/** Mezcla dos colores (`t` = 0 da `a`, 1 da `b`). */
export function mixColors(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
/** Un color por defecto (siempre `#rrggbb` válido) como componentes. */
const rgb = (hex: string): Rgb => parseColor(hex) ?? BLACK;

/** `rgba(r, g, b, a)` de un color `#rrggbb` (blanco si no se puede leer); para dibujar en un lienzo. */
export function withAlpha(color: string, alpha: number): string {
  const [r, g, b] = parseColor(color) ?? WHITE;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Tono (0..360), saturación y luminosidad (0..1) de un color. */
export function toHsl([r, g, b]: Rgb): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return [0, 0, l];
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

export function fromHsl(h: number, s: number, l: number): Rgb {
  const hue = (((h % 360) + 360) % 360) / 360;
  const sat = Math.max(0, Math.min(1, s));
  const lum = Math.max(0, Math.min(1, l));
  if (sat === 0) {
    return [lum * 255, lum * 255, lum * 255];
  }
  const q = lum < 0.5 ? lum * (1 + sat) : lum + sat - lum * sat;
  const p = 2 * lum - q;
  const channel = (t: number): number => {
    const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (x < 1 / 6) {
      return p + (q - p) * 6 * x;
    }
    if (x < 1 / 2) {
      return q;
    }
    if (x < 2 / 3) {
      return p + (q - p) * (2 / 3 - x) * 6;
    }
    return p;
  };
  return [channel(hue + 1 / 3) * 255, channel(hue) * 255, channel(hue - 1 / 3) * 255];
}

/**
 * Completa el tema: lo que se pasó (y es un color válido) se respeta; el resto se deriva de `primary` y `metal`. Con el tema vacío da la
 * vitrina morada y dorada por defecto.
 */
export function resolveTheme(theme?: ShowcaseTheme | null): ResolvedShowcaseTheme {
  const pick = (value: unknown, fallback: Rgb): Rgb => parseColor(value) ?? fallback;
  const primary = pick(theme?.primary, rgb(DEFAULT_PRIMARY));
  const metal = pick(theme?.metal, rgb(DEFAULT_METAL));
  const dark = (amount: number): Rgb => mixColors(primary, BLACK, amount);
  const [hue, sat] = toHsl(primary);
  const custom = parseColor(theme?.background);
  const background = custom ?? dark(0.94);
  /** Pared y piso: del fondo propio si se pasó (más claro al centro, negro hacia los bordes); si no, del color principal. */
  const surface = (fromPrimary: Rgb, toward: Rgb, amount: number): string => toHex(custom ? mixColors(custom, toward, amount) : fromPrimary);
  const bannerBase = pick(theme?.banner, primary);
  const light = pick(theme?.light, rgb(DEFAULT_LIGHT));
  const glow = pick(theme?.glow, mixColors(metal, WHITE, 0.2));
  return {
    primary: toHex(primary),
    background: toHex(background),
    marble: toHex(mixColors(primary, BLACK, 0.2)),
    wallCenter: surface(dark(0.15), WHITE, 0.18),
    wallMid: surface(dark(0.72), BLACK, 0.3),
    wallEdge: surface(dark(0.93), BLACK, 0.7),
    floorCenter: surface(mixColors(primary, WHITE, 0.08), WHITE, 0.14),
    floorMid: surface(dark(0.5), BLACK, 0.2),
    floorEdge: surface(dark(0.9), BLACK, 0.6),
    bannerTop: toHex(bannerBase),
    bannerBottom: toHex(mixColors(bannerBase, BLACK, 0.5)),
    metal: toHex(metal),
    metalLight: toHex(mixColors(metal, WHITE, 0.35)),
    metalDark: toHex(mixColors(metal, BLACK, 0.4)),
    plaqueText: toHex(mixColors(metal, BLACK, 0.78)),
    rope: toHex(pick(theme?.rope, rgb(DEFAULT_ROPE))),
    light: toHex(light),
    innerLight: toHex(mixColors(light, metal, 0.3)),
    glass: toHex(pick(theme?.glass, fromHsl(hue, Math.max(sat, 0.45), 0.78))),
    rim: toHex(fromHsl(hue, Math.max(sat, 0.7), 0.7)),
    ambient: toHex(fromHsl(hue, Math.max(sat, 0.5), 0.85)),
    hemiGround: toHex(dark(0.6)),
    glow: toHex(glow),
    dust: toHex(mixColors(metal, WHITE, 0.45)),
  };
}
