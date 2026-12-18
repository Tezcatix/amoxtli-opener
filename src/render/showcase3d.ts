/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Vitrina 3D: una cúpula de cristal sobre un pedestal con la carta flotando dentro, en una sala con postes y cuerdas y banderas
 * al fondo. Es solo la animación: no dibuja precio, botones ni textos de la interfaz; quien la usa los pone encima del contenedor.
 *
 * Entrada: se enciende la luz, la carta sube desde el pedestal girando y un destello cruza el cristal. Después la carta flota y se inclina
 * con el puntero. Con varios objetos (una subasta con lote) la vitrina muestra uno a la vez: `goTo`, `next` y `prev` bajan el actual y suben el
 * siguiente; las flechas y los puntos son de la interfaz del host.
 *
 * three.js NO es dependencia de la librería: el host pasa el espacio de nombres (`three`) y, sin WebGL, devuelve `null` (el host decide
 * qué mostrar en su lugar). Los números de la escena están en `showcase3d-config.ts`. Reusa la carga de arte y el entorno del carrusel.
 */
import {
  CARD_RATIO, CARD_W, CARD_H, HOLDER_MARGIN, HOLDER_DEPTH, CARD_Y, FLOOR_Y, TIERS, PLINTH_TOP_Y, GLASS_R, GLASS_TOP_Y, CAP_H,
  INSPECT_LIFT, INSPECT_PULL, INSPECT_RATE, INSPECT_SCALE, VIEW_H, VIEW_W, LIST_ROW_PX, LIST_COL_PX, MIN_FREE, LIGHTS, POSTS, POST_H, ROPE_SAG, BANNER_X, BANNER_Z, BANNER_W, BANNER_H, BANNER_TOP_Y, WALL_Z,
  CAM_FOV, CAM_Y, CAM_LOOK_Y, PARALLAX_X, PARALLAX_Y, TILT_Y, TILT_X,
  INTRO_LIGHT_S, INTRO_CARD_AT, RISE_S, LEAVE_SWAP_S, RISE_SWAP_S, SWAP_SPIN, INTRO_DOLLY, INTRO_DOLLY_S, RISE_DEPTH, SWEEP_AT, SWEEP_S,
  BOB_AMP, BOB_SPEED, SWAY_AMP, SWAY_SPEED, SHEEN_EVERY_S, SHEEN_S, DUST_COUNT, DUST_TOP_Y, DUST_BOTTOM_Y,
} from './showcase3d-config';
import { clamp01, easeInOut, easeOut } from './easing';
import { environment, glowTexture, loadArt } from './carousel3d-parts';
import type { ThreeNamespace } from './carousel3d-parts';
import { createShowcaseControls } from './showcase3d-controls';
import type { ShowcaseControlEdges, ShowcaseLabels } from './showcase3d-controls';
import { COMPACT_BELOW, createShowcaseList } from './showcase3d-list';
import { createShowcaseSelect } from './showcase3d-select';
import { resolveShow, resolveTheme } from './showcase3d-theme';
import type { ResolvedShowcaseShow, ShowcaseTheme } from './showcase3d-theme';
import {
  BEAM_FRAGMENT, BEAM_VERTEX, GLASS_FRAGMENT, GLASS_VERTEX, bannerTexture, cameraDistance, describeObject, drawBanner, floorTexture,
  loadProduct, objectSize, plaqueLines, plaqueTexture, resolveInset, ropePoints, sheenTexture, sideFrame, wallTexture,
} from './showcase3d-parts';
import type { ShowcaseInset, ShowcaseKind } from './showcase3d-parts';

/** Lo que se muestra en la vitrina. */
export interface ShowcaseCard {
  /** Imagen del objeto. Una carta se recorta a su proporción; un producto se muestra entero, con su transparencia. */
  image: string;
  /** `card` (def.): carta con marco dorado y brillo de foil. `product`: un sobre, una caja… sin marco, con la silueta de su imagen. */
  kind?: ShowcaseKind;
  /** Proporción (ancho / alto) de un producto. Sin ella se usa la de su imagen. Las cartas siempre usan la suya. */
  ratio?: number;
  /** Texto de la placa dorada del pedestal: una cadena (con `\n` para dos líneas) o una lista de hasta dos líneas. Sin él, no hay placa. */
  plaque?: string | readonly string[];
  /** Color del resplandor detrás de la carta (por ejemplo el de `extractPalette`). Def. dorado. */
  accent?: string;
  /** Miniatura para la lista (`list`); sin ella se usa `image`. */
  thumb?: string;
  /** Nombre del objeto: título y texto para lectores de pantalla en la lista. */
  label?: string;
}

