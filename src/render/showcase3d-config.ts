/**
 * Números de la vitrina 3D: tamaños de la escena, cámara, tiempos de la entrada y del cambio de carta, e intensidades de las luces.
 * Están juntos para ajustarlos en un solo lugar; unidades de la escena 3D salvo que el comentario diga otra cosa.
 */

/** Proporción (ancho / alto) de la carta. */
export const CARD_RATIO = 63 / 88;
export const CARD_W = 1.5;
export const CARD_H = CARD_W / CARD_RATIO;
/** Marco dorado que sostiene la carta: cuánto sobresale por cada lado y su grosor. */
export const HOLDER_MARGIN = 0.085;
export const HOLDER_DEPTH = 0.07;
/** Altura del centro de la carta en reposo. */
export const CARD_Y = 0.12;
/** Al inspeccionar (`inspect(true)`) el objeto sale del cristal: cuánto se acerca a la cámara (fracción de la distancia), cuánto crece y se pone derecho. */
export const INSPECT_PULL = 0.34;
export const INSPECT_SCALE = 0.1;
export const INSPECT_LIFT = 0.1;
export const INSPECT_RATE = 6;

export const FLOOR_Y = -2.6;
/** Escalones del pedestal: radio, alto y, juntos, la altura a la que queda la parte de arriba. */
export const TIERS = [
  { r: 2.0, h: 0.35 },
  { r: 1.75, h: 0.3 },
  { r: 1.45, h: 0.2 },
] as const;
export const PLINTH_TOP_Y = FLOOR_Y + TIERS.reduce((sum, tier) => sum + tier.h, 0);
export const GLASS_R = 1.3;
export const GLASS_TOP_Y = 1.9;
export const CAP_H = 0.14;
/** Postes con cuerda: posición en el suelo (x, z) y alto del poste. */
export const POSTS = [
  { x: -3.1, z: 0.9 },
  { x: 3.1, z: 0.9 },
  { x: -3.1, z: -1.9 },
  { x: 3.1, z: -1.9 },
] as const;
export const POST_H = 1.25;
export const ROPE_SAG = 0.32;
export const BANNER_X = 3.5;
export const BANNER_Z = -6.5;
export const BANNER_W = 1.8;
export const BANNER_H = 4.6;
export const BANNER_TOP_Y = 4.4;
export const WALL_Z = -9;

/** Cámara: campo de visión, altura, a dónde mira y el espacio mínimo que debe verse (alto y ancho) para que entre el pedestal. */
export const CAM_FOV = 36;
export const CAM_Y = 0.7;
export const CAM_LOOK_Y = -0.15;
export const VIEW_H = 6.6;
export const VIEW_W = 5.6;
/** Intensidad de cada luz con la vitrina ya encendida (`lit` = 1). */
export const LIGHTS = { ambient: 0.55, hemi: 1.1, spot: 55, rim: 1.5, inner: 6 } as const;
/** Lo que ocupan, en px, una barra de controles con su margen y la lista en fila abajo; la escena se encuadra en lo que queda. */
export const BAR_PX = 62;
export const LIST_ROW_PX = 92;
/** Lo que ocupa la lista de miniaturas cuando va en columna a un costado (px): la escena se encuadra sin ella. */
export const LIST_COL_PX = 92;
/** Fracción mínima del contenedor (alto o ancho) que se le deja a la escena aunque barras, lista o `inset` tapen más: así no se vuelve diminuta. */
export const MIN_FREE = 0.4;
/** Cuánto se mueve la cámara con el puntero (en unidades de escena). */
export const PARALLAX_X = 0.45;
export const PARALLAX_Y = 0.18;
/** Cuánto se inclina la carta con el puntero (radianes). */
export const TILT_Y = 0.38;
export const TILT_X = 0.16;

/** Entrada: cuánto tarda en encenderse la luz, cuándo empieza a subir la carta y cuánto tarda; la cámara empieza más lejos. */
export const INTRO_LIGHT_S = 1.1;
export const INTRO_CARD_AT = 0.55;
export const RISE_S = 1.5;
/** Cambio de objeto (ya con uno a la vista): baja rápido, sube sin la vuelta completa ni el destello del cristal, para que recorrer muchos no se haga lento. */
export const LEAVE_SWAP_S = 0.3;
export const RISE_SWAP_S = 0.7;
/** Vueltas que da el objeto al subir en un cambio (la primera entrada da una completa). */
export const SWAP_SPIN = 0.25;
/** Caja donde cabe un objeto que no es carta (producto): ancho y alto máximos. */
export const PRODUCT_MAX_W = 2.2;
export const PRODUCT_MAX_H = 2.4;
export const INTRO_DOLLY = 2.4;
export const INTRO_DOLLY_S = 2.2;
/** Cuánto baja la carta (centro) cuando está escondida dentro del pedestal. */
export const RISE_DEPTH = 3.1;
/** Cuándo cruza el destello por el cristal (desde que empieza a subir la carta) y cuánto dura. */
export const SWEEP_AT = 1.0;
export const SWEEP_S = 1.2;

export const BOB_AMP = 0.055;
export const BOB_SPEED = 0.9;
export const SWAY_AMP = 0.16;
export const SWAY_SPEED = 0.45;
/** Brillo que cruza la carta: cada cuántos segundos y cuánto dura el barrido. */
export const SHEEN_EVERY_S = 6.5;
export const SHEEN_S = 1.6;

export const DUST_COUNT = 150;
export const DUST_TOP_Y = 6;
export const DUST_BOTTOM_Y = -2.4;
