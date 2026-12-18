# Referencia de la API

Todo lo que entra y sale de la librería. Los tipos están en [`src/types.ts`](../src/types.ts) y se exportan desde el paquete (`import type { CardInput, OpenResult } from 'amoxtli-opener'`).

- [Entradas: `createPackOpener(options)`](#entradas-createpackopeneroptions)
- [Tipos de las entradas](#tipos-de-las-entradas)
- [Salidas: el objeto `PackOpener`](#salidas-el-objeto-packopener)
- [Eventos](#eventos)
- [Resultado (`OpenResult`)](#resultado-openresult)
- [Textos (`labels`)](#textos-labels)
- [Otras funciones exportadas](#otras-funciones-exportadas)

## Entradas: `createPackOpener(options)`

Solo `mount` y `redeem` son obligatorios.

| Opción | Tipo | Descripción |
|---|---|---|
| `mount` | `HTMLElement` | **Requerida.** Contenedor donde se monta la experiencia. |
| `redeem` | `RedeemFunction` | **Requerida.** Pide las cartas al servidor al rasgar el sobre. |
| `gate` | `GateOptions` | Formulario previo a la experiencia para pedir datos (un código de acceso, un nombre…). Ver [`GateOptions`](#gateoptions-y-gatefield). |
| `code` | `string` | Código del sobre (un solo sobre). Se abre directo. |
| `packs` | `PackChoice[]` | Varios sobres a elegir; sustituye a `code`/`pack`. |
| `pack` | `PackDefinition` | Apariencia del sobre. Con `packs`, es la base sobre la que se mezcla cada uno. |
| `three` | `THREE` | Espacio de nombres de three.js. Con `packs` activa el carrusel 3D; sin WebGL cae al estante 2D. |
| `box` | `PackBoxDefinition` | Caja de la que salen los sobres en la entrada del carrusel 3D. |
| `cardAspectRatio` | `number` | Ancho / alto de las cartas. Def. 0.716. |
| `cardBack` | `string` | Dorso (URL) para las cartas que no traen `back`. |
| `tiers` | `TierSystem` | Qué dato se clasifica y qué efecto lleva cada valor. Def.: `generic5`. |
| `flow` | `FlowOptions` | Pasos y modos de la experiencia. |
| `effects` | `EffectsOptions` | Perfil de efectos, movimiento reducido y origen de los colores. |
| `ui` | `UiOptions` | Textos de ayuda y contador. |
| `timing` | `TimingOptions` | Tiempos configurables. |
| `audio` | `AudioOptions` | Sonido. |
| `haptics` | `boolean \| { vibrate }` | Vibración. Def. `true` (`navigator.vibrate`). |
| `labels` | `Partial<Labels>` | **Única** entrada de textos. Lo no pasado queda en inglés. |
| `theme` | `Record<string, string>` | Variables CSS `--ao-*` aplicadas al contenedor. |
| `actions` | `ActionDefinition[]` | Botones del resumen. Def.: una acción `collect`. |
| `on` | `{ [evento]?: (payload) => void }` | Alternativa a `opener.on(...)`. |

## Tipos de las entradas

### `RedeemFunction`
```ts
(code: string, context: { attempt: number; gate: Record<string, string>; signal: AbortSignal }) => Promise<RedeemResult | CardInput[]>
```
`RedeemResult` es `{ cards: CardInput[]; packId?: string }`. `attempt` es 1 la primera vez y crece en cada reintento. `gate` trae lo que la persona escribió en la [puerta de entrada](#gateoptions-y-gatefield) (`{}` si no hay). `signal` se aborta si se destruye el abridor.

### `GateOptions` y `GateField`
Una **puerta de entrada**: un formulario que se muestra **antes** de la experiencia (selección, rasgado…) para pedir datos que tu sitio necesita. Nada de la experiencia aparece hasta que la persona lo completa y `validate` lo acepta. Los valores llegan después a `redeem` en `context.gate`.

| `GateOptions` | Tipo | Descripción |
|---|---|---|
| `fields` | `GateField[]` | **Requerida.** Los campos del formulario. |
| `title` | `string` | Título del formulario. |
| `message` | `string` | Texto explicativo bajo el título. |
| `submitLabel` | `string` | Botón de continuar. Def. `Continue`. |
| `cancelLabel` | `string` | Botón de retirarse. Def. `Cancel`. |
| `busyLabel` | `string` | Texto del botón mientras `validate` responde. Def. `Checking…`. |
| `requiredMessage` | `string` | Aviso de campo obligatorio vacío; `{label}` se sustituye por el nombre del campo. Def. `Fill in: {label}`. |
| `validate` | `(values, { signal }) => Promise<void> \| void` | Comprueba lo escrito sin gastar nada (por ejemplo, pregunta al servidor si el código sirve). Si rechaza o lanza, el mensaje del error se muestra en el formulario y la persona corrige; si resuelve, empieza la experiencia. |

| `GateField` | Tipo | Descripción |
|---|---|---|
| `name` | `string` | **Requerida.** Clave del valor en `validate` y en `context.gate`. |
| `label` | `string` | **Requerida.** Etiqueta del campo (se marca con `*` si es obligatorio). |
| `type` | `'text' \| 'email' \| 'tel' \| 'checkbox'` | Tipo del `<input>`. Def. `text`. Con `checkbox` es una casilla (por ejemplo, aceptar términos): su valor es `'true'` si está marcada y `''` si no. |
| `required` | `boolean` | Si es obligatorio. Def. `true`. Una casilla obligatoria hay que marcarla. |
| `requiredMessage` | `string` | Aviso cuando falta este campo; sustituye al `requiredMessage` general. |
| `links` | `{ label, href }[]` | Enlaces junto a una casilla (términos, aviso de privacidad…); se abren en otra pestaña. Solo se pintan los de ruta relativa o con `http:`, `https:`, `mailto:` o `tel:`; el resto se descarta ([seguridad](seguridad.md)). |
| `placeholder`, `help` | `string` | Texto de ejemplo y ayuda bajo el campo. |
| `maxLength` | `number` | Largo máximo. |
| `transform` | `'none' \| 'uppercase'` | `uppercase` pasa lo escrito a mayúsculas (útil para códigos). |
| `autocomplete` | `string` | Valor de `autocomplete`. Def. `off`. |

Si la persona se retira (Cancelar o Escape) o se destruye el abridor con la puerta abierta, `open()` termina con `outcome: 'aborted'`, sin cartas, y `redeem` no se llama. Los textos por defecto están en inglés: pásalos en español (o el idioma que uses) en la propia `gate`, no en `labels`.

### `CardInput`
| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `string` | **Requerido.** Identificador único (los repetidos emiten `DUPLICATE_CARD_ID`). |
| `image` | `string` | **Requerido.** URL de la imagen. |
| `thumb` | `string` | Miniatura para la pila y el abanico. |
| `name` | `string` | Nombre. |
| `rarity` | `string` | Dato que se clasifica por defecto. |
| `tier` | `number` | Nivel ya conocido; gana sobre toda clasificación. |
| `foil` | `boolean` | Marca la carta como brillante aunque su nivel sea mate. |
| `isNew` | `boolean` | Muestra la insignia «Nueva». |
| `back` | `string` | Dorso propio. |
| `meta` | `Record<string, unknown>` | Datos tuyos; vuelven intactos en eventos y resultado. |

### `PackDefinition` y `PackChoice`
| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `string` | Identificador del sobre (aparece en `OpenResult.packId`). |
| `art` | `string` | Imagen o SVG del sobre. Se ajusta a la plantilla del sobre (proporción 0.632, línea de corte al 18.5 %), recortando lo que sobre. Sin él se genera uno por código. |
| `label` | `string` | Nombre del sobre; en la selección se muestra bajo él si no hay `caption`. |
| `tear` | `TearConfig` | Cómo se corta. |
| `accent` | `string` | Color del halo y las luces del sobre. |
| `texture` | `PackTexture \| false` | Textura propia sobre el arte. Apagada por defecto. Ver abajo. |

`PackChoice` añade: `code` (**requerido**, se pasa a `redeem`), `caption` (nombre bajo el sobre) y `badge` (pastilla corta junto al nombre).

### `PackTexture`
| Campo | Tipo | Descripción |
|---|---|---|
| `src` | `string` | **Requerido.** Tu imagen de textura. |
| `enabled` | `boolean` | Def. `true`. Con `false` se apaga. |
| `blend` | `'overlay' \| 'soft-light' \| 'multiply' \| 'screen' \| 'normal'` | Def. `'overlay'`. |
| `opacity` | `number` | 0..1. Def. 0.5. |
| `repeat` | `number` | Repeticiones a lo ancho (0.25–32). Def. 1. |

### `TearConfig`
| Campo | Valores | Descripción |
|---|---|---|
| `line` | `'top'` (def.), `'free'`, `{ y: 0..1 }` | `'top'`: banda superior (30 % de arriba). `{ y }`: banda de ±15 % alrededor de esa fracción de alto. `'free'`: cualquier trazo. |
| `minLengthRatio` | `number` | Fracción del ancho que hay que recorrer. Def. 0.8. |

### `PackBoxDefinition`
`front` (cara frontal), `lid` (tapa), `side` (costados y fondo) son imágenes; `accent` es el color de la luz al abrirse.

### `TierSystem`, `TierLevel` y `HitProfile`
| Campo | Dónde | Descripción |
|---|---|---|
| `levels` | `TierSystem` | **Requerido.** Niveles de menor a mayor. |
| `field` | `TierSystem` | Qué se clasifica: `'rarity'` (def.), una ruta (`'meta.type'`) o una función `(card) => valor \| lista`. |
| `resolve` | `TierSystem` | `(card) => número`. Reemplaza la clasificación por niveles. |
| `hitFrom` | `TierSystem` | Nivel mínimo del golpe. Def.: el primer nivel con `hit`. |
| `key`, `label`, `color` | `TierLevel` | **Requeridos.** Identificador, nombre y color. |
| `vfx` | `TierLevel` | **Requerido.** `matte`, `shimmer`, `holo`, `rainbow` o `cross`. |
| `values` | `TierLevel` | Valores exactos que caen en el nivel. |
| `keywords` | `TierLevel` | Fragmentos de texto que caen en el nivel. |
| `when` | `TierLevel` | `(card) => boolean`: condición propia. |
| `hit` | `TierLevel` | `HitProfile` del golpe. |
| `burst`, `flash`, `rays`, `anticipationMs` | `HitProfile` | **Requeridos.** Partículas, destello (0..1), rayos (0..1) y anticipación en ms. |
| `haptic`, `sound` | `HitProfile` | Vibración (número o patrón) y sonido del impacto. |

Orden de decisión: `card.tier` → `tiers.resolve` → reglas por nivel (del más alto al más bajo: `when`, `values`, `keywords`). Ver [personalización](personalizacion.md#rarezas-y-efectos-tiers).

### `FlowOptions`
`steps` (`'select' | 'tear' | 'stack' | 'fan' | 'summary'`), `tearMode` (`'swipe' | 'tap' | 'auto'`), `revealMode` (`'tap-through' | 'auto-advance' | 'all-at-once'`), `autoAdvanceMs`, `sortByTier`, `allowSkip`, `startPaused`. Valores por defecto en [personalización](personalizacion.md#flujo-flow).

### `EffectsOptions`
`profile` (`'auto' | 'high' | 'low'`), `reducedMotion` (`'auto' | boolean`) y `colorSource` (`'manual' | 'image'`).

### `UiOptions`
`hints` (textos de ayuda tenues) y `counter` (contador `n/N`); ambos `true` por defecto. `exitButton` (`false` por defecto) agrega el botón **«Salir»** arriba a la izquierda, visible en todas las fases —también en la puerta de entrada y la selección—; al pulsarlo la experiencia termina con `outcome: 'aborted'`. Su texto es `labels.exit`.

### `TimingOptions`
| Campo | Def. | Descripción |
|---|---|---|
| `holdToOpenMs` | 6000 | Presión sostenida para abrir. |
| `holdArmMs` | 400 | Presionado y quieto para que cuente como «mantener». Mínimo 350. |
| `lastCardHoldMs` | 1800 | Pausa tras la última carta. |
| `summaryStaggerMs` | 70 | Retraso entre las fichas del resumen. |
| `packDropMs` | 900 | Caída del sobre vacío. |
| `flipMs` | 700 | Giro de cada carta. |
| `pace` | 1 | Multiplicador de los bloques sincronizados (0.25–4). |

### `AudioOptions` y `HapticsOption`
- `AudioOptions`: `enabled`, `volume` (0..1, def. 0.7), `provider` (`'synth' | 'none' | AudioProvider`) y `sounds` (`Partial<Record<SoundKey, () => void>>`).
- `AudioProvider`: `play(key, { tier? })` y, opcionalmente, `unlock`, `setVolume`, `setEnabled` y `dispose`.
- `SoundKey`: `crinkle`, `rip`, `open`, `flick`, `riser`, `impact`, `chime`, `collect`, `sparkle`, `conclude`, `hover`, `reject`, `slide`, `snap`.
- `HapticsOption`: `boolean` o `{ vibrate(pattern: number | number[]) }`.

### `ActionDefinition`
`id` y `label` (**requeridos**), `primary` (botón destacado) y `closes` (cierra al elegirlo).

## Salidas: el objeto `PackOpener`

| Método | Descripción |
|---|---|
| `open()` | Inicia la experiencia (salvo `flow.startPaused`) y devuelve una promesa con el [`OpenResult`](#resultado-openresult). Llamarlo de nuevo devuelve la misma promesa. |
| `start()` | Inicia manualmente si usaste `startPaused`. |
| `skip()` | Salta al resumen. |
| `exit()` | Sale de la experiencia en cualquier fase (lo mismo que el botón de `ui.exitButton`): cierra la puerta de entrada, cancela antes de empezar o aborta después; termina con `outcome: 'aborted'`. |
| `update({ audio?, labels?, actions? })` | Cambia en caliente el volumen (o silencia), los textos y los botones del resumen; lo que ya está en pantalla se repinta. `actions` se lee al llegar al resumen: sirve para ofrecer «Abrir otro» solo si al servidor le quedan sobres. |
| `getState()` | `{ phase, index }`: la fase actual y la carta en curso. |
| `on(evento, fn)` / `off(evento, fn)` | Suscribe o quita un listener. |
| `destroy()` | Cierra (`outcome: 'aborted'` si no había terminado) y limpia listeners, timers y DOM. |

## Eventos

Se emiten en la instancia (`opener.on`), en `options.on` y como `CustomEvent` en `mount` con el prefijo `amoxtli-opener:` (p. ej. `amoxtli-opener:complete`, con el payload en `event.detail`).

| Evento | Payload | Cuándo |
|---|---|---|
| `phase` | `{ from, to }` | Cambia la fase: `idle`, `select`, `redeeming`, `tear`, `stack`, `fan`, `summary`, `done`. |
| `select` | `{ packId, code }` | La persona eligió un sobre. |
| `tear:progress` | `{ progress }` (0..1) | Avanza el rasgado. |
| `tear:complete` | `{}` | El rasgado terminó. |
| `card:reveal` | `{ card, index, tier, isLast }` | Se voltea una carta. |
| `hit` | `{ card, tier }` | Sale una carta con nivel ≥ `hitFrom`. |
| `skip` | `{ atIndex }` | La persona saltó. |
| `action` | `{ id, result }` | Eligió un botón del resumen. |
| `complete` | `OpenResult` | La experiencia terminó. |
| `error` | `{ code: 'REDEEM_FAILED', message, cause? }` | Falló `redeem`. |
| `warning` | `{ code, message, detail? }` | `UNKNOWN_RARITY`, `TIER_OUT_OF_RANGE`, `DUPLICATE_CARD_ID`, `IMAGE_LOAD_FAILED` o `IMAGE_LOAD_FAILED`. |

## Resultado (`OpenResult`)

| Campo | Descripción |
|---|---|
| `outcome` | `'completed'`, `'skipped'`, `'aborted'` o `'failed'`. |
| `cards` | `RevealedCard[]`: `{ card, tier, revealedAt, viewed }` en el orden en que se revelaron. `revealedAt` son ms desde el inicio (o `null` si no se llegó a ver en la pila). |
| `bestPull` | `{ card, tier }` de la carta de mayor nivel, o `null`. |
| `actionId` | El botón elegido en el resumen, o `null`. |
| `packId` | El del servidor (si lo devolvió `redeem`) o el de `pack.id`. |
| `durationMs` | Duración total. |
| `skipped` | Si saltó. |
| `interactions` | `{ tearAttempts, taps }`. |
| `error` | `{ code, message, cause? }` si falló el servidor. |

## Textos (`labels`)

Todas las claves de `Labels`. Se pasan en `options.labels` o `update({ labels })`.

| Clave | Dónde se usa |
|---|---|
| `skip` | Botón «Saltar». |
| `exit` | Botón «Salir» (`ui.exitButton`). |
| `choosePack` | Estante 2D y `aria-label` del carrusel. |
| `selectPack` | Aviso de arriba de la selección (clic elige, mantener abre). |
| `swipeToOpen` | `aria-label` del sobre al rasgar. |
| `tapToOpen` | Aviso con `tearMode: 'tap'` y `aria-label` del sobre. |
| `swipeOrHold` | Aviso de la vista del sobre elegido (deslizar por la línea o mantener presionado). |
| `seeAllPacks` | Aviso bajo la caja del fondo para volver a ver los sobres. |
| `tapToReveal` | Aviso y `aria-label` de la pila. |
| `browseHaul` | `aria-label` del abanico y su aviso tenue. |
| `liftToInspect` | Aviso de arriba del abanico. |
| `continue` | Botón «Continuar» del abanico. |
| `collect` | Botón por defecto del resumen. |
| `bestPull` | Encabezado de «Mejor carta». |
| `newBadge` | Insignia de las cartas nuevas. |
| `opening` | «Abriendo…» mientras responde el servidor. |
| `openFailed`, `retry`, `close` | Pantalla de error. |
| `announce(position, total, name, tierLabel)` | Función que arma el anuncio de cada carta para lectores de pantalla. |

## Otras funciones exportadas

Además de `createPackOpener`, el paquete exporta piezas sueltas, útiles para tu servidor, tus pruebas o tu propia interfaz:

| Export | Para qué |
|---|---|
| `generic5` | Preset neutro de cinco niveles (common → legendary). |
| `resolveTier(card, tiers)` | Calcula el nivel de una carta como lo haría la librería. |
| `hitFromOf(tiers)` | Primer nivel con golpe de un sistema. |
| `extractPalette(src)` / `paletteFromPixels(data)` | Colores dominante y secundario de una imagen / de unos píxeles. |
| `composePackArt(art, texture, ratio)` / `resolvePackTexture(texture)` | Mezcla tu textura sobre un arte (devuelve una imagen) / completa sus valores. |
| `PACK_TEMPLATE` / `coverRect(w, h, ratio)` | La plantilla fija del sobre (proporción, línea de corte, tamaño recomendado) / la zona de una imagen que lo llena sin deformarse. |
| `defaultPackArt(accent)` | El SVG (data URI) del sobre generado por código. |
| `createOpeningSession(options)` / `OpeningSession` | La máquina de estados sin DOM (fases, cartas, eventos). |
| `TearTracker`, `TurnGuard`, `splitPack`, `roughen` | La lógica del rasgado (progreso, anulación por giro, división del sobre). |
| `SynthAudio`, `createFeedback` | El sintetizador y el mezclador de sonido y vibración. |
| `createCarousel3D` | El carrusel 3D de sobres, por separado. |
| `createShowcase3D(three, mount, options)` | La vitrina 3D de una carta, por separado (ver abajo). |
| `Emitter` | El emisor de eventos que usa la sesión. |
| `FEATURES` | Lista de capacidades de la versión (útil para comprobar que se cargó el build correcto). |

## Vitrina 3D (`createShowcase3D`)

Una cúpula de cristal sobre un pedestal con un objeto (carta, sobre, caja) flotando dentro, en una sala con postes con cuerda y banderas. La [guía de la vitrina](vitrina.md) explica cómo usarla; aquí están todas las opciones. **Es solo la animación**: no dibuja precio, botones ni textos de interfaz; quien la usa los pone encima del contenedor. Como el carrusel, recibe `three` por parámetro y devuelve `null` si no hay WebGL.

```ts
import * as THREE from 'three';
import { createShowcase3D } from 'amoxtli-opener';

const showcase = createShowcase3D(THREE, document.querySelector('#vitrina')!, {
  card: { image: '/cartas/alakazam.png', plaque: 'Alakazam — Base Set\n#1/102 • Rare (Holo)', accent: '#ffcf6b' },
  onReady: () => {},
});
showcase?.setCard({ image: '/cartas/otra.png', plaque: ['Otra carta', '#2/102'] });
showcase?.dispose();

// Subasta con varios objetos: uno a la vez, con tus propias flechas y puntos.
const lote = createShowcase3D(THREE, mount, { cards: [objeto1, objeto2, objeto3], onChange: (i) => marcarPunto(i) });
lote?.next(); lote?.prev(); lote?.goTo(2);
```

| Opción | Qué hace |
|---|---|
| `cards` | Varios objetos (subasta con lote): se muestra uno a la vez. En lugar de `card`. |
| `index` | Cuál de `cards` se muestra primero. Def. 0. |
| `theme` | Colores, emblema, imágenes propias y elementos de la sala (ver abajo). Todo opcional. |
| `list` | `'left'` o `'right'`: lista de miniaturas de todos los objetos a ese costado (en fila abajo si el contenedor mide menos de 640 px), con el de la vitrina marcado; tocar uno lo muestra y las flechas del teclado cambian de objeto. Si no caben todas, aparecen flechas en los extremos solo del lado donde hay más, y desplazan la lista. Se oculta con un solo objeto. El contenedor necesita `position` distinto de `static`. Sin `list` no hay lista y la interfaz es tuya. |
| `controls` | Barra con «anterior», puntos de paginación (o «n / total» si hay más de 9 objetos) y «siguiente», para que se note que hay más objetos: `true` la pone arriba y abajo; `{ top, bottom }` elige. Se oculta con un solo objeto. Con la lista en fila abajo, la barra de abajo se sube sola. |
| `labels` | Textos de la barra: `previous`, `next` y `position(index, total)` (def. en inglés). |
| `card.kind` / `card.ratio` | `card` (def.): carta con marco dorado y brillo de foil. `product`: un sobre, una caja… se ve entero, con la silueta de su imagen (respeta la transparencia), sin marco ni brillo; `ratio` (ancho / alto) lo fuerza, y sin él se usa el de la imagen. |
| `card.thumb` / `card.label` | Miniatura más liviana para la lista (def. `image`) y nombre del objeto (título y lectores de pantalla). |
| `onChange(index)` | Se pidió otro objeto (`goTo`, `next`, `prev`, `setCards`): actualiza tus puntos. |
| `inset` | Píxeles que tu interfaz tapa a los lados del contenedor, `{ left?, right? }` (un panel encima de la vitrina, por ejemplo): la escena se encuadra en el espacio libre y se corre a él, y el fondo sigue llenando todo. Puede ser una función que devuelva ese objeto, y se lee en cada cambio de tamaño. Nunca deja menos del 40 % del ancho. La lista de miniaturas en columna ya se descuenta sola. |
| `parallax` | Qué se mueve con el puntero: `'scene'` (por defecto) desplaza un poco la cámara e inclina la carta; `'card'` deja la cámara quieta y solo inclina la carta, para que mover o tocar en otro lado no mueva la sala. |
| `onSelect(index)` | El visitante tocó el objeto de la vitrina (la carta o el producto, no la sala ni el cristal): `index` es cuál de la lista. Sirve para abrir su detalle. Arrastrar no cuenta (un clic es un toque de menos de 0.6 s y 6 px de movimiento). Con esto el canvas es un botón (`role="button"`, enfocable; Enter o espacio también lo disparan) y el cursor pasa a «mano» sobre el objeto. Sin esto, el canvas sigue siendo una imagen. |
| `card.image` | Imagen del objeto: una carta se recorta a su proporción; un producto se muestra entero. |
| `card.plaque` | Texto de la placa dorada: cadena (con `\n`) o lista, hasta 2 líneas. Sin él no hay placa. |
| `card.accent` | Color del resplandor detrás de la carta (p. ej. el de `extractPalette`). |
| `reduced` | Sin movimiento. Por defecto sigue `prefers-reduced-motion`. |
| `low` | Menos resolución y sin polvo. |
| `onReady` / `onError` | La carta ya se ve (también tras `setCard`) / no se pudo cargar una imagen (el índice vuelve al objeto que sí se ve y se llama a `onChange`) o falló armar la escena (devuelve `null`). |

### Tema (`theme`)

Funciona como la personalización de los sobres: todo es opcional y lo que no pasas se **crea a partir de lo que trae por defecto**. Con solo `primary` se derivan el pedestal, el fondo, el piso, las banderas, el cristal y las luces; sin nada sale la vitrina morada y dorada. Los colores son `#rgb` o `#rrggbb` (otro formato se ignora y queda el derivado). Se lee al crear la vitrina; para cambiarlo, créala de nuevo.

| Campo | Qué cambia | Def. |
|---|---|---|
| `primary` | Color de la sala: de él salen pedestal, fondo, piso, banderas, cristal y luz de contorno. | `#4a2b86` |
| `metal` | Aros, tapas, postes, marco de la carta, placa y borde de las banderas. | `#e0b04a` |
| `rope` | Cuerda de terciopelo. | `#8f1d2c` |
| `light` | Luz del haz y de los focos. | `#fff1cf` |
| `glass` | Tinte del cristal. | derivado de `primary` |
| `background` | Pared, piso y niebla. | derivado de `primary`, muy oscuro |
| `banner` | Color de las banderas. | derivado de `primary` |
| `glow` | Resplandor detrás de la carta si esta no trae `accent`. | derivado de `metal` |
| `emblem` | Imagen del emblema de las banderas (en un círculo). Sin ella, un anillo con estrella del color del metal. | generado |
| `images` | `wall` (fondo 2:1), `floor` (cuadrada, con el pedestal al centro) y `banner` (con su propia forma: lo transparente se recorta) reemplazan lo generado. | generados |
| `show` | `room`, `banners`, `ropes` (postes y cuerdas), `beam` (haz de luz) y `dust` (polvo): `false` los quita. **`room: false` es el modo mínimo**: sin pared, piso, banderas ni cuerdas y con el fondo transparente, para que la cúpula flote sobre el fondo de tu página. | todos |

`resolveShowcaseTheme(theme)` devuelve los colores ya completos (útil para que tu interfaz use los mismos). Si una imagen del tema no carga, queda la generada y se avisa con `onError`.

La entrada enciende la luz, sube la carta desde el pedestal girando y cruza un destello por el cristal; después la carta flota y se inclina con el puntero. `setCard(card)` muestra un solo objeto; con varios, `goTo(i)`, `next()` y `prev()` (dan la vuelta) bajan el actual y suben el siguiente, `setCards(cards, index?)` cambia la lista y `index()` dice cuál se ve. Las flechas y los puntos los dibuja tu interfaz. Los números de la escena están en `src/render/showcase3d-config.ts`. Hay una página de prueba en `demo/showcase.html` (tras `npm run build`).
