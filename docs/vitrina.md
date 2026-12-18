# Vitrina 3D

Una cúpula de cristal sobre un pedestal con un objeto flotando dentro: una carta, un sobre, una caja. Sirve para una ficha de producto o una subasta. **Es solo la animación**: no dibuja precio, botones de puja, pestañas ni vendedor. Eso lo pones tú encima del contenedor.

Es un export aparte del paquete (`createShowcase3D`), como el carrusel de sobres. Quien no lo importa no lo carga.

- [Inicio rápido](#inicio-rápido)
- [Qué se ve y qué hace](#qué-se-ve-y-qué-hace)
- [Una subasta con varios objetos](#una-subasta-con-varios-objetos)
- [Objetos: cartas y productos](#objetos-cartas-y-productos)
- [Cómo integrarla en tu página](#cómo-integrarla-en-tu-página)
- [Interfaz encima de la vitrina](#interfaz-encima-de-la-vitrina)
- [Tocar el objeto](#tocar-el-objeto)
- [Lista de miniaturas y barras de control](#lista-de-miniaturas-y-barras-de-control)
- [Tema](#tema)
- [Modo mínimo](#modo-mínimo)
- [Preset de Amoxtli](#preset-de-amoxtli)
- [Accesibilidad y movimiento reducido](#accesibilidad-y-movimiento-reducido)
- [Rendimiento](#rendimiento)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Probarla](#probarla)

Todas las opciones con su tabla están en la [referencia de la API](referencia-api.md#vitrina-3d-createshowcase3d).

## Inicio rápido

```ts
import * as THREE from 'three';
import { createShowcase3D } from 'amoxtli-opener';

const showcase = createShowcase3D(THREE, document.querySelector('#vitrina')!, {
  card: {
    image: '/cartas/alakazam.png',
    plaque: 'Alakazam — Base Set\n#1/102 • Rare (Holo)',
    accent: '#ffcf6b',
  },
  onReady: () => console.log('ya se ve'),
  onError: (error) => console.warn(error.message),
});

showcase?.setCard({ image: '/cartas/otra.png', plaque: ['Otra carta', '#2/102'] });
showcase?.dispose();   // al salir de la pantalla
```

- `three` lo pasas tú (versión 0.160 o más nueva). La librería no lo trae, igual que el carrusel.
- Devuelve **`null` si no hay WebGL** o si algo falla al armar la escena (en ese caso, antes de devolver `null`, libera el contexto, deja el contenedor como estaba y avisa por `onError`). Revisa el resultado y muestra tu respaldo (por ejemplo una imagen).
- El contenedor (`mount`) necesita tamaño. El canvas lo llena y sigue su tamaño solo.
- Con el build de `<script>` el nombre es `AmoxtliOpener.createShowcase3D`.

## Qué se ve y qué hace

- **Escena:** cúpula de cristal con reflejos, pedestal de tres escalones con aros dorados, placa dorada con tu texto, postes con cuerda, banderas al fondo, haz de luz y polvo de luz.
- **Primera entrada:** se enciende la luz, la cámara se acerca, la carta sube desde el pedestal girando una vuelta y un destello cruza el cristal. Después la carta flota, se mece un poco y se inclina hacia el puntero. De vez en cuando le cruza un brillo tipo foil.
- **Cambio de objeto:** el actual baja y se hunde en el pedestal, y el nuevo sube con un cuarto de vuelta. Es más corto que la primera entrada (0.3 s baja, 0.7 s sube) y sin destello, para que recorrer muchos objetos no se haga lento. El objeto se recorta a la altura de la tarima: nunca asoma por debajo del pedestal, tampoco en el modo mínimo.
- **Pausa:** deja de dibujar cuando la pestaña no está visible o el contenedor sale de pantalla, y retoma al volver.
- **Tamaño:** se adapta al contenedor y encuadra el pedestal completo, también en vertical y en panel bajo. Si pones lista o barras, la cámara reserva ese espacio para que no tapen la placa.

La carta usa el puntero solo para inclinarse. En táctil no gira al arrastrar, y el canvas deja pasar el desplazamiento vertical de la página (`touch-action: pan-y`).

## Una subasta con varios objetos

La subasta puede ser de un objeto o de varios. Con varios se muestra **uno a la vez** y tú decides cómo se navega.

```ts
const lote = createShowcase3D(THREE, mount, {
  cards: [objeto1, objeto2, objeto3],
  index: 0,                       // cuál sale primero
  onChange: (i) => marcarPunto(i), // se pidió otro objeto
});

lote?.next();     // siguiente (da la vuelta al llegar al final)
lote?.prev();     // anterior
lote?.goTo(2);    // uno concreto
lote?.index();    // cuál se ve (o se va a ver)
lote?.setCards(otraSubasta, 0);   // cambia toda la lista
```

| Método | Qué hace |
|---|---|
| `setCard(card)` | Muestra un solo objeto (equivale a `setCards([card])`). |
| `setCards(cards, index?)` | Cambia la lista (otra subasta) y muestra el de `index` (def. 0). |
| `goTo(i)` | Muestra el objeto `i`. Fuera de rango o el mismo que ya se ve: se ignora. |
| `next()` / `prev()` | Dan la vuelta: después del último va el primero. Con un solo objeto no hacen nada. |
| `index()` | Cuál objeto está pedido. Cambia en cuanto lo pides, aunque su imagen aún esté cargando. |
| `inspect(on)` | Saca el objeto del cristal, lo acerca a la cámara y lo pone derecho (`true`), o lo devuelve a su sitio (`false`). Solo se mueve el objeto: la sala no cambia. Sirve para destacar lo que se está viendo en detalle (por ejemplo, mientras el anfitrión muestra su modal). |
| `dispose()` | Libera todo y quita el canvas y la interfaz. Llámalo al salir. |

`onChange(i)` se dispara con cada `goTo`, `next`, `prev`, `setCard` y `setCards`, venga de tu código, de la lista o de las barras. Úsalo para mantener tu propia interfaz sincronizada. Si piden un objeto mientras otro aún carga, gana el último y el anterior se descarta. Si la imagen del objeto pedido no carga, se avisa por `onError` y el índice, la lista y las barras **vuelven al objeto que sí se ve**, con un `onChange` con ese índice.

## Objetos: cartas y productos

Cada objeto es un `ShowcaseCard`:

```ts
{
  image: '/img/alakazam.png',         // obligatoria
  kind: 'card',                       // 'card' (def.) o 'product'
  ratio: 0.63,                        // solo productos: ancho / alto
  plaque: 'Alakazam\n#1/102',         // texto de la placa (hasta 2 líneas)
  accent: '#ffcf6b',                  // color del resplandor detrás
  thumb: '/img/alakazam-chica.png',   // miniatura para la lista
  label: 'Alakazam — Base Set',       // nombre (título y lectores de pantalla)
}
```

| Campo | Detalle |
|---|---|
| `kind: 'card'` | Carta con marco dorado, brillo de foil y proporción de carta (63:88). La imagen se recorta para llenarla. |
| `kind: 'product'` | Un sobre, una caja, un bundle: se ve **entero, con la silueta de su imagen** y respetando la transparencia, sin marco ni brillo, y puede girar sin verse vacío por detrás. Cabe en una caja de 2.2 × 2.4 unidades. |
| `ratio` | Para productos. Sin él se usa la proporción natural de la imagen. Se acota entre 0.2 y 5. |
| `plaque` | Cadena (con `\n`) o lista. Máximo 2 líneas; lo que sobre se corta, y cada línea se recorta con «…». Sin `plaque` no hay placa. |
| `accent` | Color `#rrggbb` del resplandor. Por ejemplo el de `extractPalette`. Sin él, el `glow` del tema. |
| `thumb` | Imagen más liviana para la lista. Sin ella se usa `image`. |
| `label` | Nombre del objeto. Es el título de su miniatura y el `aria-label` del canvas. Sin él se usan las líneas de la placa. |

Para un producto conviene un PNG o WebP con fondo transparente. Si la imagen tiene fondo, se verá como un rectángulo con ese fondo.

## Cómo integrarla en tu página

La vitrina se dibuja en el contenedor y no tiene nada más. Tus textos y botones van **encima**, con `position: absolute` dentro del mismo contenedor, o alrededor.

```html
<div id="vitrina" style="position:relative; width:725px; height:515px">
  <!-- tus flechas, puntos, precio, etc. aquí, encima del canvas -->
</div>
```

- Si usas `list` o `controls`, el contenedor necesita `position` distinto de `static`, porque se colocan dentro de él.
- Si prefieres tu propia interfaz (flechas, puntos o una grilla de artículos), no pases `list` ni `controls` y llama a `goTo`, `next` y `prev`. Mantén tu marca de selección con `onChange`.
- Las barras y la lista tienen `z-index: 2`. Si pones elementos tuyos encima, dales uno mayor.
- Para cambiar el tema o las opciones hay que **crear la vitrina de nuevo**: `dispose()` y otro `createShowcase3D`. Solo los objetos se cambian en caliente.

## Interfaz encima de la vitrina

Si pones un panel tuyo encima de la vitrina (un panel de pujas a un costado, por ejemplo), dile a la librería cuánto tapa con `inset`: la escena se encuadra en el espacio libre y se corre a él, mientras la sala y el fondo siguen llenando todo el contenedor.

```ts
createShowcase3D(THREE, mount, { cards, inset: { right: 380 } });
// o, si depende del ancho de tu página, una función que se lee en cada cambio de tamaño:
createShowcase3D(THREE, mount, { cards, inset: () => (matchMedia('(min-width: 1024px)').matches ? { right: 380 } : {}) });
```

- Son píxeles, `{ left?, right? }`; lo que no sea un número positivo cuenta como 0.
- La lista de miniaturas en columna (`list: 'left' | 'right'`) ya se descuenta sola: no la sumes.
- Nunca queda menos del 40 % del ancho para la escena, aunque lo tapado sea más.

## Tocar el objeto

`onSelect(index)` avisa cuando alguien toca el objeto de la vitrina (la carta o el producto; la sala y el cristal no cuentan). Úsalo para abrir el detalle del objeto: tú decides qué se abre.

```ts
createShowcase3D(THREE, mount, { cards, onSelect: (i) => abrirDetalle(cards[i]) });
```

- Solo cuenta un clic: un toque corto (menos de 0.6 s) casi sin movimiento (6 px). Arrastrar o inclinar con el puntero no lo dispara.
- El cursor pasa a «mano» solo sobre el objeto, y no antes de que termine la entrada ni mientras se hunde para cambiarlo.
- Con `onSelect` el canvas es un botón: `role="button"`, se puede enfocar con el teclado y Enter o espacio lo disparan. El `aria-label` sigue siendo el del objeto.
- Sin `onSelect` no cambia nada: el canvas sigue siendo una imagen.

## Lista de miniaturas y barras de control

Ambas son opcionales, son DOM (no parte de la escena 3D) y usan los colores del tema.

**`list: 'left' | 'right'`:** una lista con la miniatura de cada objeto y el actual marcado.
- Tocar una miniatura muestra ese objeto. Las flechas del teclado cambian de objeto.
- Si no caben todas, aparecen flechas en los extremos solo del lado donde hay más. Tocarlas desplaza la lista casi una pantalla.
- Al cambiar de objeto la lista se desplaza lo justo para que se vea el marcado, sin mover la página.
- Si el contenedor mide menos de 640 px de ancho, pasa a una fila abajo, con las flechas a izquierda y derecha.
- Se oculta con un solo objeto. Las miniaturas se cargan perezosamente, así que sirve con 50 o más.

**`controls: true | { top?, bottom? }`:** una barra con «anterior», los puntos de paginación y «siguiente».
- `true` la pone arriba y abajo; `{ bottom: true }` solo abajo.
- Con 9 objetos o menos muestra un punto por objeto (tocarlo lleva a ese objeto). Con más muestra «n / total».
- Con la lista en fila abajo, la barra de abajo se sube sola para no taparla.
- Se oculta con un solo objeto.

**`labels`:** los textos de las barras (`previous`, `next` y `position(index, total)`). Por defecto están en inglés; pasa los tuyos:

```ts
labels: { previous: 'Anterior', next: 'Siguiente', position: (i, n) => `Objeto ${i} de ${n}` }
```

## Tema

Todo es opcional. Lo que no pasas se crea a partir del tema por defecto, que es morado y dorado. Con solo `primary` se derivan el pedestal, el fondo, el piso, las banderas, el cristal y las luces.

```ts
theme: { primary: '#1f6f4a' }                         // una sala verde
theme: { primary: '#8a1c2b', metal: '#c9ced6', rope: '#1c3d8a' }   // roja y plata
theme: { emblem: '/img/mi-logo.svg', images: { banner: '/img/bandera.png' } }
```

Los colores son `#rgb` o `#rrggbb`; cualquier otro formato se ignora y queda el derivado. Los campos (`primary`, `metal`, `rope`, `light`, `glass`, `background`, `banner`, `glow`, `emblem`, `images`, `show`) están en la [tabla de la referencia](referencia-api.md#tema-theme). Si una imagen del tema no carga, se queda la generada y se avisa por `onError`. `resolveShowcaseTheme(theme)` devuelve los colores ya completos, por si tu interfaz quiere usar los mismos.

Con `show` se apaga cada elemento por separado: `banners`, `ropes`, `beam` (haz de luz) y `dust` (polvo de luz).

## Modo mínimo

`theme.show.room: false` quita la sala: sin pared, piso, banderas, cuerdas ni niebla, y con el **fondo transparente**. Solo quedan la cúpula, el pedestal y la placa, que flotan sobre el fondo de tu página. Es lo indicado cuando la vitrina va dentro de un panel con su propio degradado.

```ts
createShowcase3D(THREE, mount, { cards, theme: { show: { room: false, beam: false, dust: false } } });
```

Con `room: false`, `banners` y `ropes` no se dibujan aunque los pidas. Conviene apagar también `beam` y `dust` si el panel es pequeño, para un resultado más sobrio.

## Preset de Amoxtli

`examples/amoxtli/` trae la paleta y el emblema de los sobres y la caja de Amoxtli (fondo `#0f1026`, cuerpo `#2a2160`, dorado del foil, violeta de acción). Se usa como cualquier tema:

```ts
import { amoxtliShowcase } from '…/examples/amoxtli';
createShowcase3D(THREE, mount, { ...amoxtliShowcase('/images/opener'), cards });
```

Copia `emblem.svg` junto con los demás SVG a `public/images/opener/`. Ver [Personalización](personalizacion.md#preset-de-amoxtli).

## Accesibilidad y movimiento reducido

- El canvas tiene `role="img"` (`role="button"` si pasas `onSelect`) y un `aria-label` con el `label` del objeto (o su placa), y cambia con cada objeto.
- La lista es un `listbox` de opciones con su `aria-selected`; el teclado cambia de objeto. Las flechas de desplazamiento de la lista no son paradas de teclado ni se anuncian.
- Las barras tienen botones con etiqueta (`labels`) y el contador se anuncia (`aria-live`).
- Con `reduced: true` (por defecto sigue `prefers-reduced-motion`) la escena aparece ya montada: sin entrada, sin flotar y sin destellos; al cambiar de objeto el actual baja y el nuevo aparece ya en su sitio, sin subir girando.

## Rendimiento

- `low: true` baja la resolución y quita el polvo. Úsalo en teléfonos o equipos modestos.
- Se pausa sola cuando no se ve (pestaña oculta o contenedor fuera de pantalla). Con `reduced` también se queda en reposo cuando todo está quieto (sin dibujar) y retoma con el puntero, un cambio de tamaño o un objeto nuevo.
- Las imágenes se cargan a 768 px de lado largo; mejor entregar archivos ya de ese tamaño.
- La lista carga las miniaturas solo cuando se acercan. Para listas largas pasa `thumb`.
- Crea **una** vitrina por pantalla y llama a `dispose()` al salir: cada una tiene su propio contexto WebGL.

## Limitaciones conocidas

- Sin `reduced`, la escena se dibuja a 60 fps siempre, porque la carta flota. Con `reduced` deja de dibujar cuando todo está quieto.
- No hay respaldo propio cuando falta WebGL (devuelve `null`) ni indicador de carga mientras llega la primera imagen.
- El giro con el puntero solo funciona con mouse; en táctil no hay arrastre para girar.
- El tema no se cambia en caliente.

## Probarla

Hay una página de prueba en `demo/showcase.html` (tras `npm run build`, con `npm run demo`). Tiene 50 objetos (cada quinto es un producto), selectores de cantidad (50, 4 o 1), lista (derecha, izquierda o ninguna) y tema (Amoxtli, por defecto, verde, rojo y plata, sin banderas, mínimo), un botón para repetir la entrada y `?clean` en la URL para ocultar sus controles.

Los números de la escena (medidas, cámara, luces, tiempos) están en `src/render/showcase3d-config.ts`. Las pruebas de las piezas puras están en `tests/showcase.test.ts`; el aspecto se comprueba a mano con la demo porque necesita WebGL.