export interface Showcase3DOptions {
  /** Un solo objeto. Con `cards` se ignora. */
  card?: ShowcaseCard;
  /** Varios objetos (una subasta con varios objetos): se muestra uno a la vez y se cambia con `goTo`, `next` y `prev`. */
  cards?: readonly ShowcaseCard[];
  /** Cuál de `cards` se muestra primero. Def. 0. */
  index?: number;
  /**
   * Muestra una lista de miniaturas de todos los objetos a ese costado (abajo, en fila, si el contenedor es angosto), con el de la vitrina
   * marcado; tocar uno lo muestra. Sin esto no hay lista (la interfaz puede ser tuya). Se oculta sola con un solo objeto. El contenedor debe
   * tener `position` distinto de `static`.
   */
  list?: 'left' | 'right';
  /**
   * Barra con «anterior», los puntos de paginación (o «n / total» si son más de 9) y «siguiente»: `true` la pone arriba y abajo; `{ top, bottom }`
   * elige. Sin esto no hay barra (la interfaz puede ser tuya). Se oculta sola con un solo objeto. El contenedor debe tener `position`.
   */
  controls?: boolean | ShowcaseControlEdges;
  /** Textos de los controles (accesibilidad y contador); sin ellos, en inglés. */
  labels?: ShowcaseLabels;
  /**
   * Píxeles que tu interfaz tapa a los lados del contenedor (un panel de pujas encima de la vitrina, por ejemplo): la escena se encuadra en el
   * espacio libre y se corre a él, y el fondo sigue llenando todo. Puede ser una función, que se lee en cada cambio de tamaño (para que dependa del
   * ancho de tu página). La lista de miniaturas en columna ya se descuenta sola.
   */
  inset?: ShowcaseInset | (() => ShowcaseInset);
  /**
   * Qué se mueve con el puntero. `'scene'` (por defecto): la cámara se desplaza un poco y la carta se inclina. `'card'`: la cámara se queda quieta y solo la carta
   * se inclina; sirve cuando la vitrina ocupa toda la pantalla y tocar o mover el puntero en otro lado no debe mover la sala.
   */
  parallax?: 'scene' | 'card';
  /** Sin movimiento: la escena aparece ya montada y la carta no flota. Def.: lo que diga `prefers-reduced-motion`. */
  reduced?: boolean;
  /** Teléfono / perfil bajo: menos resolución y sin polvo. */
  low?: boolean;
  /**
   * Colores, emblema, imágenes propias y elementos de la sala (ver `ShowcaseTheme`). Todo es opcional: con solo `primary` se deriva el resto,
   * y sin nada sale la vitrina morada y dorada por defecto. Se lee al crear la vitrina; para cambiarlo, créala de nuevo.
   */
  theme?: ShowcaseTheme;
  /** La entrada terminó y la carta ya se ve (también al cambiarla con `setCard`). */
  onReady?(): void;
  /**
   * El visitante tocó el objeto de la vitrina (la carta o el producto, no la sala ni el cristal): `index` es cuál de la lista. Sirve para abrir su
   * detalle. Arrastrar no cuenta. Con esto el canvas es un botón (`role="button"`, enfocable; Enter o espacio también lo disparan) y el cursor pasa a «mano»
   * sobre el objeto. Sin esto el canvas sigue siendo una imagen (`role="img"`).
   */
  onSelect?(index: number): void;
  /** Se pidió otro objeto (con `goTo`, `next`, `prev` o `setCards`): sirve para actualizar los puntos y el resto de la interfaz. */
  onChange?(index: number): void;
  /** No se pudo cargar una imagen (la carta, el emblema o una imagen del tema). */
  onError?(error: Error): void;
}

export interface Showcase3D {
  /** Cambia a un solo objeto: la carta actual baja al pedestal y sube la nueva. */
  setCard(card: ShowcaseCard): void;
  /** Cambia la lista de objetos (otra subasta) y muestra el de `index`. */
  setCards(cards: readonly ShowcaseCard[], index?: number): void;
  /** Muestra el objeto `index` de la lista (fuera de rango se ignora; el mismo que ya se ve, también). */
  goTo(index: number): void;
  /** Siguiente y anterior objeto; dan la vuelta al llegar al final. */
  next(): void;
  prev(): void;
  /** Cuál objeto de la lista se está mostrando (o se va a mostrar). */
  index(): number;
  /** Saca el objeto del cristal, lo acerca a la cámara y lo pone derecho (`true`), o lo devuelve a su sitio (`false`). El resto de la escena no se mueve. */
  inspect(on: boolean): void;
  dispose(): void;
}

const prefersReducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createShowcase3D(THREE: ThreeNamespace, mount: HTMLElement, options: Showcase3DOptions): Showcase3D | null {
  const low = options.low ?? false;
  const reduced = options.reduced ?? prefersReducedMotion();
  const show = resolveShow(options.theme?.show, low);
  let renderer: any;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !low, alpha: !show.room, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  // Si algo falla a mitad de la creación no se deja nada: se quita lo que se haya puesto en el contenedor y se suelta el contexto WebGL.
  const before = new Set<Element>(Array.from(mount.children));
  try {
    return buildShowcase(THREE, mount, options, renderer, low, reduced, show);
  } catch (error) {
    Array.from(mount.children)
      .filter((child) => !before.has(child))
      .forEach((child) => child.remove());
    renderer.dispose?.();
    renderer.forceContextLoss?.();
    options.onError?.(error instanceof Error ? error : new Error(String(error)));
    return null;
  }
}

/** Arma la escena y devuelve la vitrina; el contenedor y el renderer los prepara `createShowcase3D`, que también limpia si esto falla. */
function buildShowcase(
  THREE: ThreeNamespace,
  mount: HTMLElement,
  options: Showcase3DOptions,
  renderer: any,
  low: boolean,
  reduced: boolean,
  show: ResolvedShowcaseShow,
): Showcase3D {
  const canvas: HTMLCanvasElement = renderer.domElement;
  canvas.className = 'ao-showcase__canvas';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;';
  mount.appendChild(canvas);
  const theme = resolveTheme(options.theme);
  renderer.setClearColor(theme.background, show.room ? 1 : 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  let disposed = false;
  const fail = (error: unknown): void => options.onError?.(error instanceof Error ? error : new Error(String(error)));
  const maxAnisotropy = renderer.capabilities?.getMaxAnisotropy?.() ?? 1;

  const scene = new THREE.Scene();
  if (show.room) {
    scene.fog = new THREE.Fog(theme.background, 12, 30);
  }
  const camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 80);
  const env = track(environment(THREE));
  scene.environment = env;

  // Luces: en cada cuadro se ajustan a `LIGHTS` por `lit`, para encenderse en la entrada.
  const ambient = new THREE.AmbientLight(theme.ambient, 0);
  const hemi = new THREE.HemisphereLight(theme.ambient, theme.hemiGround, 0);
  const spot = new THREE.SpotLight(theme.light, 0, 18, 0.5, 0.65, 1.1);
  spot.position.set(0.6, 5.5, 5);
  spot.target.position.set(0, CARD_Y, 0);
  const rim = new THREE.DirectionalLight(theme.rim, 0);
  rim.position.set(-3, 3, -5);
  const inner = new THREE.PointLight(theme.innerLight, 0, 7, 1.6);
  inner.position.set(0, CARD_Y + 0.3, 2.6);
  scene.add(ambient, hemi, spot, spot.target, rim, inner);

  const gold = track(new THREE.MeshStandardMaterial({ color: theme.metal, metalness: 1, roughness: 0.28, envMapIntensity: 1.6 }));
  const marble = track(new THREE.MeshStandardMaterial({ color: theme.marble, roughness: 0.35, metalness: 0.2, envMapIntensity: 0.9 }));
  const velvet = track(new THREE.MeshStandardMaterial({ color: theme.rope, roughness: 0.85, metalness: 0 }));
  const glass = track(
    new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Color(theme.glass) }, uOpacity: { value: 0 }, uSweep: { value: 0 } },
      vertexShader: GLASS_VERTEX,
      fragmentShader: GLASS_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );

  const cyl = (rTop: number, rBottom: number, height: number, segments = 48, open = false): any =>
    track(new THREE.CylinderGeometry(rTop, rBottom, height, segments, 1, open));
  const torus = (radius: number, tube: number): any => track(new THREE.TorusGeometry(radius, tube, 8, 96));
  const place = (mesh: any, x: number, y: number, z: number, parent: any): any => {
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Sala: fondo, piso, banderas.
  /** Reemplaza la textura generada de un material por una imagen propia del tema (si no carga, queda la generada y se avisa). */
  const useImage = (src: string | undefined, ratio: number, width: number, material: any): void => {
    if (!src) {
      return;
    }
    loadArt(THREE, src, ratio, maxAnisotropy, width, 'cover')
      .then((texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        material.map?.dispose();
        track(texture);
        material.map = texture;
        if (material.emissiveMap) {
          material.emissiveMap = texture;
        }
        material.needsUpdate = true;
      })
      .catch(fail);
  };
  if (show.room) {
    const wallMaterial = track(new THREE.MeshBasicMaterial({ map: track(wallTexture(THREE, theme)), fog: false }));
    const wall = new THREE.Mesh(track(new THREE.PlaneGeometry(46, 23)), wallMaterial);
    wall.position.set(0, 3, WALL_Z);
    scene.add(wall);
    useImage(options.theme?.images?.wall, 2, 1024, wallMaterial);
    const floorMaterial = track(new THREE.MeshBasicMaterial({ map: track(floorTexture(THREE, theme)), fog: false }));
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 16)), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y - 0.002;
    scene.add(floor);
    useImage(options.theme?.images?.floor, 1, 1024, floorMaterial);
  }

  if (show.banners) {
    const bannerMap = track(bannerTexture(THREE, theme));
    const bannerCtx: CanvasRenderingContext2D | null = (bannerMap.image as HTMLCanvasElement).getContext('2d');
    const emblem = options.theme?.emblem;
    if (emblem && !options.theme?.images?.banner) {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        if (bannerCtx && !disposed) {
          drawBanner(bannerCtx, 256, 640, theme, image);
          bannerMap.needsUpdate = true;
        }
      };
      image.onerror = () => fail(new Error(`No se pudo cargar ${emblem}`));
      image.src = emblem;
    }
    const bannerMaterial = track(
      new THREE.MeshStandardMaterial({ map: bannerMap, emissiveMap: bannerMap, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.22, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.5 }),
    );
    useImage(options.theme?.images?.banner, BANNER_W / BANNER_H, 256, bannerMaterial);
    const bannerGeometry = track(new THREE.PlaneGeometry(BANNER_W, BANNER_H));
    const rodGeometry = cyl(0.045, 0.045, BANNER_W + 0.3, 12);
    [-1, 1].forEach((side) => {
      place(new THREE.Mesh(bannerGeometry, bannerMaterial), side * BANNER_X, BANNER_TOP_Y - BANNER_H / 2, BANNER_Z, scene);
      const rod = place(new THREE.Mesh(rodGeometry, gold), side * BANNER_X, BANNER_TOP_Y + 0.04, BANNER_Z + 0.02, scene);
      rod.rotation.z = Math.PI / 2;
    });
  }

  // Vitrina: pedestal de tres escalones con aros dorados, tapa y base doradas, y el cristal.
  const tierGeometries = TIERS.map((tier) => cyl(tier.r, tier.r, tier.h, 64));
  const ringGeometries = TIERS.map((tier) => torus(tier.r, 0.028));
  const baseCapGeometry = cyl(1.36, 1.42, CAP_H, 64);
  const topCapGeometry = cyl(1.3, 1.38, CAP_H, 64);
  const knobGeometry = track(new THREE.SphereGeometry(0.12, 16, 12));
  const glassBottom = PLINTH_TOP_Y + CAP_H;
  const glassHeight = GLASS_TOP_Y - glassBottom;
  const glassGeometry = cyl(GLASS_R, GLASS_R, glassHeight, 72, true);
  const buildCase = (): any => {
    const group = new THREE.Group();
    let y = FLOOR_Y;
    TIERS.forEach((tier, i) => {
      place(new THREE.Mesh(tierGeometries[i], marble), 0, y + tier.h / 2, 0, group);
      y += tier.h;
      const ring = place(new THREE.Mesh(ringGeometries[i], gold), 0, y, 0, group);
      ring.rotation.x = Math.PI / 2;
    });
    place(new THREE.Mesh(baseCapGeometry, gold), 0, PLINTH_TOP_Y + CAP_H / 2, 0, group);
    const glassMesh = place(new THREE.Mesh(glassGeometry, glass), 0, glassBottom + glassHeight / 2, 0, group);
    glassMesh.renderOrder = 20;
    place(new THREE.Mesh(topCapGeometry, gold), 0, GLASS_TOP_Y + CAP_H / 2, 0, group);
    place(new THREE.Mesh(knobGeometry, gold), 0, GLASS_TOP_Y + CAP_H + 0.08, 0, group);
    scene.add(group);
    return group;
  };
  const mainCase = buildCase();

  // Placa dorada al frente del segundo escalón, curva como él.
  let plaqueMesh: any = null;
  const disposePlaque = (): void => {
    if (plaqueMesh) {
      plaqueMesh.material.map?.dispose();
      plaqueMesh.material.dispose();
      plaqueMesh.geometry.dispose();
      mainCase.remove(plaqueMesh);
      plaqueMesh = null;
    }
  };
  const setPlaque = (plaque: ShowcaseCard['plaque']): void => {
    disposePlaque();
    const lines = plaqueLines(plaque);
    if (lines.length === 0) {
      return;
    }
    const radius = TIERS[1].r + 0.02;
    const span = 1.9 / radius;
    const geometry = new THREE.CylinderGeometry(radius, radius, 0.4, 32, 1, true, -span / 2, span);
    const material = new THREE.MeshStandardMaterial({ map: plaqueTexture(THREE, lines, theme), metalness: 0.7, roughness: 0.35, envMapIntensity: 1.2, side: THREE.DoubleSide });
    plaqueMesh = new THREE.Mesh(geometry, material);
    plaqueMesh.position.y = FLOOR_Y + TIERS[0].h + TIERS[1].h / 2;
    mainCase.add(plaqueMesh);
  };

  // Postes y cuerdas: dos a cada lado y una cuerda detrás; el frente queda abierto.
  if (show.ropes) {
    const postBase = cyl(0.26, 0.3, 0.07, 24);
    const postPole = cyl(0.045, 0.055, POST_H, 12);
    const postTop = track(new THREE.SphereGeometry(0.1, 14, 10));
    const postTopY = FLOOR_Y + POST_H;
    POSTS.forEach((post) => {
      place(new THREE.Mesh(postBase, gold), post.x, FLOOR_Y + 0.035, post.z, scene);
      place(new THREE.Mesh(postPole, gold), post.x, FLOOR_Y + POST_H / 2, post.z, scene);
      place(new THREE.Mesh(postTop, gold), post.x, postTopY + 0.04, post.z, scene);
    });
    const rope = (a: (typeof POSTS)[number], b: (typeof POSTS)[number]): void => {
      const from = [a.x, postTopY - 0.08, a.z] as const;
      const to = [b.x, postTopY - 0.08, b.z] as const;
      const points = ropePoints(from, to, ROPE_SAG).map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      scene.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, 0.045, 8)), velvet));
    };
    const [frontLeft, frontRight, backLeft, backRight] = POSTS;
    rope(frontLeft, backLeft);
    rope(frontRight, backRight);
    rope(backLeft, backRight);
  }

  // Haz de luz del techo y resplandor de la carta.
  const beamMaterial = track(
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(theme.light) }, uOpacity: { value: 0 } },
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const beamTop = 6.4;
  const beam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 1.9, beamTop - PLINTH_TOP_Y, 48, 1, true)), beamMaterial);
  beam.position.y = (beamTop + PLINTH_TOP_Y) / 2;
  beam.renderOrder = 10;
  beam.visible = show.beam;
  scene.add(beam);
  const glowMap = track(glowTexture(THREE));
  /** Mancha de luz aditiva en el eje de la vitrina (empieza invisible; el cuadro le pone la opacidad). */
  const glowSprite = (color: string, width: number, height: number, y: number, z: number, order: number): any => {
    const material = track(
      new THREE.SpriteMaterial({ map: glowMap, color: new THREE.Color(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(width, height, 1);
    sprite.position.set(0, y, z);
    sprite.renderOrder = order;
    scene.add(sprite);
    return material;
  };
  const glowMaterial = glowSprite(theme.glow, 5.2, 5.2, CARD_Y, -0.6, 5);
  const floorGlowMaterial = glowSprite(theme.light, 3.4, 1.2, glassBottom + 0.05, 0.3, 6);

  // La carta: marco dorado, imagen y un brillo de foil que la cruza de vez en cuando.
  const cardGroup = new THREE.Group();
  cardGroup.visible = false;
  // El objeto se recorta a la altura de la tarima: al bajar se hunde en el pedestal y no asoma por debajo (en el modo mínimo no hay piso que lo tape).
  renderer.localClippingEnabled = true;
  const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLINTH_TOP_Y)];
  const holderMaterial = track(gold.clone());
  holderMaterial.clippingPlanes = clip;
  const holder = new THREE.Mesh(track(new THREE.BoxGeometry(CARD_W + HOLDER_MARGIN * 2, CARD_H + HOLDER_MARGIN * 2, HOLDER_DEPTH)), holderMaterial);
  const artGeometry = track(new THREE.PlaneGeometry(CARD_W, CARD_H));
  const artMaterial = track(
    new THREE.MeshStandardMaterial({ color: 0x2a1850, roughness: 0.7, metalness: 0, envMapIntensity: 0.6, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.32, clippingPlanes: clip }),
  );
  const art = place(new THREE.Mesh(artGeometry, artMaterial), 0, 0, HOLDER_DEPTH / 2 + 0.002, cardGroup);
  const sheenMap = track(sheenTexture(THREE));
  sheenMap.offset.x = 1;
  const sheen = place(
    new THREE.Mesh(artGeometry, track(new THREE.MeshBasicMaterial({ map: sheenMap, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, clippingPlanes: clip }))),
    0, 0, HOLDER_DEPTH / 2 + 0.006, cardGroup,
  );
  sheen.visible = !reduced;
  cardGroup.add(holder);
  canvas.setAttribute('role', 'img');
  scene.add(cardGroup);

  // Polvo de luz que sube despacio.
  let dust: any = null;
  let dustSpeed: Float32Array | null = null;
  if (show.dust) {
    const positions = new Float32Array(DUST_COUNT * 3);
    dustSpeed = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      const unit = (seed: number): number => Math.abs((Math.sin(i * seed) * 43758.5453) % 1);
      positions[i * 3] = unit(12.9898) * 12 - 6;
      positions[i * 3 + 1] = DUST_BOTTOM_Y + unit(78.233) * (DUST_TOP_Y - DUST_BOTTOM_Y);
      positions[i * 3 + 2] = unit(37.719) * 9 - 5;
      dustSpeed[i] = 0.06 + unit(4.1) * 0.12;
    }
    const geometry = track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dust = new THREE.Points(geometry, track(new THREE.PointsMaterial({ color: theme.dust, size: 0.05, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })));
    scene.add(dust);
  }

  // Estado de la animación.
  let list: readonly ShowcaseCard[] = options.cards ?? (options.card ? [options.card] : []);
  let currentIndex = Math.max(0, Math.min(list.length - 1, Math.trunc(options.index ?? 0) || 0));
  let time = 0;
  let introT = reduced ? Number.POSITIVE_INFINITY : 0;
  let riseT = 0;
  let state: 'rising' | 'leaving' = 'rising';
  let pending: { card: ShowcaseCard; texture: any; ratio: number } | null = null;
  let riseSeconds = RISE_S;
  let spinTurns = 1;
  let loadToken = 0;
  let announce = false;
  let sweepAt = -1;
  let sheenAt = -1;
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  let raf: number | null = null;
  let last = 0;
  let visible = true;
  let distance = 10;
  let viewShift = 0;
  let viewShiftX = 0;
  let hasCard = false;
  let inspectGoal = 0;
  let inspectT = 0;
  let shownCard: ShowcaseCard | null = null;
  let started = false;
  const listUi = options.list ? createShowcaseList(mount, options.list, theme, reduced, (i) => api.goTo(i)) : null;
  listUi?.setItems(list, currentIndex);
  const controlEdges: ShowcaseControlEdges = options.controls === true ? { top: true, bottom: true } : options.controls || {};
  const controls = createShowcaseControls(mount, controlEdges, theme, reduced, options.labels ?? {}, {
    previous: () => api.prev(),
    next: () => api.next(),
    select: (i) => api.goTo(i),
  });
  const syncControls = (): void => controls.setState(currentIndex, list.length);
  syncControls();

  const showTexture = (texture: any): void => {
    if (artMaterial.map && artMaterial.map !== texture) {
      artMaterial.map.dispose();
    }
    artMaterial.map = texture;
    artMaterial.emissiveMap = texture;
    artMaterial.color.set(0xffffff);
    artMaterial.needsUpdate = true;
  };

  /** Ajusta el modelo al objeto: la carta lleva marco y brillo; un producto se ve entero, con su silueta y sin marco. */
  const layoutObject = (kind: ShowcaseKind, ratio: number): void => {
    const isCard = kind === 'card';
    const size = objectSize(kind, ratio);
    art.scale.set(size.w / CARD_W, size.h / CARD_H, 1);
    sheen.scale.copy(art.scale);
    art.position.z = isCard ? HOLDER_DEPTH / 2 + 0.002 : 0;
    holder.visible = isCard;
    sheen.visible = isCard && !reduced;
    artMaterial.transparent = !isCard;
    artMaterial.side = isCard ? THREE.FrontSide : THREE.DoubleSide;
    artMaterial.needsUpdate = true;
  };

  /** Primera entrada: sube con una vuelta completa y el destello del cristal. Un cambio de objeto es más corto y sin destello. */
  const startRise = (swap: boolean): void => {
    state = 'rising';
    riseT = 0;
    announce = true;
    riseSeconds = swap ? RISE_SWAP_S : RISE_S;
    spinTurns = swap ? SWAP_SPIN : 1;
    sweepAt = swap ? -1 : time + SWEEP_AT;
    sheenAt = time + riseSeconds + 0.4;
  };

  /** Carga la imagen de la carta y, cuando llega, la sube (si ya hay una a la vista, antes la baja). */
  const load = (card: ShowcaseCard): void => {
    const token = ++loadToken;
    const loading: Promise<{ texture: any; ratio: number }> =
      card.kind === 'product'
        ? loadProduct(THREE, card.image, card.ratio, maxAnisotropy)
        : loadArt(THREE, card.image, CARD_RATIO, maxAnisotropy, 768, 'cover').then((texture) => ({ texture, ratio: CARD_RATIO }));
    loading
      .then(({ texture, ratio }) => {
        if (disposed || token !== loadToken) {
          texture.dispose();
          return;
        }
        pending = { card, texture, ratio };
        wake();
        if (!hasCard) {
          applyPending();
        } else if (state !== 'leaving') {
          state = 'leaving';
        }
      })
      .catch((error) => {
        if (disposed || token !== loadToken) {
          return;
        }
        fail(error);
        // Lo que se pidió no se pudo mostrar: el índice, la lista y las barras vuelven al objeto que sí se ve.
        const back = shownCard ? list.indexOf(shownCard) : -1;
        if (back >= 0 && back !== currentIndex) {
          currentIndex = back;
          listUi?.setIndex(back);
          syncControls();
          options.onChange?.(back);
        }
      });
  };

  const applyPending = (): void => {
    if (!pending) {
      return;
    }
    const { card, texture, ratio } = pending;
    pending = null;
    shownCard = card;
    showTexture(texture);
    layoutObject(card.kind ?? 'card', ratio);
    setPlaque(card.plaque);
    canvas.setAttribute('aria-label', describeObject(card));
    glowMaterial.color.set(card.accent ?? theme.glow);
    const swap = hasCard;
    hasCard = true;
    cardGroup.visible = true;
    startRise(swap);
    if (reduced) {
      riseT = 1;
    }
  };

  const first = list[currentIndex];
  if (first) {
    setPlaque(first.plaque);
    load(first);
  }

  const aim = (event: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    }
    wake();
  };
  const onLeave = (): void => {
    tx = 0;
    ty = 0;
    wake();
  };
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerleave', onLeave);
  const select = options.onSelect
    ? createShowcaseSelect(THREE, canvas, camera, cardGroup, () => hasCard && cardGroup.visible && !disposed, () => options.onSelect?.(currentIndex))
    : null;

  const resize = (): void => {
    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2));
    renderer.setSize(width, height, false);
    listUi?.setWidth(width);
    // Lo que ocupan las barras y la lista en fila (px) se reserva: la escena se encuadra en el espacio que queda y no se tapa con ellas.
    const listShown = Boolean(options.list) && list.length > 1;
    const compact = width < COMPACT_BELOW;
    const listBottom = listShown && compact ? LIST_ROW_PX : 0;
    controls.setLift(listBottom > 0 ? LIST_ROW_PX - 8 : 0);
    const bars = controls.reserved(list.length);
    const reserveTop = bars.top;
    const reserveBottom = listBottom + bars.bottom;
    const free = Math.max(height * MIN_FREE, height - reserveTop - reserveBottom);
    camera.aspect = width / height;
    const inset = resolveInset(typeof options.inset === 'function' ? options.inset() : options.inset);
    const listSide = listShown && !compact ? LIST_COL_PX : 0;
    const side = sideFrame(width, inset.left + (options.list === 'left' ? listSide : 0), inset.right + (options.list === 'right' ? listSide : 0));
    distance = cameraDistance(camera.aspect, CAM_FOV, (VIEW_H * height) / free, (VIEW_W * width) / side.free);
    viewShiftX = (-side.offset * (2 * distance * Math.tan((CAM_FOV * Math.PI) / 360))) / height;
    // El centro del espacio libre no es el de la pantalla si arriba y abajo se reserva distinto: la escena se corre para quedar en él.
    viewShift = (((reserveTop - reserveBottom) / 2) * (2 * distance * Math.tan((CAM_FOV * Math.PI) / 360))) / height;
    camera.updateProjectionMatrix();
    wake();
  };
  const sizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  sizeObserver?.observe(mount);
  resize();

  /** 0 con movimiento reducido: la carta no flota ni se balancea y el polvo no sube. */
  const motion = reduced ? 0 : 1;

  const stepLights = (lit: number): void => {
    ambient.intensity = LIGHTS.ambient * (0.25 + 0.75 * lit);
    hemi.intensity = LIGHTS.hemi * (0.2 + 0.8 * lit);
    spot.intensity = LIGHTS.spot * lit;
    rim.intensity = LIGHTS.rim * lit;
    glass.uniforms.uOpacity.value = lit;
    beamMaterial.uniforms.uOpacity.value = 0.12 * lit;
  };

  /** Sube o baja la carta según el estado y devuelve cuánta presencia tiene (0 escondida en el pedestal, 1 en su sitio). */
  const stepRise = (dt: number): number => {
    if (state === 'rising') {
      if (introT >= INTRO_CARD_AT) {
        riseT = Math.min(1, riseT + dt / riseSeconds);
      }
      if (riseT >= 1 && announce) {
        announce = false;
        options.onReady?.();
      }
    } else {
      riseT = Math.max(0, riseT - dt / LEAVE_SWAP_S);
      if (riseT <= 0) {
        applyPending();
      }
    }
    return easeInOut(clamp01(riseT));
  };

  /** La cámara viene desde más lejos al entrar y se mueve un poco con el puntero. */
  const stepCamera = (dt: number): void => {
    px += (tx - px) * Math.min(1, dt * 5);
    py += (ty - py) * Math.min(1, dt * 5);
    const dolly = reduced ? 0 : INTRO_DOLLY * (1 - easeOut(clamp01(introT / INTRO_DOLLY_S)));
    const follow = options.parallax === 'card' ? 0 : 1;
    camera.position.set(px * PARALLAX_X * follow + viewShiftX, CAM_Y - py * PARALLAX_Y * follow + viewShift, distance + dolly);
    camera.lookAt(viewShiftX, CAM_LOOK_Y + viewShift, 0);
  };

  /** La carta sube del pedestal girando, flota y se inclina hacia el puntero; su resplandor y la luz interior la acompañan. */
  const poseCard = (presence: number, lit: number): void => {
    const bob = Math.sin(time * BOB_SPEED) * BOB_AMP * motion;
    const sway = Math.sin(time * SWAY_SPEED) * SWAY_AMP * motion;
    const out = easeInOut(clamp01(inspectT));
    const calm = 1 - out;
    cardGroup.position.set(0, CARD_Y + bob * calm + INSPECT_LIFT * out - (1 - presence) * RISE_DEPTH, distance * INSPECT_PULL * out);
    cardGroup.scale.setScalar((0.9 + 0.1 * presence) * (1 + INSPECT_SCALE * out));
    cardGroup.rotation.y = -(1 - presence) * Math.PI * 2 * spinTurns + (sway + px * TILT_Y) * calm;
    cardGroup.rotation.x = py * TILT_X * calm;
    inner.intensity = LIGHTS.inner * lit * presence;
    const breathe = 0.85 + 0.15 * Math.sin(time * 1.3) * motion;
    glowMaterial.opacity = 0.5 * presence * breathe * lit;
    floorGlowMaterial.opacity = 0.55 * presence * lit;
  };

  /** Destello del cristal al subir la carta y brillo de foil que la cruza cada tanto. */
  const stepShine = (): void => {
    glass.uniforms.uSweep.value = sweepAt >= 0 && !reduced ? clamp01((time - sweepAt) / SWEEP_S) : 0;
    if (!sheen.visible) {
      return;
    }
    const since = time - sheenAt;
    if (sheenAt >= 0 && since >= 0) {
      sheenMap.offset.x = 1 - 2 * clamp01(since / SHEEN_S);
      if (since > SHEEN_EVERY_S) {
        sheenAt = time;
      }
    } else {
      sheenMap.offset.x = 1;
    }
  };

  const stepDust = (dt: number, lit: number): void => {
    if (!dust || !dustSpeed) {
      return;
    }
    const attr = dust.geometry.attributes.position;
    const array = attr.array as Float32Array;
    for (let i = 0; i < DUST_COUNT; i++) {
      let y = (array[i * 3 + 1] ?? 0) + (dustSpeed[i] ?? 0) * dt * motion;
      if (y > DUST_TOP_Y) {
        y = DUST_BOTTOM_Y;
      }
      array[i * 3 + 1] = y;
    }
    attr.needsUpdate = true;
    dust.material.opacity = 0.55 * lit;
  };

  /** Con movimiento reducido nada se mueve una vez que el objeto está en su sitio y la cámara llegó al puntero: no hace falta seguir dibujando. */
  const isSettled = (presence: number): boolean =>
    state === 'rising' && presence >= 1 && !announce && !pending && Math.abs(inspectT - inspectGoal) < 0.002 && Math.abs(tx - px) < 0.002 && Math.abs(ty - py) < 0.002;

  /** Vuelve a dibujar si el bucle estaba en reposo (puntero, tamaño, imagen nueva). */
  function wake(): void {
    if (started) {
      play();
    }
  }

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    introT += dt;
    const lit = easeOut(clamp01(introT / INTRO_LIGHT_S));
    stepLights(lit);
    const presence = stepRise(dt);
    inspectT += (inspectGoal - inspectT) * Math.min(1, dt * INSPECT_RATE);
    stepCamera(dt);
    poseCard(presence, lit);
    stepShine();
    stepDust(dt, lit);
    renderer.render(scene, camera);
    if (reduced && isSettled(presence)) {
      stop();
    }
  };

  const play = (): void => {
    if (raf === null && !disposed && visible) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const stop = (): void => {
    if (raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
  };
  const onVisibility = (): void => {
    if (document.hidden) {
      stop();
    } else {
      play();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  const viewObserver =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          if (visible) {
            play();
          } else {
            stop();
          }
        })
      : null;
  viewObserver?.observe(mount);
  started = true;
  play();

  const api: Showcase3D = {
    setCard(card) {
      api.setCards([card]);
    },
    setCards(cards, index = 0) {
      if (disposed) {
        return;
      }
      list = [...cards];
      currentIndex = Math.max(0, Math.min(list.length - 1, Math.trunc(index) || 0));
      listUi?.setItems(list, currentIndex);
      syncControls();
      resize();
      const card = list[currentIndex];
      if (card) {
        load(card);
        options.onChange?.(currentIndex);
      }
    },
    goTo(index) {
      const card = list[index];
      if (disposed || !card || !Number.isInteger(index) || index === currentIndex) {
        return;
      }
      currentIndex = index;
      listUi?.setIndex(index);
      syncControls();
      load(card);
      options.onChange?.(index);
    },
    next() {
      if (list.length > 1) {
        api.goTo((currentIndex + 1) % list.length);
      }
    },
    prev() {
      if (list.length > 1) {
        api.goTo((currentIndex - 1 + list.length) % list.length);
      }
    },
    index() {
      return currentIndex;
    },
    inspect(on) {
      inspectGoal = on ? 1 : 0;
      wake();
    },
    dispose() {
      disposed = true;
      stop();
      sizeObserver?.disconnect();
      viewObserver?.disconnect();
      listUi?.dispose();
      controls.dispose();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointermove', aim);
      canvas.removeEventListener('pointerleave', onLeave);
      select?.dispose();
      disposePlaque();
      pending?.texture.dispose();
      artMaterial.map?.dispose();
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };
  return api;
}
